"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { checkActionRole, checkActionAuth } from "@/lib/auth-utils"
import { logAppAction } from "./settings"

export async function getPasiens() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const pasiens = await prisma.pasien.findMany({
            orderBy: { createdAt: 'desc' }
        })
        return { data: pasiens, error: null }
    } catch (error) {
        return { data: null, error: "Gagal mengambil data pasien" }
    }
}

export async function createPasien(formData: FormData) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { success: false, error: auth.error }
        }

        const nik = formData.get("nik") as string
        const nama = formData.get("nama") as string
        const tgl_lahir = formData.get("tgl_lahir") as string
        const alamat = formData.get("alamat") as string
        const no_telp = formData.get("no_telp") as string
        const no_kartu_bpjs = formData.get("no_kartu_bpjs") as string || null
        const status_bpjs = formData.get("status_bpjs") as string || null

        if (!nik || !nama || !tgl_lahir) {
            return { error: "NIK, Nama, dan Tanggal Lahir wajib diisi" }
        }

        // Auto generate No Rekam Medis (Format: RM-YYYYMMDD-RandomID)
        const randomId = Math.floor(1000 + Math.random() * 9000)
        const dateFormatted = new Date().toISOString().slice(0, 10).replace(/-/g, '')
        const no_rekam_medis = `RM-${dateFormatted}-${randomId}`

        await prisma.pasien.create({
            data: {
                nik,
                nama,
                no_rekam_medis,
                tgl_lahir: new Date(tgl_lahir),
                alamat,
                no_telp,
                no_kartu_bpjs,
                status_bpjs,
            }
        })

        await logAppAction("CREATE_PASIEN", `Mendaftarkan pasien baru: ${nama} (${no_rekam_medis})`)

        revalidatePath("/master/pasien")
        return { success: true, error: null }
    } catch (error) {
        console.error(error)
        return { success: false, error: "Gagal menyimpan pasien atau NIK sudah terdaftar" }
    }
}

export async function deletePasien(id: string) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { success: false, error: auth.error }
        }

        await prisma.pasien.delete({
            where: { id }
        })
        await logAppAction("DELETE_PASIEN", `Menghapus data pasien dengan ID: ${id}`)

        revalidatePath("/master/pasien")
        return { success: true, error: null }
    } catch (error) {
        return { success: false, error: "Gagal menghapus pasien" }
    }
}

export async function updatePasien(id: string, formData: FormData) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { success: false, error: auth.error }
        }

        const nik = formData.get("nik") as string
        const nama = formData.get("nama") as string
        const tgl_lahir = formData.get("tgl_lahir") as string
        const alamat = formData.get("alamat") as string
        const no_telp = formData.get("no_telp") as string
        const no_kartu_bpjs = formData.get("no_kartu_bpjs") as string || null
        const status_bpjs = formData.get("status_bpjs") as string || null

        if (!nik || !nama || !tgl_lahir) {
            return { error: "NIK, Nama, dan Tanggal Lahir wajib diisi" }
        }

        await prisma.pasien.update({
            where: { id },
            data: {
                nik,
                nama,
                tgl_lahir: new Date(tgl_lahir),
                alamat,
                no_telp,
                no_kartu_bpjs,
                status_bpjs,
            }
        })

        await logAppAction("UPDATE_PASIEN", `Memperbarui data pasien: ${nama} (NIK: ${nik})`)

        revalidatePath("/master/pasien")
        return { success: true, error: null }
    } catch (error) {
        console.error(error)
        return { success: false, error: "Gagal memperbarui data pasien" }
    }
}

export async function bulkCreatePasien(data: { nik: string, nama: string, tgl_lahir: any, alamat?: string, no_telp?: string }[]) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { error: auth.error }
        }

        const validData = data.filter(d => d.nik && d.nama && d.tgl_lahir)
        
        if (validData.length === 0) return { error: "Tidak ada data valid untuk diimport" }

        const preparedData = validData.map(d => {
            const randomId = Math.floor(1000 + Math.random() * 9000)
            const dateFormatted = new Date().toISOString().slice(0, 10).replace(/-/g, '')
            return {
                ...d,
                tgl_lahir: new Date(d.tgl_lahir),
                no_rekam_medis: `RM-${dateFormatted}-${randomId}`
            }
        })

        await prisma.pasien.createMany({
            data: preparedData,
            skipDuplicates: true
        })

        revalidatePath("/master/pasien")
        return { success: true, count: validData.length }
    } catch (error) {
        console.error(error)
        return { error: "Gagal melakukan import bulk (Cek format tanggal atau duplikasi NIK)" }
    }
}
