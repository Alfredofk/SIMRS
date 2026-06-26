import { describe, it, expect, vi } from 'vitest'
import { getDokters } from '../actions/dokter'
import prisma from '../lib/prisma'

// Mock prisma
vi.mock('../lib/prisma', () => ({
  default: {
    dokter: {
      findMany: vi.fn(),
    },
  },
}))

// Mock next-auth
vi.mock('next-auth', () => ({
  getServerSession: vi.fn().mockResolvedValue({
    user: { id: 'admin1', username: 'admin', role: 'ADMIN', name: 'Administrator' }
  }),
}))

describe('Dokter Server Actions', () => {
  it('should fetch all doctors successfully', async () => {
    const mockDokters = [
      { id: '1', nama: 'Dr. Test', sip: '123', spesialisasi: 'Umum', id_poli: 'poli1', poli: { nama_poli: 'Umum' } }
    ]
    
    // Setup mock return value
    ;(prisma.dokter.findMany as any).mockResolvedValue(mockDokters)

    const result = await getDokters()

    expect(result.data).toEqual(mockDokters)
    expect(result.error).toBeNull()
    expect(prisma.dokter.findMany).toHaveBeenCalledWith({
      include: { poli: true },
      orderBy: { createdAt: 'desc' }
    })
  })

  it('should return error when database fails', async () => {
    ;(prisma.dokter.findMany as any).mockRejectedValue(new Error('DB Error'))

    const result = await getDokters()

    expect(result.data).toBeNull()
    expect(result.error).toBe('Gagal mengambil data dokter')
  })
})
