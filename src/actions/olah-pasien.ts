"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { checkActionAuth, checkActionRole } from "@/lib/auth-utils"

// =========================================================================
// 1. TNI / POLRI & Pasien Affiliation Actions
// =========================================================================
export async function getPasienList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { data: null, error: auth.error }

        const list = await prisma.pasien.findMany({
            include: {
                meninggalRecord: true,
                kelahiransSebagaiIbu: true
            },
            orderBy: { nama: "asc" }
        })

        return { data: list, error: null }
    } catch (e: any) {
        return { data: null, error: e.message || "Gagal mengambil daftar pasien" }
    }
}

export async function updatePasienAffiliation(
    id: string,
    data: {
        afiliasi: string | null
        pangkat: string | null
        satuan: string | null
        nrp_nip: string | null
        hubungan_afiliasi: string | null
    }
) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) return { success: false, error: auth.error }

        await prisma.pasien.update({
            where: { id },
            data: {
                afiliasi: data.afiliasi || null,
                pangkat: data.pangkat || null,
                satuan: data.satuan || null,
                nrp_nip: data.nrp_nip || null,
                hubungan_afiliasi: data.hubungan_afiliasi || null
            }
        })

        revalidatePath("/olah-pasien")
        revalidatePath("/master/pasien")
        return { success: true, error: null }
    } catch (e: any) {
        return { success: false, error: e.message || "Gagal memperbarui afiliasi dinas pasien" }
    }
}

export async function getTniPolriStats() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { data: null, error: auth.error }

        const pasiens = await prisma.pasien.findMany({
            select: { afiliasi: true }
        })

        const stats = {
            UMUM: 0,
            TNI_AD: 0,
            TNI_AL: 0,
            TNI_AU: 0,
            POLRI: 0,
            PNS_MILITER: 0
        }

        pasiens.forEach(p => {
            const key = (p.afiliasi || "UMUM") as keyof typeof stats
            if (stats[key] !== undefined) {
                stats[key]++
            } else {
                stats.UMUM++
            }
        })

        return { data: stats, error: null }
    } catch (e: any) {
        return { data: null, error: e.message || "Gagal memuat statistik TNI/POLRI" }
    }
}

// =========================================================================
// 2. Kelahiran Bayi Actions
// =========================================================================
export async function getKelahiranList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { data: null, error: auth.error }

        const list = await prisma.kelahiranBayi.findMany({
            include: {
                ibu: true
            },
            orderBy: { tgl_lahir: "desc" }
        })

        return { data: list, error: null }
    } catch (e: any) {
        return { data: null, error: e.message || "Gagal memuat daftar kelahiran bayi" }
    }
}

export async function createKelahiran(data: {
    no_rekam_medis_bayi?: string | null
    nama_bayi: string
    tgl_lahir: string
    jenis_kelamin: string
    berat_badan_gram: number
    tinggi_badan_cm: number
    apgar_score?: string | null
    id_pasien_ibu: string
    nama_ayah?: string | null
    penolong_persalinan: string
    cara_persalinan: string
    catatan?: string | null
}) {
    try {
        const auth = await checkActionRole(["ADMIN", "PENDAFTARAN", "DOKTER"])
        if (!auth.authorized) return { success: false, error: auth.error }

        if (!data.nama_bayi || !data.tgl_lahir || !data.jenis_kelamin || !data.id_pasien_ibu) {
            return { success: false, error: "Nama bayi, tanggal lahir, jenis kelamin, dan Ibu wajib diisi." }
        }

        await prisma.kelahiranBayi.create({
            data: {
                no_rekam_medis_bayi: data.no_rekam_medis_bayi || null,
                nama_bayi: data.nama_bayi,
                tgl_lahir: new Date(data.tgl_lahir),
                jenis_kelamin: data.jenis_kelamin,
                berat_badan_gram: Number(data.berat_badan_gram),
                tinggi_badan_cm: Number(data.tinggi_badan_cm),
                apgar_score: data.apgar_score || null,
                id_pasien_ibu: data.id_pasien_ibu,
                nama_ayah: data.nama_ayah || null,
                penolong_persalinan: data.penolong_persalinan,
                cara_persalinan: data.cara_persalinan,
                catatan: data.catatan || null
            }
        })

        revalidatePath("/olah-pasien")
        return { success: true, error: null }
    } catch (e: any) {
        return { success: false, error: e.message || "Gagal mencatat kelahiran bayi" }
    }
}

