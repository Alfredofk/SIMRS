"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { checkActionAuth, checkActionRole } from "@/lib/auth-utils"

export async function getJadwalPraktekList(id_dokter?: string) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const list = await prisma.jadwalPraktek.findMany({
            where: id_dokter ? { id_dokter } : {},
            include: {
                dokter: {
                    include: {
                        poli: true
                    }
                }
            },
            orderBy: [
                { hari: "asc" },
                { jam_mulai: "asc" }
            ]
        })

        return { data: list, error: null }
    } catch (error) {
        console.error("Error getJadwalPraktekList:", error)
        return { data: null, error: "Gagal mengambil daftar jadwal praktek" }
    }
}

export async function createJadwalPraktek(data: {
    id_dokter: string
    hari: string
    jam_mulai: string
    jam_selesai: string
}) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { success: false, error: auth.error }
        }

        if (!data.id_dokter || !data.hari || !data.jam_mulai || !data.jam_selesai) {
            return { success: false, error: "Semua kolom utama wajib diisi" }
        }

        const jp = await prisma.jadwalPraktek.create({
            data: {
                id_dokter: data.id_dokter,
                hari: data.hari,
                jam_mulai: data.jam_mulai,
                jam_selesai: data.jam_selesai
            }
        })

        revalidatePath("/jadwal-dokter")
        revalidatePath("/pendaftaran")
        return { success: true, error: null, data: jp }
    } catch (error: any) {
        console.error("Error createJadwalPraktek:", error)
        return { success: false, error: error.message || "Gagal membuat jadwal praktek baru" }
    }
}

export async function deleteJadwalPraktek(id: string) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { success: false, error: auth.error }
        }

        await prisma.jadwalPraktek.delete({
            where: { id }
        })

        revalidatePath("/jadwal-dokter")
        revalidatePath("/pendaftaran")
        return { success: true, error: null }
    } catch (error: any) {
        console.error("Error deleteJadwalPraktek:", error)
        return { success: false, error: error.message || "Gagal menghapus jadwal praktek" }
    }
}
