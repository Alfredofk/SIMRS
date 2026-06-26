"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { checkActionRole, checkActionAuth } from "@/lib/auth-utils"

// 1. Pegawai (Employee) CRUD Actions
export async function getPegawaiList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const list = await prisma.pegawai.findMany({
            include: {
                user: true,
                dokter: true
            },
            orderBy: { nama: "asc" }
        })

        return { data: list, error: null }
    } catch (error) {
        console.error("Error getPegawaiList:", error)
        return { data: null, error: "Gagal mengambil data pegawai" }
    }
}

export async function createPegawai(data: {
    nik: string
    nama: string
    jabatan: string
    status_kepegawaian: string
    gaji_pokok: number
    tunjangan_jabatan: number
    tunjangan_makan: number
    id_user?: string | null
    id_dokter?: string | null
}) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        // Validate unique NIK
        const existing = await prisma.pegawai.findUnique({
            where: { nik: data.nik }
        })
        if (existing) {
            return { data: null, error: "NIK pegawai sudah terdaftar." }
        }

        const newPegawai = await prisma.pegawai.create({
            data: {
                nik: data.nik,
                nama: data.nama,
                jabatan: data.jabatan,
                status_kepegawaian: data.status_kepegawaian,
                gaji_pokok: data.gaji_pokok,
                tunjangan_jabatan: data.tunjangan_jabatan,
                tunjangan_makan: data.tunjangan_makan,
                id_user: data.id_user || null,
                id_dokter: data.id_dokter || null
            }
        })

        revalidatePath("/kepegawaian")
        return { data: newPegawai, error: null }
    } catch (error) {
        console.error("Error createPegawai:", error)
        return { data: null, error: "Gagal menambah data pegawai baru" }
    }
}

export async function updatePegawai(
    id: string,
    data: {
        nik: string
        nama: string
        jabatan: string
        status_kepegawaian: string
        gaji_pokok: number
        tunjangan_jabatan: number
        tunjangan_makan: number
        id_user?: string | null
        id_dokter?: string | null
    }
) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const existing = await prisma.pegawai.findUnique({
            where: { nik: data.nik }
        })
        if (existing && existing.id !== id) {
            return { data: null, error: "NIK pegawai sudah digunakan oleh pegawai lain." }
        }

        const updated = await prisma.pegawai.update({
            where: { id },
            data: {
                nik: data.nik,
                nama: data.nama,
                jabatan: data.jabatan,
                status_kepegawaian: data.status_kepegawaian,
                gaji_pokok: data.gaji_pokok,
                tunjangan_jabatan: data.tunjangan_jabatan,
                tunjangan_makan: data.tunjangan_makan,
                id_user: data.id_user || null,
                id_dokter: data.id_dokter || null
            }
        })

        revalidatePath("/kepegawaian")
        return { data: updated, error: null }
    } catch (error) {
        console.error("Error updatePegawai:", error)
        return { data: null, error: "Gagal memperbarui data pegawai" }
    }
}

// 2. Presensi Actions
export async function getPresensiList(params?: { id_pegawai?: string; tgl?: string }) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const where: any = {}
        if (params?.id_pegawai && params.id_pegawai !== "ALL") {
            where.id_pegawai = params.id_pegawai
        }
        if (params?.tgl) {
            const date = new Date(params.tgl)
            date.setHours(0, 0, 0, 0)
            where.tanggal = date
        }

        const list = await prisma.presensiPegawai.findMany({
            where,
            include: {
                pegawai: true
            },
            orderBy: [
                { tanggal: "desc" },
                { jam_masuk: "desc" }
            ]
        })

        return { data: list, error: null }
    } catch (error) {
        console.error("Error getPresensiList:", error)
        return { data: null, error: "Gagal mengambil data log presensi" }
    }
}

