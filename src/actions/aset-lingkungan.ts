"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { checkActionRole, checkActionAuth } from "@/lib/auth-utils"

// 1. Hospital Asset & Inventory CRUD
export async function getAsetList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const list = await prisma.inventarisAset.findMany({
            include: {
                sirkulasis: {
                    orderBy: { tanggal: "desc" }
                },
                sterilisasis: {
                    orderBy: { tgl_sterilisasi: "desc" }
                }
            },
            orderBy: { kode_aset: "asc" }
        })

        return { data: list, error: null }
    } catch (error) {
        console.error("Error getAsetList:", error)
        return { data: null, error: "Gagal mengambil data katalog aset" }
    }
}

export async function createAset(data: {
    kode_aset: string
    nama_barang: string
    kategori: string
    merk?: string
    nomor_seri?: string
    lokasi_awal: string
    tanggal_beli?: string
    harga_beli: number
    kondisi: string
    status?: string
}) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const existing = await prisma.inventarisAset.findUnique({
            where: { kode_aset: data.kode_aset }
        })
        if (existing) {
            return { data: null, error: "Kode aset sudah terdaftar" }
        }

        const newAset = await prisma.inventarisAset.create({
            data: {
                kode_aset: data.kode_aset,
                nama_barang: data.nama_barang,
                kategori: data.kategori,
                merk: data.merk || null,
                nomor_seri: data.nomor_seri || null,
                lokasi_awal: data.lokasi_awal,
                tanggal_beli: data.tanggal_beli ? new Date(data.tanggal_beli) : new Date(),
                harga_beli: data.harga_beli,
                kondisi: data.kondisi,
                status: data.status || "AKTIF"
            }
        })

        // Log initial sirkulasi
        await prisma.sirkulasiAset.create({
            data: {
                id_aset: newAset.id,
                tipe: "MUTASI",
                lokasi_asal: "Pendaftaran Barang",
                lokasi_tujuan: data.lokasi_awal,
                catatan: "Sirkulasi awal masuk barang",
                petugas_nama: auth.session?.user?.name || "System"
            }
        })

        revalidatePath("/aset-lingkungan")
        return { data: newAset, error: null }
    } catch (error) {
        console.error("Error createAset:", error)
        return { data: null, error: "Gagal mendaftarkan aset baru" }
    }
}

export async function updateAset(
    id: string,
    data: {
        kode_aset: string
        nama_barang: string
        kategori: string
        merk?: string
        nomor_seri?: string
        lokasi_awal: string
        tanggal_beli?: string
        harga_beli: number
        kondisi: string
        status?: string
    }
) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const existing = await prisma.inventarisAset.findUnique({
            where: { kode_aset: data.kode_aset }
        })
        if (existing && existing.id !== id) {
            return { data: null, error: "Kode aset sudah digunakan oleh aset lain" }
        }

        const updated = await prisma.inventarisAset.update({
            where: { id },
            data: {
                kode_aset: data.kode_aset,
                nama_barang: data.nama_barang,
                kategori: data.kategori,
                merk: data.merk || null,
                nomor_seri: data.nomor_seri || null,
                lokasi_awal: data.lokasi_awal,
                tanggal_beli: data.tanggal_beli ? new Date(data.tanggal_beli) : new Date(),
                harga_beli: data.harga_beli,
                kondisi: data.kondisi,
                status: data.status || "AKTIF"
            }
        })

        revalidatePath("/aset-lingkungan")
        return { data: updated, error: null }
    } catch (error) {
        console.error("Error updateAset:", error)
        return { data: null, error: "Gagal memperbarui data aset" }
    }
}

