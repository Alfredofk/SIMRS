import { describe, it, expect, vi, beforeEach } from 'vitest'
import { getIcd9List } from '../actions/icd9'
import { createRekamMedis } from '../actions/rekam-medis'
import prisma from '../lib/prisma'

vi.mock('../lib/prisma', () => ({
  default: {
    icd9: {
      findMany: vi.fn(),
    },
    rekamMedis: {
      create: vi.fn(),
    },
    obat: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    tagihan: {
      create: vi.fn(),
    },
    antrean: {
      update: vi.fn(),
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

describe('ICD-9-CM Prosedur Medis Actions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should return initial 10 ICD-9 codes when search query is empty', async () => {
    const mockList = [
      { id: '1', kode: '89.07', deskripsi: 'Konsultasi' },
      { id: '2', kode: '86.59', deskripsi: 'Penjahitan' }
    ]
    ;(prisma.icd9.findMany as any).mockResolvedValue(mockList)

    const result = await getIcd9List('')

    expect(result.data).toEqual(mockList)
    expect(result.error).toBeNull()
    expect(prisma.icd9.findMany).toHaveBeenCalledWith({
      take: 10,
      orderBy: { kode: 'asc' }
    })
  })

  it('should search ICD-9 codes matching query', async () => {
    const mockList = [
      { id: '2', kode: '86.59', deskripsi: 'Penjahitan Luka' }
    ]
    ;(prisma.icd9.findMany as any).mockResolvedValue(mockList)

    const result = await getIcd9List('Penjahitan')

    expect(result.data).toEqual(mockList)
    expect(result.error).toBeNull()
    expect(prisma.icd9.findMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { kode: { contains: 'Penjahitan', mode: 'insensitive' } },
          { deskripsi: { contains: 'Penjahitan', mode: 'insensitive' } }
        ]
      },
      take: 10,
      orderBy: { kode: 'asc' }
    })
  })

  it('should create rekam medis with kode_icd9 correctly in createRekamMedis', async () => {
    const mockData = {
      id_antrean: 'ant1',
      id_pasien: 'pas1',
      id_dokter: 'dok1',
      keluhan: 'Luka robek di kaki',
      diagnosa: 'Luka robek',
      tindakan: 'Penjahitan luka robek',
      kode_icd10: 'L23',
      kode_icd9: '86.59',
      resepItems: []
    }

    const mockRekamMedis = { id: 'rm1', ...mockData }
    ;(prisma.rekamMedis.create as any).mockResolvedValue(mockRekamMedis)

    const result = await createRekamMedis(mockData)

    expect(result.success).toBe(true)
    expect(result.error).toBeNull()
    expect(prisma.rekamMedis.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        id_antrean: 'ant1',
        kode_icd10: 'L23',
        kode_icd9: '86.59',
        tindakan: 'Penjahitan luka robek'
      })
    })
  })
})