export async function createPresensiManual(data: {
    id_pegawai: string
    tanggal: string
    jam_masuk?: string | null
    jam_pulang?: string | null
    status: string
    catatan?: string
}) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const date = new Date(data.tanggal)
        date.setHours(0, 0, 0, 0)

        // Check if log already exists
        const existing = await prisma.presensiPegawai.findUnique({
            where: {
                id_pegawai_tanggal: {
                    id_pegawai: data.id_pegawai,
                    tanggal: date
                }
            }
        })

        const tMasuk = data.jam_masuk ? new Date(`${data.tanggal}T${data.jam_masuk}`) : null
        const tPulang = data.jam_pulang ? new Date(`${data.tanggal}T${data.jam_pulang}`) : null

        let result
        if (existing) {
            result = await prisma.presensiPegawai.update({
                where: { id: existing.id },
                data: {
                    jam_masuk: tMasuk,
                    jam_pulang: tPulang,
                    status: data.status,
                    catatan: data.catatan || null,
                    metode: "MANUAL"
                }
            })
        } else {
            result = await prisma.presensiPegawai.create({
                data: {
                    id_pegawai: data.id_pegawai,
                    tanggal: date,
                    jam_masuk: tMasuk,
                    jam_pulang: tPulang,
                    status: data.status,
                    catatan: data.catatan || null,
                    metode: "MANUAL"
                }
            })
        }

        revalidatePath("/kepegawaian")
        return { data: result, error: null }
    } catch (error) {
        console.error("Error createPresensiManual:", error)
        return { data: null, error: "Gagal mengoreksi data presensi pegawai" }
    }
}

// 3. Payroll / Slip Gaji Actions
export async function getSlipGajiList(periode?: string) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const where: any = {}
        if (periode && periode !== "ALL") {
            where.periode = periode
        }

        const list = await prisma.slipGaji.findMany({
            where,
            include: {
                pegawai: true
            },
            orderBy: { periode: "desc" }
        })

        return { data: list, error: null }
    } catch (error) {
        console.error("Error getSlipGajiList:", error)
        return { data: null, error: "Gagal mengambil data slip gaji" }
    }
}

export async function generateMonthlyPayroll(periode: string) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { data: false, error: auth.error }
        }

        // Parse month and year (Format: MM-YYYY, e.g. "06-2026")
        const [monthStr, yearStr] = periode.split("-")
        const month = parseInt(monthStr, 10)
        const year = parseInt(yearStr, 10)

        if (isNaN(month) || isNaN(year) || month < 1 || month > 12) {
            return { data: false, error: "Format periode salah. Harus MM-YYYY" }
        }

        const startDate = new Date(year, month - 1, 1)
        const endDate = new Date(year, month, 0, 23, 59, 59, 999)

        const allPegawai = await prisma.pegawai.findMany()

        await prisma.$transaction(async (tx) => {
            for (const peg of allPegawai) {
                // 1. Hitung hari Hadir/Terlambat
                const hadirCount = await tx.presensiPegawai.count({
                    where: {
                        id_pegawai: peg.id,
                        tanggal: { gte: startDate, lte: endDate },
                        status: { in: ["HADIR", "TERLAMBAT"] }
                    }
                })

                // Standard target hari kerja per bulan = 20 hari
                const alpaCount = Math.max(0, 20 - hadirCount)

                // Tunjangan Kehadiran = Rp 25.000 per hari hadir
                const tunjKehadiran = hadirCount * 25000
                // Potongan Alpa = Rp 100.000 per hari alpa
                const potAlpa = alpaCount * 100000

                // Total Penerimaan = Pokok + Jabatan + Makan + Kehadiran - Potongan
                const totalDiterima = Math.max(0, peg.gaji_pokok + peg.tunjangan_jabatan + peg.tunjangan_makan + tunjKehadiran - potAlpa)

                await tx.slipGaji.upsert({
                    where: {
                        id_pegawai_periode: {
                            id_pegawai: peg.id,
                            periode: periode
                        }
                    },
                    update: {
                        gaji_pokok: peg.gaji_pokok,
                        tunjangan_jabatan: peg.tunjangan_jabatan,
                        tunjangan_kehadiran: tunjKehadiran,
                        potongan_alpa: potAlpa,
                        total_diterima: totalDiterima
                    },
                    create: {
                        id_pegawai: peg.id,
                        periode: periode,
                        gaji_pokok: peg.gaji_pokok,
                        tunjangan_jabatan: peg.tunjangan_jabatan,
                        tunjangan_kehadiran: tunjKehadiran,
                        potongan_alpa: potAlpa,
                        total_diterima: totalDiterima,
                        status: "PENDING"
                    }
                })
            }
        })

        revalidatePath("/kepegawaian")
        return { data: true, error: null }
    } catch (error) {
        console.error("Error generateMonthlyPayroll:", error)
        return { data: false, error: "Gagal memproses penggajian bulanan" }
    }
}

