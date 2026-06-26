"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { checkActionRole, checkActionAuth } from "@/lib/auth-utils"
import { postJournalEntry } from "./keuangan"

export async function getTagihanPending() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const tagihan = await prisma.tagihan.findMany({
            where: {
                status: "BELUM_DIBAYAR"
            },
            include: {
                rekamMedis: {
                    include: {
                        pasien: true,
                        dokter: true,
                        icd10: true,
                        icd9: true,
                        resepItems: {
                            include: { 
                                obat: true,
                                racikanItems: {
                                    include: { obat: true }
                                }
                            }
                        },
                        antrean: {
                            include: {
                                poli: true
                            }
                        }
                    }
                }
            },
            orderBy: { createdAt: 'asc' }
        })
        return { data: tagihan as any[], error: null }
    } catch (error) {
        console.error("Error in getTagihanPending:", error)
        return { data: null, error: "Gagal mengambil data tagihan" }
    }
}

export async function lunasiTagihan(id: string) {
    try {
        const auth = await checkActionRole(["ADMIN", "KASIR"])
        if (!auth.authorized) {
            return { success: false, error: auth.error }
        }

        await prisma.$transaction(async (tx) => {
            // 1. Ambil data tagihan beserta rekam medis dan resep
            const tagihan = await tx.tagihan.findUnique({
                where: { id },
                include: {
                    rekamMedis: {
                        include: {
                            pasien: true,
                            antrean: true,
                            resepItems: {
                                include: {
                                    racikanItems: true
                                }
                            }
                        }
                    }
                }
            }) as any

            if (!tagihan) throw new Error("Tagihan tidak ditemukan")
            if (tagihan.status === "LUNAS") return // Sudah lunas

            // 2. Potong Stok Obat & Buat Log Inventori
            for (const item of tagihan.rekamMedis.resepItems) {
                if (item.is_racikan) {
                    for (const r of item.racikanItems) {
                        const totalQty = r.jumlah * item.jumlah
                        await tx.obat.update({
                            where: { id: r.id_obat },
                            data: {
                                stok: {
                                    decrement: totalQty
                                }
                            }
                        })

                        await tx.logInventori.create({
                            data: {
                                id_obat: r.id_obat,
                                perubahan: -totalQty,
                                keterangan: `Resep Racikan RM: ${tagihan.rekamMedis.id}`
                            }
                        })
                    }
                } else if (item.id_obat) {
                    await tx.obat.update({
                        where: { id: item.id_obat },
                        data: {
                            stok: {
                                decrement: item.jumlah
                            }
                        }
                    })

                    await tx.logInventori.create({
                        data: {
                            id_obat: item.id_obat,
                            perubahan: -item.jumlah,
                            keterangan: `Resep RM: ${tagihan.rekamMedis.id}`
                        }
                    })
                }
            }

            // 2.5. Post Keuangan Journal Entry
            if (tx.akunRekening && tx.jurnalKeuangan && tagihan.rekamMedis) {
                const payType = tagihan.rekamMedis.antrean?.pembiayaan === "BPJS" ? "BPJS" : "UMUM"
                const akunDebet = await tx.akunRekening.findUnique({
                    where: { kode: payType === "BPJS" ? "104" : "102" }
                })
                const akunRalan = await tx.akunRekening.findUnique({ where: { kode: "401" } })
                const akunObat = await tx.akunRekening.findUnique({ where: { kode: "405" } })
                const akunPenunjang = await tx.akunRekening.findUnique({ where: { kode: "403" } })
                const akunOperasi = await tx.akunRekening.findUnique({ where: { kode: "404" } })

                const journalItems = []
                if (akunDebet) {
                    journalItems.push({ id_akun: akunDebet.id, debit: tagihan.total_biaya, kredit: 0 })
                }
                if (tagihan.biaya_periksa > 0 && akunRalan) {
                    journalItems.push({ id_akun: akunRalan.id, debit: 0, kredit: tagihan.biaya_periksa })
                }
                if (tagihan.biaya_obat > 0 && akunObat) {
                    journalItems.push({ id_akun: akunObat.id, debit: 0, kredit: tagihan.biaya_obat })
                }
                if (tagihan.biaya_penunjang > 0 && akunPenunjang) {
                    journalItems.push({ id_akun: akunPenunjang.id, debit: 0, kredit: tagihan.biaya_penunjang })
                }
                if (tagihan.biaya_operasi > 0 && akunOperasi) {
                    journalItems.push({ id_akun: akunOperasi.id, debit: 0, kredit: tagihan.biaya_operasi })
                }

                if (journalItems.length > 0) {
                    await postJournalEntry(tx, {
                        tanggal: new Date(),
                        keterangan: `Pembayaran Ralan - RM: ${tagihan.rekamMedis.id}`,
                        tipe: "RALAN",
                        items: journalItems
                    })
                }
            }

            // 3. Update status tagihan
            await tx.tagihan.update({
                where: { id },
                data: { status: "LUNAS" }
            })
        })

        revalidatePath("/kasir")
        revalidatePath("/farmasi")
        revalidatePath("/")
        return { success: true, error: null }
    } catch (error: any) {
        console.error("Error lunasiTagihan:", error)
        return { success: false, error: error.message || "Gagal memproses pembayaran" }
    }
}
export async function getTagihanSelesai() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const tagihan = await prisma.tagihan.findMany({
            where: {
                status: "LUNAS"
            },
            include: {
                rekamMedis: {
                    include: {
                        pasien: true,
                        dokter: true,
                        icd10: true,
                        icd9: true,
                        resepItems: {
                            include: { 
                                obat: true,
                                racikanItems: {
                                    include: { obat: true }
                                }
                            }
                        },
                        antrean: {
                            include: {
                                poli: true
                            }
                        }
                    }
                }
            },
            orderBy: { updatedAt: 'desc' },
            take: 20 // Limit to avoid page bloat
        })
        return { data: tagihan as any[], error: null }
    } catch (error) {
        console.error("Error in getTagihanSelesai:", error)
        return { data: null, error: "Gagal mengambil riwayat tagihan" }
    }
}
