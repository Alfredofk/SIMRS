import { describe, it, expect, vi } from 'vitest'
import { getDashboardMetrics } from '../actions/dashboard'
import prisma from '../lib/prisma'

vi.mock('../lib/prisma', () => ({
  default: {
    pasien: { count: vi.fn() },
    dokter: { count: vi.fn() },
    poli: { count: vi.fn() },
    antrean: { findMany: vi.fn() },
    tagihan: { aggregate: vi.fn() },
    obat: { findMany: vi.fn() },
    rekamMedis: { groupBy: vi.fn() },
    icd10: { findMany: vi.fn() },
  },
}))

describe('Dashboard Server Actions', () => {
  it('should fetch dashboard metrics successfully', async () => {
    ;(prisma.pasien.count as any).mockResolvedValue(10)
    ;(prisma.dokter.count as any).mockResolvedValue(5)
    ;(prisma.poli.count as any).mockResolvedValue(3)
    
    // Antrean mocks: 1st for today, 2nd for 7 days
    ;(prisma.antrean.findMany as any)
      .mockResolvedValueOnce([
        { id: '1', status: 'MENUNGGU', no_antrean: 1, pasien: { nama: 'Pasien 1' }, dokter: { nama: 'Dokter 1' }, poli: { nama_poli: 'Poli 1' }, tanggal: new Date() }
      ])
      .mockResolvedValueOnce([
        { tanggal: new Date() }
      ])

    // Aggregate mock for today, yesterday, monthly
    ;(prisma.tagihan.aggregate as any)
      .mockResolvedValueOnce({ _sum: { total_biaya: 150000 } }) // today
      .mockResolvedValueOnce({ _sum: { total_biaya: 100000 } }) // yesterday
      .mockResolvedValueOnce({ _sum: { total_biaya: 500000 } }) // month
    
    ;(prisma.obat.findMany as any).mockResolvedValue([
      { id: 'o1', nama_obat: 'Obat A', stok: 5, stok_minimal: 10 },
      { id: 'o2', nama_obat: 'Obat B', stok: 20, stok_minimal: 10 }
    ])

    ;(prisma.rekamMedis.groupBy as any).mockResolvedValue([
      { kode_icd10: 'J06.9', _count: { id: 3 } }
    ])

    ;(prisma.icd10.findMany as any).mockResolvedValue([
      { kode: 'J06.9', deskripsi: 'Acute nasopharyngitis' }
    ])

    const result = await getDashboardMetrics()

    expect(result.totalPasien).toBe(10)
    expect(result.totalDokter).toBe(5)
    expect(result.totalPoli).toBe(3)
    expect(result.pendapatanHariIni).toBe(150000)
    expect(result.pendapatanKemarin).toBe(100000)
    expect(result.pendapatanBulanIni).toBe(500000)
    expect(result.lowStockObats).toHaveLength(1)
    expect(result.lowStockObats[0].nama_obat).toBe('Obat A')
    expect(result.kunjungan7Hari).toBeDefined()
    expect(result.kunjungan7Hari).toHaveLength(7)
    expect(result.topDiagnosa).toHaveLength(1)
    expect(result.topDiagnosa[0].kode).toBe('J06.9')
    expect(result.topDiagnosa[0].deskripsi).toBe('Acute nasopharyngitis')
    expect(result.error).toBeNull()
  })

  it('should handle dashboard fetch failures gracefully', async () => {
    ;(prisma.pasien.count as any).mockRejectedValue(new Error('Database error'))

    const result = await getDashboardMetrics()

    expect(result.totalPasien).toBe(0)
    expect(result.kunjungan7Hari).toHaveLength(0)
    expect(result.topDiagnosa).toHaveLength(0)
    expect(result.error).toBe('Gagal mengambil data dashboard')
  })
})