export async function bayarSlipGaji(id: string) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const updated = await prisma.slipGaji.update({
            where: { id },
            data: {
                status: "LUNAS",
                tgl_transfer: new Date()
            }
        })

        revalidatePath("/kepegawaian")
        return { data: updated, error: null }
    } catch (error) {
        console.error("Error bayarSlipGaji:", error)
        return { data: null, error: "Gagal mencatat pembayaran slip gaji" }
    }
}

// 4. K3 Rumah Sakit Actions
export async function getMcuList(id_pegawai?: string) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const where: any = {}
        if (id_pegawai && id_pegawai !== "ALL") {
            where.id_pegawai = id_pegawai
        }

        const list = await prisma.mcuPegawai.findMany({
            where,
            include: {
                pegawai: true
            },
            orderBy: { tgl_pemeriksaan: "desc" }
        })

        return { data: list, error: null }
    } catch (error) {
        console.error("Error getMcuList:", error)
        return { data: null, error: "Gagal mengambil data MCU pegawai" }
    }
}

export async function createMcuRecord(data: {
    id_pegawai: string
    tensi_darah: string
    berat_badan: number
    tinggi_badan: number
    kadar_gula?: number | null
    kolesterol?: number | null
    kesimpulan: string
    catatan_medis?: string
    petugas_pemeriksa: string
}) {
    try {
        const auth = await checkActionRole(["ADMIN", "FARMASI"])
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const mcu = await prisma.mcuPegawai.create({
            data: {
                id_pegawai: data.id_pegawai,
                tgl_pemeriksaan: new Date(),
                tensi_darah: data.tensi_darah,
                berat_badan: data.berat_badan,
                tinggi_badan: data.tinggi_badan,
                kadar_gula: data.kadar_gula || null,
                kolesterol: data.kolesterol || null,
                kesimpulan: data.kesimpulan,
                catatan_medis: data.catatan_medis || null,
                petugas_pemeriksa: data.petugas_pemeriksa
            }
        })

        revalidatePath("/kepegawaian")
        return { data: mcu, error: null }
    } catch (error) {
        console.error("Error createMcuRecord:", error)
        return { data: null, error: "Gagal menyimpan rekam MCU karyawan" }
    }
}

export async function getInsidenList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const list = await prisma.laporanInsidenK3.findMany({
            include: {
                pegawai: true
            },
            orderBy: { tgl_kejadian: "desc" }
        })

        return { data: list, error: null }
    } catch (error) {
        console.error("Error getInsidenList:", error)
        return { data: null, error: "Gagal mengambil data laporan insiden K3" }
    }
}

export async function createInsidenReport(data: {
    id_pegawai_terlibat: string
    lokasi: string
    deskripsi: string
    tingkat_bahaya: string
    tindakan_segera?: string
    pelapor_nama: string
}) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const insiden = await prisma.laporanInsidenK3.create({
            data: {
                id_pegawai_terlibat: data.id_pegawai_terlibat,
                lokasi: data.lokasi,
                deskripsi: data.deskripsi,
                tingkat_bahaya: data.tingkat_bahaya,
                tindakan_segera: data.tindakan_segera || null,
                pelapor_nama: data.pelapor_nama,
                status: "PENDING"
            }
        })

        revalidatePath("/kepegawaian")
        return { data: insiden, error: null }
    } catch (error) {
        console.error("Error createInsidenReport:", error)
        return { data: null, error: "Gagal mengirimkan laporan kecelakaan kerja" }
    }
}

export async function updateInsidenStatus(id: string, status: string) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const updated = await prisma.laporanInsidenK3.update({
            where: { id },
            data: { status }
        })

        revalidatePath("/kepegawaian")
        return { data: updated, error: null }
    } catch (error) {
        console.error("Error updateInsidenStatus:", error)
        return { data: null, error: "Gagal memperbarui status investigasi K3" }
    }
}
