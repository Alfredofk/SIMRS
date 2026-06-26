import { describe, it, expect, vi, beforeEach } from 'vitest'
import { getReportSummary } from '../actions/laporan'
import prisma from '../lib/prisma'
import { getServerSession } from 'next-auth'

vi.mock('../lib/prisma', () => ({
  default: {
    rekamMedis: {
      groupBy: vi.fn(),
      count: vi.fn()
    },
    admisiRanap: {
      groupBy: vi.fn(),
      count: vi.fn(),
      findMany: vi.fn(),
      aggregate: vi.fn()
    },
    kamar: {
      findMany: vi.fn()
    },
    icd10: {
      findUnique: vi.fn()
    },
    antrean: {
      count: vi.fn()
    }
  }
}))

vi.mock('next-auth', () => ({
  getServerSession: vi.fn()
}))

describe('Laporan Server Actions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ;(getServerSession as any).mockResolvedValue({
      user: { id: 'admin1', username: 'admin', role: 'ADMIN', name: 'Administrator' }
    })
  })

  it('should compute correct indicators (BOR, ALOS, TOI, BTO, NDR, GDR)', async () => {
    // 1. Mock beds (10 beds in VIP class)
    ;(prisma.kamar.findMany as any).mockResolvedValue([
      { id: 'k1', nama_kamar: 'VIP-01', kelas: 'VIP', total_bed: 10, bed_terisi: 2 }
    ])

    // 2. Mock admissions: 1 active rawat, 1 checkout discharged sembuh, 1 checkout discharged meninggal
    const baseTime = new Date('2026-06-15T12:00:00.000Z')
    const checkoutTime = new Date('2026-06-20T12:00:00.000Z') // 5 days stay
    const checkoutDeadTime = new Date('2026-06-18T12:00:00.000Z') // 3 days stay (72 hours)

    ;(prisma.admisiRanap.findMany as any).mockResolvedValue([
      {
        id: 'adm1',
        tgl_masuk: baseTime,
        tgl_keluar: null,
        status: 'RAWAT',
        cara_keluar: null,
        hai_vap: false,
        hai_iad: false,
        hai_ilo: false,
        hai_isk: false
      },
      {
        id: 'adm2',
        tgl_masuk: baseTime,
        tgl_keluar: checkoutTime,
        status: 'DISCHARGE',
        cara_keluar: 'SEMBUH',
        hai_vap: true, // 1 VAP HAI case
        hai_iad: false,
        hai_ilo: false,
        hai_isk: false
      },
      {
        id: 'adm3',
        tgl_masuk: baseTime,
        tgl_keluar: checkoutDeadTime,
        status: 'DISCHARGE',
        cara_keluar: 'MENINGGAL',
        hai_vap: false,
        hai_iad: false,
        hai_ilo: false,
        hai_isk: false
      }
    ])

    // Mock count / aggregate / groupBy to return empty list or small numbers to bypass exceptions
    ;(prisma.rekamMedis.groupBy as any).mockResolvedValue([])
    ;(prisma.admisiRanap.groupBy as any).mockResolvedValue([])
    ;(prisma.rekamMedis.count as any).mockResolvedValue(0)
    ;(prisma.admisiRanap.count as any).mockResolvedValue(0)
    ;(prisma.antrean.count as any).mockResolvedValue(2) // 2 bpjs, 2 umum
    ;(prisma.admisiRanap.aggregate as any).mockResolvedValue({
      _sum: {
        hai_vap: 1,
        hai_iad: 0,
        hai_ilo: 0,
        hai_isk: 0
      }
    })

    const result = await getReportSummary('2026-06-01', '2026-06-30')

    expect(result.error).toBeNull()
    expect(result.data).toBeDefined()
    
    const d = result.data!
    expect(d.totalBeds).toBe(10)
    
    // total HP:
    // adm1: active from 06-15 to 06-30 = 16 days
    // adm2: active from 06-15 to 06-20 = 6 days
    // adm3: active from 06-15 to 06-18 = 4 days
    // total HP = 16 + 6 + 4 = 26 days
    expect(d.totalHariPerawatan).toBe(26)
    
    // BOR = 26 / (10 beds * 30 days) * 100 = 8.66%
    expect(d.bor).toBeCloseTo(8.666, 1)

    // Discharges = 2 (adm2 and adm3)
    expect(d.totalDischarges).toBe(2)

    // ALOS = total LOS of discharged / total discharges = (6 + 4) / 2 = 5 days
    expect(d.alos).toBe(5)

    // TOI = ((10 * 30) - 26) / 2 = 274 / 2 = 137 days
    expect(d.toi).toBe(137)

    // BTO = 2 discharges / 10 beds = 0.2
    expect(d.bto).toBe(0.2)

    // GDR = total dead / total discharges * 1000 = 1 / 2 * 1000 = 500
    expect(d.gdr).toBe(500)

    // NDR = dead >= 48 hours / total discharges * 1000 = 1 / 2 * 1000 = 500
    expect(d.ndr).toBe(500)

    // HAIs: VAP rate = 1 case / 26 HP * 1000 = 38.46
    expect(d.haisRates.vap.count).toBe(1)
    expect(d.haisRates.vap.rate).toBeCloseTo(38.46, 1)
  })

  it('should return error on validation / session expiry', async () => {
    ;(getServerSession as any).mockResolvedValue(null)

    const result = await getReportSummary('2026-06-01', '2026-06-30')

    expect(result.data).toBeNull()
    expect(result.error).toBeDefined()
  })
})
