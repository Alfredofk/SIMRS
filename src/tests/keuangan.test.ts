import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
    getTarifList,
    createTarif,
    updateTarif,
    deleteTarif,
    getAkunList,
    createAkun,
    updateAkun,
    getPengeluaranList,
    createPengeluaran,
    getPemasukanLainList,
    createPemasukanLain,
    getJurnalList,
    getBukuBesar,
    getFinancialStatements
} from '../actions/keuangan'
import prisma from '../lib/prisma'
import { getServerSession } from 'next-auth'

// Mock prisma
vi.mock('../lib/prisma', () => ({
    default: {
        tarifLayanan: {
            findMany: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn()
        },
        kamar: {
            findMany: vi.fn(),
            update: vi.fn()
        },
        akunRekening: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn()
        },
        pengeluaranHarian: {
            findMany: vi.fn(),
            create: vi.fn(),
            count: vi.fn()
        },
        pemasukanLain: {
            findMany: vi.fn(),
            create: vi.fn(),
            count: vi.fn()
        },
        jurnalKeuangan: {
            findMany: vi.fn(),
            create: vi.fn(),
            count: vi.fn()
        },
        jurnalItem: {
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

describe('Keuangan & Akuntansi Module Tests', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        // Default authenticated user (ADMIN role)
        vi.mocked(getServerSession).mockResolvedValue({
            user: { id: 'admin-id', username: 'admin', role: 'ADMIN', name: 'Administrator' }
        })
    })

    describe('1. Tarif Pelayanan CRUD actions', () => {
        it('should get all tariffs (standard + rooms) correctly', async () => {
            const mockStandard = [
                { id: 't1', kategori: 'RALAN', nama: 'Konsultasi Spesialis', tarif: 150000 }
            ]
            const mockKamar = [
                { id: 'k1', nama_kamar: 'Melati 1', kelas: 'VIP', tarif_per_hari: 500000, total_bed: 1, bed_terisi: 0 }
            ]

            vi.mocked(prisma.tarifLayanan.findMany).mockResolvedValue(mockStandard as any)
            vi.mocked(prisma.kamar.findMany).mockResolvedValue(mockKamar as any)

            const res = await getTarifList()
            expect(res.error).toBeNull()
            expect(res.data).toHaveLength(2)
            expect(res.data?.[0]).toEqual({
                id: 'k1',
                kategori: 'KAMAR',
                nama: 'Melati 1 (VIP)',
                tarif: 500000,
                rujukan: null,
                satuan: null,
                deskripsi: 'Kapasitas: 1 Bed (Terisi: 0)'
            })
            expect(res.data?.[1]).toEqual(mockStandard[0])
        })

        it('should create new tarif successfully', async () => {
            const newTarif = { kategori: 'RALAN', nama: 'Konsul Umum', tarif: 50000 }
            vi.mocked(prisma.tarifLayanan.create).mockResolvedValue({ id: 't-new', ...newTarif } as any)

            const res = await createTarif(newTarif)
            expect(res.success).toBe(true)
            expect(res.error).toBeNull()
            expect(prisma.tarifLayanan.create).toHaveBeenCalledWith({
                data: {
                    kategori: 'RALAN',
                    nama: 'Konsul Umum',
                    tarif: 50000,
                    rujukan: null,
                    satuan: null,
                    deskripsi: null
                }
            })
        })

        it('should update standard tarif successfully', async () => {
            const dataToUpdate = { kategori: 'RALAN', nama: 'Konsul Umum Updated', tarif: 60000 }
            vi.mocked(prisma.tarifLayanan.update).mockResolvedValue({ id: 't1', ...dataToUpdate } as any)

            const res = await updateTarif('t1', dataToUpdate)
            expect(res.success).toBe(true)
            expect(res.error).toBeNull()
            expect(prisma.tarifLayanan.update).toHaveBeenCalled()
        })

        it('should update room tarif (kategori KAMAR) directly in Kamar table', async () => {
            const roomUpdate = { kategori: 'KAMAR', nama: 'Melati 1 (VIP)', tarif: 650000 }
            vi.mocked(prisma.kamar.update).mockResolvedValue({ id: 'k1', tarif_per_hari: 650000 } as any)

            const res = await updateTarif('k1', roomUpdate)
            expect(res.success).toBe(true)
            expect(res.error).toBeNull()
            expect(prisma.kamar.update).toHaveBeenCalledWith({
                where: { id: 'k1' },
                data: { tarif_per_hari: 650000 }
            })
        })

        it('should delete standard tarif successfully', async () => {
            vi.mocked(prisma.tarifLayanan.delete).mockResolvedValue({ id: 't1' } as any)

            const res = await deleteTarif('t1', 'RALAN')
            expect(res.success).toBe(true)
            expect(res.error).toBeNull()
            expect(prisma.tarifLayanan.delete).toHaveBeenCalledWith({ where: { id: 't1' } })
        })

        it('should block deleting room tarif', async () => {
            const res = await deleteTarif('k1', 'KAMAR')
            expect(res.success).toBe(false)
            expect(res.error).toContain('Kamar tidak boleh dihapus')
        })
    })

    describe('2. Rekening & COA actions', () => {
        it('should get accounts and compute running balances correctly', async () => {
            const mockAccounts = [
                {
                    id: 'acc1',
                    kode: '101',
                    nama: 'Kas Utama',
                    kategori: 'ASET',
                    saldo_awal: 1000000,
                    jurnalItems: [
                        { debit: 500000, kredit: 200000 },
                        { debit: 100000, kredit: 50000 }
                    ]
                },
                {
                    id: 'acc2',
                    kode: '401',
                    nama: 'Pendapatan Ralan',
                    kategori: 'PENDAPATAN',
                    saldo_awal: 0,
                    jurnalItems: [
                        { debit: 0, kredit: 300000 }
                    ]
                }
            ]

            vi.mocked(prisma.akunRekening.findMany).mockResolvedValue(mockAccounts as any)

            const res = await getAkunList()
            expect(res.error).toBeNull()
            expect(res.data).toHaveLength(2)

            // Balance calculations:
            // Kas Utama: 1000000 + (500000 + 100000) - (200000 + 50000) = 1350000
            // Pendapatan Ralan: 0 + 300000 - 0 = 300000
            expect(res.data?.[0].saldo_sekarang).toBe(1350000)
            expect(res.data?.[1].saldo_sekarang).toBe(300000)
        })

        it('should create new account successfully if code is unique', async () => {
            const data = { kode: '102', nama: 'Kas Kasir', kategori: 'ASET', saldo_awal: 0 }
            vi.mocked(prisma.akunRekening.findUnique).mockResolvedValue(null)
            vi.mocked(prisma.akunRekening.create).mockResolvedValue({ id: 'acc2', ...data } as any)

            const res = await createAkun(data)
            expect(res.success).toBe(true)
            expect(res.error).toBeNull()
            expect(prisma.akunRekening.create).toHaveBeenCalledWith({ data })
        })

        it('should fail to create new account if code already exists', async () => {
            const data = { kode: '101', nama: 'Kas Utama Duplicate', kategori: 'ASET', saldo_awal: 0 }
            vi.mocked(prisma.akunRekening.findUnique).mockResolvedValue({ id: 'acc1', kode: '101' } as any)

            const res = await createAkun(data)
            expect(res.success).toBe(false)
            expect(res.error).toBe('Kode rekening sudah digunakan')
        })
    })

    describe('3. Pemasukan & Pengeluaran transaction logs with dual entry', () => {
        it('should log an expense and automatically post a balanced double-entry journal', async () => {
            const data = {
                tanggal: '2026-06-24',
                kategori: 'ATK',
                jumlah: 150000,
                keterangan: 'Beli Kertas A4',
                id_akun_bayar: 'acc-kas', // 101 Kas
                id_akun_beban: 'acc-atk'   // 501 Beban ATK
            }

            vi.mocked(prisma.pengeluaranHarian.count).mockResolvedValue(0)
            vi.mocked(prisma.pengeluaranHarian.create).mockResolvedValue({ id: 'exp1' } as any)
            vi.mocked(prisma.jurnalKeuangan.count).mockResolvedValue(0)
            vi.mocked(prisma.jurnalKeuangan.create).mockResolvedValue({ id: 'jr1' } as any)

            const res = await createPengeluaran(data)
            expect(res.error).toBeNull()
            expect(res.success).toBe(true)

            // Verify PengeluaranHarian is created
            expect(prisma.pengeluaranHarian.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    nomor_transaksi: 'EXP-2026-0001',
                    jumlah: 150000,
                    keterangan: 'Beli Kertas A4',
                    id_akun_bayar: 'acc-kas',
                    id_akun_beban: 'acc-atk'
                })
            })

            // Verify balanced double-entry journal: Debit ATK, Credit Kas
            expect(prisma.jurnalKeuangan.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    nomor_jurnal: 'JR-2026-0001',
                    keterangan: 'Pengeluaran - Beli Kertas A4 (No: EXP-2026-0001)',
                    tipe: 'PENGELUARAN',
                    items: {
                        create: [
                            { id_akun: 'acc-atk', debit: 150000, kredit: 0 },
                            { id_akun: 'acc-kas', debit: 0, kredit: 150000 }
                        ]
                    }
                })
            })
        })

        it('should log other income and automatically post a balanced double-entry journal', async () => {
            const data = {
                tanggal: '2026-06-24',
                sumber: 'Parkir',
                jumlah: 250000,
                keterangan: 'Pendapatan Parkir Harian',
                id_akun_terima: 'acc-kas',      // 101 Kas
                id_akun_pendapatan: 'acc-parkir' // 405 Pendapatan Lain
            }

            vi.mocked(prisma.pemasukanLain.count).mockResolvedValue(0)
            vi.mocked(prisma.pemasukanLain.create).mockResolvedValue({ id: 'rev1' } as any)
            vi.mocked(prisma.jurnalKeuangan.count).mockResolvedValue(0)
            vi.mocked(prisma.jurnalKeuangan.create).mockResolvedValue({ id: 'jr1' } as any)

            const res = await createPemasukanLain(data)
            expect(res.error).toBeNull()
            expect(res.success).toBe(true)

            // Verify balanced double-entry journal: Debit Kas, Credit Pendapatan
            expect(prisma.jurnalKeuangan.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    nomor_jurnal: 'JR-2026-0001',
                    keterangan: 'Pemasukan Lain - Pendapatan Parkir Harian (No: REV-2026-0001)',
                    tipe: 'PEMASUKAN_LAIN',
                    items: {
                        create: [
                            { id_akun: 'acc-kas', debit: 250000, kredit: 0 },
                            { id_akun: 'acc-parkir', debit: 0, kredit: 250000 }
                        ]
                    }
                })
            })
        })
    })

    describe('4. Buku Besar chronologic ledger calculations', () => {
        it('should calculate progressive running balance correctly', async () => {
            const mockAccount = { id: 'acc-kas', kode: '101', nama: 'Kas', kategori: 'ASET', saldo_awal: 1000000 }
            
            // Ledger entries prior to period start: Debit 500k, Credit 200k
            const mockPastItems = [
                { debit: 500000, kredit: 200000 }
            ]

            // Ledger entries inside period
            const mockPeriodItems = [
                {
                    id: 'itm1',
                    debit: 300000,
                    kredit: 0,
                    jurnal: { tanggal: new Date('2026-06-10'), nomor_jurnal: 'JR-001', keterangan: 'Terima Pasien' }
                },
                {
                    id: 'itm2',
                    debit: 0,
                    kredit: 150000,
                    jurnal: { tanggal: new Date('2026-06-15'), nomor_jurnal: 'JR-002', keterangan: 'Beli ATK' }
                }
            ]

            vi.mocked(prisma.akunRekening.findUnique).mockResolvedValue(mockAccount as any)
            vi.mocked(prisma.jurnalItem.findMany)
                .mockResolvedValueOnce(mockPastItems as any) // first call in action
                .mockResolvedValueOnce(mockPeriodItems as any) // second call in action

            const res = await getBukuBesar('acc-kas', '2026-06-01', '2026-06-30')
            expect(res.error).toBeNull()
            expect(res.data?.saldo_awal).toBe(1300000) // 1M + 500k - 200k
            expect(res.data?.mutasi).toHaveLength(2)
            expect(res.data?.mutasi[0].balance).toBe(1600000) // 1.3M + 300k
            expect(res.data?.mutasi[1].balance).toBe(1450000) // 1.6M - 150k
            expect(res.data?.saldo_akhir).toBe(1450000)
        })
    })

    describe('5. Financial Statements Statement Logic (Income Statement, Neraca, Cash Flow)', () => {
        it('should correctly build Laba Rugi, Neraca, and Cash Flow', async () => {
            // Setup accounts:
            // 1. Kas (ASET): starting 1,000,000. In period: debit 300,000 (from revenue), credit 100,000 (to expense)
            // 2. Pendapatan (PENDAPATAN): starting 0. In period: credit 300,000
            // 3. Beban (BEBAN): starting 0. In period: debit 100,000
            const mockAccounts = [
                {
                    id: 'acc-kas',
                    kode: '101',
                    nama: 'Kas',
                    kategori: 'ASET',
                    saldo_awal: 1000000,
                    jurnalItems: [
                        { debit: 300000, kredit: 0, jurnal: { tanggal: new Date('2026-06-10') } },
                        { debit: 0, kredit: 100000, jurnal: { tanggal: new Date('2026-06-15') } }
                    ]
                },
                {
                    id: 'acc-rev',
                    kode: '401',
                    nama: 'Pendapatan',
                    kategori: 'PENDAPATAN',
                    saldo_awal: 0,
                    jurnalItems: [
                        { debit: 0, kredit: 300000, jurnal: { tanggal: new Date('2026-06-10') } }
                    ]
                },
                {
                    id: 'acc-exp',
                    kode: '501',
                    nama: 'Beban',
                    kategori: 'BEBAN',
                    saldo_awal: 0,
                    jurnalItems: [
                        { debit: 100000, kredit: 0, jurnal: { tanggal: new Date('2026-06-15') } }
                    ]
                },
                {
                    id: 'acc-eq',
                    kode: '301',
                    nama: 'Modal Utama',
                    kategori: 'EKUITAS',
                    saldo_awal: 1000000,
                    jurnalItems: []
                }
            ]

            // Cash flow entries search returning cash items
            const mockCashItems = [
                {
                    debit: 300000,
                    kredit: 0,
                    jurnal: {
                        keterangan: 'Terima Kas',
                        items: [
                            { id_akun: 'acc-kas', debit: 300000, kredit: 0, akun: { nama: 'Kas' } },
                            { id_akun: 'acc-rev', debit: 0, kredit: 300000, akun: { nama: 'Pendapatan' } }
                        ]
                    }
                },
                {
                    debit: 0,
                    kredit: 100000,
                    jurnal: {
                        keterangan: 'Bayar Beban',
                        items: [
                            { id_akun: 'acc-kas', debit: 0, kredit: 100000, akun: { nama: 'Kas' } },
                            { id_akun: 'acc-exp', debit: 100000, kredit: 0, akun: { nama: 'Beban' } }
                        ]
                    }
                }
            ]

            vi.mocked(prisma.akunRekening.findMany).mockResolvedValue(mockAccounts as any)
            vi.mocked(prisma.jurnalItem.findMany).mockResolvedValue(mockCashItems as any)

            const res = await getFinancialStatements('2026-06-01', '2026-06-30')
            expect(res.error).toBeNull()

            // 1. Income Statement: Revenue (300k) - Expense (100k) = Net Income (200k)
            expect(res.data?.labaRugi.totalRevenue).toBe(300000)
            expect(res.data?.labaRugi.totalExpense).toBe(100000)
            expect(res.data?.labaRugi.netIncome).toBe(200000)

            // 2. Neraca: Assets (Kas = 1M + 300k - 100k = 1.2M). Liabilities = 0. Equities = 1M (Capital) + Net Income (200k) = 1.2M. Balanced!
            expect(res.data?.neraca.totalAssets).toBe(1200000)
            expect(res.data?.neraca.totalEquity).toBe(1200000) // static equity is 1M, plus net income 200k
            expect(res.data?.neraca.isBalanced).toBe(true)

            // 3. Cash Flow Direct Method: Inflows = 300k, Outflows = 100k, Net = 200k
            expect(res.data?.cashFlow.totalInflows).toBe(300000)
            expect(res.data?.cashFlow.totalOutflows).toBe(100000)
            expect(res.data?.cashFlow.netCashFlow).toBe(200000)
        })
    })
})
