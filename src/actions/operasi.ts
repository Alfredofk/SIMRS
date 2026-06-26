"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { checkActionRole, checkActionAuth } from "@/lib/auth-utils"

export async function getPermintaanOperasiList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const list = await prisma.operasi.findMany({
            include: {
                pasien: true,
                dokterOperator: true,
                dokterAnestesi: true,
                dokterAnak: true,
                admisi: {
                    include: {
                        kamar: true
                    }
                },
                antrean: {
                    include: {
                        poli: true
                    }
                }
            },
            orderBy: { tgl_rencana: "desc" }
        })

        return { data: list, error: null }
    } catch (error) {
        console.error("Error getPermintaanOperasiList:", error)
        return { data: null, error: "Gagal mengambil daftar permintaan operasi" }
    }
}

export async function createOperasi(data: {
    jenis: "OPERASI" | "VK"
    id_pasien: string
    id_dokter_operator: string
    id_dokter_anestesi?: string | null
    id_dokter_anak?: string | null
    nama_tindakan: string
    tgl_rencana: string
    catatan?: string | null
    biaya_operasi: number
    biaya_anestesi?: number
    biaya_sewa_ok?: number
    id_antrean?: string | null
    id_admisi?: string | null
}) {
    try {
        const auth = await checkActionRole(["ADMIN", "DOKTER"])
        if (!auth.authorized) {
            return { success: false, error: auth.error }
        }

        if (!data.id_pasien || !data.id_dokter_operator || !data.nama_tindakan || !data.tgl_rencana) {
            return { success: false, error: "Data wajib (Pasien, Dokter Operator, Tindakan, Tgl Rencana) harus diisi" }
        }

        const tglRencana = new Date(data.tgl_rencana)
        const count = await prisma.operasi.count()
        const no_operasi = `OP-${data.jenis}-${tglRencana.getFullYear()}-${String(count + 1).padStart(4, "0")}`

        const bOp = Number(data.biaya_operasi) || 0
        const bAn = Number(data.biaya_anestesi) || 0
        const bOk = Number(data.biaya_sewa_ok) || 0
        const total = bOp + bAn + bOk

        const op = await prisma.operasi.create({
            data: {
                no_operasi,
                jenis: data.jenis,
                id_pasien: data.id_pasien,
                id_dokter_operator: data.id_dokter_operator,
                id_dokter_anestesi: data.id_dokter_anestesi || null,
                id_dokter_anak: data.id_dokter_anak || null,
                nama_tindakan: data.nama_tindakan,
                tgl_rencana: tglRencana,
                status: "PENDING",
                biaya_operasi: bOp,
                biaya_anestesi: bAn,
                biaya_sewa_ok: bOk,
                total_biaya: total,
                catatan: data.catatan || null,
                id_antrean: data.id_antrean || null,
                id_admisi: data.id_admisi || null
            }
        })

        // If outpatient (Ralan) and a Tagihan already exists for this antrean, update the Tagihan
        if (data.id_antrean) {
            const rm = await prisma.rekamMedis.findFirst({
                where: { id_antrean: data.id_antrean }
            })
            if (rm) {
                const tagihan = await prisma.tagihan.findUnique({
                    where: { id_rekam_medis: rm.id }
                })
                if (tagihan) {
                    await prisma.tagihan.update({
                        where: { id: tagihan.id },
                        data: {
                            biaya_operasi: { increment: total },
                            total_biaya: { increment: total }
                        }
                    })
                }
            }
        }

        revalidatePath("/operasi")
        revalidatePath("/rawat-inap")
        revalidatePath("/kasir")
        return { success: true, error: null, data: op }
    } catch (error: any) {
        console.error("Error createOperasi:", error)
        return { success: false, error: error.message || "Gagal membuat jadwal operasi/VK" }
    }
}

