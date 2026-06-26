import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
    getDonorList,
    createDonor,
    getStokDarahList,
    getPenyerahanList,
    createPenyerahan,
    getBhpTransfusiList,
    createBhpTransfusi
} from '../actions/utd'
import prisma from '../lib/prisma'
import { getServerSession } from 'next-auth'

// Mock prisma
vi.mock('../lib/prisma', () => ({
    default: {
        donorDarah: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            count: vi.fn()
        },
        penyerahanDarah: {
            findMany: vi.fn(),
            findFirst: vi.fn(),
            create: vi.fn(),
            count: vi.fn()
        },
        bhpTransfusi: {
            findMany: vi.fn(),
            create: vi.fn()
        },
        obat: {
            findUnique: vi.fn(),
            update: vi.fn()
        },
        logInventori: {
            create: vi.fn()
        },
        $transaction: vi.fn((callback) => callback(prisma))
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

describe('Unit Transfusi Darah (UTD) Server Actions Tests', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        // Default authenticated user (ADMIN role)
        vi.mocked(getServerSession).mockResolvedValue({
            user: { id: 'admin-id', username: 'admin', role: 'ADMIN', name: 'Administrator' }
        })
    })

    describe('1. Donor Darah', () => {
        it('should fetch list of donors', async () => {
            const mockList = [{ id: 'd1', nama_donor: 'Ahmad' }]
            vi.mocked(prisma.donorDarah.findMany).mockResolvedValue(mockList as any)

            const res = await getDonorList()
            expect(res.data).toEqual(mockList)
            expect(res.error).toBeNull()
            expect(prisma.donorDarah.findMany).toHaveBeenCalled()
        })

        it('should register donor and check duplicate bag numbers', async () => {
            vi.mocked(prisma.donorDarah.findUnique).mockResolvedValue(null)
            vi.mocked(prisma.donorDarah.count).mockResolvedValue(0)

            const res = await createDonor({
                nama_donor: 'Ahmad',
                nik_donor: '123456',
                golongan_darah: 'O',
                rhesus: 'POSITIF',
                tgl_donor: '2026-06-24T12:00:00Z',
                jumlah_kantong: 1,
                no_kantong: 'BAG-O-100',
                tensi_darah: '120/80',
                berat_badan: 70,
                kadar_hb: 14.5,
                kesimpulan_fit: true
            })

            expect(res.success).toBe(true)
            expect(res.error).toBeNull()
            expect(prisma.donorDarah.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    nama_donor: 'Ahmad',
                    no_kantong: 'BAG-O-100',
                    no_donor: 'DONOR-2026-0001',
                    tgl_kadaluarsa: expect.any(Date)
                })
            })
        })

        it('should block donor registration if bag number already exists', async () => {
            vi.mocked(prisma.donorDarah.findUnique).mockResolvedValue({ id: 'existing' } as any)

            const res = await createDonor({
                nama_donor: 'Ahmad',
                nik_donor: '123456',
                golongan_darah: 'O',
                rhesus: 'POSITIF',
                tgl_donor: '2026-06-24T12:00:00Z',
                jumlah_kantong: 1,
                no_kantong: 'BAG-O-100',
                tensi_darah: '120/80',
                berat_badan: 70,
                kadar_hb: 14.5,
                kesimpulan_fit: true
            })

            expect(res.success).toBe(false)
            expect(res.error).toContain('sudah terdaftar')
        })
    })

    describe('2. Stok Darah List', () => {
        it('should filter out expired and transfused bags', async () => {
            const fitDonors = [
                { id: '1', no_kantong: 'BAG-O-101', golongan_darah: 'O', kesimpulan_fit: true, tgl_kadaluarsa: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000) },
                { id: '2', no_kantong: 'BAG-O-102', golongan_darah: 'O', kesimpulan_fit: true, tgl_kadaluarsa: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000) }
            ]
            const completedTransfusions = [
                { no_kantong: 'BAG-O-101' }
            ]

            vi.mocked(prisma.donorDarah.findMany).mockResolvedValue(fitDonors as any)
            vi.mocked(prisma.penyerahanDarah.findMany).mockResolvedValue(completedTransfusions as any)

            const res = await getStokDarahList()
            expect(res.error).toBeNull()
            expect(res.data).toHaveLength(1)
            expect(res.data?.[0].no_kantong).toBe('BAG-O-102') // 101 was already transfused
        })
    })

    describe('3. Penyerahan Darah (Transfusi)', () => {
        it('should process blood transfusion when bag is eligible', async () => {
            const validBag = {
                id: 'b1',
                no_kantong: 'BAG-O-101',
                kesimpulan_fit: true,
                tgl_kadaluarsa: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000) // 5 days left
            }

            vi.mocked(prisma.donorDarah.findUnique).mockResolvedValue(validBag as any)
            vi.mocked(prisma.penyerahanDarah.findFirst).mockResolvedValue(null)
            vi.mocked(prisma.penyerahanDarah.count).mockResolvedValue(0)

            const res = await createPenyerahan({
                id_pasien_penerima: 'pasien-1',
                golongan_darah: 'O',
                rhesus: 'POSITIF',
                no_kantong: 'BAG-O-101',
                jumlah_kantong: 1,
                crossmatch_hasil: 'COMPATIBLE',
                tgl_penyerahan: '2026-06-24T12:00:00Z',
                dokter_pengirim: 'dr. Budi'
            })

            expect(res.success).toBe(true)
            expect(res.error).toBeNull()
            expect(prisma.penyerahanDarah.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    no_transaksi: 'TRANSF-2026-0001',
                    id_pasien_penerima: 'pasien-1',
                    no_kantong: 'BAG-O-101',
                    crossmatch_hasil: 'COMPATIBLE'
                })
            })
        })

        it('should fail transfusion if blood bag is expired', async () => {
            const expiredBag = {
                id: 'b1',
                no_kantong: 'BAG-O-101',
                kesimpulan_fit: true,
                tgl_kadaluarsa: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000) // expired 1 day ago
            }

            vi.mocked(prisma.donorDarah.findUnique).mockResolvedValue(expiredBag as any)

            const res = await createPenyerahan({
                id_pasien_penerima: 'pasien-1',
                golongan_darah: 'O',
                rhesus: 'POSITIF',
                no_kantong: 'BAG-O-101',
                jumlah_kantong: 1,
                crossmatch_hasil: 'COMPATIBLE',
                tgl_penyerahan: '2026-06-24T12:00:00Z',
                dokter_pengirim: 'dr. Budi'
            })

            expect(res.success).toBe(false)
            expect(res.error).toContain('kadaluarsa')
        })
    })

    describe('4. BHP Transfusi', () => {
        it('should log BHP usage and decrement master stock if id_obat is provided', async () => {
            const mockObat = { id: 'obat-1', nama_obat: 'Spuit 3cc', stok: 100 }
            vi.mocked(prisma.obat.findUnique).mockResolvedValue(mockObat as any)

            const res = await createBhpTransfusi({
                nama_bhp: 'Spuit 3cc',
                id_obat: 'obat-1',
                jumlah: 5,
                jenis_mutasi: 'PENGGUNAAN_DONOR',
                no_referensi: 'DONOR-001'
            })

            expect(res.success).toBe(true)
            expect(res.error).toBeNull()
            expect(prisma.obat.update).toHaveBeenCalledWith({
                where: { id: 'obat-1' },
                data: { stok: { decrement: 5 } }
            })
            expect(prisma.logInventori.create).toHaveBeenCalled()
            expect(prisma.bhpTransfusi.create).toHaveBeenCalled()
        })
    })
})
