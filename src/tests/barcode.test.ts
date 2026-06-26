import { describe, it, expect, vi, beforeEach } from 'vitest'
import { findPatientByBarcode, submitBarcodeInput } from '../actions/barcode'
import prisma from '../lib/prisma'

vi.mock('../lib/prisma', () => ({
  default: {
    admisiRanap: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    antrean: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
    },
    pasien: {
      findFirst: vi.fn(),
    },
    tindakanRanap: {
      create: vi.fn(),
    },
    rekamMedis: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    resepItem: {
      create: vi.fn(),
    },
    obat: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    logInventori: {
      create: vi.fn(),
    },
    tagihan: {
      findUnique: vi.fn(),
      create: vi.fn(),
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

describe('Modul Barcode Quick Input', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('findPatientByBarcode Action', () => {
    it('should find active inpatient admission by no_admisi', async () => {
      const mockRanap = {
        id: 'adm_ranap_1',
        no_admisi: 'ADM-RANAP-2026-0001',
        id_pasien: 'pasien1',
        id_dokter_dpjp: 'dokter1',
        pasien: { nama: 'Budi Santoso', no_rekam_medis: 'RM-0001', nik: '12345678' },
        kamar: { nama_kamar: 'Melati 1', kelas: 'KELAS_1' },
        dokter: { nama: 'Dr. John Doe' }
      }

      ;(prisma.admisiRanap.findFirst as any).mockResolvedValue(mockRanap)

      const result = await findPatientByBarcode('ADM-RANAP-2026-0001')

      expect(result.error).toBeNull()
      expect(result.data?.type).toBe('RANAP')
      expect(result.data?.pasien_nama).toBe('Budi Santoso')
      expect(result.data?.info_layanan).toContain('Melati 1')
    })

    it('should find active outpatient antrean by no_sep', async () => {
      const mockRalan = {
        id: 'antrean_1',
        no_antrean: 5,
        no_sep: 'SEP-005',
        id_pasien: 'pasien2',
        id_dokter: 'dokter2',
        pasien: { nama: 'Siti Rahma', no_rekam_medis: 'RM-0002', nik: '87654321' },
        poli: { nama_poli: 'Poli Anak' },
        dokter: { nama: 'Dr. Jane Smith' }
      }

      ;(prisma.admisiRanap.findFirst as any).mockResolvedValue(null)
      ;(prisma.antrean.findFirst as any).mockResolvedValue(mockRalan)

      const result = await findPatientByBarcode('SEP-005')

      expect(result.error).toBeNull()
      expect(result.data?.type).toBe('RALAN')
      expect(result.data?.pasien_nama).toBe('Siti Rahma')
      expect(result.data?.info_layanan).toContain('Poli Anak')
    })
  })

  describe('submitBarcodeInput Action', () => {
    it('should submit actions to inpatient admission (Ranap) and save it to TindakanRanap', async () => {
      ;(prisma.admisiRanap.findUnique as any).mockResolvedValue({ id: 'adm_ranap_1', no_admisi: 'ADM-RANAP-2026-0001' })
      ;(prisma.obat.findUnique as any).mockResolvedValue({ id: 'obat_1', nama_obat: 'Paracetamol', stok: 100, harga: 5000 })

      const result = await submitBarcodeInput(
        'RANAP',
        'adm_ranap_1',
        [
          { nama: 'Visite Spesialis', jenis: 'TINDAKAN', harga: 100000, jumlah: 1 },
          { id_obat: 'obat_1', nama: 'Paracetamol', jenis: 'OBAT', harga: 5000, jumlah: 10 }
        ],
        'Perawat Clara'
      )

      expect(result.success).toBe(true)
      expect(prisma.tindakanRanap.create).toHaveBeenCalledTimes(2)
      // Check stock decrement
      expect(prisma.obat.update).toHaveBeenCalledWith({
        where: { id: 'obat_1' },
        data: { stok: { decrement: 10 } }
      })
    })

    it('should submit medications to outpatient (Ralan), creating RekamMedis, ResepItem, and Tagihan', async () => {
      ;(prisma.antrean.findUnique as any).mockResolvedValue({ id: 'antrean_1', id_pasien: 'pasien1', id_dokter: 'dokter1' })
      ;(prisma.rekamMedis.findUnique as any).mockResolvedValue(null)
      ;(prisma.rekamMedis.create as any).mockResolvedValue({ id: 'rm_1' })
      ;(prisma.obat.findUnique as any).mockResolvedValue({ id: 'obat_1', nama_obat: 'Amoxicillin', stok: 50, harga: 8000 })
      ;(prisma.tagihan.findUnique as any).mockResolvedValue(null)

      const result = await submitBarcodeInput(
        'RALAN',
        'antrean_1',
        [
          { nama: 'Konsultasi Umum', jenis: 'TINDAKAN', harga: 50000, jumlah: 1 },
          { id_obat: 'obat_1', nama: 'Amoxicillin', jenis: 'OBAT', harga: 8000, jumlah: 5 }
        ],
        'Apoteker Rudi'
      )

      expect(result.success).toBe(true)
      expect(prisma.rekamMedis.create).toHaveBeenCalled()
      expect(prisma.resepItem.create).toHaveBeenCalled()
      expect(prisma.tagihan.create).toHaveBeenCalled()
    })
  })
})