export async function submitRealisasiOperasi(
    id: string,
    data: {
        tgl_realisasi: string
        hasil_kesimpulan: string
        petugas_nama: string
        biaya_operasi?: number
        biaya_anestesi?: number
        biaya_sewa_ok?: number
    }
) {
    try {
        const auth = await checkActionRole(["ADMIN", "DOKTER"])
        if (!auth.authorized) {
            return { success: false, error: auth.error }
        }

        const op = await prisma.operasi.findUnique({
            where: { id }
        })

        if (!op) {
            return { success: false, error: "Tindakan operasi tidak ditemukan" }
        }

        if (op.status === "BATAL") {
            return { success: false, error: "Operasi telah dibatalkan, tidak dapat direalisasikan" }
        }

        const bOp = data.biaya_operasi !== undefined ? Number(data.biaya_operasi) : op.biaya_operasi
        const bAn = data.biaya_anestesi !== undefined ? Number(data.biaya_anestesi) : op.biaya_anestesi
        const bOk = data.biaya_sewa_ok !== undefined ? Number(data.biaya_sewa_ok) : op.biaya_sewa_ok
        const newTotal = bOp + bAn + bOk
        const diff = newTotal - op.total_biaya

        await prisma.$transaction(async (tx) => {
            await tx.operasi.update({
                where: { id },
                data: {
                    tgl_realisasi: new Date(data.tgl_realisasi),
                    hasil_kesimpulan: data.hasil_kesimpulan,
                    petugas_nama: data.petugas_nama,
                    status: "SELESAI",
                    biaya_operasi: bOp,
                    biaya_anestesi: bAn,
                    biaya_sewa_ok: bOk,
                    total_biaya: newTotal
                }
            })

            // If outpatient (Ralan) and a Tagihan already exists for this antrean, adjust the Tagihan
            if (op.id_antrean) {
                const rm = await tx.rekamMedis.findFirst({
                    where: { id_antrean: op.id_antrean }
                })
                if (rm) {
                    const tagihan = await tx.tagihan.findUnique({
                        where: { id_rekam_medis: rm.id }
                    })
                    if (tagihan) {
                        await tx.tagihan.update({
                            where: { id: tagihan.id },
                            data: {
                                biaya_operasi: { increment: diff },
                                total_biaya: { increment: diff }
                            }
                        })
                    }
                }
            }

            // If inpatient (Ranap) and checkout already completed (meaning TagihanRanap exists)
            if (op.id_admisi) {
                const tagihanRanap = await tx.tagihanRanap.findUnique({
                    where: { id_admisi: op.id_admisi }
                })
                if (tagihanRanap) {
                    await tx.tagihanRanap.update({
                        where: { id: tagihanRanap.id },
                        data: {
                            biaya_operasi: { increment: diff },
                            total_tagihan: { increment: diff },
                            net_tagihan: { increment: diff }
                        }
                    })
                }
            }
        })

        revalidatePath("/operasi")
        revalidatePath("/rawat-inap")
        revalidatePath("/kasir")
        return { success: true, error: null }
    } catch (error: any) {
        console.error("Error submitRealisasiOperasi:", error)
        return { success: false, error: error.message || "Gagal merealisasikan tindakan operasi" }
    }
}

export async function cancelOperasi(id: string) {
    try {
        const auth = await checkActionRole(["ADMIN", "DOKTER"])
        if (!auth.authorized) {
            return { success: false, error: auth.error }
        }

        const op = await prisma.operasi.findUnique({
            where: { id }
        })

        if (!op) {
            return { success: false, error: "Operasi tidak ditemukan" }
        }

        if (op.status === "SELESAI") {
            return { success: false, error: "Operasi sudah selesai dikerjakan, tidak dapat dibatalkan" }
        }

        if (op.status === "BATAL") {
            return { success: true, error: null } // already cancelled
        }

        await prisma.$transaction(async (tx) => {
            await tx.operasi.update({
                where: { id },
                data: { status: "BATAL" }
            })

            // If outpatient (Ralan), deduct from Tagihan
            if (op.id_antrean) {
                const rm = await tx.rekamMedis.findFirst({
                    where: { id_antrean: op.id_antrean }
                })
                if (rm) {
                    const tagihan = await tx.tagihan.findUnique({
                        where: { id_rekam_medis: rm.id }
                    })
                    if (tagihan) {
                        const newBiayaOperasi = Math.max(0, tagihan.biaya_operasi - op.total_biaya)
                        const newTotal = Math.max(0, tagihan.total_biaya - op.total_biaya)
                        await tx.tagihan.update({
                            where: { id: tagihan.id },
                            data: {
                                biaya_operasi: newBiayaOperasi,
                                total_biaya: newTotal
                            }
                        })
                    }
                }
            }

            // If inpatient (Ranap) and TagihanRanap already exists
            if (op.id_admisi) {
                const tagihanRanap = await tx.tagihanRanap.findUnique({
                    where: { id_admisi: op.id_admisi }
                })
                if (tagihanRanap) {
                    const newBiayaOperasi = Math.max(0, tagihanRanap.biaya_operasi - op.total_biaya)
                    const newTotal = Math.max(0, tagihanRanap.total_tagihan - op.total_biaya)
                    const newNet = Math.max(0, tagihanRanap.net_tagihan - op.total_biaya)
                    await tx.tagihanRanap.update({
                        where: { id: tagihanRanap.id },
                        data: {
                            biaya_operasi: newBiayaOperasi,
                            total_tagihan: newTotal,
                            net_tagihan: newNet
                        }
                    })
                }
            }
        })

        revalidatePath("/operasi")
        revalidatePath("/rawat-inap")
        revalidatePath("/kasir")
        return { success: true, error: null }
    } catch (error: any) {
        console.error("Error cancelOperasi:", error)
        return { success: false, error: error.message || "Gagal membatalkan jadwal operasi" }
    }
}
