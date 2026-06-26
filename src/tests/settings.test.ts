import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
    getAppSettings,
    updateAppSettings,
    getTrackerLogs,
    logAppAction,
    getUsersList,
    createUser,
    updateUserRole,
    getTarifLayananList,
    updateTarifLayanan
} from '../actions/settings'
import prisma from '../lib/prisma'
import { getServerSession } from 'next-auth'
import bcrypt from 'bcryptjs'

// Mock prisma
vi.mock('../lib/prisma', () => ({
    default: {
        appSettings: {
            findMany: vi.fn(),
            upsert: vi.fn()
        },
        trackerAplikasi: {
            findMany: vi.fn(),
            create: vi.fn()
        },
        user: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn()
        },
        tarifLayanan: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            update: vi.fn()
        },
        $transaction: vi.fn((actions) => Promise.all(actions))
    }
}))

// Mock next-auth
vi.mock('next-auth', () => ({
    getServerSession: vi.fn()
}))

// Mock next/cache
vi.mock('next/cache', () => ({
    revalidatePath: vi.fn()
}))

// Mock bcryptjs
vi.mock('bcryptjs', () => ({
    default: {
        hash: vi.fn(() => Promise.resolve('hashed-pwd'))
    }
}))

describe('Sistem & Pengaturan SIMRS Server Actions Tests', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        // Authenticated user as ADMIN
        vi.mocked(getServerSession).mockResolvedValue({
            user: { id: 'admin-id', username: 'admin', role: 'ADMIN', name: 'Administrator' }
        })
    })

    describe('1. Global App Settings', () => {
        it('should load app settings map object', async () => {
            const mockDbSettings = [
                { key: 'hospital_name', value: 'RS Mock' },
                { key: 'rm_prefix', value: 'RM-' }
            ]
            vi.mocked(prisma.appSettings.findMany).mockResolvedValue(mockDbSettings as any)

            const res = await getAppSettings()
            expect(res.error).toBeNull()
            expect(res.data).toEqual({
                hospital_name: 'RS Mock',
                rm_prefix: 'RM-'
            })
        })

        it('should save/upsert multiple app settings at once', async () => {
            const res = await updateAppSettings([
                { key: 'hospital_name', value: 'RS Baru' },
                { key: 'rm_prefix', value: 'REG-' }
            ])

            expect(res.success).toBe(true)
            expect(prisma.appSettings.upsert).toHaveBeenCalledTimes(2)
            expect(prisma.trackerAplikasi.create).toHaveBeenCalled()
        })
    })

    describe('2. Audit Log Tracker', () => {
        it('should fetch tracker logs in correct order', async () => {
            const mockLogs = [
                { id: '1', username: 'admin', action: 'INIT' }
            ]
            vi.mocked(prisma.trackerAplikasi.findMany).mockResolvedValue(mockLogs as any)

            const res = await getTrackerLogs()
            expect(res.data).toEqual(mockLogs)
        })

        it('should add log records to TrackerAplikasi using helper', async () => {
            const res = await logAppAction('UPDATE_TARIFF', 'Mengubah tarif layanan')
            expect(res.success).toBe(true)
            expect(prisma.trackerAplikasi.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    username: 'admin',
                    role: 'ADMIN',
                    action: 'UPDATE_TARIFF',
                    details: 'Mengubah tarif layanan'
                })
            })
        })
    })

    describe('3. User Management & RBAC', () => {
        it('should load list of system users', async () => {
            const mockUsers = [{ id: 'u1', username: 'admin', nama: 'Administrator', role: 'ADMIN' }]
            vi.mocked(prisma.user.findMany).mockResolvedValue(mockUsers as any)

            const res = await getUsersList()
            expect(res.data).toEqual(mockUsers)
        })

        it('should register a new staff user with hashed password', async () => {
            vi.mocked(prisma.user.findUnique).mockResolvedValue(null)

            const res = await createUser({
                username: 'staff.baru',
                nama: 'Staff Baru',
                role: 'PENDAFTARAN',
                passwordBaru: 'rahasia123'
            })

            expect(res.success).toBe(true)
            expect(bcrypt.hash).toHaveBeenCalledWith('rahasia123', 10)
            expect(prisma.user.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    username: 'staff.baru',
                    nama: 'Staff Baru',
                    role: 'PENDAFTARAN',
                    password: 'hashed-pwd'
                })
            })
        })

        it('should prevent user from editing their own role', async () => {
            const targetUser = { id: 'admin-id', username: 'admin', role: 'ADMIN' }
            vi.mocked(prisma.user.findUnique).mockResolvedValue(targetUser as any)

            const res = await updateUserRole('admin-id', 'KASIR')
            expect(res.success).toBe(false)
            expect(res.error).toContain('Anda tidak bisa mengubah role Anda sendiri')
        })
    })

    describe('4. Tariff & Service Cost Settings', () => {
        it('should update service tariffs and create tracker records', async () => {
            const originalTariff = { id: 'tf1', nama: 'Pemeriksaan Umum', tarif: 50000 }
            vi.mocked(prisma.tarifLayanan.findUnique).mockResolvedValue(originalTariff as any)

            const res = await updateTarifLayanan('tf1', {
                nama: 'Pemeriksaan Umum Baru',
                tarif: 60000,
                rujukan: '-',
                satuan: '-',
                deskripsi: 'Penyesuaian tarif'
            })

            expect(res.success).toBe(true)
            expect(prisma.tarifLayanan.update).toHaveBeenCalledWith({
                where: { id: 'tf1' },
                data: expect.objectContaining({
                    nama: 'Pemeriksaan Umum Baru',
                    tarif: 60000
                })
            })
            expect(prisma.trackerAplikasi.create).toHaveBeenCalled()
        })
    })
})
