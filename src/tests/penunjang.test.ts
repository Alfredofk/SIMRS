import { describe, it, expect, vi, beforeEach } from 'vitest'
import { 
    getPermintaanPenunjangList, 
    createInpatientPenunjang, 
    submitHasilPenunjang, 
    cancelPermintaanPenunjang 
} from '../actions/penunjang'
import { createRekamMedis } from '../actions/rekam-medis'
import { getSimulasiBiaya, checkoutPasienRanap } from '../actions/ranap'
import prisma from '../lib/prisma'

vi.mock('../lib/prisma', () => ({
  default: {
    permintaanPenunjang: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    permintaanPenunjangItem: {
      create: vi.fn(),
      update: vi.fn(),
    },
    rekamMedis: {
      create: vi.fn(),
      findUnique: vi.fn(),
    },
    obat: {
      findMany: vi.fn(),
    },
    tagihan: {
      create: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    tagihanRanap: {
      create: vi.fn(),
    },
    antrean: {
      update: vi.fn(),
    },
    admisiRanap: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    kamar: {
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

describe('Modul Penunjang Medis Actions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('Outpatient EMR Penunjang Order Integration', () => {
    it('should create rekam medis, outpatient tagihan and penunjang requests in one transaction', async () => {
      const mockRM = { id: 'rm1' }
      const mockObatList: any[] = []
      
      ;(prisma.rekamMedis.create as any).mockResolvedValue(mockRM)
      ;(prisma.obat.findMany as any).mockResolvedValue(mockObatList)
      ;(prisma.permintaanPenunjang.create as any).mockResolvedValue({ id: 'req1' })
      ;(prisma.permintaanPenunjangItem.create as any).mockResolvedValue({ id: 'item1' })
      ;(prisma.tagihan.create as any).mockResolvedValue({ id: 'tag1' })
      ;(prisma.antrean.update as any).mockResolvedValue({ id: 'antrean1' })

      const result = await createRekamMedis({
        id_antrean: 'antrean1',
        id_pasien: 'pasien1',
        id_dokter: 'dokter1',
        keluhan: 'Demam tinggi',
        diagnosa: 'Suspect DHF',
        resepItems: [],
        penunjangOrders: [
          {
            jenis: 'LABORATORIUM',
            tests: ['Darah Lengkap', 'Gula Darah Sewaktu'],
            catatan: 'Indikasi demam'
          }
        ]
      })

      expect(result.success).toBe(true)
      expect(prisma.rekamMedis.create).toHaveBeenCalled()
      
      // Verified that both Laboratory tests (Darah Lengkap = 100k, GDS = 50k) are ordered
      // Total penunjang cost is 150,000
      expect(prisma.permintaanPenunjang.create).toHaveBeenCalledWith({
        data: {
          jenis: 'LABORATORIUM',
          id_pasien: 'pasien1',
          id_dokter: 'dokter1',
          id_antrean: 'antrean1',
          status: 'PENDING',
          catatan: 'Indikasi demam'
        }
      })

      expect(prisma.permintaanPenunjangItem.create).toHaveBeenCalledTimes(2)
      
      // Check Tagihan created with correct penunjang cost
      expect(prisma.tagihan.create).toHaveBeenCalledWith({
        data: {
          id_rekam_medis: 'rm1',
          biaya_periksa: 50000,
          biaya_obat: 0,
          biaya_penunjang: 150000,
          total_biaya: 200000,
          status: 'BELUM_DIBAYAR'
        }
      })
    })
  })

  describe('Inpatient Penunjang Order, Simulation, and Checkout', () => {
    it('should create penunjang request for active inpatient patient', async () => {
      ;(prisma.admisiRanap.findUnique as any).mockResolvedValue({ id: 'adm1', id_pasien: 'pasien1', id_dokter_dpjp: 'dokter1', status: 'RAWAT' })
      ;(prisma.permintaanPenunjang.create as any).mockResolvedValue({ id: 'req2' })
      ;(prisma.permintaanPenunjangItem.create as any).mockResolvedValue({ id: 'item2' })

      const result = await createInpatientPenunjang('adm1', 'RADIOLOGI', ['Thorax AP/PA'], 'Curiga pneumonia')

      expect(result.success).toBe(true)
      expect(prisma.permintaanPenunjang.create).toHaveBeenCalledWith({
        data: {
          jenis: 'RADIOLOGI',
          id_pasien: 'pasien1',
          id_dokter: 'dokter1',
          id_admisi: 'adm1',
          status: 'PENDING',
          catatan: 'Curiga pneumonia'
        }
      })
      expect(prisma.permintaanPenunjangItem.create).toHaveBeenCalledWith({
        data: {
          id_permintaan: 'req2',
          nama_pemeriksaan: 'Thorax AP/PA',
          tarif: 250000,
          nilai_rujukan: '-',
          satuan: '-'
        }
      })
    })

    it('should include penunjang cost in inpatient simulasi biaya', async () => {
      const mockAdmisi = {
        id: 'adm1',
        tgl_masuk: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000 + 10 * 60 * 1000), // 2 days ago minus 10 minutes
        tgl_keluar: null,
        kamar: { tarif_per_hari: 100000 },
        tindakans: [{ biaya: 50000 }],
        deposits: [{ jumlah: 50000 }],
        permintaanPenunjangs: [
          {
            id: 'req2',
            jenis: 'RADIOLOGI',
            status: 'PENDING',
            items: [{ nama_pemeriksaan: 'Thorax AP/PA', tarif: 250000 }]
          }
        ]
      }

      ;(prisma.admisiRanap.findUnique as any).mockResolvedValue(mockAdmisi)

      const result = await getSimulasiBiaya('adm1')

      expect(result.error).toBeNull()
      // 2 days * 100k = 200k room rate
      expect(result.data?.biaya_kamar).toBe(200000)
      expect(result.data?.biaya_tindakan).toBe(50000)
      // Penunjang cost should be 250,000
      expect(result.data?.biaya_penunjang).toBe(250000)
      expect(result.data?.total_deposit).toBe(50000)
    })

    it('should save penunjang costs in TagihanRanap upon checkout', async () => {
      const mockAdmisi = {
        id: 'adm1',
        id_kamar: 'kamar1',
        status: 'RAWAT'
      }

      const mockSimulasi = {
        data: {
          hari_rawat: 2,
          tarif_kamar: 100000,
          biaya_kamar: 200000,
          biaya_tindakan: 50000,
          biaya_penunjang: 250000,
          total_deposit: 50000
        },
        error: null
      }

      ;(prisma.admisiRanap.findUnique as any).mockResolvedValue(mockAdmisi)
      // mock getSimulasiBiaya database query inside checkout
      const mockDeepAdmisi = {
        id: 'adm1',
        tgl_masuk: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000 + 10 * 60 * 1000),
        tgl_keluar: null,
        kamar: { tarif_per_hari: 100000 },
        tindakans: [{ biaya: 50000 }],
        deposits: [{ jumlah: 50000 }],
        permintaanPenunjangs: [
          {
            id: 'req2',
            jenis: 'RADIOLOGI',
            status: 'PENDING',
            items: [{ nama_pemeriksaan: 'Thorax AP/PA', tarif: 250000 }]
          }
        ]
      }
      ;(prisma.admisiRanap.findUnique as any).mockResolvedValueOnce(mockAdmisi) // for checkout check
      ;(prisma.admisiRanap.findUnique as any).mockResolvedValueOnce(mockDeepAdmisi) // for getSimulasiBiaya check

      ;(prisma.admisiRanap.update as any).mockResolvedValue({ id: 'adm1' })
      ;(prisma.kamar.update as any).mockResolvedValue({ id: 'kamar1' })
      ;(prisma.tagihanRanap.create as any).mockResolvedValue({ id: 'invoice1' })

      const result = await checkoutPasienRanap('adm1', { biaya_obat: 100000 })

      expect(result.error).toBeNull()
      // Kamar: 200k, Tindakan: 50k, Obat: 100k, Penunjang: 250k. Total = 600k. Net = 600k - 50k deposit = 550k.
      expect(prisma.tagihanRanap.create).toHaveBeenCalledWith({
        data: {
          id_admisi: 'adm1',
          biaya_kamar: 200000,
          biaya_tindakan: 50000,
          biaya_obat: 100000,
          biaya_penunjang: 250000,
          biaya_operasi: 0,
          total_deposit: 50000,
          total_tagihan: 600000,
          net_tagihan: 550000,
          status: 'BELUM_DIBAYAR'
        }
      })
    })
  })

  describe('Anlayst Result Submission & Cancellation', () => {
    it('should submit lab values and transition status to SELESAI', async () => {
      ;(prisma.permintaanPenunjang.findUnique as any).mockResolvedValue({ id: 'req1', status: 'PENDING' })
      ;(prisma.permintaanPenunjangItem.update as any).mockResolvedValue({ id: 'item1' })
      ;(prisma.permintaanPenunjang.update as any).mockResolvedValue({ id: 'req1', status: 'SELESAI' })

      const result = await submitHasilPenunjang('req1', 'Laboran Siska', [
        { id: 'item1', hasil_nilai: '13.5', hasil_kesimpulan: 'Normal' }
      ])

      expect(result.success).toBe(true)
      expect(prisma.permintaanPenunjangItem.update).toHaveBeenCalledWith({
        where: { id: 'item1' },
        data: {
          hasil_nilai: '13.5',
          hasil_kesimpulan: 'Normal'
        }
      })
      expect(prisma.permintaanPenunjang.update).toHaveBeenCalledWith({
        where: { id: 'req1' },
        data: {
          status: 'SELESAI',
          petugas_nama: 'Laboran Siska'
        }
      })
    })

    it('should subtract penunjang cost from Tagihan when outpatient request is cancelled', async () => {
      const mockRequest = {
        id: 'req1',
        id_antrean: 'antrean1',
        status: 'PENDING',
        items: [
          { id: 'item1', tarif: 100000 }
        ]
      }
      
      ;(prisma.permintaanPenunjang.findUnique as any).mockResolvedValue(mockRequest)
      ;(prisma.permintaanPenunjang.update as any).mockResolvedValue({ id: 'req1', status: 'BATAL' })
      ;(prisma.rekamMedis.findUnique as any).mockResolvedValue({ id: 'rm1' })
      ;(prisma.tagihan.findUnique as any).mockResolvedValue({ id: 'tag1', biaya_penunjang: 150000, total_biaya: 200000 })
      ;(prisma.tagihan.update as any).mockResolvedValue({ id: 'tag1' })

      const result = await cancelPermintaanPenunjang('req1')

      expect(result.success).toBe(true)
      // status set to BATAL
      expect(prisma.permintaanPenunjang.update).toHaveBeenCalledWith({
        where: { id: 'req1' },
        data: { status: 'BATAL' }
      })
      // Tagihan updated: 150k - 100k = 50k penunjang cost. Total: 200k - 100k = 100k.
      expect(prisma.tagihan.update).toHaveBeenCalledWith({
        where: { id: 'tag1' },
        data: {
          biaya_penunjang: 50000,
          total_biaya: 100000
        }
      })
    })
  })
})
