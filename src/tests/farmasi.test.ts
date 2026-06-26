import { describe, it, expect, vi, beforeEach } from 'vitest'
import { getResepPending } from '../actions/farmasi'
import { lunasiTagihan } from '../actions/kasir'
import prisma from '../lib/prisma'

vi.mock('../lib/prisma', () => ({
  default: {
    rekamMedis: {
      findMany: vi.fn(),
    },
    tagihan: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    obat: {
      update: vi.fn(),
    },
    logInventori: {
      create: vi.fn(),
    },
    $transaction: vi.fn((callback) => callback(prisma)),
  },
}))

vi.mock('next-auth', () => ({
  getServerSession: vi.fn().mockResolvedValue({
    user: { id: 'admin1', username: 'admin', role: 'ADMIN', name: 'Administrator' }
  }),
}))

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}))

describe('Pharmacy and Billing Actions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should fetch pending prescriptions with racikan items', async () => {
    const mockResep = [
      {
        id: 'rm1',
        createdAt: new Date(),
        pasien: { nama: 'John Doe', no_rekam_medis: 'RM001' },
        dokter: { nama: 'Dr. Smith' },
        tagihan: { id: 'tag1' },
        resepItems: [
          {
            id: 'item1',
            is_racikan: true,
            nama_racikan: 'Kapsul Racikan Demam',
            jumlah: 10,
            aturan_pakai: '3x1',
            obat: null,
            racikanItems: [
              {
                obat: { nama_obat: 'Paracetamol', harga: 5000, no_batch: 'BCH1', tgl_kadaluarsa: new Date() },
                jumlah: 2,
              }
            ]
          }
        ]
      }
    ]

    ;(prisma.rekamMedis.findMany as any).mockResolvedValue(mockResep)

    const result = await getResepPending()

    expect(result.data).toEqual(mockResep)
    expect(result.error).toBeNull()
    expect(prisma.rekamMedis.findMany).toHaveBeenCalled()
  })

  it('should process compounding payment and decrement stocks correctly in kasir.lunasiTagihan', async () => {
    const mockTagihan = {
      id: 'tag1',
      status: 'BELUM_DIBAYAR',
      biaya_periksa: 50000,
      biaya_obat: 100000,
      total_biaya: 150000,
      rekamMedis: {
        id: 'rm1',
        resepItems: [
          {
            id: 'item1',
            is_racikan: true,
            nama_racikan: 'Kapsul Racikan Demam',
            jumlah: 10, // 10 packets
            aturan_pakai: '3x1',
            racikanItems: [
              { id_obat: 'obat1', jumlah: 2 }, // 2 tablets per packet -> 20 total
              { id_obat: 'obat2', jumlah: 1 }, // 1 tablet per packet -> 10 total
            ]
          }
        ]
      }
    }

    ;(prisma.tagihan.findUnique as any).mockResolvedValue(mockTagihan)
    ;(prisma.obat.update as any).mockResolvedValue({ id: 'obat1' })
    ;(prisma.logInventori.create as any).mockResolvedValue({ id: 'log1' })
    ;(prisma.tagihan.update as any).mockResolvedValue({ id: 'tag1', status: 'LUNAS' })

    const result = await lunasiTagihan('tag1')

    expect(result.success).toBe(true)
    expect(result.error).toBeNull()

    // Verify stock decrement for obat1: 10 packets * 2 per packet = 20 total
    expect(prisma.obat.update).toHaveBeenCalledWith({
      where: { id: 'obat1' },
      data: {
        stok: {
          decrement: 20
        }
      }
    })

    // Verify stock decrement for obat2: 10 packets * 1 per packet = 10 total
    expect(prisma.obat.update).toHaveBeenCalledWith({
      where: { id: 'obat2' },
      data: {
        stok: {
          decrement: 10
        }
      }
    })

    // Verify inventory log for obat1
    expect(prisma.logInventori.create).toHaveBeenCalledWith({
      data: {
        id_obat: 'obat1',
        perubahan: -20,
        keterangan: 'Resep Racikan RM: rm1'
      }
    })

    // Verify inventory log for obat2
    expect(prisma.logInventori.create).toHaveBeenCalledWith({
      data: {
        id_obat: 'obat2',
        perubahan: -10,
        keterangan: 'Resep Racikan RM: rm1'
      }
    })

    // Verify tagihan updated to LUNAS
    expect(prisma.tagihan.update).toHaveBeenCalledWith({
      where: { id: 'tag1' },
      data: { status: 'LUNAS' }
    })
  })
})
