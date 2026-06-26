import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
    getAnggotaList,
    createAnggota,
    getKoleksiList,
    createKoleksi,
    updateKoleksi,
    getPeminjamanList,
    pinjamKoleksi,
    kembalikanKoleksi,
    getInventarisLibList,
    createInventarisLib
} from '../actions/perpustakaan'
import prisma from '../lib/prisma'
import { getServerSession } from 'next-auth'

// Mock prisma
vi.mock('../lib/prisma', () => ({
    default: {
        anggotaPerpustakaan: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            count: vi.fn()
        },
        koleksiPustaka: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            count: vi.fn()
        },
        peminjamanPustaka: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            count: vi.fn()
        },
        inventarisPerpustakaan: {
            findMany: vi.fn(),
            create: vi.fn(),
            count: vi.fn()
        },
        trackerAplikasi: {
            create: vi.fn()
        },
        $transaction: vi.fn((arg) => {
            if (typeof arg === 'function') {
                return arg(prisma)
            }
            return Promise.all(arg)
        })
    }
}))

// Mock next-auth
vi.mock('next-auth', () => ({
    getServerSession: vi.fn()
}))

// Mock next/cache
vi.mock('next/cache', () => ({
    revalidatePath: vi.fn()
}))

describe('Perpustakaan (Library) Server Actions Tests', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        // Authenticated user as ADMIN
        vi.mocked(getServerSession).mockResolvedValue({
            user: { id: 'admin-id', username: 'admin', role: 'ADMIN', name: 'Administrator' }
        })
    })

    describe('1. Keanggotaan Perpustakaan', () => {
        it('should fetch library members list', async () => {
            const mockList = [{ id: 'm1', nama: 'Rian Hidayat', no_anggota: 'LIB-0001' }]
            vi.mocked(prisma.anggotaPerpustakaan.findMany).mockResolvedValue(mockList as any)

            const res = await getAnggotaList()
            expect(res.data).toEqual(mockList)
            expect(res.error).toBeNull()
        })

        it('should register new member and validate linked entities uniqueness', async () => {
            vi.mocked(prisma.anggotaPerpustakaan.findUnique).mockResolvedValue(null)
            vi.mocked(prisma.anggotaPerpustakaan.count).mockResolvedValue(0)

            const res = await createAnggota({
                nama: 'Rian Hidayat',
                tipe: 'PASIEN',
                id_pasien: 'pasien-1'
            })

            expect(res.success).toBe(true)
            expect(prisma.anggotaPerpustakaan.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    nama: 'Rian Hidayat',
                    tipe: 'PASIEN',
                    id_pasien: 'pasien-1',
                    no_anggota: 'LIB-0001'
                })
            })
        })
    })

    describe('2. Koleksi Pustaka Katalog', () => {
        it('should register a new physical book with custom prefix', async () => {
            vi.mocked(prisma.koleksiPustaka.count).mockResolvedValue(5)

            const res = await createKoleksi({
                judul: 'Buku A',
                pengarang: 'Pengarang A',
                kategori: 'BUKU',
                stok_tersedia: 5,
                lokasi_rak: 'Rak 1'
            })

            expect(res.success).toBe(true)
            expect(prisma.koleksiPustaka.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    kode_koleksi: 'BOK-006',
                    judul: 'Buku A',
                    kategori: 'BUKU',
                    stok_tersedia: 5
                })
            })
        })

        it('should register a new Ebook with high default digital stock', async () => {
            vi.mocked(prisma.koleksiPustaka.count).mockResolvedValue(10)

            const res = await createKoleksi({
                judul: 'Pedoman Medis',
                pengarang: 'Kemenkes',
                kategori: 'EBOOK',
                stok_tersedia: 1,
                url_digital: 'https://kemenkes.go.id/pedoman.pdf'
            })

            expect(res.success).toBe(true)
            expect(prisma.koleksiPustaka.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    kode_koleksi: 'EBK-011',
                    kategori: 'EBOOK',
                    stok_tersedia: 9999
                })
            })
        })
    })

    describe('3. Sirkulasi Peminjaman & Pengembalian', () => {
        it('should successfully record a book loan and decrement inventory stock', async () => {
            const mockBook = { id: 'bk1', kode_koleksi: 'BOK-001', judul: 'Buku Saku', kategori: 'BUKU', stok_tersedia: 5 }
            const mockMember = { id: 'mb1', no_anggota: 'LIB-0001', nama: 'Rian Hidayat', status_aktif: true }

            vi.mocked(prisma.koleksiPustaka.findUnique).mockResolvedValue(mockBook as any)
            vi.mocked(prisma.anggotaPerpustakaan.findUnique).mockResolvedValue(mockMember as any)

            const res = await pinjamKoleksi({
                id_anggota: 'mb1',
                id_koleksi: 'bk1'
            })

            expect(res.success).toBe(true)
            expect(prisma.koleksiPustaka.update).toHaveBeenCalledWith({
                where: { id: 'bk1' },
                data: { stok_tersedia: { decrement: 1 } }
            })
            expect(prisma.peminjamanPustaka.create).toHaveBeenCalled()
        })

        it('should recover inventory stock when physical book is returned', async () => {
            const mockLoan = {
                id: 'loan-1',
                status: 'DIPINJAM',
                koleksi: { id: 'bk1', kategori: 'BUKU', kode_koleksi: 'BOK-001', judul: 'Buku Saku' },
                anggota: { no_anggota: 'LIB-0001', nama: 'Rian Hidayat' }
            }

            vi.mocked(prisma.peminjamanPustaka.findUnique).mockResolvedValue(mockLoan as any)

            const res = await kembalikanKoleksi('loan-1')

            expect(res.success).toBe(true)
            expect(prisma.koleksiPustaka.update).toHaveBeenCalledWith({
                where: { id: 'bk1' },
                data: { stok_tersedia: { increment: 1 } }
            })
            expect(prisma.peminjamanPustaka.update).toHaveBeenCalledWith({
                where: { id: 'loan-1' },
                data: expect.objectContaining({
                    status: 'KEMBALI',
                    tgl_kembali: expect.any(Date)
                })
            })
        })
    })

    describe('4. Inventaris Fisik', () => {
        it('should record new inventory items', async () => {
            vi.mocked(prisma.inventarisPerpustakaan.count).mockResolvedValue(2)

            const res = await createInventarisLib({
                nama_barang: 'Meja Baca',
                kondisi: 'BAIK',
                lokasi: 'Ruang Tengah',
                jumlah: 4
            })

            expect(res.success).toBe(true)
            expect(prisma.inventarisPerpustakaan.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    kode_inventaris: 'INV-LIB-003',
                    nama_barang: 'Meja Baca',
                    jumlah: 4
                })
            })
        })
    })
})
