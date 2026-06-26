import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
    getKamarList,
    createKamar,
    getPasienActiveRanap,
    getPasienRanapHistory,
    createAdmisiRanap,
    createTindakanRanap,
    createDepositRanap,
    getSimulasiBiaya,
    checkoutPasienRanap,
    bayarTagihanRanap
} from '../actions/ranap'
import prisma from '../lib/prisma'
import { getServerSession } from 'next-auth'

// Mock prisma
vi.mock('../lib/prisma', () => ({
    default: {
        kamar: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn()
        },
        admisiRanap: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            findFirst: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            count: vi.fn()
        },
        tindakanRanap: {
            create: vi.fn()
        },
        depositRanap: {
            create: vi.fn()
        },
        tagihanRanap: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            upsert: vi.fn()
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

describe('Rawat Inap (Inpatient & Inpatient Billing) Server Actions Tests', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        // Default authenticated user (ADMIN role)
        vi.mocked(getServerSession).mockResolvedValue({
            user: { id: 'admin-id', username: 'admin', role: 'ADMIN', name: 'Administrator' }
        })
    })

    describe('1. Kamar / Bed Management', () => {
        it('should fetch list of rooms for authorized users', async () => {
            const mockList = [{ id: 'k1', nama_kamar: 'Melati 101', kelas: 'KELAS_1' }]
            vi.mocked(prisma.kamar.findMany).mockResolvedValue(mockList as any)

            const res = await getKamarList()
            expect(res.data).toEqual(mockList)
            expect(res.error).toBeNull()
            expect(prisma.kamar.findMany).toHaveBeenCalled()
        })

        it('should allow admin to create a new room', async () => {
            const data = {
                nama_kamar: 'VIP Flamboyan A',
                kelas: 'VIP',
                tarif_per_hari: 1000000,
                total_bed: 2
            }
            vi.mocked(prisma.kamar.create).mockResolvedValue({ id: 'k-vip', ...data, bed_terisi: 0 } as any)

            const res = await createKamar(data)
            expect(res.data).toBeDefined()
            expect(res.error).toBeNull()
            expect(prisma.kamar.create).toHaveBeenCalled()
        })

        it('should block non-admins from creating rooms', async () => {
            vi.mocked(getServerSession).mockResolvedValue({
                user: { id: 'u1', username: 'user1', role: 'DOKTER', name: 'Dokter' }
            })

            const res = await createKamar({
                nama_kamar: 'VIP Flamboyan A',
                kelas: 'VIP',
                tarif_per_hari: 1000000,
                total_bed: 2
            })
            expect(res.data).toBeNull()
            expect(res.error).toContain('Akses ditolak')
        })
    })

    describe('2. Inpatient Admissions (Check-In)', () => {
        it('should block check-in if patient is already hospitalized', async () => {
            vi.mocked(prisma.admisiRanap.findFirst).mockResolvedValue({ id: 'adm-active' } as any)

            const res = await createAdmisiRanap({
                id_pasien: 'pas-1',
                id_kamar: 'kamar-1',
                id_dokter_dpjp: 'doc-1'
            })
            expect(res.data).toBeNull()
            expect(res.error).toContain('sedang dalam status perawatan')
        })

        it('should block check-in if room is already full', async () => {
            vi.mocked(prisma.admisiRanap.findFirst).mockResolvedValue(null)
            vi.mocked(prisma.kamar.findUnique).mockResolvedValue({ id: 'k1', total_bed: 2, bed_terisi: 2 } as any)

            const res = await createAdmisiRanap({
                id_pasien: 'pas-1',
                id_kamar: 'k1',
                id_dokter_dpjp: 'doc-1'
            })
            expect(res.data).toBeNull()
            expect(res.error).toContain('Kamar sudah penuh')
        })

        it('should admit patient, increment bed occupancy, and generate admission code in a transaction', async () => {
            vi.mocked(prisma.admisiRanap.findFirst).mockResolvedValue(null)
            vi.mocked(prisma.kamar.findUnique).mockResolvedValue({ id: 'k1', total_bed: 4, bed_terisi: 1 } as any)
            vi.mocked(prisma.admisiRanap.count).mockResolvedValue(0)
            vi.mocked(prisma.admisiRanap.create).mockResolvedValue({ id: 'adm-new', no_admisi: 'ADM-RANAP-2026-0001' } as any)

            const res = await createAdmisiRanap({
                id_pasien: 'pas-1',
                id_kamar: 'k1',
                id_dokter_dpjp: 'doc-1'
            })

            expect(res.data).toBeDefined()
            expect(res.error).toBeNull()
            expect(prisma.admisiRanap.create).toHaveBeenCalled()
            expect(prisma.kamar.update).toHaveBeenCalledWith({
                where: { id: 'k1' },
                data: { bed_terisi: { increment: 1 } }
            })
        })
    })

    describe('3. Clinical Actions & Deposits', () => {
        it('should save clinical actions successfully', async () => {
            const data = {
                id_admisi: 'adm-1',
                nama_tindakan: 'Visite Dokter',
                biaya: 150000,
                petugas_nama: 'dr. Budi'
            }
            vi.mocked(prisma.tindakanRanap.create).mockResolvedValue({ id: 't1', ...data } as any)

            const res = await createTindakanRanap(data)
            expect(res.data).toBeDefined()
            expect(res.error).toBeNull()
            expect(prisma.tindakanRanap.create).toHaveBeenCalled()
        })

        it('should record patient deposit successfully', async () => {
            const data = {
                id_admisi: 'adm-1',
                jumlah: 500000,
                petugas_nama: 'Staf Kasir'
            }
            vi.mocked(prisma.depositRanap.create).mockResolvedValue({ id: 'dep-1', ...data } as any)

            const res = await createDepositRanap(data)
            expect(res.data).toBeDefined()
            expect(res.error).toBeNull()
            expect(prisma.depositRanap.create).toHaveBeenCalled()
        })
    })

    describe('4. Inpatient Cost Billing Math', () => {
        it('should compute simulasi biaya correctly based on room rates, days, actions, and deposits', async () => {
            const checkinDate = new Date()
            checkinDate.setDate(checkinDate.getDate() - 4) // 4 days ago
            checkinDate.setMinutes(checkinDate.getMinutes() + 10) // add 10 minutes to make the difference slightly less than 4 days

            const mockAdmisi = {
                id: 'adm-1',
                tgl_masuk: checkinDate,
                tgl_keluar: null,
                kamar: { tarif_per_hari: 500000 },
                tindakans: [
                    { biaya: 150000 },
                    { biaya: 200000 }
                ],
                deposits: [
                    { jumlah: 1000000 }
                ]
            }

            vi.mocked(prisma.admisiRanap.findUnique).mockResolvedValue(mockAdmisi as any)

            const res = await getSimulasiBiaya('adm-1')
            expect(res.error).toBeNull()
            expect(res.data?.hari_rawat).toBe(4)
            expect(res.data?.biaya_kamar).toBe(2000000) // 4 days * 500k = 2M
            expect(res.data?.biaya_tindakan).toBe(350000) // 150k + 200k = 350k
            expect(res.data?.total_deposit).toBe(1000000)
        })
    })

    describe('5. Checkout Inpatient & Cashier payment', () => {
        it('should finalize stay, create tagihan, and release bed in transaction', async () => {
            const checkinDate = new Date()
            checkinDate.setDate(checkinDate.getDate() - 3) // 3 days ago
            checkinDate.setMinutes(checkinDate.getMinutes() + 10) // add 10 minutes to make the difference slightly less than 3 days

            const mockAdmisi = {
                id: 'adm-1',
                id_kamar: 'k1',
                tgl_masuk: checkinDate,
                tgl_keluar: null,
                status: 'RAWAT',
                kamar: { id: 'k1', tarif_per_hari: 500000 },
                tindakans: [{ biaya: 100000 }],
                deposits: [{ jumlah: 500000 }]
            }

            vi.mocked(prisma.admisiRanap.findUnique).mockResolvedValue(mockAdmisi as any)
            vi.mocked(prisma.admisiRanap.update).mockResolvedValue({ ...mockAdmisi, status: 'DISCHARGE' } as any)
            vi.mocked(prisma.tagihanRanap.create).mockResolvedValue({ id: 'tag-1' } as any)

            const res = await checkoutPasienRanap('adm-1', { biaya_obat: 200000 })
            expect(res.error).toBeNull()
            expect(res.data).toBeDefined()
            
            // Total tagihan: room (3 * 500k = 1.5M) + actions (100k) + obat (200k) = 1.8M
            // Deposit: 500k
            // Net: 1.3M
            expect(prisma.tagihanRanap.create).toHaveBeenCalledWith(expect.objectContaining({
                data: expect.objectContaining({
                    biaya_kamar: 1500000,
                    biaya_tindakan: 100000,
                    biaya_obat: 200000,
                    total_deposit: 500000,
                    total_tagihan: 1800000,
                    net_tagihan: 1300000,
                    status: 'BELUM_DIBAYAR'
                })
            }))

            expect(prisma.kamar.update).toHaveBeenCalledWith({
                where: { id: 'k1' },
                data: { bed_terisi: { decrement: 1 } }
            })
        })

        it('should settle the tagihan in the cashier if payment matches or exceeds net', async () => {
            const mockTagihan = {
                id: 'tag-1',
                net_tagihan: 1300000,
                status: 'BELUM_DIBAYAR'
            }

            vi.mocked(prisma.tagihanRanap.findUnique).mockResolvedValue(mockTagihan as any)
            vi.mocked(prisma.tagihanRanap.update).mockResolvedValue({ ...mockTagihan, status: 'LUNAS' } as any)

            const res = await bayarTagihanRanap('tag-1', 1500000, 'Kasir Budi')
            expect(res.error).toBeNull()
            expect(res.data?.status).toBe('LUNAS')
            expect(prisma.tagihanRanap.update).toHaveBeenCalledWith({
                where: { id: 'tag-1' },
                data: expect.objectContaining({
                    status: 'LUNAS',
                    petugas_kasir: 'Kasir Budi'
                })
            })
        })

        it('should block payment if cash input is insufficient', async () => {
            const mockTagihan = {
                id: 'tag-1',
                net_tagihan: 1300000,
                status: 'BELUM_DIBAYAR'
            }

            vi.mocked(prisma.tagihanRanap.findUnique).mockResolvedValue(mockTagihan as any)

            const res = await bayarTagihanRanap('tag-1', 1000000, 'Kasir Budi')
            expect(res.data).toBeNull()
            expect(res.error).toContain('Uang bayar kurang')
        })
    })
})
