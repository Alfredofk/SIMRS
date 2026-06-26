"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { checkActionRole, checkActionAuth } from "@/lib/auth-utils"

export async function getObats() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const obats = await prisma.obat.findMany({
            orderBy: { nama_obat: 'asc' }
        })
        return { data: obats, error: null }
    } catch (error) {
        return { data: null, error: "Gagal mengambil data obat" }
    }
}

export async function createObat(formData: FormData) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { success: false, error: auth.error }
        }

        const kode_obat = formData.get("kode_obat") as string
        const nama_obat = formData.get("nama_obat") as string
        const harga_str = formData.get("harga") as string
        const stok_str = formData.get("stok") as string

        if (!kode_obat || !nama_obat || !harga_str || !stok_str) {
            return { error: "Semua field wajib diisi" }
        }

        const harga = parseFloat(harga_str)
        const stok = parseInt(stok_str, 10)
        const stok_minimal = formData.get("stok_minimal") ? parseInt(formData.get("stok_minimal") as string, 10) : 10
        const no_batch = formData.get("no_batch") as string || null
        const tgl_kadaluarsa_str = formData.get("tgl_kadaluarsa") as string || null
        const tgl_kadaluarsa = tgl_kadaluarsa_str ? new Date(tgl_kadaluarsa_str) : null

        await prisma.obat.create({
            data: {
                kode_obat,
                nama_obat,
                harga,
                stok,
                stok_minimal,
                no_batch,
                tgl_kadaluarsa,
            }
        })

        revalidatePath("/master/obat")
        return { success: true, error: null }
    } catch (error) {
        console.error(error)
        return { success: false, error: "Gagal menyimpan obat atau Kode Obat sudah ada" }
    }
}

export async function deleteObat(id: string) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { success: false, error: auth.error }
        }

        await prisma.obat.delete({
            where: { id }
        })
        revalidatePath("/master/obat")
        return { success: true, error: null }
    } catch (error) {
        return { success: false, error: "Gagal menghapus obat" }
    }
}

export async function updateObat(id: string, formData: FormData) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { success: false, error: auth.error }
        }

        const kode_obat = formData.get("kode_obat") as string
        const nama_obat = formData.get("nama_obat") as string
        const harga_str = formData.get("harga") as string
        const stok_str = formData.get("stok") as string
        const stok_minimal_str = formData.get("stok_minimal") as string

        if (!kode_obat || !nama_obat || !harga_str || !stok_str) {
            return { error: "Kode, Nama, Harga, dan Stok wajib diisi" }
        }

        const no_batch = formData.get("no_batch") as string || null
        const tgl_kadaluarsa_str = formData.get("tgl_kadaluarsa") as string || null
        const tgl_kadaluarsa = tgl_kadaluarsa_str ? new Date(tgl_kadaluarsa_str) : null

        await prisma.obat.update({
            where: { id },
            data: {
                kode_obat,
                nama_obat,
                harga: parseFloat(harga_str),
                stok: parseInt(stok_str, 10),
                stok_minimal: parseInt(stok_minimal_str, 10) || 10,
                no_batch,
                tgl_kadaluarsa,
            }
        })

        revalidatePath("/master/obat")
        return { success: true, error: null }
    } catch (error) {
        console.error(error)
        return { success: false, error: "Gagal memperbarui data obat" }
    }
}

export async function bulkCreateObat(data: { kode_obat: string, nama_obat: string, harga: any, stok: any, stok_minimal?: any }[]) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { error: auth.error }
        }

        const validData = data.filter(d => d.kode_obat && d.nama_obat && d.harga !== undefined && d.stok !== undefined)
        
        if (validData.length === 0) return { error: "Tidak ada data valid untuk diimport" }

        const preparedData = validData.map(d => ({
            kode_obat: String(d.kode_obat),
            nama_obat: String(d.nama_obat),
            harga: parseFloat(d.harga),
            stok: parseInt(d.stok, 10),
            stok_minimal: d.stok_minimal ? parseInt(d.stok_minimal, 10) : 10
        }))

        await prisma.obat.createMany({
            data: preparedData,
            skipDuplicates: true
        })

        revalidatePath("/master/obat")
        return { success: true, count: validData.length }
    } catch (error) {
        console.error(error)
        return { error: "Gagal melakukan import bulk (Cek format angka atau duplikasi Kode Obat)" }
    }
}
