"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { checkActionAuth, checkActionRole } from "@/lib/auth-utils"

export async function getRujukanList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const list = await prisma.rujukan.findMany({
            include: {
                pasien: true,
                dokter: true,
                antrean: {
                    include: {
                        poli: true
                    }
                },
                admisi: {
                    include: {
                        kamar: true
                    }
                }
            },
            orderBy: { tgl_rujukan: "desc" }
        })

        return { data: list, error: null }
    } catch (error) {
        console.error("Error getRujukanList:", error)
        return { data: null, error: "Gagal mengambil daftar rujukan" }
    }
}

export async function createRujukan(data: {
    jenis: "MASUK" | "KELUAR"
    id_pasien: string
    id_dokter: string
    no_rujukan: string
    faskes_asal_tujuan: string
    diagnosa: string
    tgl_rujukan: string
    catatan?: string | null
    id_antrean?: string | null
    id_admisi?: string | null
}) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { success: false, error: auth.error }
        }

        if (!data.id_pasien || !data.id_dokter || !data.no_rujukan || !data.faskes_asal_tujuan || !data.diagnosa || !data.tgl_rujukan) {
            return { success: false, error: "Semua kolom utama wajib diisi" }
        }

        // Validate uniqueness of no_rujukan
        const existing = await prisma.rujukan.findUnique({
            where: { no_rujukan: data.no_rujukan }
        })
        if (existing) {
            return { success: false, error: `Nomor rujukan '${data.no_rujukan}' sudah terdaftar` }
        }

        const rujukan = await prisma.rujukan.create({
            data: {
                jenis: data.jenis,
                id_pasien: data.id_pasien,
                id_dokter: data.id_dokter,
                no_rujukan: data.no_rujukan,
                faskes_asal_tujuan: data.faskes_asal_tujuan,
                diagnosa: data.diagnosa,
                tgl_rujukan: new Date(data.tgl_rujukan),
                catatan: data.catatan || null,
                id_antrean: data.id_antrean || null,
                id_admisi: data.id_admisi || null
            }
        })

        revalidatePath("/rujukan")
        return { success: true, error: null, data: rujukan }
    } catch (error: any) {
        console.error("Error createRujukan:", error)
        return { success: false, error: error.message || "Gagal membuat rujukan baru" }
    }
}
