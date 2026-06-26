import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
    getMedisList,
    createMedisItem,
    updateMedisItem,
    createPermintaanMedis,
    approvePermintaanMedis,
    completePengadaanMedis,
    createOpnameMedis,
    getDaruratStokList,
    getRekapMedisStocks
} from '../actions/inventory-medis'
import prisma from '../lib/prisma'
import { getServerSession } from 'next-auth'

vi.mock('../lib/prisma', () => ({
    default: {
        obat: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn()
        },
        logInventori: {
            create: vi.fn(),
            findMany: vi.fn()
        },
        permintaanMedis: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn()
        },
        permintaanMedisItem: {
            update: vi.fn()
        },
        pengadaanMedis: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn()
        },
        opnameMedis: {
            create: vi.fn(),
            findMany: vi.fn()
        },
        opnameMedisItem: {
            create: vi.fn()
        },
        $transaction: vi.fn((callback) => callback(prisma))
    }
}))

vi.mock('next-auth', () => ({
    getServerSession: vi.fn()
}))

vi.mock('next/cache', () => ({
    revalidatePath: vi.fn()
}))

describe('Inventory Medis & Alkes Server Actions', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        // Default session mock to ADMIN
        vi.mocked(getServerSession).mockResolvedValue({
            user: { id: 'admin1', username: 'admin', role: 'ADMIN', name: 'Administrator' }
        })
    })

    describe('getMedisList', () => {
        it('should return all medis items when filters are empty', async () => {
            const mockList = [
                { id: '1', kode_obat: 'OBT-01', nama_obat: 'Paracetamol', harga: 5000, stok: 100, jenis: 'OBAT' }
            ]
            vi.mocked(prisma.obat.findMany).mockResolvedValue(mockList as any)

            const result = await getMedisList()

            expect(result.data).toEqual(mockList)
            expect(result.error).toBeNull()
            expect(prisma.obat.findMany).toHaveBeenCalled()
        })
    })

    describe('createMedisItem', () => {
        it('should create new item and log stock if role is ADMIN or FARMASI', async () => {
            const newItemData = {
                kode_obat: 'OBT-01',
                nama_obat: 'Paracetamol',
                harga: 5000,
                stok: 100,
                stok_minimal: 10,
                jenis: 'OBAT',
                no_batch: 'BCH-01',
                tgl_kadaluarsa: '2028-12-31'
            }

            vi.mocked(prisma.obat.findUnique).mockResolvedValue(null)
            vi.mocked(prisma.obat.create).mockResolvedValue({ id: 'med-id-1', ...newItemData, tgl_kadaluarsa: new Date('2028-12-31'), createdAt: new Date(), updatedAt: new Date() })

            const result = await createMedisItem(newItemData)

            expect(result.error).toBeNull()
            expect(prisma.obat.create).toHaveBeenCalledWith({
                data: {
                    kode_obat: 'OBT-01',
                    nama_obat: 'Paracetamol',
                    harga: 5000,
                    stok: 100,
                    stok_minimal: 10,
                    jenis: 'OBAT',
                    no_batch: 'BCH-01',
                    tgl_kadaluarsa: expect.any(Date)
                }
            })
            // Verify logInventori called for initial stock
            expect(prisma.logInventori.create).toHaveBeenCalledWith({
                data: {
                    id_obat: 'med-id-1',
                    perubahan: 100,
                    keterangan: 'Stok awal saat pendaftaran barang',
                    jenis_mutasi: 'MASUK',
                    petugas_nama: 'Administrator'
                }
            })
        })

        it('should block item creation if user has unauthorized role', async () => {
            vi.mocked(getServerSession).mockResolvedValue({
                user: { id: 'staff1', username: 'staff', role: 'PENDAFTARAN', name: 'Staff' }
            })

            const result = await createMedisItem({
                kode_obat: 'OBT-01',
                nama_obat: 'Paracetamol',
                harga: 5000,
                stok: 100,
                stok_minimal: 10,
                jenis: 'OBAT'
            })

            expect(result.data).toBeNull()
            expect(result.error).toContain('Akses ditolak')
        })
    })

    describe('createPermintaanMedis', () => {
        it('should create pending permintaan medis successfully', async () => {
            const reqData = {
                unit_peminta: 'Poli Gigi',
                peminta_nama: 'Suster Rani',
                catatan: 'Butuh spuit',
                items: [{ id_obat: 'obat-1', jumlah: 10 }]
            }

            vi.mocked(prisma.permintaanMedis.create).mockResolvedValue({
                id: 'req-1',
                nomor_permintaan: 'REQ-MED-123',
                ...reqData,
                status: 'PENDING',
                createdAt: new Date(),
                updatedAt: new Date()
            } as any)

            const result = await createPermintaanMedis(reqData)

            expect(result.data).toBeDefined()
            expect(result.error).toBeNull()
            expect(prisma.permintaanMedis.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        unit_peminta: 'Poli Gigi',
                        peminta_nama: 'Suster Rani'
                    })
                })
            )
        })
    })

    describe('approvePermintaanMedis', () => {
        it('should deduct stock and write log mutasi for approved items', async () => {
            const mockRequest = {
                id: 'req-1',
                nomor_permintaan: 'REQ-MED-123',
                unit_peminta: 'Poli Gigi',
                status: 'PENDING',
                items: [
                    {
                        id: 'item-1',
                        id_obat: 'obat-1',
                        jumlah: 10,
                        obat: { id: 'obat-1', nama_obat: 'Spuit', stok: 50 }
                    }
                ]
            }

            vi.mocked(prisma.permintaanMedis.findUnique).mockResolvedValue(mockRequest as any)
            vi.mocked(prisma.permintaanMedis.update).mockResolvedValue({
                ...mockRequest,
                status: 'DISETUJUI'
            } as any)

            const result = await approvePermintaanMedis('req-1', [
                { id_item: 'item-1', jumlah_disetujui: 10 }
            ])

            expect(result.error).toBeNull()
            expect(prisma.obat.update).toHaveBeenCalledWith({
                where: { id: 'obat-1' },
                data: { stok: { decrement: 10 } }
            })
            expect(prisma.logInventori.create).toHaveBeenCalledWith({
                data: {
                    id_obat: 'obat-1',
                    perubahan: -10,
                    keterangan: 'Disetujui untuk Poli Gigi (REQ-MED-123)',
                    jenis_mutasi: 'PERMINTAAN_RUANGAN',
                    petugas_nama: 'Administrator'
                }
            })
            expect(prisma.permintaanMedis.update).toHaveBeenCalledWith({
                where: { id: 'req-1' },
                data: { status: 'DISETUJUI' },
                include: expect.any(Object)
            })
        })

        it('should fail approval if requested quantity exceeds current stock', async () => {
            const mockRequest = {
                id: 'req-1',
                nomor_permintaan: 'REQ-MED-123',
                unit_peminta: 'Poli Gigi',
                status: 'PENDING',
                items: [
                    {
                        id: 'item-1',
                        id_obat: 'obat-1',
                        jumlah: 100,
                        obat: { id: 'obat-1', nama_obat: 'Spuit', stok: 50 }
                    }
                ]
            }

            vi.mocked(prisma.permintaanMedis.findUnique).mockResolvedValue(mockRequest as any)

            const result = await approvePermintaanMedis('req-1', [
                { id_item: 'item-1', jumlah_disetujui: 100 }
            ])

            expect(result.data).toBeNull()
            expect(result.error).toContain('tidak mencukupi')
        })
    })

    describe('completePengadaanMedis', () => {
        it('should increment stock and resolve status to SELESAI', async () => {
            const mockPO = {
                id: 'po-1',
                nomor_pengadaan: 'PO-MED-123',
                status: 'DRAFT',
                items: [
                    { id: 'po-item-1', id_obat: 'obat-1', jumlah: 50 }
                ]
            }

            vi.mocked(prisma.pengadaanMedis.findUnique).mockResolvedValue(mockPO as any)
            vi.mocked(prisma.pengadaanMedis.update).mockResolvedValue({
                ...mockPO,
                status: 'SELESAI'
            } as any)

            const result = await completePengadaanMedis('po-1')

            expect(result.error).toBeNull()
            expect(prisma.obat.update).toHaveBeenCalledWith({
                where: { id: 'obat-1' },
                data: { stok: { increment: 50 } }
            })
            expect(prisma.logInventori.create).toHaveBeenCalledWith({
                data: {
                    id_obat: 'obat-1',
                    perubahan: 50,
                    keterangan: 'Penerimaan Barang PO (PO-MED-123)',
                    jenis_mutasi: 'PENGADAAN',
                    petugas_nama: 'Administrator'
                }
            })
            expect(prisma.pengadaanMedis.update).toHaveBeenCalledWith({
                where: { id: 'po-1' },
                data: { status: 'SELESAI' },
                include: expect.any(Object)
            })
        })
    })

    describe('createOpnameMedis', () => {
        it('should reconcile physical stock and adjust differences correctly', async () => {
            const mockObat = {
                id: 'obat-1',
                nama_obat: 'Paracetamol',
                stok: 100
            }

            vi.mocked(prisma.obat.findUnique).mockResolvedValue(mockObat as any)
            vi.mocked(prisma.opnameMedis.create).mockResolvedValue({ id: 'opn-1' } as any)

            const result = await createOpnameMedis({
                petugas_nama: 'Apoteker Dina',
                catatan: 'Opname bulanan',
                items: [
                    { id_obat: 'obat-1', stok_fisik: 98, keterangan: 'Selisih -2' }
                ]
            })

            expect(result.error).toBeNull()
            expect(prisma.opnameMedisItem.create).toHaveBeenCalledWith({
                data: {
                    id_opname: 'opn-1',
                    id_obat: 'obat-1',
                    stok_sistem: 100,
                    stok_fisik: 98,
                    selisih: -2,
                    keterangan: 'Selisih -2'
                }
            })
            expect(prisma.obat.update).toHaveBeenCalledWith({
                where: { id: 'obat-1' },
                data: { stok: 98 }
            })
            expect(prisma.logInventori.create).toHaveBeenCalledWith({
                data: {
                    id_obat: 'obat-1',
                    perubahan: -2,
                    keterangan: expect.stringContaining('Penyesuaian Stok Opname'),
                    jenis_mutasi: 'OPNAME',
                    petugas_nama: 'Apoteker Dina'
                }
            })
        })
    })

    describe('getDaruratStokList', () => {
        it('should fetch low stock and expiring items correctly', async () => {
            const mockLowStock = { id: '1', kode_obat: 'OBT-01', nama_obat: 'Obat A', stok: 2, stok_minimal: 10, tgl_kadaluarsa: null }
            const mockExpiring = { id: '2', kode_obat: 'OBT-02', nama_obat: 'Obat B', stok: 50, stok_minimal: 10, tgl_kadaluarsa: new Date() }

            vi.mocked(prisma.obat.findMany).mockResolvedValue([mockLowStock, mockExpiring] as any)

            const result = await getDaruratStokList()

            expect(result.error).toBeNull()
            expect(result.data?.menipis).toEqual([mockLowStock])
            expect(result.data?.hampirExpired).toEqual([mockExpiring])
        })
    })
})
