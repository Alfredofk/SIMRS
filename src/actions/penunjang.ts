"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { checkActionRole, checkActionAuth } from "@/lib/auth-utils"

import { PENUNJANG_CATALOG } from "@/lib/penunjang-catalog"

export async function getPermintaanPenunjangList(filters: { jenis?: string; status?: string } = {}) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const list = await prisma.permintaanPenunjang.findMany({
            where: {
                AND: [
                    filters.jenis ? { jenis: filters.jenis } : {},
                    filters.status ? { status: filters.status } : {}
                ]
            },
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
                },
                items: true
            },
            orderBy: { createdAt: "desc" }
        })

        return { data: list as any[], error: null }
    } catch (error) {
        console.error("Error getPermintaanPenunjangList:", error)
        return { data: null, error: "Gagal mengambil daftar permintaan penunjang" }
    }
}

export async function createInpatientPenunjang(
    id_admisi: string,
    jenis: "LABORATORIUM" | "RADIOLOGI",
    tests: string[],
    catatan?: string
) {
    try {
        const auth = await checkActionRole(["ADMIN", "DOKTER"])
        if (!auth.authorized) {
            return { success: false, error: auth.error }
        }

        if (!id_admisi || !jenis || !tests || tests.length === 0) {
            return { success: false, error: "Data wajib (Admisi, Jenis, Tes) harus diisi" }
        }

        const admisi = await prisma.admisiRanap.findUnique({
            where: { id: id_admisi }
        })

        if (!admisi) {
            return { success: false, error: "Admisi rawat inap tidak ditemukan" }
        }

        if (admisi.status !== "RAWAT") {
            return { success: false, error: "Pasien sudah tidak dalam perawatan aktif" }
        }

        const catalog = PENUNJANG_CATALOG[jenis]

        await prisma.$transaction(async (tx) => {
            const permintaan = await tx.permintaanPenunjang.create({
                data: {
                    jenis,
                    id_pasien: admisi.id_pasien,
                    id_dokter: admisi.id_dokter_dpjp,
                    id_admisi,
                    status: "PENDING",
                    catatan
                }
            })

            for (const testName of tests) {
                const testMeta = catalog.find(t => t.nama === testName)
                if (!testMeta) throw new Error(`Tes '${testName}' tidak terdaftar di katalog`)

                await tx.permintaanPenunjangItem.create({
                    data: {
                        id_permintaan: permintaan.id,
                        nama_pemeriksaan: testName,
                        tarif: testMeta.tarif,
                        nilai_rujukan: testMeta.rujukan,
                        satuan: testMeta.satuan
                    }
                })
            }
        })

        revalidatePath("/rawat-inap")
        revalidatePath("/penunjang")
        return { success: true, error: null }
    } catch (error: any) {
        console.error("Error createInpatientPenunjang:", error)
        return { success: false, error: error.message || "Gagal membuat permintaan penunjang rawat inap" }
    }
}

export async function submitHasilPenunjang(
    id_permintaan: string,
    petugas_nama: string,
    items: { id: string; hasil_nilai: string; hasil_kesimpulan?: string }[]
) {
    try {
        const auth = await checkActionRole(["ADMIN", "DOKTER", "FARMASI"])
        if (!auth.authorized) {
            return { success: false, error: auth.error }
        }

        if (!id_permintaan || !petugas_nama || !items || items.length === 0) {
            return { success: false, error: "Data hasil pemeriksaan harus lengkap" }
        }

        await prisma.$transaction(async (tx) => {
            const permintaan = await tx.permintaanPenunjang.findUnique({
                where: { id: id_permintaan }
            })

            if (!permintaan) throw new Error("Permintaan penunjang tidak ditemukan")
            if (permintaan.status === "BATAL") throw new Error("Permintaan penunjang telah dibatalkan")

            for (const item of items) {
                await tx.permintaanPenunjangItem.update({
                    where: { id: item.id },
                    data: {
                        hasil_nilai: item.hasil_nilai,
                        hasil_kesimpulan: item.hasil_kesimpulan || null
                    }
                })
            }

            await tx.permintaanPenunjang.update({
                where: { id: id_permintaan },
                data: {
                    status: "SELESAI",
                    petugas_nama
                }
            })
        })

        revalidatePath("/penunjang")
        revalidatePath("/rawat-inap")
        revalidatePath("/kasir")
        return { success: true, error: null }
    } catch (error: any) {
        console.error("Error submitHasilPenunjang:", error)
        return { success: false, error: error.message || "Gagal menyimpan hasil penunjang" }
    }
}

export async function cancelPermintaanPenunjang(id_permintaan: string) {
    try {
        const auth = await checkActionRole(["ADMIN", "DOKTER"])
        if (!auth.authorized) {
            return { success: false, error: auth.error }
        }

        await prisma.$transaction(async (tx) => {
            const permintaan = await tx.permintaanPenunjang.findUnique({
                where: { id: id_permintaan },
                include: { items: true }
            })

            if (!permintaan) throw new Error("Permintaan tidak ditemukan")
            if (permintaan.status === "SELESAI") throw new Error("Permintaan sudah selesai dikerjakan, tidak dapat dibatalkan")
            if (permintaan.status === "BATAL") return // Sudah batal

            // Update status ke BATAL
            await tx.permintaanPenunjang.update({
                where: { id: id_permintaan },
                data: { status: "BATAL" }
            })

            // Jika merupakan pasien rawat jalan (outpatient), kurangi biaya penunjang dari Tagihan
            if (permintaan.id_antrean) {
                const rekamMedis = await tx.rekamMedis.findUnique({
                    where: { id_antrean: permintaan.id_antrean }
                })

                if (rekamMedis) {
                    const tagihan = await tx.tagihan.findUnique({
                        where: { id_rekam_medis: rekamMedis.id }
                    })

                    if (tagihan) {
                        const totalBatalCost = permintaan.items.reduce((sum, item) => sum + item.tarif, 0)
                        const newBiayaPenunjang = Math.max(0, tagihan.biaya_penunjang - totalBatalCost)
                        const newTotal = Math.max(0, tagihan.total_biaya - totalBatalCost)

                        await tx.tagihan.update({
                            where: { id: tagihan.id },
                            data: {
                                biaya_penunjang: newBiayaPenunjang,
                                total_biaya: newTotal
                            }
                        })
                    }
                }
            }
        })

        revalidatePath("/penunjang")
        revalidatePath("/rawat-inap")
        revalidatePath("/kasir")
        return { success: true, error: null }
    } catch (error: any) {
        console.error("Error cancelPermintaanPenunjang:", error)
        return { success: false, error: error.message || "Gagal membatalkan permintaan penunjang" }
    }
}
