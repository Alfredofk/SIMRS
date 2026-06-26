"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { checkActionAuth, checkActionRole } from "@/lib/auth-utils"

// =========================================================================
// 1. Donor Darah Actions
// =========================================================================
export async function getDonorList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { data: null, error: auth.error }

        const list = await prisma.donorDarah.findMany({
            include: { pasienDonor: true },
            orderBy: { tgl_donor: "desc" }
        })
        return { data: list, error: null }
    } catch (e: any) {
        return { data: null, error: e.message || "Gagal memuat daftar donor darah" }
    }
}

export async function createDonor(data: {
    nama_donor: string
    nik_donor: string
    no_telp?: string | null
    id_pasien_donor?: string | null
    golongan_darah: string
    rhesus: string
    tgl_donor: string
    jumlah_kantong: number
    no_kantong: string
    tensi_darah: string
    berat_badan: number
    kadar_hb: number
    kesimpulan_fit: boolean
    catatan?: string | null
}) {
    try {
        const auth = await checkActionRole(["ADMIN", "FARMASI", "DOKTER"])
        if (!auth.authorized) return { success: false, error: auth.error }

        if (!data.nama_donor || !data.nik_donor || !data.golongan_darah || !data.rhesus || !data.no_kantong) {
            return { success: false, error: "Nama, NIK, Golongan Darah, Rhesus, dan No Kantong wajib diisi." }
        }

        // Check duplicate bag number
        const existingBag = await prisma.donorDarah.findUnique({
            where: { no_kantong: data.no_kantong }
        })
        if (existingBag) {
            return { success: false, error: `Nomor kantong darah '${data.no_kantong}' sudah terdaftar.` }
        }

        const tglDonor = new Date(data.tgl_donor)
        const tglKadaluarsa = new Date(tglDonor.getTime() + 35 * 24 * 60 * 60 * 1000) // Expiry 35 days

        const count = await prisma.donorDarah.count()
        const noDonor = `DONOR-${new Date().getFullYear()}-${String(count + 1).padStart(4, "0")}`

        await prisma.donorDarah.create({
            data: {
                no_donor: noDonor,
                nama_donor: data.nama_donor,
                nik_donor: data.nik_donor,
                no_telp: data.no_telp || null,
                id_pasien_donor: data.id_pasien_donor || null,
                golongan_darah: data.golongan_darah,
                rhesus: data.rhesus,
                tgl_donor: tglDonor,
                jumlah_kantong: Number(data.jumlah_kantong) || 1,
                no_kantong: data.no_kantong,
                tgl_kadaluarsa: tglKadaluarsa,
                tensi_darah: data.tensi_darah,
                berat_badan: Number(data.berat_badan),
                kadar_hb: Number(data.kadar_hb),
                kesimpulan_fit: data.kesimpulan_fit,
                catatan: data.catatan || null,
                petugas_nama: auth.session?.user?.name || "Petugas UTD"
            }
        })

        revalidatePath("/utd")
        return { success: true, error: null }
    } catch (e: any) {
        return { success: false, error: e.message || "Gagal mencatat donor darah" }
    }
}

// =========================================================================
// 2. Stok Darah List (Filter expired & already used)
// =========================================================================
export async function getStokDarahList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { data: null, error: auth.error }

        // Get fit and non-expired donor bags
        const donors = await prisma.donorDarah.findMany({
            where: {
                kesimpulan_fit: true,
                tgl_kadaluarsa: { gte: new Date() }
            },
            orderBy: { tgl_kadaluarsa: "asc" }
        })

        // Get blood bags that are already transfusion completed
        const penyerahans = await prisma.penyerahanDarah.findMany({
            where: { status: "SELESAI" },
            select: { no_kantong: true }
        })
        const usedBags = new Set(penyerahans.map(p => p.no_kantong))

        const available = donors.filter(d => !usedBags.has(d.no_kantong))
        return { data: available, error: null }
    } catch (e: any) {
        return { data: null, error: e.message || "Gagal memuat stok darah" }
    }
}

// =========================================================================
// 3. Penyerahan Darah Actions
// =========================================================================
export async function getPenyerahanList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { data: null, error: auth.error }

        const list = await prisma.penyerahanDarah.findMany({
            include: { pasienPenerima: true },
            orderBy: { tgl_penyerahan: "desc" }
        })
        return { data: list, error: null }
    } catch (e: any) {
        return { data: null, error: e.message || "Gagal memuat daftar penyerahan darah" }
    }
}

