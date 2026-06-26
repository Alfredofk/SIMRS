"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { checkActionAuth } from "@/lib/auth-utils"

export async function findPatientByBarcode(code: string) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const trimmedCode = code.trim()
        if (!trimmedCode) {
            return { data: null, error: "Kode barcode tidak boleh kosong" }
        }

        // 1. Cari di AdmisiRanap (Inpatient) berdasarkan no_admisi atau id admisi
        const ranap = await prisma.admisiRanap.findFirst({
            where: {
                OR: [
                    { no_admisi: { equals: trimmedCode, mode: "insensitive" } },
                    { id: trimmedCode }
                ],
                status: "RAWAT"
            },
            include: {
                pasien: true,
                kamar: true,
                dokter: true
            }
        })

        if (ranap) {
            return {
                data: {
                    type: "RANAP",
                    id: ranap.id,
                    no_rawat: ranap.no_admisi,
                    pasien_nama: ranap.pasien.nama,
                    no_rekam_medis: ranap.pasien.no_rekam_medis,
                    nik: ranap.pasien.nik,
                    info_layanan: `Rawat Inap - Kamar: ${ranap.kamar.nama_kamar} (${ranap.kamar.kelas})`,
                    dokter_nama: ranap.dokter.nama,
                    id_pasien: ranap.id_pasien,
                    id_dokter: ranap.id_dokter_dpjp
                },
                error: null
            }
        }

        // 2. Cari di Antrean (Outpatient) berdasarkan no_sep atau id antrean
        const ralan = await prisma.antrean.findFirst({
            where: {
                OR: [
                    { no_sep: { equals: trimmedCode, mode: "insensitive" } },
                    { id: trimmedCode }
                ]
            },
            include: {
                pasien: true,
                poli: true,
                dokter: true,
                rekamMedis: true
            }
        })

        if (ralan) {
            return {
                data: {
                    type: "RALAN",
                    id: ralan.id,
                    no_rawat: ralan.no_sep || `SEP-RALAN-${ralan.no_antrean}`,
                    pasien_nama: ralan.pasien.nama,
                    no_rekam_medis: ralan.pasien.no_rekam_medis,
                    nik: ralan.pasien.nik,
                    info_layanan: `Rawat Jalan - Poli: ${ralan.poli.nama_poli} (Antrean: ${ralan.no_antrean})`,
                    dokter_nama: ralan.dokter.nama,
                    id_pasien: ralan.id_pasien,
                    id_dokter: ralan.id_dokter
                },
                error: null
            }
        }

        // 3. Cari di Pasien berdasarkan no_rekam_medis atau NIK
        const pasien = await prisma.pasien.findFirst({
            where: {
                OR: [
                    { no_rekam_medis: { equals: trimmedCode, mode: "insensitive" } },
                    { nik: trimmedCode }
                ]
            }
        })

        if (pasien) {
            // Cek apakah ada rawat inap aktif
            const activeRanap = await prisma.admisiRanap.findFirst({
                where: {
                    id_pasien: pasien.id,
                    status: "RAWAT"
                },
                include: {
                    pasien: true,
                    kamar: true,
                    dokter: true
                }
            })

            if (activeRanap) {
                return {
                    data: {
                        type: "RANAP",
                        id: activeRanap.id,
                        no_rawat: activeRanap.no_admisi,
                        pasien_nama: activeRanap.pasien.nama,
                        no_rekam_medis: activeRanap.pasien.no_rekam_medis,
                        nik: activeRanap.pasien.nik,
                        info_layanan: `Rawat Inap - Kamar: ${activeRanap.kamar.nama_kamar} (${activeRanap.kamar.kelas})`,
                        dokter_nama: activeRanap.dokter.nama,
                        id_pasien: activeRanap.id_pasien,
                        id_dokter: activeRanap.id_dokter_dpjp
                    },
                    error: null
                }
            }

            // Jika tidak ada ranap aktif, cari antrean ralan terbaru dalam 3 hari terakhir
            const threeDaysAgo = new Date()
            threeDaysAgo.setDate(threeDaysAgo.getDate() - 3)

            const activeRalan = await prisma.antrean.findFirst({
                where: {
                    id_pasien: pasien.id,
                    tanggal: { gte: threeDaysAgo }
                },
                include: {
                    pasien: true,
                    poli: true,
                    dokter: true,
                    rekamMedis: true
                },
                orderBy: { tanggal: "desc" }
            })

            if (activeRalan) {
                return {
                    data: {
                        type: "RALAN",
                        id: activeRalan.id,
                        no_rawat: activeRalan.no_sep || `SEP-RALAN-${activeRalan.no_antrean}`,
                        pasien_nama: activeRalan.pasien.nama,
                        no_rekam_medis: activeRalan.pasien.no_rekam_medis,
                        nik: activeRalan.pasien.nik,
                        info_layanan: `Rawat Jalan - Poli: ${activeRalan.poli.nama_poli} (Antrean: ${activeRalan.no_antrean})`,
                        dokter_nama: activeRalan.dokter.nama,
                        id_pasien: activeRalan.id_pasien,
                        id_dokter: activeRalan.id_dokter
                    },
                    error: null
                }
            }
        }

        return { data: null, error: "Data registrasi/pasien aktif tidak ditemukan" }
    } catch (error) {
        console.error("Error findPatientByBarcode:", error)
        return { data: null, error: "Gagal memproses pencarian barcode" }
    }
}

