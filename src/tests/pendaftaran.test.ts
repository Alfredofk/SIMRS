import { describe, it, expect, vi, beforeEach } from 'vitest'
import { getAntreans, createAntrean, updateStatusAntrean } from '../actions/antrean'
import prisma from '../lib/prisma'
import { getServerSession } from 'next-auth'

// Mock prisma
vi.mock('../lib/prisma', () => ({
    default: {
        antrean: {
            findMany: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            count: vi.fn(),
        },
    },
}))

// Mock next-auth
vi.mock('next-auth', () => ({
    getServerSession: vi.fn()
}))

// Mock next/cache
vi.mock('next/cache', () => ({
    revalidatePath: vi.fn()
}))

describe('Pendaftaran & Antrean Server Actions (Fase B)', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        // Default authenticated user (PENDAFTARAN role)
        vi.mocked(getServerSession).mockResolvedValue({
            user: { id: 'pendaftaran-id', username: 'pendaftaran', role: 'PENDAFTARAN', name: 'Staf Antrean' }
        })
    })

    describe('getAntreans', () => {
        it('should fetch all queues successfully', async () => {
            const mockAntreans = [
                { id: 'a1', no_antrean: 1, status: 'MENUNGGU', pembiayaan: 'UMUM', jenis_pelayanan: 'RALAN' }
            ]
            vi.mocked(prisma.antrean.findMany).mockResolvedValue(mockAntreans as any)

            const res = await getAntreans()
            expect(res.data).toEqual(mockAntreans)
            expect(res.error).toBeNull()
            expect(prisma.antrean.findMany).toHaveBeenCalled()
        })
    })

    describe('createAntrean', () => {
        it('should create a WALK_IN / RALAN queue successfully', async () => {
            const formData = new FormData()
            formData.append('id_pasien', 'pasien-1')
            formData.append('id_poli', 'poli-1')
            formData.append('id_dokter', 'dokter-1')
            formData.append('pembiayaan', 'UMUM')
            formData.append('tipe_registrasi', 'WALK_IN')
            formData.append('jenis_pelayanan', 'RALAN')
            formData.append('triage_skrining', 'Nyeri sendi ringan')

            vi.mocked(prisma.antrean.count).mockResolvedValue(2)
            vi.mocked(prisma.antrean.create).mockResolvedValue({ id: 'antrean-new', no_antrean: 3 } as any)

            const res = await createAntrean(formData)
            expect(res.success).toBe(true)
            expect(res.data?.no_antrean).toBe(3)
            expect(res.error).toBeNull()
            expect(prisma.antrean.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    id_pasien: 'pasien-1',
                    id_poli: 'poli-1',
                    id_dokter: 'dokter-1',
                    no_antrean: 3,
                    tipe_registrasi: 'WALK_IN',
                    jenis_pelayanan: 'RALAN',
                    triage_skrining: 'Nyeri sendi ringan'
                })
            })
        })

        it('should create a BOOKING / RALAN queue successfully with booking date', async () => {
            const formData = new FormData()
            formData.append('id_pasien', 'pasien-1')
            formData.append('id_poli', 'poli-1')
            formData.append('id_dokter', 'dokter-1')
            formData.append('tipe_registrasi', 'BOOKING')
            formData.append('tgl_booking', '2026-06-25')

            vi.mocked(prisma.antrean.count).mockResolvedValue(0)
            vi.mocked(prisma.antrean.create).mockResolvedValue({ id: 'antrean-booking', no_antrean: 1 } as any)

            const res = await createAntrean(formData)
            expect(res.success).toBe(true)
            expect(res.error).toBeNull()
            expect(prisma.antrean.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    tipe_registrasi: 'BOOKING',
                    tgl_booking: new Date('2026-06-25')
                })
            })
        })

        it('should fail if tipe_registrasi is BOOKING but no booking date is provided', async () => {
            const formData = new FormData()
            formData.append('id_pasien', 'pasien-1')
            formData.append('id_poli', 'poli-1')
            formData.append('id_dokter', 'dokter-1')
            formData.append('tipe_registrasi', 'BOOKING')

            const res = await createAntrean(formData)
            expect(res.success).toBe(false)
            expect(res.error).toContain('Tanggal rencana booking wajib dipilih')
            expect(prisma.antrean.create).not.toHaveBeenCalled()
        })

        it('should create a WALK_IN / IGD queue successfully with triage data', async () => {
            const formData = new FormData()
            formData.append('id_pasien', 'pasien-1')
            formData.append('id_poli', 'poli-igd')
            formData.append('id_dokter', 'dokter-jaga')
            formData.append('jenis_pelayanan', 'IGD')
            formData.append('triage_level', 'MERAH')
            formData.append('triage_skrining', 'Pendarahan hebat kepala, tidak sadarkan diri')

            vi.mocked(prisma.antrean.count).mockResolvedValue(5)
            vi.mocked(prisma.antrean.create).mockResolvedValue({ id: 'antrean-igd', no_antrean: 6 } as any)

            const res = await createAntrean(formData)
            expect(res.success).toBe(true)
            expect(res.error).toBeNull()
            expect(prisma.antrean.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    jenis_pelayanan: 'IGD',
                    triage_level: 'MERAH',
                    triage_skrining: 'Pendarahan hebat kepala, tidak sadarkan diri',
                    no_antrean: 6
                })
            })
        })

        it('should fail if jenis_pelayanan is IGD but no triage level is provided', async () => {
            const formData = new FormData()
            formData.append('id_pasien', 'pasien-1')
            formData.append('id_poli', 'poli-igd')
            formData.append('id_dokter', 'dokter-jaga')
            formData.append('jenis_pelayanan', 'IGD')

            const res = await createAntrean(formData)
            expect(res.success).toBe(false)
            expect(res.error).toContain('Tingkat triage wajib dipilih')
            expect(prisma.antrean.create).not.toHaveBeenCalled()
        })
    })

    describe('updateStatusAntrean', () => {
        it('should update queue status successfully', async () => {
            const res = await updateStatusAntrean('antrean-1', 'DIPANGGIL')
            expect(res.success).toBe(true)
            expect(res.error).toBeNull()
            expect(prisma.antrean.update).toHaveBeenCalledWith({
                where: { id: 'antrean-1' },
                data: { status: 'DIPANGGIL' }
            })
        })
    })
})
