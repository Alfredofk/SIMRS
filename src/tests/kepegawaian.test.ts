import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
    getPegawaiList,
    createPegawai,
    updatePegawai,
    getPresensiList,
    createPresensiManual,
    getSlipGajiList,
    generateMonthlyPayroll,
    bayarSlipGaji,
    getMcuList,
    createMcuRecord,
    getInsidenList,
    createInsidenReport,
    updateInsidenStatus
} from '../actions/kepegawaian'
import { POST as iotPresensiPost } from '../app/api/presensi/iot/route'
import prisma from '../lib/prisma'
import { getServerSession } from 'next-auth'

// Mock prisma
vi.mock('../lib/prisma', () => ({
    default: {
        pegawai: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn()
        },
        presensiPegawai: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            count: vi.fn()
        },
        slipGaji: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            upsert: vi.fn()
        },
        mcuPegawai: {
            findMany: vi.fn(),
            create: vi.fn()
        },
        laporanInsidenK3: {
            findMany: vi.fn(),
            create: vi.fn(),
            update: vi.fn()
        },
        $transaction: vi.fn((callback) => callback(prisma))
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

describe('Kepegawaian & K3 (Presensi IoT, Payroll, K3) Module Tests', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        // Default authenticated user (ADMIN role)
        vi.mocked(getServerSession).mockResolvedValue({
            user: { id: 'admin-id', username: 'admin', role: 'ADMIN', name: 'Administrator' }
        })
    })

    describe('1. Pegawai CRUD actions', () => {
        it('should get pegawai list for authenticated users', async () => {
            const mockList = [
                { id: 'peg1', nik: 'PEG-001', nama: 'Budi' }
            ]
            vi.mocked(prisma.pegawai.findMany).mockResolvedValue(mockList as any)

            const res = await getPegawaiList()
            expect(res.data).toEqual(mockList)
            expect(res.error).toBeNull()
            expect(prisma.pegawai.findMany).toHaveBeenCalled()
        })

        it('should block getPegawaiList if not authenticated', async () => {
            vi.mocked(getServerSession).mockResolvedValue(null)

            const res = await getPegawaiList()
            expect(res.data).toBeNull()
            expect(res.error).toContain('Sesi Anda telah berakhir')
        })

        it('should create a new pegawai if role is ADMIN', async () => {
            const data = {
                nik: 'PEG-001',
                nama: 'Budi',
                jabatan: 'PERAWAT',
                status_kepegawaian: 'TETAP',
                gaji_pokok: 4000000,
                tunjangan_jabatan: 500000,
                tunjangan_makan: 300000
            }

            vi.mocked(prisma.pegawai.findUnique).mockResolvedValue(null)
            vi.mocked(prisma.pegawai.create).mockResolvedValue({ id: 'peg1', ...data } as any)

            const res = await createPegawai(data)
            expect(res.data).toBeDefined()
            expect(res.error).toBeNull()
            expect(prisma.pegawai.create).toHaveBeenCalledWith({
                data: {
                    ...data,
                    id_user: null,
                    id_dokter: null
                }
            })
        })

        it('should block createPegawai if not ADMIN', async () => {
            vi.mocked(getServerSession).mockResolvedValue({
                user: { id: 'user1', username: 'user1', role: 'PENDAFTARAN', name: 'User' }
            })

            const res = await createPegawai({
                nik: 'PEG-001',
                nama: 'Budi',
                jabatan: 'PERAWAT',
                status_kepegawaian: 'TETAP',
                gaji_pokok: 4000000,
                tunjangan_jabatan: 500000,
                tunjangan_makan: 300000
            })
            expect(res.data).toBeNull()
            expect(res.error).toContain('Akses ditolak')
        })

        it('should return error if NIK is already registered', async () => {
            const data = {
                nik: 'PEG-001',
                nama: 'Budi',
                jabatan: 'PERAWAT',
                status_kepegawaian: 'TETAP',
                gaji_pokok: 4000000,
                tunjangan_jabatan: 500000,
                tunjangan_makan: 300000
            }

            vi.mocked(prisma.pegawai.findUnique).mockResolvedValue({ id: 'peg-existing', nik: 'PEG-001' } as any)

            const res = await createPegawai(data)
            expect(res.data).toBeNull()
            expect(res.error).toBe('NIK pegawai sudah terdaftar.')
        })

        it('should update pegawai if role is ADMIN', async () => {
            const data = {
                nik: 'PEG-001',
                nama: 'Budi Updated',
                jabatan: 'PERAWAT',
                status_kepegawaian: 'TETAP',
                gaji_pokok: 4500000,
                tunjangan_jabatan: 600000,
                tunjangan_makan: 350000
            }

            vi.mocked(prisma.pegawai.findUnique).mockResolvedValue(null)
            vi.mocked(prisma.pegawai.update).mockResolvedValue({ id: 'peg1', ...data } as any)

            const res = await updatePegawai('peg1', data)
            expect(res.data).toBeDefined()
            expect(res.error).toBeNull()
            expect(prisma.pegawai.update).toHaveBeenCalledWith({
                where: { id: 'peg1' },
                data: {
                    ...data,
                    id_user: null,
                    id_dokter: null
                }
            })
        })
    })

    describe('2. Presensi actions', () => {
        it('should get presensi list for authenticated users', async () => {
            const mockPresensi = [{ id: 'p1', id_pegawai: 'peg1', tanggal: new Date() }]
            vi.mocked(prisma.presensiPegawai.findMany).mockResolvedValue(mockPresensi as any)

            const res = await getPresensiList()
            expect(res.data).toEqual(mockPresensi)
            expect(res.error).toBeNull()
        })

        it('should create manual presensi correction if role is ADMIN', async () => {
            const data = {
                id_pegawai: 'peg1',
                tanggal: '2026-06-23',
                jam_masuk: '08:00',
                jam_pulang: '16:00',
                status: 'HADIR',
                catatan: 'Hadir terlambat karena macet'
            }

            vi.mocked(prisma.presensiPegawai.findUnique).mockResolvedValue(null)
            vi.mocked(prisma.presensiPegawai.create).mockResolvedValue({ id: 'p1', ...data } as any)

            const res = await createPresensiManual(data)
            expect(res.data).toBeDefined()
            expect(res.error).toBeNull()
            expect(prisma.presensiPegawai.create).toHaveBeenCalled()
        })

        it('should update manual presensi correction if record already exists', async () => {
            const data = {
                id_pegawai: 'peg1',
                tanggal: '2026-06-23',
                status: 'SAKIT',
                catatan: 'Surat sakit terlampir'
            }

            vi.mocked(prisma.presensiPegawai.findUnique).mockResolvedValue({ id: 'p-existing', status: 'HADIR' } as any)
            vi.mocked(prisma.presensiPegawai.update).mockResolvedValue({ id: 'p-existing', ...data } as any)

            const res = await createPresensiManual(data)
            expect(res.data).toBeDefined()
            expect(res.error).toBeNull()
            expect(prisma.presensiPegawai.update).toHaveBeenCalled()
        })
    })

    describe('3. Payroll & Slip Gaji actions', () => {
        it('should generate monthly payroll correctly', async () => {
            const mockPegawaiList = [
                {
                    id: 'peg1',
                    nik: 'PEG-001',
                    nama: 'Budi',
                    gaji_pokok: 3000000,
                    tunjangan_jabatan: 500000,
                    tunjangan_makan: 300000
                }
            ]

            vi.mocked(prisma.pegawai.findMany).mockResolvedValue(mockPegawaiList as any)
            vi.mocked(prisma.presensiPegawai.count).mockResolvedValue(18) // 18 days present -> 2 alpa

            const res = await generateMonthlyPayroll('06-2026')
            expect(res.data).toBe(true)
            expect(res.error).toBeNull()

            // Verification of payroll math:
            // hadirCount = 18 -> alpaCount = max(0, 20 - 18) = 2.
            // tunjKehadiran = 18 * 25000 = 450000.
            // potAlpa = 2 * 100000 = 200000.
            // totalDiterima = 3000000 + 500000 + 300000 + 450000 - 200000 = 4050000.
            expect(prisma.slipGaji.upsert).toHaveBeenCalledWith({
                where: {
                    id_pegawai_periode: {
                        id_pegawai: 'peg1',
                        periode: '06-2026'
                    }
                },
                update: expect.objectContaining({
                    gaji_pokok: 3000000,
                    tunjangan_jabatan: 500000,
                    tunjangan_kehadiran: 450000,
                    potongan_alpa: 200000,
                    total_diterima: 4050000
                }),
                create: expect.objectContaining({
                    id_pegawai: 'peg1',
                    periode: '06-2026',
                    gaji_pokok: 3000000,
                    tunjangan_jabatan: 500000,
                    tunjangan_kehadiran: 450000,
                    potongan_alpa: 200000,
                    total_diterima: 4050000,
                    status: 'PENDING'
                })
            })
        })

        it('should settle/pay slip gaji correctly', async () => {
            vi.mocked(prisma.slipGaji.update).mockResolvedValue({ id: 'slip1', status: 'LUNAS' } as any)

            const res = await bayarSlipGaji('slip1')
            expect(res.data).toBeDefined()
            expect(res.data?.status).toBe('LUNAS')
            expect(res.error).toBeNull()
        })
    })

    describe('4. K3 & MCU actions', () => {
        it('should create MCU record if user is ADMIN or FARMASI', async () => {
            const data = {
                id_pegawai: 'peg1',
                tensi_darah: '120/80',
                berat_badan: 65,
                tinggi_badan: 170,
                kadar_gula: 95,
                kolesterol: 180,
                kesimpulan: 'FIT',
                catatan_medis: 'Kondisi sehat walafiat',
                petugas_pemeriksa: 'dr. Siti'
            }

            vi.mocked(prisma.mcuPegawai.create).mockResolvedValue({ id: 'mcu1', ...data } as any)

            const res = await createMcuRecord(data)
            expect(res.data).toBeDefined()
            expect(res.error).toBeNull()
            expect(prisma.mcuPegawai.create).toHaveBeenCalled()
        })

        it('should block createMcuRecord if role is not allowed', async () => {
            vi.mocked(getServerSession).mockResolvedValue({
                user: { id: 'u1', username: 'kasir1', role: 'KASIR', name: 'Kasir' }
            })

            const res = await createMcuRecord({
                id_pegawai: 'peg1',
                tensi_darah: '120/80',
                berat_badan: 65,
                tinggi_badan: 170,
                kesimpulan: 'FIT',
                petugas_pemeriksa: 'dr. Siti'
            })
            expect(res.data).toBeNull()
            expect(res.error).toContain('Akses ditolak')
        })

        it('should allow any authenticated user to create K3 incident report', async () => {
            const data = {
                id_pegawai_terlibat: 'peg1',
                lokasi: 'Ruang UGD',
                deskripsi: 'Terpeleset genangan air di lantai UGD',
                tingkat_bahaya: 'KUNING',
                tindakan_segera: 'Dibersihkan dan diberi tanda peringatan',
                pelapor_nama: 'Perawat Ahmad'
            }

            vi.mocked(prisma.laporanInsidenK3.create).mockResolvedValue({ id: 'ins1', ...data, status: 'PENDING' } as any)

            const res = await createInsidenReport(data)
            expect(res.data).toBeDefined()
            expect(res.error).toBeNull()
            expect(prisma.laporanInsidenK3.create).toHaveBeenCalled()
        })

        it('should update insiden status if user is ADMIN', async () => {
            vi.mocked(prisma.laporanInsidenK3.update).mockResolvedValue({ id: 'ins1', status: 'INVESTIGASI' } as any)

            const res = await updateInsidenStatus('ins1', 'INVESTIGASI')
            expect(res.data).toBeDefined()
            expect(res.data?.status).toBe('INVESTIGASI')
            expect(res.error).toBeNull()
        })
    })

    describe('5. IoT API Route POST /api/presensi/iot', () => {
        const SECURE_TOKEN = "simrs_iot_secret_2026"

        beforeEach(() => {
            process.env.PRESENSI_IOT_TOKEN = SECURE_TOKEN
        })

        const makeRequest = (body: any) => {
            return new Request('http://localhost/api/presensi/iot', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            })
        }

        it('should return 400 if nik or token is missing', async () => {
            const req = makeRequest({ nik: 'PEG-001' })
            const response = await iotPresensiPost(req)
            const result = await response.json()

            expect(response.status).toBe(400)
            expect(result.error).toContain('NIK dan Token wajib disertakan')
        })

        it('should return 401 if token is invalid', async () => {
            const req = makeRequest({ nik: 'PEG-001', token: 'wrong-token' })
            const response = await iotPresensiPost(req)
            const result = await response.json()

            expect(response.status).toBe(401)
            expect(result.error).toContain('Token pengaman salah')
        })

        it('should return 404 if employee is not found', async () => {
            vi.mocked(prisma.pegawai.findUnique).mockResolvedValue(null)

            const req = makeRequest({ nik: 'PEG-NONEXISTENT', token: SECURE_TOKEN })
            const response = await iotPresensiPost(req)
            const result = await response.json()

            expect(response.status).toBe(404)
            expect(result.error).toContain('tidak ditemukan')
        })

        it('should Clock In employee if no existing presence log for today', async () => {
            vi.mocked(prisma.pegawai.findUnique).mockResolvedValue({ id: 'peg1', nama: 'Budi', nik: 'PEG-001' } as any)
            vi.mocked(prisma.presensiPegawai.findUnique).mockResolvedValue(null)
            vi.mocked(prisma.presensiPegawai.create).mockResolvedValue({ id: 'p1' } as any)

            const req = makeRequest({ nik: 'PEG-001', token: SECURE_TOKEN })
            const response = await iotPresensiPost(req)
            const result = await response.json()

            expect(response.status).toBe(200)
            expect(result.message).toContain('Clock In')
            expect(result.pegawai).toBe('Budi')
            expect(prisma.presensiPegawai.create).toHaveBeenCalled()
        })

        it('should Clock Out employee if clock-in exists but no clock-out today', async () => {
            vi.mocked(prisma.pegawai.findUnique).mockResolvedValue({ id: 'peg1', nama: 'Budi', nik: 'PEG-001' } as any)
            vi.mocked(prisma.presensiPegawai.findUnique).mockResolvedValue({
                id: 'p1',
                id_pegawai: 'peg1',
                jam_masuk: new Date(),
                jam_pulang: null
            } as any)
            vi.mocked(prisma.presensiPegawai.update).mockResolvedValue({ id: 'p1', jam_pulang: new Date() } as any)

            const req = makeRequest({ nik: 'PEG-001', token: SECURE_TOKEN })
            const response = await iotPresensiPost(req)
            const result = await response.json()

            expect(response.status).toBe(200)
            expect(result.message).toContain('Clock Out')
            expect(prisma.presensiPegawai.update).toHaveBeenCalled()
        })

        it('should return complete message if both clock-in and clock-out exist today', async () => {
            vi.mocked(prisma.pegawai.findUnique).mockResolvedValue({ id: 'peg1', nama: 'Budi', nik: 'PEG-001' } as any)
            vi.mocked(prisma.presensiPegawai.findUnique).mockResolvedValue({
                id: 'p1',
                id_pegawai: 'peg1',
                jam_masuk: new Date(),
                jam_pulang: new Date()
            } as any)

            const req = makeRequest({ nik: 'PEG-001', token: SECURE_TOKEN })
            const response = await iotPresensiPost(req)
            const result = await response.json()

            expect(response.status).toBe(200)
            expect(result.message).toContain('sudah lengkap')
        })
    })
})