export async function submitBarcodeInput(
    type: "RALAN" | "RANAP",
    registrationId: string,
    items: {
        id_obat?: string
        nama: string
        jenis: "TINDAKAN" | "OBAT" | "BHP"
        harga: number
        jumlah: number
        aturan_pakai?: string
    }[],
    petugas_nama: string
) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { success: false, error: auth.error }
        }

        if (items.length === 0) {
            return { success: false, error: "Tidak ada item untuk disimpan" }
        }

        await prisma.$transaction(async (tx) => {
            if (type === "RANAP") {
                const adm = await tx.admisiRanap.findUnique({
                    where: { id: registrationId }
                })
                if (!adm) throw new Error("Admisi rawat inap tidak ditemukan")

                for (const item of items) {
                    // Simpan obat/tindakan/bhp ke TindakanRanap
                    await tx.tindakanRanap.create({
                        data: {
                            id_admisi: registrationId,
                            nama_tindakan: item.nama,
                            biaya: item.jenis === "TINDAKAN" ? item.harga : (item.harga * item.jumlah),
                            petugas_nama: petugas_nama || "Sistem Barcode",
                            kategori: item.jenis
                        }
                    })

                    // Jika berupa Obat / BHP yang memiliki id_obat, kurangi stoknya
                    if (item.id_obat && (item.jenis === "OBAT" || item.jenis === "BHP")) {
                        const ob = await tx.obat.findUnique({ where: { id: item.id_obat } })
                        if (!ob || ob.stok < item.jumlah) {
                            throw new Error(`Stok obat/BHP ${item.nama} tidak mencukupi atau tidak ditemukan`)
                        }

                        await tx.obat.update({
                            where: { id: item.id_obat },
                            data: { stok: { decrement: item.jumlah } }
                        })

                        await tx.logInventori.create({
                            data: {
                                id_obat: item.id_obat,
                                jenis_mutasi: "KELUAR",
                                perubahan: -item.jumlah,
                                keterangan: `Barcode Input Ranap - Admisi: ${adm.no_admisi}`,
                                petugas_nama: petugas_nama || "Sistem Barcode"
                            }
                        })
                    }
                }
            } else {
                // Outpatient (RALAN)
                const antrean = await tx.antrean.findUnique({
                    where: { id: registrationId }
                })
                if (!antrean) throw new Error("Antrean rawat jalan tidak ditemukan")

                // Dapatkan atau buat draft RekamMedis
                let rm = await tx.rekamMedis.findUnique({
                    where: { id_antrean: registrationId }
                })

                if (!rm) {
                    rm = await tx.rekamMedis.create({
                        data: {
                            id_antrean: registrationId,
                            id_pasien: antrean.id_pasien,
                            id_dokter: antrean.id_dokter,
                            keluhan: "Input Cepat Barcode",
                            diagnosa: "Pemeriksaan Umum"
                        }
                    })
                }

                for (const item of items) {
                    if (item.jenis === "TINDAKAN") {
                        // Append ke kolom tindakan rekam medis
                        const currentTindakan = rm.tindakan
                        const updatedTindakan = currentTindakan ? `${currentTindakan}, ${item.nama}` : item.nama
                        await tx.rekamMedis.update({
                            where: { id: rm.id },
                            data: { tindakan: updatedTindakan }
                        })
                    } else if (item.id_obat && (item.jenis === "OBAT" || item.jenis === "BHP")) {
                        // Simpan ke ResepItem
                        await tx.resepItem.create({
                            data: {
                                id_rekam_medis: rm.id,
                                id_obat: item.id_obat,
                                jumlah: item.jumlah,
                                aturan_pakai: item.aturan_pakai || "1x1 (Sesuai Petunjuk)"
                            }
                        })

                        // Kurangi stok obat
                        const ob = await tx.obat.findUnique({ where: { id: item.id_obat } })
                        if (!ob || ob.stok < item.jumlah) {
                            throw new Error(`Stok obat/BHP ${item.nama} tidak mencukupi atau tidak ditemukan`)
                        }

                        await tx.obat.update({
                            where: { id: item.id_obat },
                            data: { stok: { decrement: item.jumlah } }
                        })

                        await tx.logInventori.create({
                            data: {
                                id_obat: item.id_obat,
                                jenis_mutasi: "KELUAR",
                                perubahan: -item.jumlah,
                                keterangan: `Barcode Input Ralan - SEP: ${antrean.no_sep || "RALAN"}`,
                                petugas_nama: petugas_nama || "Sistem Barcode"
                            }
                        })

                        // Tambahkan biaya ke Tagihan
                        const totalCost = item.harga * item.jumlah
                        const tagihan = await tx.tagihan.findUnique({
                            where: { id_rekam_medis: rm.id }
                        })

                        if (!tagihan) {
                            await tx.tagihan.create({
                                data: {
                                    id_rekam_medis: rm.id,
                                    biaya_periksa: 50000,
                                    biaya_obat: totalCost,
                                    total_biaya: 50000 + totalCost
                                }
                            })
                        } else {
                            await tx.tagihan.update({
                                where: { id: tagihan.id },
                                data: {
                                    biaya_obat: { increment: totalCost },
                                    total_biaya: { increment: totalCost }
                                }
                            })
                        }
                    }
                }
            }

            return { success: true }
        })

        revalidatePath("/rawat-inap")
        revalidatePath("/farmasi")
        revalidatePath("/kasir")
        return { success: true, error: null }
    } catch (error: unknown) {
        const errMsg = error instanceof Error ? error.message : "Gagal menyimpan input barcode"
        console.error("Error submitBarcodeInput:", error)
        return { success: false, error: errMsg }
    }
}
