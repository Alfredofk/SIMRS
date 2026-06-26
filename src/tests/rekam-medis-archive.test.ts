import { describe, it, expect, vi, beforeEach } from 'vitest'
import { getAllRekamMedisArchive } from '../actions/rekam-medis'
import prisma from '../lib/prisma'

vi.mock('../lib/prisma', () => ({
  default: {
    rekamMedis: {
      findMany: vi.fn(),
    },
  },
}))

vi.mock('next-auth', () => ({
  getServerSession: vi.fn().mockResolvedValue({
    user: { id: 'dokter1', username: 'dokter_john', role: 'DOKTER', name: 'Dr. John Doe' }
  }),
}))

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}))

describe('EMR Archive Actions - getAllRekamMedisArchive', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should return all EMR records when filters are empty', async () => {
    const mockRecords = [
      {
        id: 'rm1',
        id_pasien: 'p1',
        id_antrean: 'a1',
        id_dokter: 'd1',
        keluhan: 'Batuk pilek',
        diagnosa: 'ISPA',
        pasien: { nama: 'Rian Hidayat', no_rekam_medis: '000001', nik: '1234567890123456' },
        dokter: { nama: 'Dr. John Doe', id_poli: 'poli1', poli: { nama_poli: 'Umum' } },
        icd10: { kode: 'J06.9', deskripsi: 'Acute nasopharyngitis, unspecified' },
        icd9: null,
        resepItems: []
      }
    ]

    ;(prisma.rekamMedis.findMany as any).mockResolvedValue(mockRecords)

    const result = await getAllRekamMedisArchive()

    expect(result.data).toEqual(mockRecords)
    expect(result.error).toBeNull()
    expect(prisma.rekamMedis.findMany).toHaveBeenCalledWith({
      where: {
        AND: [
          {},
          {}
        ]
      },
      include: {
        pasien: true,
        dokter: {
          include: {
            poli: true
          }
        },
        icd10: true,
        icd9: true,
        resepItems: {
          include: {
            obat: true,
            racikanItems: {
              include: {
                obat: true
              }
            }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    })
  })

  it('should filter EMR records by search query (patient name, RM, or NIK)', async () => {
    const mockRecords = [
      {
        id: 'rm1',
        keluhan: 'Sakit kepala',
        diagnosa: 'Cephalgia',
        pasien: { nama: 'Rian Hidayat', no_rekam_medis: '000001', nik: '1234567890123456' },
        dokter: { nama: 'Dr. John Doe', id_poli: 'poli1', poli: { nama_poli: 'Umum' } }
      }
    ]

    ;(prisma.rekamMedis.findMany as any).mockResolvedValue(mockRecords)

    const result = await getAllRekamMedisArchive({ search: 'Rian' })

    expect(result.data).toEqual(mockRecords)
    expect(result.error).toBeNull()
    expect(prisma.rekamMedis.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          AND: [
            {
              OR: [
                { pasien: { nama: { contains: 'Rian', mode: 'insensitive' } } },
                { pasien: { no_rekam_medis: { contains: 'Rian', mode: 'insensitive' } } },
                { pasien: { nik: { contains: 'Rian', mode: 'insensitive' } } }
              ]
            },
            {}
          ]
        }
      })
    )
  })

  it('should filter EMR records by poliklinik ID', async () => {
    const mockRecords = [
      {
        id: 'rm2',
        keluhan: 'Sakit Gigi',
        diagnosa: 'Karies Gigi',
        pasien: { nama: 'Jane Doe', no_rekam_medis: '000002', nik: '9876543210123456' },
        dokter: { nama: 'Dr. Smith', id_poli: 'poli_gigi', poli: { nama_poli: 'Gigi' } }
      }
    ]

    ;(prisma.rekamMedis.findMany as any).mockResolvedValue(mockRecords)

    const result = await getAllRekamMedisArchive({ id_poli: 'poli_gigi' })

    expect(result.data).toEqual(mockRecords)
    expect(result.error).toBeNull()
    expect(prisma.rekamMedis.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          AND: [
            {},
            {
              dokter: {
                id_poli: 'poli_gigi'
              }
            }
          ]
        }
      })
    )
  })

  it('should return error when DB query fails', async () => {
    ;(prisma.rekamMedis.findMany as any).mockRejectedValue(new Error('Database disconnect'))

    const result = await getAllRekamMedisArchive()

    expect(result.data).toBeNull()
    expect(result.error).toContain('Gagal mengambil arsip rekam medis')
  })
})
