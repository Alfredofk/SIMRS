"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { checkActionRole, checkActionAuth } from "@/lib/auth-utils"
import { PENUNJANG_CATALOG } from "@/lib/penunjang-catalog"

export async function createRekamMedis(
    data: {
        id_antrean: string;
        id_pasien: string;
        id_dokter: string;
        keluhan: string;
        tensi_darah?: string;
        suhu_tubuh?: number;
        berat_badan?: number;
        diagnosa: string;
        tindakan?: string;
        catatan?: string;
        kode_icd10?: string;
        kode_icd9?: string;
        resepItems: {
            id_obat?: string;
            jumlah: number;
            aturan_pakai?: string;
            is_racikan?: boolean;
            nama_racikan?: string;
            racikanItems?: { id_obat: string; jumlah: number }[];
        }[];
        penunjangOrders?: {
            jenis: "LABORATORIUM" | "RADIOLOGI";
            tests: string[];
            catatan?: string;
        }[];
    }
) {
    try {
        const auth = await checkActionRole(["ADMIN", "DOKTER"])
        if (!auth.authorized) {
            return { success: false, error: auth.error }
        }

        const { id_antrean, id_pasien, id_dokter, keluhan, tensi_darah, suhu_tubuh, berat_badan, diagnosa, tindakan, catatan, kode_icd10, kode_icd9, resepItems, penunjangOrders } = data

        if (!id_antrean || !id_pasien || !id_dokter || !keluhan || !diagnosa) {
            return { error: "Data wajib (Antrean, Pasien, Dokter, Keluhan, Diagnosa) harus diisi" }
        }

        // Gunakan Transaction agar jika salah satu gagal, semuanya di-rollback
        await prisma.$transaction(async (tx) => {
            // 1. Simpan Rekam Medis
            const rekamMedisBaru = await tx.rekamMedis.create({
                data: {
                    id_antrean,
                    id_pasien,
                    id_dokter,
                    keluhan,
                    tensi_darah,
                    suhu_tubuh,
                    berat_badan,
                    diagnosa,
                    tindakan,
                    catatan,
                    kode_icd10,
                    kode_icd9,
                    resepItems: {
                        create: resepItems.map(item => ({
                            id_obat: item.is_racikan ? null : (item.id_obat || null),
                            jumlah: item.jumlah,
                            aturan_pakai: item.aturan_pakai,
                            is_racikan: item.is_racikan || false,
                            nama_racikan: item.nama_racikan || null,
                            racikanItems: item.is_racikan && item.racikanItems ? {
                                create: item.racikanItems.map(r => ({
                                    id_obat: r.id_obat,
                                    jumlah: r.jumlah
                                }))
                            } : undefined
                        }))
                    }
                }
            })

            // 1.5. Simpan Permintaan Penunjang jika ada
            let totalBiayaPenunjang = 0
            if (penunjangOrders && penunjangOrders.length > 0) {
                for (const order of penunjangOrders) {
                    const catalog = PENUNJANG_CATALOG[order.jenis]
                    if (!catalog) continue

                    const permintaan = await tx.permintaanPenunjang.create({
                        data: {
                            jenis: order.jenis,
                            id_pasien,
                            id_dokter,
                            id_antrean,
                            status: "PENDING",
                            catatan: order.catatan || null
                        }
                    })

                    for (const testName of order.tests) {
                        const testMeta = catalog.find(t => t.nama === testName)
                        if (!testMeta) throw new Error(`Tes '${testName}' tidak terdaftar di katalog`)

                        totalBiayaPenunjang += testMeta.tarif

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
                }
            }

            // 2. Hitung total biaya obat
            const idsObat = new Set<string>()
            resepItems.forEach(item => {
                if (item.is_racikan && item.racikanItems) {
                    item.racikanItems.forEach(r => idsObat.add(r.id_obat))
                } else if (item.id_obat) {
                    idsObat.add(item.id_obat)
                }
            })

            const listObat = await tx.obat.findMany({
                where: { id: { in: Array.from(idsObat) } }
            })

            let totalBiayaObat = 0
            resepItems.forEach(item => {
                if (item.is_racikan && item.racikanItems) {
                    let racikCost = 0
                    item.racikanItems.forEach(r => {
                        const o = listObat.find(x => x.id === r.id_obat)
                        if (o) racikCost += (o.harga * r.jumlah)
                    })
                    totalBiayaObat += (racikCost * item.jumlah)
                } else if (item.id_obat) {
                    const o = listObat.find(x => x.id === item.id_obat)
                    if (o) totalBiayaObat += (o.harga * item.jumlah)
                }
            })

            // 3. Buat Tagihan (Billing)
            await tx.tagihan.create({
                data: {
                    id_rekam_medis: rekamMedisBaru.id,
                    biaya_periksa: 50000,
                    biaya_obat: totalBiayaObat,
                    biaya_penunjang: totalBiayaPenunjang,
                    total_biaya: 50000 + totalBiayaObat + totalBiayaPenunjang,
                    status: "BELUM_DIBAYAR"
                }
            })

            // 4. Update status antrean menjadi SELESAI
            await tx.antrean.update({
                where: { id: id_antrean },
                data: { status: "SELESAI" }
            })
        })

        // Revalidate halaman terkait
        revalidatePath("/pemeriksaan")
        revalidatePath("/pendaftaran")
        revalidatePath("/") // Dashboard

        return { success: true, error: null }
    } catch (error: any) {
        console.error("Error createRekamMedis:", error)
        if (error.code === 'P2002') {
            return { success: false, error: "Pasien ini sudah diperiksa (Rekam medis untuk antrean ini sudah ada)" }
        }
        return { success: false, error: "Gagal menyimpan rekam medis" }
    }
}

export async function getRiwayatRekamMedis(id_pasien: string) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const riwayat = await prisma.rekamMedis.findMany({
            where: { id_pasien },
            orderBy: { createdAt: 'desc' },
            include: {
                dokter: {
                    select: { nama: true, spesialisasi: true, poli: { select: { nama_poli: true } } }
                }
            }
        })
        return { data: riwayat, error: null }
    } catch (error) {
        return { data: null, error: "Gagal mengambil riwayat rekam medis" }
    }
}

export async function getAllRekamMedisArchive(filters: {
    search?: string
    id_poli?: string
} = {}) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const query = filters.search?.trim() || ""

        const records = await prisma.rekamMedis.findMany({
            where: {
                AND: [
                    query ? {
                        OR: [
                            { pasien: { nama: { contains: query, mode: 'insensitive' } } },
                            { pasien: { no_rekam_medis: { contains: query, mode: 'insensitive' } } },
                            { pasien: { nik: { contains: query, mode: 'insensitive' } } }
                        ]
                    } : {},
                    filters.id_poli ? {
                        dokter: {
                            id_poli: filters.id_poli
                        }
                    } : {}
                ]
            },
            include: {
                pasien: true,
                dokter: {
                    include: {
                        poli: true
                    }
                },
                icd10: true,
                icd9: true,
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
            orderBy: { createdAt: 'desc' }
        })

        return { data: records as any[], error: null }
    } catch (error) {
        console.error("Error in getAllRekamMedisArchive:", error)
        return { data: null, error: "Gagal mengambil arsip rekam medis" }
    }
}
