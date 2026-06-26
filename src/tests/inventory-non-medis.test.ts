import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
    getBarangNonMedisList,
    createBarangNonMedis,
    updateBarangNonMedis,
    createPermintaan,
    approvePermintaan,
    completePengadaan,
    createOpname,
    getLogBarangNonMedisList
} from '../actions/inventory-non-medis'
import prisma from '../lib/prisma'
import { getServerSession } from 'next-auth'

vi.mock('../lib/prisma', () => ({
    default: {
        barangNonMedis: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn()
        },
        permintaanBarang: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn()
        },
        permintaanBarangItem: {
            update: vi.fn()
        },
        pengadaanBarang: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn()
        },
        opnameBarangNonMedis: {
            create: vi.fn()
        },
        opnameBarangNonMedisItem: {
            create: vi.fn()
        },
        logBarangNonMedis: {
            create: vi.fn(),
            findMany: vi.fn()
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

describe('Inventory Barang Non-Medis Server Actions', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        // Default session mock to Admin
        vi.mocked(getServerSession).mockResolvedValue({
            user: { id: 'admin1', username: 'admin', role: 'ADMIN', name: 'Administrator' }
        })
    })

    describe('getBarangNonMedisList', () => {
        it('should return all non-medical items when filters are empty', async () => {
            const mockList = [
                { id: '1', kode_barang: 'NMD-01', nama_barang: 'Kertas HVS', kategori: 'ATK', stok: 10, stok_minimal: 2, satuan: 'Rim' }
            ]
            vi.mocked(prisma.barangNonMedis.findMany).mockResolvedValue(mockList as any)

            const result = await getBarangNonMedisList()

            expect(result.data).toEqual(mockList)
            expect(result.error).toBeNull()
            expect(prisma.barangNonMedis.findMany).toHaveBeenCalled()
        })
    })

    describe('createBarangNonMedis', () => {
        it('should create new item and log stock if role is ADMIN', async () => {
            const newItemData = {
                kode_barang: 'NMD-01',
                nama_barang: 'Kertas HVS',
                kategori: 'ATK',
                stok: 10,
                stok_minimal: 2,
                satuan: 'Rim'
            }

            vi.mocked(prisma.barangNonMedis.findUnique).mockResolvedValue(null)
            vi.mocked(prisma.barangNonMedis.create).mockResolvedValue({ id: 'new-id-1', ...newItemData, createdAt: new Date(), updatedAt: new Date() })

            const result = await createBarangNonMedis(newItemData)

            expect(result.error).toBeNull()
            expect(prisma.barangNonMedis.create).toHaveBeenCalledWith({
                data: {
                    kode_barang: 'NMD-01',
                    nama_barang: 'Kertas HVS',
                    kategori: 'ATK',
                    stok: 10,
                    stok_minimal: 2,
                    satuan: 'Rim'
                }
            })
            // Verify mutasi log created for initial stock
            expect(prisma.logBarangNonMedis.create).toHaveBeenCalledWith({
                data: {
                    id_barang: 'new-id-1',
                    perubahan: 10,
                    keterangan: 'Stok awal saat pendaftaran barang'
                }
            })
        })

        it('should block item creation if user is not ADMIN', async () => {
            vi.mocked(getServerSession).mockResolvedValue({
                user: { id: 'staff1', username: 'staff', role: 'PENDAFTARAN', name: 'Staff' }
            })

            const result = await createBarangNonMedis({
                kode_barang: 'NMD-01',
                nama_barang: 'Kertas',
                kategori: 'ATK',
                stok: 5,
                stok_minimal: 1,
                satuan: 'Pcs'
            })

            expect(result.data).toBeNull()
            expect(result.error).toContain('Akses ditolak')
        })
    })

    describe('createPermintaan', () => {
        it('should create a pending permintaan barang successfully', async () => {
            const reqData = {
                unit_peminta: 'Keuangan',
                peminta_nama: 'Budi',
                catatan: 'Butuh ATK',
                items: [{ id_barang: 'barang-1', jumlah: 5 }]
            }

            vi.mocked(prisma.permintaanBarang.create).mockResolvedValue({
                id: 'req-1',
                nomor_permintaan: 'REQ-123',
                ...reqData,
                status: 'PENDING',
                createdAt: new Date(),
                updatedAt: new Date()
            } as any)

            const result = await createPermintaan(reqData)

            expect(result.data).toBeDefined()
            expect(result.error).toBeNull()
            expect(prisma.permintaanBarang.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        unit_peminta: 'Keuangan',
                        peminta_nama: 'Budi'
                    })
                })
            )
        })
    })

    describe('approvePermintaan', () => {
        it('should deduct stock and write log mutasi for approved items', async () => {
            const mockRequest = {
                id: 'req-1',
                nomor_permintaan: 'REQ-123',
                unit_peminta: 'Keuangan',
                status: 'PENDING',
                items: [
                    {
                        id: 'item-1',
                        id_barang: 'barang-1',
                        jumlah: 5,
                        barang: { id: 'barang-1', nama_barang: 'Pulpen', stok: 10 }
                    }
                ]
            }

            vi.mocked(prisma.permintaanBarang.findUnique).mockResolvedValue(mockRequest as any)
            vi.mocked(prisma.permintaanBarang.update).mockResolvedValue({
                ...mockRequest,
                status: 'DISETUJUI'
            } as any)

            const result = await approvePermintaan('req-1', [
                { id_item: 'item-1', jumlah_disetujui: 5 }
            ])

            expect(result.error).toBeNull()
            expect(prisma.barangNonMedis.update).toHaveBeenCalledWith({
                where: { id: 'barang-1' },
                data: { stok: { decrement: 5 } }
            })
            expect(prisma.logBarangNonMedis.create).toHaveBeenCalledWith({
                data: {
                    id_barang: 'barang-1',
                    perubahan: -5,
                    keterangan: 'Disetujui untuk Keuangan (REQ-123)'
                }
            })
            expect(prisma.permintaanBarang.update).toHaveBeenCalledWith({
                where: { id: 'req-1' },
                data: { status: 'DISETUJUI' },
                include: expect.any(Object)
            })
        })

        it('should fail approval if requested quantity exceeds current stock', async () => {
            const mockRequest = {
                id: 'req-1',
                nomor_permintaan: 'REQ-123',
                unit_peminta: 'Keuangan',
                status: 'PENDING',
                items: [
                    {
                        id: 'item-1',
                        id_barang: 'barang-1',
                        jumlah: 15,
                        barang: { id: 'barang-1', nama_barang: 'Pulpen', stok: 10 } // Only 10 available
                    }
                ]
            }

            vi.mocked(prisma.permintaanBarang.findUnique).mockResolvedValue(mockRequest as any)

            const result = await approvePermintaan('req-1', [
                { id_item: 'item-1', jumlah_disetujui: 15 } // 15 approved (fails)
            ])

            expect(result.data).toBeNull()
            expect(result.error).toContain('tidak mencukupi')
        })
    })

    describe('completePengadaan', () => {
        it('should increment stock and change status to SELESAI', async () => {
            const mockPO = {
                id: 'po-1',
                nomor_pengadaan: 'PO-123',
                status: 'DRAFT',
                items: [
                    { id: 'po-item-1', id_barang: 'barang-1', jumlah: 20 }
                ]
            }

            vi.mocked(prisma.pengadaanBarang.findUnique).mockResolvedValue(mockPO as any)
            vi.mocked(prisma.pengadaanBarang.update).mockResolvedValue({
                ...mockPO,
                status: 'SELESAI'
            } as any)

            const result = await completePengadaan('po-1')

            expect(result.error).toBeNull()
            expect(prisma.barangNonMedis.update).toHaveBeenCalledWith({
                where: { id: 'barang-1' },
                data: { stok: { increment: 20 } }
            })
            expect(prisma.logBarangNonMedis.create).toHaveBeenCalledWith({
                data: {
                    id_barang: 'barang-1',
                    perubahan: 20,
                    keterangan: 'Penerimaan Barang PO (PO-123)'
                }
            })
            expect(prisma.pengadaanBarang.update).toHaveBeenCalledWith({
                where: { id: 'po-1' },
                data: { status: 'SELESAI' },
                include: expect.any(Object)
            })
        })
    })

    describe('createOpname', () => {
        it('should adjust stocks and log differences correctly', async () => {
            const mockBarang = {
                id: 'barang-1',
                nama_barang: 'Sprei',
                stok: 10 // system stock
            }

            vi.mocked(prisma.barangNonMedis.findUnique).mockResolvedValue(mockBarang as any)
            vi.mocked(prisma.opnameBarangNonMedis.create).mockResolvedValue({ id: 'opn-1' } as any)

            const result = await createOpname({
                petugas_nama: 'Edi',
                catatan: 'Opname rutin',
                items: [
                    { id_barang: 'barang-1', stok_fisik: 8, keterangan: 'Hilang 2' } // difference: -2
                ]
            })

            expect(result.error).toBeNull()
            expect(prisma.opnameBarangNonMedisItem.create).toHaveBeenCalledWith({
                data: {
                    id_opname: 'opn-1',
                    id_barang: 'barang-1',
                    stok_sistem: 10,
                    stok_fisik: 8,
                    selisih: -2,
                    keterangan: 'Hilang 2'
                }
            })
            expect(prisma.barangNonMedis.update).toHaveBeenCalledWith({
                where: { id: 'barang-1' },
                data: { stok: 8 }
            })
            expect(prisma.logBarangNonMedis.create).toHaveBeenCalledWith({
                data: {
                    id_barang: 'barang-1',
                    perubahan: -2,
                    keterangan: expect.stringContaining('Penyesuaian Stok Opname')
                }
            })
        })
    })
})
