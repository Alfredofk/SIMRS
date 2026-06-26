import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
    getPasienList,
    updatePasienAffiliation,
    getTniPolriStats,
    getKelahiranList,
    createKelahiran,
    getMeninggalList,
    createMeninggal,
    getTriageList,
    createTriage
} from '../actions/olah-pasien'
import prisma from '../lib/prisma'
import { getServerSession } from 'next-auth'

// Mock prisma
vi.mock('../lib/prisma', () => ({
    default: {
        pasien: {
            findMany: vi.fn(),
            update: vi.fn(),
            findUnique: vi.fn()
        },
        kelahiranBayi: {
            findMany: vi.fn(),
            create: vi.fn()
        },
        pasienMeninggal: {
            findMany: vi.fn(),
            create: vi.fn(),
            findUnique: vi.fn()
        },
        admisiRanap: {
            findFirst: vi.fn(),
            update: vi.fn()
        },
        kamar: {
            update: vi.fn()
        },
        tindakanRanap: {
            findMany: vi.fn()
        },
        depositRanap: {
            findMany: vi.fn()
        },
        tagihanRanap: {
            findUnique: vi.fn(),
            create: vi.fn()
        },
        triageUgd: {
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

describe('Olah Data Pasien & Triase UGD Server Actions Tests', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        // Default authenticated user (ADMIN role)
        vi.mocked(getServerSession).mockResolvedValue({
            user: { id: 'admin-id', username: 'admin', role: 'ADMIN', name: 'Administrator' }
        })
    })

    describe('1. TNI/POLRI & Pasien Affiliation', () => {
        it('should fetch list of patients', async () => {
            const mockList = [{ id: 'p1', nama: 'Budi' }, { id: 'p2', nama: 'Siti' }]
            vi.mocked(prisma.pasien.findMany).mockResolvedValue(mockList as any)

            const res = await getPasienList()
            expect(res.data).toEqual(mockList)
            expect(res.error).toBeNull()
            expect(prisma.pasien.findMany).toHaveBeenCalled()
        })

        it('should allow admin to update patient affiliation', async () => {
            const res = await updatePasienAffiliation('p1', {
                afiliasi: 'TNI_AD',
                pangkat: 'Kopral Dua',
                satuan: 'Kodam Jaya',
                nrp_nip: '123456789',
                hubungan_afiliasi: 'UTAMA'
            })
            expect(res.success).toBe(true)
            expect(res.error).toBeNull()
            expect(prisma.pasien.update).toHaveBeenCalledWith({
                where: { id: 'p1' },
                data: {
                    afiliasi: 'TNI_AD',
                    pangkat: 'Kopral Dua',
                    satuan: 'Kodam Jaya',
                    nrp_nip: '123456789',
                    hubungan_afiliasi: 'UTAMA'
                }
            })
        })

        it('should block non-admins from updating patient affiliation', async () => {
            vi.mocked(getServerSession).mockResolvedValue({
                user: { id: 'u1', username: 'dokter1', role: 'DOKTER', name: 'Dr. John' }
            })

            const res = await updatePasienAffiliation('p1', {
                afiliasi: 'TNI_AD',
                pangkat: 'Kopral Dua',
                satuan: 'Kodam Jaya',
                nrp_nip: '123456789',
                hubungan_afiliasi: 'UTAMA'
            })
            expect(res.success).toBe(false)
            expect(res.error).toContain('Akses ditolak')
        })

        it('should correctly aggregate TNI/POLRI statistics', async () => {
            const mockPatients = [
                { afiliasi: 'TNI_AD' },
                { afiliasi: 'TNI_AD' },
                { afiliasi: 'POLRI' },
                { afiliasi: 'UMUM' },
                { afiliasi: null },
                { afiliasi: 'PNS_MILITER' }
            ]
            vi.mocked(prisma.pasien.findMany).mockResolvedValue(mockPatients as any)

            const res = await getTniPolriStats()
            expect(res.error).toBeNull()
            expect(res.data).toEqual({
                UMUM: 2, // 'UMUM' + null
                TNI_AD: 2,
                TNI_AL: 0,
                TNI_AU: 0,
                POLRI: 1,
                PNS_MILITER: 1
            })
        })
    })

    describe('2. Kelahiran Bayi', () => {
        it('should fetch list of baby births', async () => {
            const mockList = [{ id: 'b1', nama_bayi: 'Bayi A', id_pasien_ibu: 'mother1' }]
            vi.mocked(prisma.kelahiranBayi.findMany).mockResolvedValue(mockList as any)

            const res = await getKelahiranList()
            expect(res.data).toEqual(mockList)
            expect(res.error).toBeNull()
            expect(prisma.kelahiranBayi.findMany).toHaveBeenCalled()
        })

        it('should create baby birth with proper maternal association', async () => {
            const birthData = {
                nama_bayi: 'Bayi Budi',
                tgl_lahir: '2026-06-24T12:00:00Z',
                jenis_kelamin: 'LAKI_LAKI',
                berat_badan_gram: 3200,
                tinggi_badan_cm: 50,
                id_pasien_ibu: 'mother-1',
                penolong_persalinan: 'Bidan Ani',
                cara_persalinan: 'NORMAL'
            }

            const res = await createKelahiran(birthData)
            expect(res.success).toBe(true)
            expect(res.error).toBeNull()
            expect(prisma.kelahiranBayi.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    nama_bayi: 'Bayi Budi',
                    id_pasien_ibu: 'mother-1',
                    berat_badan_gram: 3200,
                    tinggi_badan_cm: 50,
                    tgl_lahir: expect.any(Date)
                })
            })
        })

        it('should return error if required fields are missing in baby birth', async () => {
            const res = await createKelahiran({
                nama_bayi: '',
                tgl_lahir: '',
                jenis_kelamin: '',
                berat_badan_gram: 0,
                tinggi_badan_cm: 0,
                id_pasien_ibu: '',
                penolong_persalinan: '',
                cara_persalinan: ''
            })
            expect(res.success).toBe(false)
            expect(res.error).toContain('wajib diisi')
        })
    })

    describe('3. Pasien Meninggal & Hospitalization Cascade', () => {
        it('should fetch list of deceased patients', async () => {
            const mockList = [{ id: 'm1', id_pasien: 'p1', tgl_meninggal: new Date() }]
            vi.mocked(prisma.pasienMeninggal.findMany).mockResolvedValue(mockList as any)

            const res = await getMeninggalList()
            expect(res.data).toEqual(mockList)
            expect(res.error).toBeNull()
            expect(prisma.pasienMeninggal.findMany).toHaveBeenCalled()
        })

        it('should mark patient as deceased and cascade discharge rawat inap if active', async () => {
            const mockActiveRanap = {
                id: 'adm-1',
                id_pasien: 'p1',
                id_kamar: 'k1',
                tgl_masuk: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000), // 3 days ago
                kamar: { id: 'k1', tarif_per_hari: 300000, bed_terisi: 1 }
            }

            vi.mocked(prisma.pasienMeninggal.findUnique).mockResolvedValue(null)
            vi.mocked(prisma.admisiRanap.findFirst).mockResolvedValue(mockActiveRanap as any)
            vi.mocked(prisma.tindakanRanap.findMany).mockResolvedValue([])
            vi.mocked(prisma.depositRanap.findMany).mockResolvedValue([])
            vi.mocked(prisma.tagihanRanap.findUnique).mockResolvedValue(null)

            const res = await createMeninggal({
                id_pasien: 'p1',
                tgl_meninggal: new Date().toISOString(),
                penyebab_kematian: 'Gagal Jantung',
                dokter_pemeriksa: 'dr. Adi Sp.JP',
                no_surat_kematian: 'SK-2026-0001'
            })

            expect(res.success).toBe(true)
            expect(res.error).toBeNull()

            // 1. Verify deceased record created
            expect(prisma.pasienMeninggal.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    id_pasien: 'p1',
                    penyebab_kematian: 'Gagal Jantung',
                    dokter_pemeriksa: 'dr. Adi Sp.JP',
                    no_surat_kematian: 'SK-2026-0001'
                })
            })

            // 2. Verify hospitalization status updated to DISCHARGE and MENINGGAL
            expect(prisma.admisiRanap.update).toHaveBeenCalledWith({
                where: { id: 'adm-1' },
                data: expect.objectContaining({
                    status: 'DISCHARGE',
                    cara_keluar: 'MENINGGAL'
                })
            })

            // 3. Verify room bed released
            expect(prisma.kamar.update).toHaveBeenCalledWith({
                where: { id: 'k1' },
                data: { bed_terisi: { decrement: 1 } }
            })

            // 4. Verify tagihanRanap created automatically
            expect(prisma.tagihanRanap.create).toHaveBeenCalledWith(expect.objectContaining({
                data: expect.objectContaining({
                    id_admisi: 'adm-1',
                    biaya_kamar: 900000, // 3 days * 300,000
                    total_tagihan: 900000,
                    net_tagihan: 900000,
                    status: 'BELUM_DIBAYAR'
                })
            }))
        })

        it('should block deceased creation if already registered', async () => {
            vi.mocked(prisma.pasienMeninggal.findUnique).mockResolvedValue({ id_pasien: 'p1' } as any)

            const res = await createMeninggal({
                id_pasien: 'p1',
                tgl_meninggal: new Date().toISOString(),
                penyebab_kematian: 'Sakit Tua',
                dokter_pemeriksa: 'dr. H'
            })

            expect(res.success).toBe(false)
            expect(res.error).toContain('sudah terdaftar')
        })
    })

    describe('4. Triase UGD & Vitals Validation', () => {
        it('should fetch list of triage records', async () => {
            const mockList = [{ id: 't1', id_pasien: 'p1', triage_level: 'MERAH' }]
            vi.mocked(prisma.triageUgd.findMany).mockResolvedValue(mockList as any)

            const res = await getTriageList()
            expect(res.data).toEqual(mockList)
            expect(res.error).toBeNull()
            expect(prisma.triageUgd.findMany).toHaveBeenCalled()
        })

        it('should create triage record with properly formatted vitals and credentials', async () => {
            const triageData = {
                id_pasien: 'p1',
                triage_level: 'KUNING',
                keluhan_utama: 'Nyeri dada menjalar ke lengan kiri',
                tensi_darah: '140/90',
                suhu_tubuh: 36.8,
                nadi_rate: 98,
                respirasi_rate: 24,
                saturasi_oksigen: 96,
                kesadaran: 'COMPOS_MENTIS',
                skrining_kriteria: '{"nyeri_dada":true}'
            }

            const res = await createTriage(triageData)
            expect(res.success).toBe(true)
            expect(res.error).toBeNull()
            expect(prisma.triageUgd.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    id_pasien: 'p1',
                    triage_level: 'KUNING',
                    keluhan_utama: 'Nyeri dada menjalar ke lengan kiri',
                    tensi_darah: '140/90',
                    suhu_tubuh: 36.8,
                    nadi_rate: 98,
                    respirasi_rate: 24,
                    saturasi_oksigen: 96,
                    kesadaran: 'COMPOS_MENTIS',
                    petugas_nama: 'Administrator'
                })
            })
        })

        it('should return error if main required fields are missing in triage', async () => {
            const res = await createTriage({
                id_pasien: '',
                triage_level: '',
                keluhan_utama: ''
            })
            expect(res.success).toBe(false)
            expect(res.error).toContain('wajib diisi')
        })
    })
})
