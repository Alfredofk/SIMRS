import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
    getArsipList,
    createArsip,
    getSuratMasukList,
    createSuratMasuk,
    updateDisposisiMasuk,
    getSuratKeluarList,
    createSuratKeluar
} from '../actions/surat'
import prisma from '../lib/prisma'
import { getServerSession } from 'next-auth'

// Mock prisma
vi.mock('../lib/prisma', () => ({
    default: {
        arsipSurat: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn()
        },
        suratMasuk: {
            findMany: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            count: vi.fn()
        },
        suratKeluar: {
            findMany: vi.fn(),
            create: vi.fn(),
            count: vi.fn()
        }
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

describe('Manajemen Surat Server Actions Tests', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        // Default authenticated user (ADMIN role)
        vi.mocked(getServerSession).mockResolvedValue({
            user: { id: 'admin-id', username: 'admin', role: 'ADMIN', name: 'Administrator' }
        })
    })

    describe('1. Kearsipan Fisik (ArsipSurat)', () => {
        it('should fetch list of archive storage folders', async () => {
            const mockList = [{ id: 'a1', kode_arsip: 'ARS-001', nama_arsip: 'Surat Keputusan' }]
            vi.mocked(prisma.arsipSurat.findMany).mockResolvedValue(mockList as any)

            const res = await getArsipList()
            expect(res.data).toEqual(mockList)
            expect(res.error).toBeNull()
            expect(prisma.arsipSurat.findMany).toHaveBeenCalled()
        })

        it('should create new archive slot and enforce unique codes', async () => {
            vi.mocked(prisma.arsipSurat.findUnique).mockResolvedValue(null)

            const res = await createArsip({
                kode_arsip: 'ARS-005',
                nama_arsip: 'Surat Kerjasama BPJS',
                lokasi_penyimpanan: 'Lemari A, Rak 2'
            })

            expect(res.success).toBe(true)
            expect(res.error).toBeNull()
            expect(prisma.arsipSurat.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    kode_arsip: 'ARS-005',
                    nama_arsip: 'Surat Kerjasama BPJS',
                    lokasi_penyimpanan: 'Lemari A, Rak 2'
                })
            })
        })

        it('should fail creation if archive code already exists', async () => {
            vi.mocked(prisma.arsipSurat.findUnique).mockResolvedValue({ id: 'existing' } as any)

            const res = await createArsip({
                kode_arsip: 'ARS-005',
                nama_arsip: 'Surat Kerjasama BPJS',
                lokasi_penyimpanan: 'Lemari A, Rak 2'
            })

            expect(res.success).toBe(false)
            expect(res.error).toContain('sudah digunakan')
        })
    })

    describe('2. Surat Masuk & Disposisi', () => {
        it('should log incoming mail and generate next sequential agenda code', async () => {
            vi.mocked(prisma.suratMasuk.count).mockResolvedValue(2) // agenda #3

            const res = await createSuratMasuk({
                no_surat: '055/DINKES/2026',
                pengirim: 'Dinkes Kota',
                tgl_surat: '2026-06-24',
                tgl_terima: '2026-06-24',
                perihal: 'Rapat Kerja Akreditasi',
                kategori: 'UNDANGAN'
            })

            expect(res.success).toBe(true)
            expect(res.error).toBeNull()
            expect(prisma.suratMasuk.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    no_agenda: expect.stringContaining('AGD-M-'),
                    no_surat: '055/DINKES/2026',
                    pengirim: 'Dinkes Kota',
                    kategori: 'UNDANGAN'
                })
            })
        })

        it('should update pimpinan disposition for an incoming mail', async () => {
            const res = await updateDisposisiMasuk('mail-id-1', 'Kepala Tata Usaha')

            expect(res.success).toBe(true)
            expect(res.error).toBeNull()
            expect(prisma.suratMasuk.update).toHaveBeenCalledWith({
                where: { id: 'mail-id-1' },
                data: {
                    disposisi_kepada: 'Kepala Tata Usaha',
                    status: 'DISPOSISI'
                }
            })
        })
    })

    describe('3. Surat Keluar', () => {
        it('should log outgoing mail and generate next sequential agenda code', async () => {
            vi.mocked(prisma.suratKeluar.count).mockResolvedValue(5) // agenda #6

            const res = await createSuratKeluar({
                no_surat: '010/RSU/2026',
                penerima: 'PT. Biofarma',
                tgl_surat: '2026-06-24',
                perihal: 'Permohonan Pengadaan Vaksin',
                kategori: 'DINAS',
                penandatangan: 'Direktur SIMRS'
            })

            expect(res.success).toBe(true)
            expect(res.error).toBeNull()
            expect(prisma.suratKeluar.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    no_agenda: expect.stringContaining('AGD-K-'),
                    no_surat: '010/RSU/2026',
                    penerima: 'PT. Biofarma',
                    penandatangan: 'Direktur SIMRS'
                })
            })
        })
    })
})
