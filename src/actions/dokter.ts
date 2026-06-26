"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { checkActionRole, checkActionAuth } from "@/lib/auth-utils"

export async function getDokters() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const dokters = await prisma.dokter.findMany({
            include: {
                poli: true // Join dengan tabel Poli untuk mendapatkan nama poli
            },
            orderBy: { createdAt: 'desc' }
        })
        return { data: dokters, error: null }
    } catch (error) {
        return { data: null, error: "Gagal mengambil data dokter" }
    }
}

export async function createDokter(formData: FormData) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { success: false, error: auth.error }
        }

        const nama = formData.get("nama") as string
        const sip = formData.get("sip") as string
        const spesialisasi = formData.get("spesialisasi") as string
        const id_poli = formData.get("id_poli") as string
        const jadwal = formData.get("jadwal") as string

        if (!nama || !sip || !spesialisasi || !id_poli) {
            return { error: "Semua kolom wajib diisi (Nama, SIP, Spesialisasi, Poli)" }
        }

        await prisma.dokter.create({
            data: {
                nama,
                sip,
                spesialisasi,
                id_poli,
                jadwal,
            }
        })

        revalidatePath("/master/dokter")
        return { success: true, error: null }
    } catch (error) {
        console.error(error)
        return { success: false, error: "Gagal menyimpan data dokter" }
    }
}

export async function deleteDokter(id: string) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { success: false, error: auth.error }
        }

        await prisma.dokter.delete({
            where: { id }
        })
        revalidatePath("/master/dokter")
        return { success: true, error: null }
    } catch (error) {
        return { success: false, error: "Gagal menghapus dokter" }
    }
}

export async function updateDokter(id: string, formData: FormData) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { success: false, error: auth.error }
        }

        const nama = formData.get("nama") as string
        const sip = formData.get("sip") as string
        const spesialisasi = formData.get("spesialisasi") as string
        const id_poli = formData.get("id_poli") as string
        const jadwal = formData.get("jadwal") as string

        if (!nama || !sip || !spesialisasi || !id_poli) {
            return { error: "Nama, SIP, Spesialisasi, dan Poli wajib diisi" }
        }

        await prisma.dokter.update({
            where: { id },
            data: {
                nama,
                sip,
                spesialisasi,
                id_poli,
                jadwal,
            }
        })

        revalidatePath("/master/dokter")
        return { success: true, error: null }
    } catch (error) {
        console.error(error)
        return { success: false, error: "Gagal memperbarui data dokter" }
    }
}

export async function bulkCreateDokter(data: { nama: string, sip: string, spesialisasi: string, id_poli: string, jadwal?: string }[]) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { error: auth.error }
        }

        const validData = data.filter(d => d.nama && d.sip && d.id_poli)
        
        if (validData.length === 0) return { error: "Tidak ada data valid untuk diimport" }

        await prisma.dokter.createMany({
            data: validData,
            skipDuplicates: true
        })

        revalidatePath("/master/dokter")
        return { success: true, count: validData.length }
    } catch (error) {
        console.error(error)
        return { error: "Gagal melakukan import bulk (Cek apakah SIP sudah ada atau ID Poli tidak valid)" }
    }
}