export async function mutasiAset(
    id: string,
    data: {
        tipe: string // MUTASI, PINJAM, KEMBALI, SERVICE
        lokasi_tujuan: string
        catatan?: string
    }
) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const aset = await prisma.inventarisAset.findUnique({
            where: { id }
        })
        if (!aset) {
            return { data: null, error: "Aset tidak ditemukan" }
        }

        // Set status based on mutasi type
        let newStatus = aset.status
        if (data.tipe === "PINJAM") newStatus = "DIPINJAM"
        else if (data.tipe === "KEMBALI") newStatus = "AKTIF"
        else if (data.tipe === "SERVICE") newStatus = "SERVICE"
        else if (data.tipe === "MUTASI") newStatus = "AKTIF"

        const result = await prisma.$transaction(async (tx) => {
            const log = await tx.sirkulasiAset.create({
                data: {
                    id_aset: id,
                    tipe: data.tipe,
                    lokasi_asal: aset.lokasi_awal,
                    lokasi_tujuan: data.lokasi_tujuan,
                    catatan: data.catatan || null,
                    petugas_nama: auth.session?.user?.name || "System"
                }
            })

            const updatedAset = await tx.inventarisAset.update({
                where: { id },
                data: {
                    lokasi_awal: data.lokasi_tujuan,
                    status: newStatus
                }
            })

            return updatedAset
        })

        revalidatePath("/aset-lingkungan")
        return { data: result, error: null }
    } catch (error) {
        console.error("Error mutasiAset:", error)
        return { data: null, error: "Gagal mencatat mutasi aset" }
    }
}

// 2. Asset Procurement proposals
export async function getPengajuanAsetList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const list = await prisma.pengajuanAset.findMany({
            orderBy: { tgl_pengajuan: "desc" }
        })

        return { data: list, error: null }
    } catch (error) {
        console.error("Error getPengajuanAsetList:", error)
        return { data: null, error: "Gagal mengambil daftar pengajuan aset" }
    }
}

export async function createPengajuanAset(data: {
    nama_barang: string
    jumlah: number
    estimasi_harga: number
    unit_peminta: string
    peminta_nama: string
}) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const count = await prisma.pengajuanAset.count()
        const nomor_pengajuan = `REQ-AST-${new Date().getFullYear()}-${String(count + 1).padStart(4, "0")}`

        const pengajuan = await prisma.pengajuanAset.create({
            data: {
                nomor_pengajuan,
                nama_barang: data.nama_barang,
                jumlah: data.jumlah,
                estimasi_harga: data.estimasi_harga,
                unit_peminta: data.unit_peminta,
                peminta_nama: data.peminta_nama,
                status: "PENDING"
            }
        })

        revalidatePath("/aset-lingkungan")
        return { data: pengajuan, error: null }
    } catch (error) {
        console.error("Error createPengajuanAset:", error)
        return { data: null, error: "Gagal membuat pengajuan pengadaan aset" }
    }
}

export async function approvePengajuanAset(id: string) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const updated = await prisma.pengajuanAset.update({
            where: { id },
            data: { status: "DISETUJUI" }
        })

        revalidatePath("/aset-lingkungan")
        return { data: updated, error: null }
    } catch (error) {
        console.error("Error approvePengajuanAset:", error)
        return { data: null, error: "Gagal menyetujui pengajuan" }
    }
}

export async function rejectPengajuanAset(id: string) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const updated = await prisma.pengajuanAset.update({
            where: { id },
            data: { status: "DITOLAK" }
        })

        revalidatePath("/aset-lingkungan")
        return { data: updated, error: null }
    } catch (error) {
        console.error("Error rejectPengajuanAset:", error)
        return { data: null, error: "Gagal menolak pengajuan" }
    }
}

// 3. CSSD Sterilization tracking
export async function getCssdList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const list = await prisma.cssdSterilisasi.findMany({
            include: { aset: true },
            orderBy: { tgl_sterilisasi: "desc" }
        })

        return { data: list, error: null }
    } catch (error) {
        console.error("Error getCssdList:", error)
        return { data: null, error: "Gagal mengambil log CSSD" }
    }
}