// =========================================================================
// 3. Pasien Meninggal Actions
// =========================================================================
export async function getMeninggalList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { data: null, error: auth.error }

        const list = await prisma.pasienMeninggal.findMany({
            include: {
                pasien: true
            },
            orderBy: { tgl_meninggal: "desc" }
        })

        return { data: list, error: null }
    } catch (e: any) {
        return { data: null, error: e.message || "Gagal memuat daftar pasien meninggal" }
    }
}

export async function createMeninggal(data: {
    id_pasien: string
    tgl_meninggal: string
    penyebab_kematian: string
    dokter_pemeriksa: string
    no_surat_kematian?: string | null
    catatan?: string | null
}) {
    try {
        const auth = await checkActionRole(["ADMIN", "DOKTER"])
        if (!auth.authorized) return { success: false, error: auth.error }

        if (!data.id_pasien || !data.tgl_meninggal || !data.penyebab_kematian || !data.dokter_pemeriksa) {
            return { success: false, error: "Pasien, tanggal meninggal, penyebab, dan dokter pemeriksa wajib diisi." }
        }

        // Check if already registered
        const existing = await prisma.pasienMeninggal.findUnique({
            where: { id_pasien: data.id_pasien }
        })
        if (existing) {
            return { success: false, error: "Pasien ini sudah terdaftar sebagai pasien meninggal." }
        }

        const tglWafat = new Date(data.tgl_meninggal)

        // DB Transaction:
        // 1. Create PasienMeninggal log
        // 2. If the patient is currently hospitalized (AdmisiRanap status RAWAT), automatically discharge them with MENINGGAL status
        await prisma.$transaction(async (tx) => {
            await tx.pasienMeninggal.create({
                data: {
                    id_pasien: data.id_pasien,
                    tgl_meninggal: tglWafat,
                    penyebab_kematian: data.penyebab_kematian,
                    dokter_pemeriksa: data.dokter_pemeriksa,
                    no_surat_kematian: data.no_surat_kematian || null,
                    catatan: data.catatan || null
                }
            })

            // Search for active Rawat Inap stay
            const activeRanap = await tx.admisiRanap.findFirst({
                where: {
                    id_pasien: data.id_pasien,
                    status: "RAWAT"
                },
                include: {
                    kamar: true
                }
            })

            if (activeRanap) {
                // Checkout patient as DECEASED (MENINGGAL)
                await tx.admisiRanap.update({
                    where: { id: activeRanap.id },
                    data: {
                        status: "DISCHARGE",
                        tgl_keluar: tglWafat,
                        cara_keluar: "MENINGGAL"
                    }
                })

                // Release bed occupancy
                if (activeRanap.kamar.bed_terisi > 0) {
                    await tx.kamar.update({
                        where: { id: activeRanap.id_kamar },
                        data: { bed_terisi: { decrement: 1 } }
                    })
                }

                // Check if TagihanRanap exists, if not create a default invoice
                const existingInvoice = await tx.tagihanRanap.findUnique({
                    where: { id_admisi: activeRanap.id }
                })

                if (!existingInvoice) {
                    // Compute cost logic (similar to ranap.ts check-out)
                    const diffTime = Math.abs(tglWafat.getTime() - activeRanap.tgl_masuk.getTime())
                    const diffDays = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)))
                    const totalKamarCost = diffDays * activeRanap.kamar.tarif_per_hari

                    // Aggregate actions
                    const actions = await tx.tindakanRanap.findMany({
                        where: { id_admisi: activeRanap.id }
                    })
                    const totalTindakanCost = actions.filter(a => a.kategori === "TINDAKAN").reduce((sum, a) => sum + a.biaya, 0)
                    const totalObatCost = actions.filter(a => a.kategori === "OBAT" || a.kategori === "BHP").reduce((sum, a) => sum + a.biaya, 0)

                    // Aggregate deposits
                    const deposits = await tx.depositRanap.findMany({
                        where: { id_admisi: activeRanap.id }
                    })
                    const totalDepositVal = deposits.reduce((sum, d) => sum + d.jumlah, 0)

                    const totalTagihanVal = totalKamarCost + totalTindakanCost + totalObatCost
                    const netTagihanVal = Math.max(0, totalTagihanVal - totalDepositVal)

                    await tx.tagihanRanap.create({
                        data: {
                            id_admisi: activeRanap.id,
                            biaya_kamar: totalKamarCost,
                            biaya_tindakan: totalTindakanCost,
                            biaya_obat: totalObatCost,
                            total_deposit: totalDepositVal,
                            total_tagihan: totalTagihanVal,
                            net_tagihan: netTagihanVal,
                            status: "BELUM_DIBAYAR"
                        }
                    })
                }
            }
        })

        revalidatePath("/olah-pasien")
        revalidatePath("/rawat-inap")
        return { success: true, error: null }
    } catch (e: any) {
        return { success: false, error: e.message || "Gagal mencatat pasien meninggal" }
    }
}

