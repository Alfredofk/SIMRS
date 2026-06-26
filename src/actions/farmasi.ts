"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { checkActionRole, checkActionAuth } from "@/lib/auth-utils"

export async function getResepPending() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        // Ambil rekam medis yang: 1) Memiliki resepItems, 2) Tagihan belum lunas
        const rekamMedis = await prisma.rekamMedis.findMany({
            where: {
                resepItems: {
                    some: {} // Memiliki setidaknya 1 item obat
                },
                tagihan: {
                    status: "BELUM_DIBAYAR",
                }
            },
            include: {
                pasien: true,
                dokter: true,
                tagihan: true,
                resepItems: {
                    include: {
                        obat: true,
                        racikanItems: {
                            include: {
                                obat: true
                            }
                        }
                    }
                }
            },
            orderBy: { createdAt: 'asc' }
        })
        return { data: rekamMedis, error: null }
    } catch (error) {
        console.error("Error getResepPending:", error)
        return { data: null, error: "Gagal mengambil data resep" }
    }
}

export async function prosesBiayaObat(formData: FormData) {
    try {
        const auth = await checkActionRole(["ADMIN", "FARMASI"])
        if (!auth.authorized) {
            return { success: false, error: auth.error }
        }

        const id_tagihan = formData.get("id_tagihan") as string
        const biaya_obat_str = formData.get("biaya_obat") as string

        if (!id_tagihan || !biaya_obat_str) {
            return { error: "Tagihan dan nominal biaya obat wajib diisi" }
        }

        const biaya_obat = parseFloat(biaya_obat_str)

        // Cari tagihan saat ini untuk mendapatkan biaya periksa
        const tagihan = await prisma.tagihan.findUnique({
            where: { id: id_tagihan }
        })

        if (!tagihan) {
            return { error: "Tagihan tidak ditemukan" }
        }

        const total_biaya = tagihan.biaya_periksa + biaya_obat

        await prisma.tagihan.update({
            where: { id: id_tagihan },
            data: {
                biaya_obat,
                total_biaya
            }
        })

        revalidatePath("/farmasi")
        revalidatePath("/kasir")
        return { success: true, error: null }
    } catch (error) {
        console.error(error)
        return { success: false, error: "Gagal memproses biaya obat" }
    }
}