export async function createCssdRecord(data: {
    nama_instrumen: string
    id_aset?: string | null
    tgl_sterilisasi: string
    metode: string
    operator_nama: string
}) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const tglSteril = new Date(data.tgl_sterilisasi)
        // Sterile Expiry standard = 30 days
        const tglKadal = new Date(tglSteril)
        tglKadal.setDate(tglSteril.getDate() + 30)

        const count = await prisma.cssdSterilisasi.count()
        const nomor_sterilisasi = `CSSD-${tglSteril.getFullYear()}-${String(count + 1).padStart(4, "0")}`

        const result = await prisma.$transaction(async (tx) => {
            const sterilLog = await tx.cssdSterilisasi.create({
                data: {
                    nomor_sterilisasi,
                    nama_instrumen: data.nama_instrumen,
                    id_aset: data.id_aset || null,
                    tgl_sterilisasi: tglSteril,
                    metode: data.metode,
                    status: "STERIL",
                    tgl_kadaluarsa: tglKadal,
                    operator_nama: data.operator_nama
                }
            })

            // If it is linked to an existing asset, update that asset status to active (ready for use)
            if (data.id_aset) {
                await tx.inventarisAset.update({
                    where: { id: data.id_aset },
                    data: { status: "AKTIF" }
                })
            }

            return sterilLog
        })

        revalidatePath("/aset-lingkungan")
        return { data: result, error: null }
    } catch (error) {
        console.error("Error createCssdRecord:", error)
        return { data: null, error: "Gagal menyimpan log sterilisasi CSSD" }
    }
}

// 4. Kesehatan Lingkungan (Sanitation Logs)
// 4.1. Kontrol Air
export async function getKontrolAirList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const list = await prisma.kontrolAir.findMany({
            orderBy: { tanggal: "desc" }
        })

        return { data: list, error: null }
    } catch (error) {
        console.error("Error getKontrolAirList:", error)
        return { data: null, error: "Gagal mengambil log pemakaian air" }
    }
}

export async function createKontrolAirRecord(data: {
    tanggal: string
    meter_awal_pdam: number
    meter_akhir_pdam: number
    meter_awal_tanah: number
    meter_akhir_tanah: number
    petugas_nama: string
}) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const tgl = new Date(data.tanggal)
        tgl.setHours(0, 0, 0, 0)

        const konsumsi_pdam = Math.max(0, data.meter_akhir_pdam - data.meter_awal_pdam)
        const konsumsi_tanah = Math.max(0, data.meter_akhir_tanah - data.meter_awal_tanah)

        const log = await prisma.kontrolAir.upsert({
            where: { tanggal: tgl },
            update: {
                meter_awal_pdam: data.meter_awal_pdam,
                meter_akhir_pdam: data.meter_akhir_pdam,
                meter_awal_tanah: data.meter_awal_tanah,
                meter_akhir_tanah: data.meter_akhir_tanah,
                konsumsi_pdam,
                konsumsi_tanah,
                petugas_nama: data.petugas_nama
            },
            create: {
                tanggal: tgl,
                meter_awal_pdam: data.meter_awal_pdam,
                meter_akhir_pdam: data.meter_akhir_pdam,
                meter_awal_tanah: data.meter_awal_tanah,
                meter_akhir_tanah: data.meter_akhir_tanah,
                konsumsi_pdam,
                konsumsi_tanah,
                petugas_nama: data.petugas_nama
            }
        })

        revalidatePath("/aset-lingkungan")
        return { data: log, error: null }
    } catch (error) {
        console.error("Error createKontrolAirRecord:", error)
        return { data: null, error: "Gagal menyimpan pencatatan air" }
    }
}

// 4.2. Limbah Padat
export async function getLimbahPadatList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const list = await prisma.limbahPadat.findMany({
            orderBy: { tanggal: "desc" }
        })

        return { data: list, error: null }
    } catch (error) {
        console.error("Error getLimbahPadatList:", error)
        return { data: null, error: "Gagal mengambil log limbah padat" }
    }
}

