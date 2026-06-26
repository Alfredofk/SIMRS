import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
    getAsetList,
    createAset,
    updateAset,
    mutasiAset,
    getPengajuanAsetList,
    createPengajuanAset,
    approvePengajuanAset,
    rejectPengajuanAset,
    getCssdList,
    createCssdRecord,
    getKontrolAirList,
    createKontrolAirRecord,
    getLimbahPadatList,
    createLimbahPadatRecord,
    getMutuAirList,
    createMutuAirRecord,
    getPestKontrolList,
    createPestKontrolRecord
} from '../actions/aset-lingkungan'
import prisma from '../lib/prisma'
import { getServerSession } from 'next-auth'

// Mock prisma
vi.mock('../lib/prisma', () => ({
    default: {
        inventarisAset: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn()
        },
        sirkulasiAset: {
            create: vi.fn()
        },
        pengajuanAset: {
            findMany: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            count: vi.fn()
        },
        cssdSterilisasi: {
            findMany: vi.fn(),
            create: vi.fn(),
            count: vi.fn()
        },
        kontrolAir: {
            findMany: vi.fn(),
            upsert: vi.fn()
        },
        limbahPadat: {
            findMany: vi.fn(),
            create: vi.fn()
        },
        mutuAirLimbah: {
            findMany: vi.fn(),
            upsert: vi.fn()
        },
        pestKontrol: {
            findMany: vi.fn(),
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

describe('Aset & Kesehatan Lingkungan (Sanitasi) Server Actions Tests', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        // Default authenticated user (ADMIN role)
        vi.mocked(getServerSession).mockResolvedValue({
            user: { id: 'admin-id', username: 'admin', role: 'ADMIN', name: 'Administrator' }
        })
    })

    describe('1. Inventaris Aset CRUD & Sirkulasi', () => {
        it('should fetch all assets for authenticated users', async () => {
            const mockList = [{ id: 'a1', kode_aset: 'AST-001', nama_barang: 'USG' }]
            vi.mocked(prisma.inventarisAset.findMany).mockResolvedValue(mockList as any)

            const res = await getAsetList()
            expect(res.data).toEqual(mockList)
            expect(res.error).toBeNull()
            expect(prisma.inventarisAset.findMany).toHaveBeenCalled()
        })

        it('should allow admin to register a new asset and write initial log sirkulasi', async () => {
            const data = {
                kode_aset: 'AST-001',
                nama_barang: 'USG Mindray',
                kategori: 'MEDIS',
                lokasi_awal: 'Poli Kandungan',
                harga_beli: 150000000,
                kondisi: 'BAIK'
            }

            vi.mocked(prisma.inventarisAset.findUnique).mockResolvedValue(null)
            vi.mocked(prisma.inventarisAset.create).mockResolvedValue({ id: 'a1', ...data } as any)

            const res = await createAset(data)
            expect(res.data).toBeDefined()
            expect(res.error).toBeNull()
            expect(prisma.inventarisAset.create).toHaveBeenCalled()
            expect(prisma.sirkulasiAset.create).toHaveBeenCalledWith(expect.objectContaining({
                data: expect.objectContaining({
                    id_aset: 'a1',
                    tipe: 'MUTASI',
                    lokasi_tujuan: 'Poli Kandungan'
                })
            }))
        })

        it('should block non-admins from creating assets', async () => {
            vi.mocked(getServerSession).mockResolvedValue({
                user: { id: 'staff1', username: 'staff', role: 'PENDAFTARAN', name: 'Staff' }
            })

            const res = await createAset({
                kode_aset: 'AST-001',
                nama_barang: 'USG Mindray',
                kategori: 'MEDIS',
                lokasi_awal: 'Poli Kandungan',
                harga_beli: 150000000,
                kondisi: 'BAIK'
            })
            expect(res.data).toBeNull()
            expect(res.error).toContain('Akses ditolak')
        })

        it('should process asset mutasi/service in a database transaction', async () => {
            const mockAset = { id: 'a1', kode_aset: 'AST-001', lokasi_awal: 'Gudang', status: 'AKTIF' }
            vi.mocked(prisma.inventarisAset.findUnique).mockResolvedValue(mockAset as any)
            vi.mocked(prisma.inventarisAset.update).mockResolvedValue({ ...mockAset, lokasi_awal: 'IBS', status: 'AKTIF' } as any)

            const res = await mutasiAset('a1', {
                tipe: 'MUTASI',
                lokasi_tujuan: 'IBS',
                catatan: 'Pindahan untuk operasi'
            })

            expect(res.data).toBeDefined()
            expect(res.error).toBeNull()
            expect(prisma.inventarisAset.update).toHaveBeenCalledWith({
                where: { id: 'a1' },
                data: {
                    lokasi_awal: 'IBS',
                    status: 'AKTIF'
                }
            })
            expect(prisma.sirkulasiAset.create).toHaveBeenCalledWith(expect.objectContaining({
                data: expect.objectContaining({
                    id_aset: 'a1',
                    tipe: 'MUTASI',
                    lokasi_asal: 'Gudang',
                    lokasi_tujuan: 'IBS'
                })
            }))
        })
    })

    describe('2. Pengajuan Aset', () => {
        it('should create a pending procurement proposal', async () => {
            const data = {
                nama_barang: 'Meja Dokter',
                jumlah: 2,
                estimasi_harga: 1500000,
                unit_peminta: 'Poli Umum',
                peminta_nama: 'dr. Budi'
            }
            vi.mocked(prisma.pengajuanAset.count).mockResolvedValue(0)
            vi.mocked(prisma.pengajuanAset.create).mockResolvedValue({ id: 'req1', ...data, status: 'PENDING' } as any)

            const res = await createPengajuanAset(data)
            expect(res.data).toBeDefined()
            expect(res.data?.status).toBe('PENDING')
            expect(res.error).toBeNull()
            expect(prisma.pengajuanAset.create).toHaveBeenCalled()
        })

        it('should allow admin to approve a proposal', async () => {
            vi.mocked(prisma.pengajuanAset.update).mockResolvedValue({ id: 'req1', status: 'DISETUJUI' } as any)

            const res = await approvePengajuanAset('req1')
            expect(res.data?.status).toBe('DISETUJUI')
            expect(res.error).toBeNull()
        })
    })

    describe('3. CSSD Sterilisasi', () => {
        it('should create CSSd record, compute 30 days expiry, and activate linked asset', async () => {
            const sterilDate = '2026-06-23'
            const data = {
                nama_instrumen: 'Surgical Forceps Set',
                id_aset: 'aset-med-1',
                tgl_sterilisasi: sterilDate,
                metode: 'AUTOCLAVE',
                operator_nama: 'Perawat Handoko'
            }

            vi.mocked(prisma.cssdSterilisasi.count).mockResolvedValue(0)
            vi.mocked(prisma.cssdSterilisasi.create).mockResolvedValue({ id: 'cssd-1', ...data, status: 'STERIL', tgl_kadaluarsa: new Date('2026-07-23') } as any)

            const res = await createCssdRecord(data)
            expect(res.data).toBeDefined()
            expect(res.error).toBeNull()

            // Verify expiry math: 23-June + 30 days = 23-July
            expect(prisma.cssdSterilisasi.create).toHaveBeenCalledWith(expect.objectContaining({
                data: expect.objectContaining({
                    tgl_kadaluarsa: new Date('2026-07-23T00:00:00.000Z')
                })
            }))

            // Verify linked asset update
            expect(prisma.inventarisAset.update).toHaveBeenCalledWith({
                where: { id: 'aset-med-1' },
                data: { status: 'AKTIF' }
            })
        })
    })

    describe('4. Kesehatan Lingkungan Sanitasi', () => {
        it('should calculate daily water consumption correctly', async () => {
            const data = {
                tanggal: '2026-06-23',
                meter_awal_pdam: 100,
                meter_akhir_pdam: 150, // 50 m3 consumption
                meter_awal_tanah: 200,
                meter_akhir_tanah: 280, // 80 m3 consumption
                petugas_nama: 'Sanitarian Rudi'
            }

            vi.mocked(prisma.kontrolAir.upsert).mockResolvedValue({ id: 'air-1', ...data, konsumsi_pdam: 50, konsumsi_tanah: 80 } as any)

            const res = await createKontrolAirRecord(data)
            expect(res.data).toBeDefined()
            expect(res.error).toBeNull()
            expect(prisma.kontrolAir.upsert).toHaveBeenCalledWith(expect.objectContaining({
                create: expect.objectContaining({
                    konsumsi_pdam: 50,
                    konsumsi_tanah: 80
                })
            }))
        })

        it('should evaluate IPAL compliance status as MEMENUHI if parameters are within bounds', async () => {
            const safeData = {
                tanggal: '2026-06-23',
                ph: 7.2, // (6.0 - 9.0) -> safe
                bod_mg_l: 15, // (<= 30) -> safe
                cod_mg_l: 60, // (<= 100) -> safe
                tss_mg_l: 10, // (<= 30) -> safe
                petugas_nama: 'Laboran Siska'
            }

            vi.mocked(prisma.mutuAirLimbah.upsert).mockResolvedValue({ id: 'ipal-1', ...safeData, status: 'MEMENUHI' } as any)

            const res = await createMutuAirRecord(safeData)
            expect(res.data?.status).toBe('MEMENUHI')
            expect(res.error).toBeNull()
            expect(prisma.mutuAirLimbah.upsert).toHaveBeenCalledWith(expect.objectContaining({
                create: expect.objectContaining({
                    status: 'MEMENUHI'
                })
            }))
        })

        it('should evaluate IPAL compliance status as TIDAK_MEMENUHI if parameters exceed thresholds', async () => {
            const dangerousData = {
                tanggal: '2026-06-23',
                ph: 10.5, // (over ph 9.0) -> dangerous!
                bod_mg_l: 45, // (over 30) -> dangerous!
                cod_mg_l: 120, // (over 100) -> dangerous!
                tss_mg_l: 15,
                petugas_nama: 'Laboran Siska'
            }

            vi.mocked(prisma.mutuAirLimbah.upsert).mockResolvedValue({ id: 'ipal-2', ...dangerousData, status: 'TIDAK_MEMENUHI' } as any)

            const res = await createMutuAirRecord(dangerousData)
            expect(res.data?.status).toBe('TIDAK_MEMENUHI')
            expect(prisma.mutuAirLimbah.upsert).toHaveBeenCalledWith(expect.objectContaining({
                create: expect.objectContaining({
                    status: 'TIDAK_MEMENUHI'
                })
            }))
        })

        it('should log solid B3 waste records', async () => {
            const data = {
                tanggal: '2026-06-23',
                jenis_limbah: 'MEDIS_B3',
                berat_kg: 12.4,
                vendor_tujuan: 'PT. Waste Management',
                no_manifes: 'MNF-001',
                petugas_nama: 'Sanitarian Rudi'
            }
            vi.mocked(prisma.limbahPadat.create).mockResolvedValue({ id: 'l1', ...data } as any)

            const res = await createLimbahPadatRecord(data)
            expect(res.data).toBeDefined()
            expect(res.error).toBeNull()
            expect(prisma.limbahPadat.create).toHaveBeenCalled()
        })

        it('should log pest control inspections', async () => {
            const data = {
                tanggal: '2026-06-23',
                lokasi: 'Dapur Gizi',
                jenis_hama: 'KECOA',
                tindakan: 'Spray serangga',
                petugas_nama: 'Teknisi Pestisindo'
            }
            vi.mocked(prisma.pestKontrol.create).mockResolvedValue({ id: 'pc1', ...data } as any)

            const res = await createPestKontrolRecord(data)
            expect(res.data).toBeDefined()
            expect(res.error).toBeNull()
            expect(prisma.pestKontrol.create).toHaveBeenCalled()
        })
    })
})
