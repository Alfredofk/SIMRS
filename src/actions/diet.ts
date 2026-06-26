"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { checkActionAuth } from "@/lib/auth-utils"

export async function getDietList(id_admisi: string) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const list = await prisma.dietPasien.findMany({
            where: { id_admisi },
            orderBy: { tgl_diet: "desc" }
        })

        return { data: list, error: null }
    } catch (error) {
        console.error("Error getDietList:", error)
        return { data: null, error: "Gagal mengambil data diet harian" }
    }
}

export async function upsertDietPasien(data: {
    id_admisi: string
    tgl_diet: string
    pagi?: string | null
    siang?: string | null
    malam?: string | null
    catatan?: string | null
    petugas_nama: string
}) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { success: false, error: auth.error }
        }

        if (!data.id_admisi || !data.tgl_diet || !data.petugas_nama) {
            return { success: false, error: "Admisi, Tanggal, dan Petugas wajib diisi" }
        }

        const rawDate = new Date(data.tgl_diet)
        // Normalize to midnight UTC/Local
        const tglDiet = new Date(Date.UTC(rawDate.getFullYear(), rawDate.getMonth(), rawDate.getDate()))

        const diet = await prisma.dietPasien.upsert({
            where: {
                id_admisi_tgl_diet: {
                    id_admisi: data.id_admisi,
                    tgl_diet: tglDiet
                }
            },
            update: {
                pagi: data.pagi || null,
                siang: data.siang || null,
                malam: data.malam || null,
                catatan: data.catatan || null,
                petugas_nama: data.petugas_nama
            },
            create: {
                id_admisi: data.id_admisi,
                tgl_diet: tglDiet,
                pagi: data.pagi || null,
                siang: data.siang || null,
                malam: data.malam || null,
                catatan: data.catatan || null,
                petugas_nama: data.petugas_nama
            }
        })

        revalidatePath("/rawat-inap")
        return { success: true, error: null, data: diet }
    } catch (error: any) {
        console.error("Error upsertDietPasien:", error)
        return { success: false, error: error.message || "Gagal menyimpan diet harian" }
    }
}