export async function createLimbahPadatRecord(data: {
    tanggal: string
    jenis_limbah: string
    berat_kg: number
    vendor_tujuan: string
    no_manifes?: string
    petugas_nama: string
}) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const log = await prisma.limbahPadat.create({
            data: {
                tanggal: new Date(data.tanggal),
                jenis_limbah: data.jenis_limbah,
                berat_kg: data.berat_kg,
                vendor_tujuan: data.vendor_tujuan,
                no_manifes: data.no_manifes || null,
                petugas_nama: data.petugas_nama
            }
        })

        revalidatePath("/aset-lingkungan")
        return { data: log, error: null }
    } catch (error) {
        console.error("Error createLimbahPadatRecord:", error)
        return { data: null, error: "Gagal menyimpan laporan limbah padat" }
    }
}

// 4.3. Mutu Air Limbah (IPAL)
export async function getMutuAirList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const list = await prisma.mutuAirLimbah.findMany({
            orderBy: { tanggal: "desc" }
        })

        return { data: list, error: null }
    } catch (error) {
        console.error("Error getMutuAirList:", error)
        return { data: null, error: "Gagal mengambil data IPAL" }
    }
}

export async function createMutuAirRecord(data: {
    tanggal: string
    ph: number
    bod_mg_l: number
    cod_mg_l: number
    tss_mg_l: number
    petugas_nama: string
}) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        // Standard IPAL check parameters:
        // ph: 6.0 - 9.0
        // bod_mg_l: <= 30
        // cod_mg_l: <= 100
        // tss_mg_l: <= 30
        const isPhValid = data.ph >= 6.0 && data.ph <= 9.0
        const isBodValid = data.bod_mg_l <= 30
        const isCodValid = data.cod_mg_l <= 100
        const isTssValid = data.tss_mg_l <= 30

        const status = (isPhValid && isBodValid && isCodValid && isTssValid) 
            ? "MEMENUHI" 
            : "TIDAK_MEMENUHI"

        const tgl = new Date(data.tanggal)
        tgl.setHours(0, 0, 0, 0)

        const log = await prisma.mutuAirLimbah.upsert({
            where: { tanggal: tgl },
            update: {
                ph: data.ph,
                bod_mg_l: data.bod_mg_l,
                cod_mg_l: data.cod_mg_l,
                tss_mg_l: data.tss_mg_l,
                status,
                petugas_nama: data.petugas_nama
            },
            create: {
                tanggal: tgl,
                ph: data.ph,
                bod_mg_l: data.bod_mg_l,
                cod_mg_l: data.cod_mg_l,
                tss_mg_l: data.tss_mg_l,
                status,
                petugas_nama: data.petugas_nama
            }
        })

        revalidatePath("/aset-lingkungan")
        return { data: log, error: null }
    } catch (error) {
        console.error("Error createMutuAirRecord:", error)
        return { data: null, error: "Gagal menyimpan parameter IPAL" }
    }
}

// 4.4. Pest Kontrol
export async function getPestKontrolList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const list = await prisma.pestKontrol.findMany({
            orderBy: { tanggal: "desc" }
        })

        return { data: list, error: null }
    } catch (error) {
        console.error("Error getPestKontrolList:", error)
        return { data: null, error: "Gagal mengambil log pest kontrol" }
    }
}

export async function createPestKontrolRecord(data: {
    tanggal: string
    lokasi: string
    jenis_hama: string
    tindakan: string
    petugas_nama: string
}) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const log = await prisma.pestKontrol.create({
            data: {
                tanggal: new Date(data.tanggal),
                lokasi: data.lokasi,
                jenis_hama: data.jenis_hama,
                tindakan: data.tindakan,
                petugas_nama: data.petugas_nama
            }
        })

        revalidatePath("/aset-lingkungan")
        return { data: log, error: null }
    } catch (error) {
        console.error("Error createPestKontrolRecord:", error)
        return { data: null, error: "Gagal menyimpan laporan pest kontrol" }
    }
}
