"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { checkActionAuth, checkActionRole } from "@/lib/auth-utils"

// =========================================================================
// 1. Arsip Fisik Surat Actions
// =========================================================================
export async function getArsipList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { data: null, error: auth.error }

        const list = await prisma.arsipSurat.findMany({
            orderBy: { kode_arsip: "asc" }
        })
        return { data: list, error: null }
    } catch (e: any) {
        return { data: null, error: e.message || "Gagal memuat daftar arsip fisik" }
    }
}

export async function createArsip(data: {
    kode_arsip: string
    nama_arsip: string
    lokasi_penyimpanan: string
    deskripsi?: string | null
}) {
    try {
        const auth = await checkActionRole(["ADMIN", "PENDAFTARAN"])
        if (!auth.authorized) return { success: false, error: auth.error }

        if (!data.kode_arsip || !data.nama_arsip || !data.lokasi_penyimpanan) {
            return { success: false, error: "Kode arsip, nama arsip, dan lokasi penyimpanan wajib diisi." }
        }

        const existing = await prisma.arsipSurat.findUnique({
            where: { kode_arsip: data.kode_arsip }
        })
        if (existing) {
            return { success: false, error: `Kode arsip '${data.kode_arsip}' sudah digunakan.` }
        }

        await prisma.arsipSurat.create({
            data: {
                kode_arsip: data.kode_arsip,
                nama_arsip: data.nama_arsip,
                lokasi_penyimpanan: data.lokasi_penyimpanan,
                deskripsi: data.deskripsi || null
            }
        })

        revalidatePath("/surat")
        return { success: true, error: null }
    } catch (e: any) {
        return { success: false, error: e.message || "Gagal membuat arsip fisik" }
    }
}

// =========================================================================
// 2. Surat Masuk Actions
// =========================================================================
export async function getSuratMasukList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { data: null, error: auth.error }

        const list = await prisma.suratMasuk.findMany({
            include: { arsip: true },
            orderBy: { tgl_terima: "desc" }
        })
        return { data: list, error: null }
    } catch (e: any) {
        return { data: null, error: e.message || "Gagal memuat daftar surat masuk" }
    }
}

export async function createSuratMasuk(data: {
    no_surat: string
    pengirim: string
    tgl_surat: string
    tgl_terima: string
    perihal: string
    kategori: string
    id_arsip?: string | null
    disposisi_kepada?: string | null
    catatan?: string | null
}) {
    try {
        const auth = await checkActionRole(["ADMIN", "PENDAFTARAN"])
        if (!auth.authorized) return { success: false, error: auth.error }

        if (!data.no_surat || !data.pengirim || !data.tgl_surat || !data.tgl_terima || !data.perihal || !data.kategori) {
            return { success: false, error: "Nomor surat, pengirim, tgl surat, tgl terima, perihal, dan kategori wajib diisi." }
        }

        const count = await prisma.suratMasuk.count()
        const noAgenda = `AGD-M-${new Date().getFullYear()}-${String(count + 1).padStart(4, "0")}`

        await prisma.suratMasuk.create({
            data: {
                no_agenda: noAgenda,
                no_surat: data.no_surat,
                pengirim: data.pengirim,
                tgl_surat: new Date(data.tgl_surat),
                tgl_terima: new Date(data.tgl_terima),
                perihal: data.perihal,
                kategori: data.kategori,
                status: data.disposisi_kepada ? "DISPOSISI" : "BARU",
                id_arsip: data.id_arsip || null,
                disposisi_kepada: data.disposisi_kepada || null,
                catatan: data.catatan || null,
                petugas_nama: auth.session?.user?.name || "Petugas Administrasi"
            }
        })

        revalidatePath("/surat")
        return { success: true, error: null }
    } catch (e: any) {
        return { success: false, error: e.message || "Gagal mencatat surat masuk" }
    }
}

export async function updateDisposisiMasuk(id: string, kepada: string) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) return { success: false, error: auth.error }

        if (!kepada) {
            return { success: false, error: "Tujuan disposisi wajib diisi." }
        }

        await prisma.suratMasuk.update({
            where: { id },
            data: {
                disposisi_kepada: kepada,
                status: "DISPOSISI"
            }
        })

        revalidatePath("/surat")
        return { success: true, error: null }
    } catch (e: any) {
        return { success: false, error: e.message || "Gagal mengupdate disposisi surat" }
    }
}

// =========================================================================
// 3. Surat Keluar Actions
// =========================================================================
export async function getSuratKeluarList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { data: null, error: auth.error }

        const list = await prisma.suratKeluar.findMany({
            include: { arsip: true },
            orderBy: { tgl_surat: "desc" }
        })
        return { data: list, error: null }
    } catch (e: any) {
        return { data: null, error: e.message || "Gagal memuat daftar surat keluar" }
    }
}

export async function createSuratKeluar(data: {
    no_surat: string
    penerima: string
    tgl_surat: string
    perihal: string
    kategori: string
    id_arsip?: string | null
    penandatangan?: string | null
    catatan?: string | null
}) {
    try {
        const auth = await checkActionRole(["ADMIN", "PENDAFTARAN"])
        if (!auth.authorized) return { success: false, error: auth.error }

        if (!data.no_surat || !data.penerima || !data.tgl_surat || !data.perihal || !data.kategori) {
            return { success: false, error: "Nomor surat, penerima, tgl surat, perihal, dan kategori wajib diisi." }
        }

        const count = await prisma.suratKeluar.count()
        const noAgenda = `AGD-K-${new Date().getFullYear()}-${String(count + 1).padStart(4, "0")}`

        await prisma.suratKeluar.create({
            data: {
                no_agenda: noAgenda,
                no_surat: data.no_surat,
                penerima: data.penerima,
                tgl_surat: new Date(data.tgl_surat),
                perihal: data.perihal,
                kategori: data.kategori,
                status: "TERKIRIM",
                id_arsip: data.id_arsip || null,
                penandatangan: data.penandatangan || null,
                catatan: data.catatan || null,
                petugas_nama: auth.session?.user?.name || "Petugas Administrasi"
            }
        })

        revalidatePath("/surat")
        return { success: true, error: null }
    } catch (e: any) {
        return { success: false, error: e.message || "Gagal mencatat surat keluar" }
    }
}
