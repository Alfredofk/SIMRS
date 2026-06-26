"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { checkActionRole, checkActionAuth } from "@/lib/auth-utils"

export async function getAntreans(id_dokter?: string) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const whereClause = id_dokter ? { id_dokter } : {}
        const antreans = await prisma.antrean.findMany({
            where: whereClause,
            include: {
                pasien: true,
                poli: true,
                dokter: true,
            },
            orderBy: { createdAt: 'desc' }
        })
        return { data: antreans, error: null }
    } catch (error) {
        return { data: null, error: "Gagal mengambil data antrean" }
    }
}

export async function createAntrean(formData: FormData) {
    try {
        const auth = await checkActionRole(["ADMIN", "PENDAFTARAN"])
        if (!auth.authorized) {
            return { success: false, error: auth.error }
        }

        const id_pasien = formData.get("id_pasien") as string
        const id_poli = formData.get("id_poli") as string
        const id_dokter = formData.get("id_dokter") as string
        const pembiayaan = formData.get("pembiayaan") as string || "UMUM"
        const no_sep = formData.get("no_sep") as string || null
        const no_rujukan = formData.get("no_rujukan") as string || null
        
        const tipe_registrasi = formData.get("tipe_registrasi") as string || "WALK_IN"
        const jenis_pelayanan = formData.get("jenis_pelayanan") as string || "RALAN"
        const tgl_booking_str = formData.get("tgl_booking") as string || null
        const triage_level = formData.get("triage_level") as string || null
        const triage_skrining = formData.get("triage_skrining") as string || null

        if (!id_pasien || !id_poli || !id_dokter) {
            return { success: false, error: "Pasien, Poli, dan Dokter wajib dipilih" }
        }

        if (tipe_registrasi === "BOOKING" && !tgl_booking_str) {
            return { success: false, error: "Tanggal rencana booking wajib dipilih untuk registrasi online/booking." }
        }

        if (jenis_pelayanan === "IGD" && !triage_level) {
            return { success: false, error: "Tingkat triage wajib dipilih untuk registrasi IGD." }
        }

        const tgl_booking = tgl_booking_str ? new Date(tgl_booking_str) : null

        // Algoritma Generate Nomor Antrean per Poli per Hari Ini:
        // 1. Dapatkan tanggal hari ini mulai dari jam 00:00:00 s.d 23:59:59
        const startOfDay = new Date()
        startOfDay.setHours(0, 0, 0, 0)

        const endOfDay = new Date()
        endOfDay.setHours(23, 59, 59, 999)

        // 2. Hitung jumlah antrean yang sudah ada di poli tsb pada hari ini
        const countAntreanHariIni = await prisma.antrean.count({
            where: {
                id_poli: id_poli,
                tanggal: {
                    gte: startOfDay,
                    lte: endOfDay,
                }
            }
        })

        // 3. Nomor antrean baru = jumlah saat ini + 1
        const nextNoAntrean = countAntreanHariIni + 1

        const newAntrean = await prisma.antrean.create({
            data: {
                id_pasien,
                id_poli,
                id_dokter,
                no_antrean: nextNoAntrean,
                status: "MENUNGGU",
                pembiayaan,
                no_sep,
                no_rujukan,
                tipe_registrasi,
                jenis_pelayanan,
                tgl_booking,
                triage_level,
                triage_skrining
            }
        })

        revalidatePath("/pendaftaran")
        return { success: true, data: newAntrean, error: null }
    } catch (error) {
        console.error(error)
        return { success: false, error: "Terjadi kesalahan saat membuat antrean" }
    }
}

export async function updateStatusAntrean(id: string, newStatus: string) {
    try {
        const auth = await checkActionRole(["ADMIN", "PENDAFTARAN", "DOKTER"])
        if (!auth.authorized) {
            return { success: false, error: auth.error }
        }

        await prisma.antrean.update({
            where: { id },
            data: { status: newStatus } // e.g., DIPANGGIL, SELESAI, BATAL
        })
        revalidatePath("/pendaftaran")
        return { success: true, error: null }
    } catch (error) {
        return { success: false, error: "Gagal mengupdate status" }
    }
}
