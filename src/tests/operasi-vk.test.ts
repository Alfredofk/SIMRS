import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
    createOperasi,
    submitRealisasiOperasi,
    cancelOperasi
} from '../actions/operasi'
import {
    upsertDietPasien,
    getDietList
} from '../actions/diet'
import {
    createRujukan,
    getRujukanList
} from '../actions/rujukan'
import {
    createJadwalPraktek,
    getJadwalPraktekList
} from '../actions/jadwal-dokter'
import { getSimulasiBiaya, checkoutPasienRanap } from '../actions/ranap'
import prisma from '../lib/prisma'

vi.mock('../lib/prisma', () => ({
  default: {
    operasi: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      count: vi.fn().mockResolvedValue(0),
    },
    dietPasien: {
      findMany: vi.fn(),
      upsert: vi.fn(),
    },
    rujukan: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      count: vi.fn().mockResolvedValue(0),
    },
    jadwalPraktek: {
      findMany: vi.fn(),
      create: vi.fn(),
      delete: vi.fn(),
    },
    rekamMedis: {
      findFirst: vi.fn(),
    },
    tagihan: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    tagihanRanap: {
      findUnique: vi.fn(),
      create: vi.fn(),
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

describe('Modul Bedah VK, Rujukan, Diet Pasien, & Jadwal Dokter', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('Operasi & VK Actions', () => {
    it('should create a pending surgery/VK order', async () => {
      ;(prisma.operasi.create as any).mockResolvedValue({ id: 'op1' })

      const result = await createOperasi({
        jenis: 'OPERASI',
        id_pasien: 'pasien1',
        id_dokter_operator: 'dokter1',
        nama_tindakan: 'Appendectomy',
        tgl_rencana: '2026-06-25',
        catatan: 'Segera',
        biaya_operasi: 1500000,
        biaya_anestesi: 500000,
        biaya_sewa_ok: 1000000,
        id_admisi: 'adm1'
      })

      expect(result.success).toBe(true)
      expect(prisma.operasi.create).toHaveBeenCalledWith({
        data: {
          no_operasi: expect.stringContaining('OP-OPERASI-2026-'),
          jenis: 'OPERASI',
          id_pasien: 'pasien1',
          id_dokter_operator: 'dokter1',
          id_dokter_anestesi: null,
          id_dokter_anak: null,
          nama_tindakan: 'Appendectomy',
          tgl_rencana: new Date('2026-06-25'),
          status: 'PENDING',
          biaya_operasi: 1500000,
          biaya_anestesi: 500000,
          biaya_sewa_ok: 1000000,
          total_biaya: 3000000,
          catatan: 'Segera',
          id_antrean: null,
          id_admisi: 'adm1'
        }
      })
    })

    it('should realize surgery and adjust tagihan costs', async () => {
      const mockOp = {
        id: 'op1',
        status: 'PENDING',
        total_biaya: 3000000,
        biaya_operasi: 1500000,
        biaya_anestesi: 500000,
        biaya_sewa_ok: 1000000,
        id_admisi: 'adm1',
        id_antrean: null
      }
      ;(prisma.operasi.findUnique as any).mockResolvedValue(mockOp)
      ;(prisma.tagihanRanap.findUnique as any).mockResolvedValue({ id: 'inv1' })

      const result = await submitRealisasiOperasi('op1', {
        tgl_realisasi: '2026-06-26',
        hasil_kesimpulan: 'Sukses',
        petugas_nama: 'Perawat Andi',
        biaya_operasi: 2000000,
        biaya_anestesi: 500000,
        biaya_sewa_ok: 1000000
      })

      expect(result.success).toBe(true)
      expect(prisma.operasi.update).toHaveBeenCalled()
      expect(prisma.tagihanRanap.update).toHaveBeenCalledWith({
        where: { id: 'inv1' },
        data: {
          biaya_operasi: { increment: 500000 },
          total_tagihan: { increment: 500000 },
          net_tagihan: { increment: 500000 }
        }
      })
    })

    it('should cancel surgery and deduct tagihan costs', async () => {
      const mockOp = {
        id: 'op1',
        status: 'PENDING',
        total_biaya: 3000000,
        biaya_operasi: 1500000,
        biaya_anestesi: 500000,
        biaya_sewa_ok: 1000000,
        id_admisi: 'adm1',
        id_antrean: null
      }
      ;(prisma.operasi.findUnique as any).mockResolvedValue(mockOp)
      ;(prisma.tagihanRanap.findUnique as any).mockResolvedValue({ id: 'inv1', biaya_operasi: 3000000, total_tagihan: 5000000, net_tagihan: 4500000 })

      const result = await cancelOperasi('op1')

      expect(result.success).toBe(true)
      expect(prisma.tagihanRanap.update).toHaveBeenCalledWith({
        where: { id: 'inv1' },
        data: {
          biaya_operasi: 0,
          total_tagihan: 2000000,
          net_tagihan: 1500000
        }
      })
    })
  })

  describe('Diet Pasien Actions', () => {
    it('should upsert diet logs for inpatient patient', async () => {
      ;(prisma.dietPasien.upsert as any).mockResolvedValue({ id: 'diet1' })

      const result = await upsertDietPasien({
        id_admisi: 'adm1',
        tgl_diet: '2026-06-24',
        pagi: 'Bubur Halus',
        siang: 'Nasi Tim',
        malam: 'Bubur Kasar',
        catatan: 'Rendah garam',
        petugas_nama: 'Nutrisionis Clara'
      })

      expect(result.success).toBe(true)
      expect(prisma.dietPasien.upsert).toHaveBeenCalled()
    })
  })

  describe('Rujukan Actions', () => {
    it('should create referral log with correct type and properties', async () => {
      ;(prisma.rujukan.findUnique as any).mockResolvedValue(null)
      ;(prisma.rujukan.create as any).mockResolvedValue({ id: 'rujukan1' })

      const result = await createRujukan({
        jenis: 'KELUAR',
        id_pasien: 'pasien1',
        id_dokter: 'dokter1',
        no_rujukan: 'RJK-12345',
        faskes_asal_tujuan: 'RS Rujukan Pusat',
        diagnosa: 'Chronic Kidney Disease',
        tgl_rujukan: '2026-06-24',
        catatan: 'Rujuk lanjut hemodialisa'
      })

      expect(result.success).toBe(true)
      expect(prisma.rujukan.create).toHaveBeenCalledWith({
        data: {
          jenis: 'KELUAR',
          id_pasien: 'pasien1',
          id_dokter: 'dokter1',
          no_rujukan: 'RJK-12345',
          faskes_asal_tujuan: 'RS Rujukan Pusat',
          diagnosa: 'Chronic Kidney Disease',
          tgl_rujukan: new Date('2026-06-24'),
          catatan: 'Rujuk lanjut hemodialisa',
          id_antrean: null,
          id_admisi: null
        }
      })
    })
  })

  describe('Jadwal Praktek Dokter Actions', () => {
    it('should create and fetch doctor practice schedules', async () => {
      ;(prisma.jadwalPraktek.create as any).mockResolvedValue({ id: 'jp1' })

      const result = await createJadwalPraktek({
        id_dokter: 'dokter1',
        hari: 'SENIN',
        jam_mulai: '08:00',
        jam_selesai: '12:00'
      })

      expect(result.success).toBe(true)
      expect(prisma.jadwalPraktek.create).toHaveBeenCalledWith({
        data: {
          id_dokter: 'dokter1',
          hari: 'SENIN',
          jam_mulai: '08:00',
          jam_selesai: '12:00'
        }
      })
    })
  })

  describe('Inpatient Simulation & Billing with Surgery Cost', () => {
    it('should include surgery costs in inpatient simulation', async () => {
      const mockAdmisi = {
        id: 'adm1',
        tgl_masuk: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000 + 10 * 60 * 1000),
        tgl_keluar: null,
        kamar: { tarif_per_hari: 100000 },
        tindakans: [{ biaya: 50000 }],
        deposits: [{ jumlah: 50000 }],
        permintaanPenunjangs: [],
        operasis: [
          { id: 'op1', total_biaya: 3000000 }
        ]
      }

      ;(prisma.admisiRanap.findUnique as any).mockResolvedValue(mockAdmisi)

      const result = await getSimulasiBiaya('adm1')

      expect(result.error).toBeNull()
      expect(result.data?.biaya_kamar).toBe(200000)
      expect(result.data?.biaya_tindakan).toBe(50000)
      expect(result.data?.biaya_operasi).toBe(3000000)
    })
  })
})