// =========================================================================
// 4. Triase UGD Actions
// =========================================================================
export async function getTriageList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { data: null, error: auth.error }

        const list = await prisma.triageUgd.findMany({
            include: {
                pasien: true,
                antrean: true
            },
            orderBy: { tgl_triage: "desc" }
        })

        return { data: list, error: null }
    } catch (e: any) {
        return { data: null, error: e.message || "Gagal memuat data triase UGD" }
    }
}

export async function createTriage(data: {
    id_pasien: string
    id_antrean?: string | null
    triage_level: string // MERAH, KUNING, HIJAU, HITAM
    tgl_triage?: string
    keluhan_utama: string
    tensi_darah?: string | null
    suhu_tubuh?: number | null
    nadi_rate?: number | null
    respirasi_rate?: number | null
    saturasi_oksigen?: number | null
    kesadaran?: string | null
    skrining_kriteria?: string | null // JSON string of symptoms
}) {
    try {
        const auth = await checkActionRole(["ADMIN", "DOKTER"])
        if (!auth.authorized) return { success: false, error: auth.error }

        if (!data.id_pasien || !data.triage_level || !data.keluhan_utama) {
            return { success: false, error: "Pasien, level triage, dan keluhan utama wajib diisi." }
        }

        await prisma.triageUgd.create({
            data: {
                id_pasien: data.id_pasien,
                id_antrean: data.id_antrean || null,
                triage_level: data.triage_level,
                tgl_triage: data.tgl_triage ? new Date(data.tgl_triage) : new Date(),
                keluhan_utama: data.keluhan_utama,
                tensi_darah: data.tensi_darah || null,
                suhu_tubuh: data.suhu_tubuh ? Number(data.suhu_tubuh) : null,
                nadi_rate: data.nadi_rate ? Number(data.nadi_rate) : null,
                respirasi_rate: data.respirasi_rate ? Number(data.respirasi_rate) : null,
                saturasi_oksigen: data.saturasi_oksigen ? Number(data.saturasi_oksigen) : null,
                kesadaran: data.kesadaran || null,
                skrining_kriteria: data.skrining_kriteria || null,
                petugas_nama: auth.session?.user?.name || "Petugas Medis"
            }
        })

        revalidatePath("/olah-pasien")
        return { success: true, error: null }
    } catch (e: any) {
        return { success: false, error: e.message || "Gagal menyimpan catatan triase UGD" }
    }
}
