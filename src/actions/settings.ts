"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { checkActionAuth, checkActionRole } from "@/lib/auth-utils"
import bcrypt from "bcryptjs"
import { Role } from "@prisma/client"

// =========================================================================
// 1. Audit Trail Tracker Helpers
// =========================================================================
export async function logAppAction(action: string, details: string) {
    try {
        const auth = await checkActionAuth()
        const username = auth.authorized && auth.session?.user?.username ? auth.session.user.username : "system"
        const role = auth.authorized && auth.session?.user?.role ? auth.session.user.role : "SYSTEM"
        
        await prisma.trackerAplikasi.create({
            data: {
                username,
                role,
                action,
                details,
                ip_address: "127.0.0.1" // Mock standard localhost IP
            }
        })
        return { success: true }
    } catch (e: any) {
        console.error("Failed to log app action:", e)
        return { success: false, error: e.message }
    }
}

export async function getTrackerLogs() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { data: null, error: auth.error }

        const logs = await prisma.trackerAplikasi.findMany({
            orderBy: { createdAt: "desc" }
        })
        return { data: logs, error: null }
    } catch (e: any) {
        return { data: null, error: e.message || "Gagal memuat log tracker" }
    }
}

// =========================================================================
// 2. Application Settings (Profile, RM, VEDIKA, etc.)
// =========================================================================
export async function getAppSettings() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { data: null, error: auth.error }

        const settings = await prisma.appSettings.findMany()
        // Convert to key-value object
        const settingsMap: Record<string, string> = {}
        settings.forEach(s => {
            settingsMap[s.key] = s.value
        })
        return { data: settingsMap, error: null }
    } catch (e: any) {
        return { data: null, error: e.message || "Gagal memuat pengaturan aplikasi" }
    }
}

export async function updateAppSettings(settingsList: { key: string; value: string }[]) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) return { success: false, error: auth.error }

        await prisma.$transaction(
            settingsList.map(s => 
                prisma.appSettings.upsert({
                    where: { key: s.key },
                    update: { value: s.value },
                    create: { key: s.key, value: s.value }
                })
            )
        )

        // Log action
        const keysUpdated = settingsList.map(s => s.key).join(", ")
        await logAppAction("UPDATE_SETTINGS", `Mengubah parameter pengaturan: [${keysUpdated}]`)

        revalidatePath("/pengaturan")
        return { success: true, error: null }
    } catch (e: any) {
        return { success: false, error: e.message || "Gagal menyimpan pengaturan" }
    }
}

// =========================================================================
// 3. User Management
// =========================================================================
export async function getUsersList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { data: null, error: auth.error }

        const users = await prisma.user.findMany({
            select: {
                id: true,
                username: true,
                nama: true,
                role: true,
                id_dokter: true,
                createdAt: true,
                dokter: {
                    select: { nama: true }
                }
            },
            orderBy: { username: "asc" }
        })
        return { data: users, error: null }
    } catch (e: any) {
        return { data: null, error: e.message || "Gagal memuat daftar user" }
    }
}

export async function createUser(data: {
    username: string
    nama: string
    role: Role
    id_dokter?: string | null
    passwordBaru: string
}) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) return { success: false, error: auth.error }

        if (!data.username || !data.nama || !data.passwordBaru || !data.role) {
            return { success: false, error: "Username, Nama, Role, dan Password wajib diisi." }
        }

        // Check duplicate
        const existing = await prisma.user.findUnique({
            where: { username: data.username }
        })
        if (existing) {
            return { success: false, error: `Username '${data.username}' sudah terdaftar.` }
        }

        const hashedPassword = await bcrypt.hash(data.passwordBaru, 10)

        const newUser = await prisma.user.create({
            data: {
                username: data.username,
                nama: data.nama,
                role: data.role,
                password: hashedPassword,
                id_dokter: data.id_dokter || null
            }
        })

        await logAppAction("CREATE_USER", `Membuat user baru: ${data.username} dengan role ${data.role}`)

        revalidatePath("/pengaturan")
        return { success: true, error: null }
    } catch (e: any) {
        return { success: false, error: e.message || "Gagal membuat user" }
    }
}

export async function updateUserRole(id: string, role: Role) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) return { success: false, error: auth.error }

        const user = await prisma.user.findUnique({ where: { id } })
        if (!user) {
            return { success: false, error: "User tidak ditemukan" }
        }

        if (user.username === auth.session?.user?.username) {
            return { success: false, error: "Anda tidak bisa mengubah role Anda sendiri." }
        }

        await prisma.user.update({
            where: { id },
            data: { role }
        })

        await logAppAction("UPDATE_USER_ROLE", `Mengubah role user '${user.username}' menjadi ${role}`)

        revalidatePath("/pengaturan")
        return { success: true, error: null }
    } catch (e: any) {
        return { success: false, error: e.message || "Gagal memperbarui role user" }
    }
}

// =========================================================================
// 4. Tariff / Price Settings
// =========================================================================
export async function getTarifLayananList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { data: null, error: auth.error }

        const list = await prisma.tarifLayanan.findMany({
            orderBy: [{ kategori: "asc" }, { nama: "asc" }]
        })
        return { data: list, error: null }
    } catch (e: any) {
        return { data: null, error: e.message || "Gagal memuat tarif pelayanan" }
    }
}

export async function updateTarifLayanan(id: string, data: {
    nama: string
    tarif: number
    rujukan?: string | null
    satuan?: string | null
    deskripsi?: string | null
}) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) return { success: false, error: auth.error }

        if (!data.nama || data.tarif === undefined) {
            return { success: false, error: "Nama dan Tarif wajib diisi." }
        }

        const original = await prisma.tarifLayanan.findUnique({ where: { id } })
        if (!original) {
            return { success: false, error: "Tarif layanan tidak ditemukan." }
        }

        await prisma.tarifLayanan.update({
            where: { id },
            data: {
                nama: data.nama,
                tarif: Number(data.tarif),
                rujukan: data.rujukan || null,
                satuan: data.satuan || null,
                deskripsi: data.deskripsi || null
            }
        })

        await logAppAction("UPDATE_TARIFF", `Mengubah tarif '${data.nama}' dari Rp ${original.tarif} menjadi Rp ${data.tarif}`)

        revalidatePath("/pengaturan")
        return { success: true, error: null }
    } catch (e: any) {
        return { success: false, error: e.message || "Gagal memperbarui tarif pelayanan" }
    }
}
