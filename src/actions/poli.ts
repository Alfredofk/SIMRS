"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { checkActionRole, checkActionAuth } from "@/lib/auth-utils"

export async function getPolis() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const polis = await prisma.poli.findMany({
            orderBy: { createdAt: 'desc' }
        })
        return { data: polis, error: null }
    } catch (error) {
        return { data: null, error: "Gagal mengambil data poli" }
    }
}

export async function createPoli(formData: FormData) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { success: false, error: auth.error }
        }

        const nama_poli = formData.get("nama_poli") as string
        const kode_poli = formData.get("kode_poli") as string
        const deskripsi = formData.get("deskripsi") as string

        if (!nama_poli || !kode_poli) {
            return { error: "Nama dan Kode Poli wajib diisi" }
        }

        await prisma.poli.create({
            data: {
                nama_poli,
                kode_poli,
                deskripsi,
            }
        })

        revalidatePath("/master/poli")
        return { success: true, error: null }
    } catch (error) {
        console.error(error)
        return { success: false, error: "Gagal atau Kode Poli sudah ada" }
    }
}

export async function deletePoli(id: string) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { success: false, error: auth.error }
        }

        await prisma.poli.delete({
            where: { id }
        })
        revalidatePath("/master/poli")
        return { success: true, error: null }
    } catch (error) {
        return { success: false, error: "Gagal menghapus poli" }
    }
}
export async function updatePoli(id: string, formData: FormData) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { success: false, error: auth.error }
        }

        const nama_poli = formData.get("nama_poli") as string
        const kode_poli = formData.get("kode_poli") as string
        const deskripsi = formData.get("deskripsi") as string

        if (!nama_poli || !kode_poli) {
            return { error: "Nama dan Kode Poli wajib diisi" }
        }

        await prisma.poli.update({
            where: { id },
            data: {
                nama_poli,
                kode_poli,
                deskripsi,
            }
        })

        revalidatePath("/master/poli")
        return { success: true, error: null }
    } catch (error) {
        console.error(error)
        return { success: false, error: "Gagal memperbarui poli" }
    }
}

export async function bulkCreatePoli(data: { nama_poli: string, kode_poli: string, deskripsi?: string }[]) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { error: auth.error }
        }

        // Simple validation
        const validData = data.filter(d => d.nama_poli && d.kode_poli)
        
        if (validData.length === 0) return { error: "Tidak ada data valid untuk diimport" }

        await prisma.poli.createMany({
            data: validData,
            skipDuplicates: true
        })

        revalidatePath("/master/poli")
        return { success: true, count: validData.length }
    } catch (error) {
        console.error(error)
        return { error: "Gagal melakukan import bulk" }
    }
}
