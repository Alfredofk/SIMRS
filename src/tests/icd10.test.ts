import { describe, it, expect, vi, beforeEach } from 'vitest'
import { getIcd10List } from '../actions/icd10'
import prisma from '../lib/prisma'
import { getServerSession } from 'next-auth'

// Mock prisma
vi.mock('../lib/prisma', () => ({
  default: {
    icd10: {
      findMany: vi.fn(),
    },
  },
}))

// Mock next-auth
vi.mock('next-auth', () => ({
  getServerSession: vi.fn(),
}))

describe('ICD-10 Server Actions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // Default mock session
    ;(getServerSession as any).mockResolvedValue({
      user: { id: 'dokter1', username: 'dokter', role: 'DOKTER', name: 'Dr. Budi' }
    })
  })

  it('should fetch standard list when search query is empty', async () => {
    const mockIcdList = [
      { id: '1', kode: 'A09', deskripsi: 'Gastroenteritis' },
      { id: '2', kode: 'I10', deskripsi: 'Hipertensi' }
    ]
    ;(prisma.icd10.findMany as any).mockResolvedValue(mockIcdList)

    const result = await getIcd10List('')

    expect(result.data).toEqual(mockIcdList)
    expect(result.error).toBeNull()
    expect(prisma.icd10.findMany).toHaveBeenCalledWith({
      take: 10,
      orderBy: { kode: 'asc' }
    })
  })

  it('should search codes and description dynamically using query string', async () => {
    const mockIcdList = [
      { id: '2', kode: 'I10', deskripsi: 'Hipertensi esensial' }
    ]
    ;(prisma.icd10.findMany as any).mockResolvedValue(mockIcdList)

    const result = await getIcd10List('Hipertensi')

    expect(result.data).toEqual(mockIcdList)
    expect(result.error).toBeNull()
    expect(prisma.icd10.findMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { kode: { contains: 'Hipertensi', mode: 'insensitive' } },
          { deskripsi: { contains: 'Hipertensi', mode: 'insensitive' } }
        ]
      },
      take: 10,
      orderBy: { kode: 'asc' }
    })
  })

  it('should return auth error when session is invalid', async () => {
    ;(getServerSession as any).mockResolvedValue(null)

    const result = await getIcd10List('Hipertensi')

    expect(result.data).toBeNull()
    expect(result.error).toBe('Sesi Anda telah berakhir. Silakan login kembali.')
  })
})
