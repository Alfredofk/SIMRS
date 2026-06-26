import { describe, it, expect, vi } from 'vitest'
import { checkActionRole, checkActionAuth } from '../lib/auth-utils'
import { getServerSession } from 'next-auth'

// Mock next-auth
vi.mock('next-auth', () => ({
  getServerSession: vi.fn(),
}))

describe('RBAC & Auth Verification Utilities', () => {
  it('should block requests when there is no active session', async () => {
    ;(getServerSession as any).mockResolvedValue(null)

    const authResult = await checkActionAuth()
    const rbacResult = await checkActionRole(['ADMIN'])

    expect(authResult.authorized).toBe(false)
    expect(authResult.error).toContain('Sesi Anda telah berakhir')
    
    expect(rbacResult.authorized).toBe(false)
    expect(rbacResult.error).toContain('Sesi Anda telah berakhir')
  })

  it('should block requests if user does not have the required role', async () => {
    ;(getServerSession as any).mockResolvedValue({
      user: { username: 'dokter1', role: 'DOKTER' }
    })

    const rbacResult = await checkActionRole(['ADMIN'])
    expect(rbacResult.authorized).toBe(false)
    expect(rbacResult.error).toContain('Akses ditolak')
  })

  it('should allow requests if user has the required role', async () => {
    ;(getServerSession as any).mockResolvedValue({
      user: { username: 'admin', role: 'ADMIN' }
    })

    const rbacResult = await checkActionRole(['ADMIN', 'KASIR'])
    const authResult = await checkActionAuth()

    expect(rbacResult.authorized).toBe(true)
    expect(rbacResult.error).toBeNull()
    expect(authResult.authorized).toBe(true)
    expect(authResult.error).toBeNull()
  })
})