export async function createPenyerahan(data: {
    id_pasien_penerima: string
    golongan_darah: string
    rhesus: string
    no_kantong: string
    jumlah_kantong: number
    crossmatch_hasil: string
    tgl_penyerahan: string
    dokter_pengirim: string
    catatan?: string | null
}) {
    try {
        const auth = await checkActionRole(["ADMIN", "FARMASI", "DOKTER"])
        if (!auth.authorized) return { success: false, error: auth.error }

        if (!data.id_pasien_penerima || !data.golongan_darah || !data.rhesus || !data.no_kantong || !data.dokter_pengirim) {
            return { success: false, error: "Pasien penerima, golongan darah, rhesus, no kantong, dan dokter pengirim wajib diisi." }
        }

        // Verify blood bag availability
        const bagInfo = await prisma.donorDarah.findUnique({
            where: { no_kantong: data.no_kantong }
        })
        if (!bagInfo) {
            return { success: false, error: `Kantong darah dengan nomor '${data.no_kantong}' tidak ditemukan.` }
        }
        if (!bagInfo.kesimpulan_fit) {
            return { success: false, error: `Kantong darah '${data.no_kantong}' tidak memenuhi syarat kelayakan.` }
        }
        if (new Date(bagInfo.tgl_kadaluarsa).getTime() < Date.now()) {
            return { success: false, error: `Kantong darah '${data.no_kantong}' sudah kadaluarsa.` }
        }

        const existingPenyerahan = await prisma.penyerahanDarah.findFirst({
            where: { no_kantong: data.no_kantong, status: "SELESAI" }
        })
        if (existingPenyerahan) {
            return { success: false, error: `Kantong darah '${data.no_kantong}' sudah digunakan dalam penyerahan lain.` }
        }

        const count = await prisma.penyerahanDarah.count()
        const noTransaksi = `TRANSF-${new Date().getFullYear()}-${String(count + 1).padStart(4, "0")}`

        await prisma.penyerahanDarah.create({
            data: {
                no_transaksi: noTransaksi,
                id_pasien_penerima: data.id_pasien_penerima,
                golongan_darah: data.golongan_darah,
                rhesus: data.rhesus,
                no_kantong: data.no_kantong,
                jumlah_kantong: Number(data.jumlah_kantong) || 1,
                crossmatch_hasil: data.crossmatch_hasil,
                tgl_penyerahan: new Date(data.tgl_penyerahan),
                status: "SELESAI",
                dokter_pengirim: data.dokter_pengirim,
                catatan: data.catatan || null,
                petugas_nama: auth.session?.user?.name || "Petugas UTD"
            }
        })

        revalidatePath("/utd")
        return { success: true, error: null }
    } catch (e: any) {
        return { success: false, error: e.message || "Gagal memproses penyerahan darah" }
    }
}

// =========================================================================
// 4. BHP Transfusi Actions
// =========================================================================
export async function getBhpTransfusiList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { data: null, error: auth.error }

        const list = await prisma.bhpTransfusi.findMany({
            include: { obat: true },
            orderBy: { tanggal: "desc" }
        })
        return { data: list, error: null }
    } catch (e: any) {
        return { data: null, error: e.message || "Gagal memuat log BHP transfusi" }
    }
}

export async function createBhpTransfusi(data: {
    nama_bhp: string
    id_obat?: string | null
    jumlah: number
    jenis_mutasi: string
    no_referensi?: string | null
}) {
    try {
        const auth = await checkActionRole(["ADMIN", "FARMASI", "DOKTER"])
        if (!auth.authorized) return { success: false, error: auth.error }

        if (!data.nama_bhp || !data.jumlah || !data.jenis_mutasi) {
            return { success: false, error: "Nama BHP, Jumlah, dan Jenis Mutasi wajib diisi." }
        }

        const qty = Number(data.jumlah)

        await prisma.$transaction(async (tx) => {
            if (data.id_obat) {
                const obatItem = await tx.obat.findUnique({
                    where: { id: data.id_obat }
                })
                if (!obatItem) {
                    throw new Error("Barang/BHP di Master Data tidak ditemukan.")
                }
                if (obatItem.stok < qty) {
                    throw new Error(`Stok '${obatItem.nama_obat}' tidak mencukupi. (Stok: ${obatItem.stok}, Dibutuhkan: ${qty})`)
                }

                // Decrement master inventory stock
                await tx.obat.update({
                    where: { id: data.id_obat },
                    data: { stok: { decrement: qty } }
                })

                // Create log mutasi
                await tx.logInventori.create({
                    data: {
                        id_obat: data.id_obat,
                        perubahan: -qty,
                        keterangan: `Transfusi UTD [${data.jenis_mutasi}] Ref: ${data.no_referensi || "-"}`,
                        jenis_mutasi: "KELUAR",
                        petugas_nama: auth.session?.user?.name || "Petugas UTD"
                    }
                })
            }

            // Create BhpTransfusi log
            await tx.bhpTransfusi.create({
                data: {
                    nama_bhp: data.nama_bhp,
                    id_obat: data.id_obat || null,
                    jumlah: qty,
                    jenis_mutasi: data.jenis_mutasi,
                    no_referensi: data.no_referensi || null,
                    petugas_nama: auth.session?.user?.name || "Petugas UTD"
                }
            })
        })

        revalidatePath("/utd")
        revalidatePath("/inventory/history")
        return { success: true, error: null }
    } catch (e: any) {
        return { success: false, error: e.message || "Gagal mencatat BHP transfusi" }
    }
}
