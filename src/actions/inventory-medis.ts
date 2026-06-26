"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { checkActionRole, checkActionAuth } from "@/lib/auth-utils"

// 1. Master Medis (Obat, BHP, Alkes) CRUD
export async function getMedisList(params?: { search?: string; jenis?: string }) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const where: any = {}
        if (params?.search) {
            where.OR = [
                { nama_obat: { contains: params.search, mode: "insensitive" } },
                { kode_obat: { contains: params.search, mode: "insensitive" } }
            ]
        }
        if (params?.jenis && params.jenis !== "ALL") {
            where.jenis = params.jenis
        }

        const list = await prisma.obat.findMany({
            where,
            orderBy: { nama_obat: "asc" }
        })

        return { data: list, error: null }
    } catch (error) {
        console.error("Error getMedisList:", error)
        return { data: null, error: "Gagal mengambil data inventori medis" }
    }
}

export async function createMedisItem(data: {
    kode_obat: string
    nama_obat: string
    harga: number
    stok: number
    stok_minimal: number
    jenis: string
    no_batch?: string
    tgl_kadaluarsa?: string | null
}) {
    try {
        const auth = await checkActionRole(["ADMIN", "FARMASI"])
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const existing = await prisma.obat.findUnique({
            where: { kode_obat: data.kode_obat }
        })
        if (existing) {
            return { data: null, error: "Kode barang medis sudah terdaftar." }
        }

        const tglKadaluarsa = data.tgl_kadaluarsa ? new Date(data.tgl_kadaluarsa) : null

        const result = await prisma.$transaction(async (tx) => {
            const newItem = await tx.obat.create({
                data: {
                    kode_obat: data.kode_obat,
                    nama_obat: data.nama_obat,
                    harga: data.harga,
                    stok: data.stok,
                    stok_minimal: data.stok_minimal,
                    jenis: data.jenis,
                    no_batch: data.no_batch || null,
                    tgl_kadaluarsa: tglKadaluarsa
                }
            })

            // Jika stok awal > 0, catat mutasi masuk
            if (data.stok > 0) {
                await tx.logInventori.create({
                    data: {
                        id_obat: newItem.id,
                        perubahan: data.stok,
                        keterangan: "Stok awal saat pendaftaran barang",
                        jenis_mutasi: "MASUK",
                        petugas_nama: auth.session?.user?.name || "System"
                    }
                })
            }

            return newItem
        })

        revalidatePath("/inventory/medis")
        revalidatePath("/master/obat")
        return { data: result, error: null }
    } catch (error) {
        console.error("Error createMedisItem:", error)
        return { data: null, error: "Gagal membuat data inventori medis baru" }
    }
}

export async function updateMedisItem(
    id: string,
    data: {
        kode_obat: string
        nama_obat: string
        harga: number
        stok_minimal: number
        jenis: string
        no_batch?: string
        tgl_kadaluarsa?: string | null
    }
) {
    try {
        const auth = await checkActionRole(["ADMIN", "FARMASI"])
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const existing = await prisma.obat.findUnique({
            where: { kode_obat: data.kode_obat }
        })
        if (existing && existing.id !== id) {
            return { data: null, error: "Kode barang medis sudah terpakai oleh barang lain." }
        }

        const tglKadaluarsa = data.tgl_kadaluarsa ? new Date(data.tgl_kadaluarsa) : null

        const updated = await prisma.obat.update({
            where: { id },
            data: {
                kode_obat: data.kode_obat,
                nama_obat: data.nama_obat,
                harga: data.harga,
                stok_minimal: data.stok_minimal,
                jenis: data.jenis,
                no_batch: data.no_batch || null,
                tgl_kadaluarsa: tglKadaluarsa
            }
        })

        revalidatePath("/inventory/medis")
        revalidatePath("/master/obat")
        return { data: updated, error: null }
    } catch (error) {
        console.error("Error updateMedisItem:", error)
        return { data: null, error: "Gagal memperbarui data inventori medis" }
    }
}

// 2. Permintaan Ruangan Actions
export async function getPermintaanMedisList(status?: string) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const where: any = {}
        if (status && status !== "ALL") {
            where.status = status
        }

        const list = await prisma.permintaanMedis.findMany({
            where,
            include: {
                poli: true,
                items: {
                    include: {
                        obat: true
                    }
                }
            },
            orderBy: { createdAt: "desc" }
        })

        return { data: list, error: null }
    } catch (error) {
        console.error("Error getPermintaanMedisList:", error)
        return { data: null, error: "Gagal mengambil data permintaan ruangan" }
    }
}

export async function createPermintaanMedis(data: {
    id_poli?: string | null
    unit_peminta: string
    peminta_nama: string
    catatan?: string
    items: { id_obat: string; jumlah: number }[]
}) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        if (!data.items || data.items.length === 0) {
            return { data: null, error: "Daftar barang permintaan tidak boleh kosong." }
        }

        const nomor = `REQ-MED-${Date.now()}`

        const result = await prisma.permintaanMedis.create({
            data: {
                nomor_permintaan: nomor,
                id_poli: data.id_poli || null,
                unit_peminta: data.unit_peminta,
                peminta_nama: data.peminta_nama,
                catatan: data.catatan || null,
                items: {
                    create: data.items.map((item) => ({
                        id_obat: item.id_obat,
                        jumlah: item.jumlah,
                        jumlah_disetujui: 0
                    }))
                }
            },
            include: {
                items: true
            }
        })

        revalidatePath("/inventory/medis")
        return { data: result, error: null }
    } catch (error) {
        console.error("Error createPermintaanMedis:", error)
        return { data: null, error: "Gagal mengajukan permintaan barang medis" }
    }
}

export async function approvePermintaanMedis(
    id: string,
    itemsToApprove: { id_item: string; jumlah_disetujui: number }[]
) {
    try {
        const auth = await checkActionRole(["ADMIN", "FARMASI"])
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const permintaan = await prisma.permintaanMedis.findUnique({
            where: { id },
            include: { items: { include: { obat: true } } }
        })

        if (!permintaan) {
            return { data: null, error: "Data pengajuan medis tidak ditemukan." }
        }

        if (permintaan.status !== "PENDING") {
            return { data: null, error: "Pengajuan medis ini sudah diproses sebelumnya." }
        }

        const petugas = auth.session?.user?.name || "Apoteker"

        const result = await prisma.$transaction(async (tx) => {
            for (const approveInfo of itemsToApprove) {
                const dbItem = permintaan.items.find((it) => it.id === approveInfo.id_item)
                if (!dbItem) continue

                const qtyApproved = approveInfo.jumlah_disetujui
                if (qtyApproved > dbItem.obat.stok) {
                    throw new Error(`Stok obat/alkes '${dbItem.obat.nama_obat}' tidak mencukupi. (Stok: ${dbItem.obat.stok}, Disetujui: ${qtyApproved})`)
                }

                // 1. Update jumlah disetujui di item
                await tx.permintaanMedisItem.update({
                    where: { id: dbItem.id },
                    data: { jumlah_disetujui: qtyApproved }
                })

                // 2. Kurangi stok barang medis jika disetujui > 0
                if (qtyApproved > 0) {
                    await tx.obat.update({
                        where: { id: dbItem.id_obat },
                        data: { stok: { decrement: qtyApproved } }
                    })

                    // 3. Catat log mutasi keluar
                    await tx.logInventori.create({
                        data: {
                            id_obat: dbItem.id_obat,
                            perubahan: -qtyApproved,
                            keterangan: `Disetujui untuk ${permintaan.unit_peminta} (${permintaan.nomor_permintaan})`,
                            jenis_mutasi: "PERMINTAAN_RUANGAN",
                            petugas_nama: petugas
                        }
                    })
                }
            }

            // 4. Update status permintaan menjadi DISETUJUI
            const updatedPermintaan = await tx.permintaanMedis.update({
                where: { id },
                data: { status: "DISETUJUI" },
                include: { items: { include: { obat: true } } }
            })

            return updatedPermintaan
        })

        revalidatePath("/inventory/medis")
        return { data: result, error: null }
    } catch (error: any) {
        console.error("Error approvePermintaanMedis:", error)
        return { data: null, error: error.message || "Gagal menyetujui permintaan barang medis" }
    }
}

export async function rejectPermintaanMedis(id: string) {
    try {
        const auth = await checkActionRole(["ADMIN", "FARMASI"])
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const permintaan = await prisma.permintaanMedis.findUnique({
            where: { id }
        })

        if (!permintaan) {
            return { data: null, error: "Data pengajuan medis tidak ditemukan." }
        }

        if (permintaan.status !== "PENDING") {
            return { data: null, error: "Pengajuan medis ini sudah diproses sebelumnya." }
        }

        const updated = await prisma.permintaanMedis.update({
            where: { id },
            data: { status: "DITOLAK" }
        })

        revalidatePath("/inventory/medis")
        return { data: updated, error: null }
    } catch (error) {
        console.error("Error rejectPermintaanMedis:", error)
        return { data: null, error: "Gagal menolak permintaan barang medis" }
    }
}

// 3. Pengadaan (Procurement PO) Actions
export async function getPengadaanMedisList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const list = await prisma.pengadaanMedis.findMany({
            include: {
                items: {
                    include: {
                        obat: true
                    }
                }
            },
            orderBy: { createdAt: "desc" }
        })

        return { data: list, error: null }
    } catch (error) {
        console.error("Error getPengadaanMedisList:", error)
        return { data: null, error: "Gagal mengambil data pengadaan PO medis" }
    }
}

export async function createPengadaanMedis(data: {
    supplier: string
    catatan?: string
    items: { id_obat: string; jumlah: number; harga_satuan: number }[]
}) {
    try {
        const auth = await checkActionRole(["ADMIN", "FARMASI"])
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        if (!data.items || data.items.length === 0) {
            return { data: null, error: "Daftar barang PO medis tidak boleh kosong." }
        }

        const nomor = `PO-MED-${Date.now()}`

        const result = await prisma.pengadaanMedis.create({
            data: {
                nomor_pengadaan: nomor,
                supplier: data.supplier,
                catatan: data.catatan || null,
                status: "DRAFT",
                items: {
                    create: data.items.map((it) => ({
                        id_obat: it.id_obat,
                        jumlah: it.jumlah,
                        harga_satuan: it.harga_satuan
                    }))
                }
            },
            include: {
                items: true
            }
        })

        revalidatePath("/inventory/medis")
        return { data: result, error: null }
    } catch (error) {
        console.error("Error createPengadaanMedis:", error)
        return { data: null, error: "Gagal membuat pengadaan PO medis baru" }
    }
}

export async function completePengadaanMedis(id: string) {
    try {
        const auth = await checkActionRole(["ADMIN", "FARMASI"])
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const po = await prisma.pengadaanMedis.findUnique({
            where: { id },
            include: { items: true }
        })

        if (!po) {
            return { data: null, error: "Data PO medis tidak ditemukan." }
        }

        if (po.status !== "DRAFT") {
            return { data: null, error: "PO medis ini sudah diproses sebelumnya." }
        }

        const petugas = auth.session?.user?.name || "Apoteker"

        const result = await prisma.$transaction(async (tx) => {
            // 1. Tambah stok untuk setiap barang
            for (const item of po.items) {
                await tx.obat.update({
                    where: { id: item.id_obat },
                    data: { stok: { increment: item.jumlah } }
                })

                // 2. Buat log mutasi masuk
                await tx.logInventori.create({
                    data: {
                        id_obat: item.id_obat,
                        perubahan: item.jumlah,
                        keterangan: `Penerimaan Barang PO (${po.nomor_pengadaan})`,
                        jenis_mutasi: "PENGADAAN",
                        petugas_nama: petugas
                    }
                })
            }

            // 3. Update status PO menjadi SELESAI
            const updatedPo = await tx.pengadaanMedis.update({
                where: { id },
                data: { status: "SELESAI" },
                include: { items: { include: { obat: true } } }
            })

            return updatedPo
        })

        revalidatePath("/inventory/medis")
        return { data: result, error: null }
    } catch (error) {
        console.error("Error completePengadaanMedis:", error)
        return { data: null, error: "Gagal menyelesaikan pengadaan PO medis" }
    }
}

// 4. Stok Opname Medis Actions
export async function getOpnameMedisList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const list = await prisma.opnameMedis.findMany({
            include: {
                items: {
                    include: {
                        obat: true
                    }
                }
            },
            orderBy: { createdAt: "desc" }
        })

        return { data: list, error: null }
    } catch (error) {
        console.error("Error getOpnameMedisList:", error)
        return { data: null, error: "Gagal mengambil riwayat opname medis" }
    }
}

export async function createOpnameMedis(data: {
    petugas_nama: string
    catatan?: string
    items: { id_obat: string; stok_fisik: number; keterangan?: string }[]
}) {
    try {
        const auth = await checkActionRole(["ADMIN", "FARMASI"])
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        if (!data.items || data.items.length === 0) {
            return { data: null, error: "Daftar rekonsiliasi opname medis tidak boleh kosong." }
        }

        const nomor = `OPN-MED-${Date.now()}`

        const result = await prisma.$transaction(async (tx) => {
            // 1. Buat record Opname utama
            const opname = await tx.opnameMedis.create({
                data: {
                    nomor_opname: nomor,
                    status: "SELESAI",
                    petugas_nama: data.petugas_nama,
                    catatan: data.catatan || null
                }
            })

            // 2. Iterasi dan update stok barang medis serta catat item opname
            for (const opItem of data.items) {
                const dbObat = await tx.obat.findUnique({
                    where: { id: opItem.id_obat }
                })
                if (!dbObat) continue

                const selisih = opItem.stok_fisik - dbObat.stok

                // Simpan data detail opname
                await tx.opnameMedisItem.create({
                    data: {
                        id_opname: opname.id,
                        id_obat: opItem.id_obat,
                        stok_sistem: dbObat.stok,
                        stok_fisik: opItem.stok_fisik,
                        selisih: selisih,
                        keterangan: opItem.keterangan || null
                    }
                })

                // Perbarui stok fisik obat/alkes
                await tx.obat.update({
                    where: { id: opItem.id_obat },
                    data: { stok: opItem.stok_fisik }
                })

                // Catat log mutasi penyesuaian jika selisih != 0
                if (selisih !== 0) {
                    await tx.logInventori.create({
                        data: {
                            id_obat: opItem.id_obat,
                            perubahan: selisih,
                            keterangan: `Penyesuaian Stok Opname (${nomor})`,
                            jenis_mutasi: "OPNAME",
                            petugas_nama: data.petugas_nama
                        }
                    })
                }
            }

            return opname
        })

        revalidatePath("/inventory/medis")
        return { data: result, error: null }
    } catch (error) {
        console.error("Error createOpnameMedis:", error)
        return { data: null, error: "Gagal membuat stok opname medis baru" }
    }
}

// 5. Sirkulasi & Rekap Actions
export async function getSirkulasiMedis(id_obat: string) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const logs = await prisma.logInventori.findMany({
            where: { id_obat },
            orderBy: { createdAt: "desc" }
        })

        return { data: logs, error: null }
    } catch (error) {
        console.error("Error getSirkulasiMedis:", error)
        return { data: null, error: "Gagal mengambil data sirkulasi" }
    }
}

export async function getRekapMedisStocks() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const obats = await prisma.obat.findMany({
            include: {
                logs: true
            },
            orderBy: { nama_obat: "asc" }
        })

        const rekap = obats.map((obat) => {
            const stokAkhir = obat.stok
            let totalMasuk = 0
            let totalKeluar = 0

            obat.logs.forEach((log) => {
                if (log.perubahan > 0) {
                    totalMasuk += log.perubahan
                } else {
                    totalKeluar += Math.abs(log.perubahan)
                }
            })

            const stokAwal = stokAkhir - totalMasuk + totalKeluar

            return {
                id: obat.id,
                kode_obat: obat.kode_obat,
                nama_obat: obat.nama_obat,
                jenis: obat.jenis,
                satuan: obat.jenis === "OBAT" ? "Tab/Botol" : (obat.jenis === "BHP" ? "Pcs/Box" : "Unit"),
                stok_awal: stokAwal,
                total_masuk: totalMasuk,
                total_keluar: totalKeluar,
                stok_akhir: stokAkhir
            }
        })

        return { data: rekap, error: null }
    } catch (error) {
        console.error("Error getRekapMedisStocks:", error)
        return { data: null, error: "Gagal merekapitulasi stok medis" }
    }
}

// 6. Darurat Stok & Hampir Kadaluarsa Alerts
export async function getDaruratStokList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const allItems = await prisma.obat.findMany({
            orderBy: { nama_obat: "asc" }
        })

        // 1. Filter items below min stock
        const menipis = allItems.filter(item => item.stok <= item.stok_minimal)

        // 2. Filter items expiring in less than 3 months (90 days)
        const limitDate = new Date()
        limitDate.setDate(limitDate.getDate() + 90)

        const hampirExpired = allItems.filter(item => {
            if (!item.tgl_kadaluarsa) return false
            return new Date(item.tgl_kadaluarsa) <= limitDate
        })

        // Sort hampirExpired by expiry date asc
        hampirExpired.sort((a, b) => {
            if (!a.tgl_kadaluarsa || !b.tgl_kadaluarsa) return 0
            return new Date(a.tgl_kadaluarsa).getTime() - new Date(b.tgl_kadaluarsa).getTime()
        })

        return {
            data: {
                menipis,
                hampirExpired
            },
            error: null
        }
    } catch (error) {
        console.error("Error getDaruratStokList:", error)
        return { data: null, error: "Gagal memproses peringatan darurat stok" }
    }
}

export async function bulkCreateMedisItem(data: {
    kode_obat: string
    nama_obat: string
    harga: number
    stok: number
    stok_minimal: number
    jenis: string
    no_batch?: string
    tgl_kadaluarsa?: string | null
}[]) {
    try {
        const auth = await checkActionRole(["ADMIN", "FARMASI"])
        if (!auth.authorized) {
            return { error: auth.error }
        }

        const validData = data.filter(d => d.kode_obat && d.nama_obat && d.jenis)
        if (validData.length === 0) return { error: "Tidak ada data valid untuk diimport" }

        const count = await prisma.$transaction(async (tx) => {
            let importedCount = 0
            for (const item of validData) {
                const existing = await tx.obat.findUnique({
                    where: { kode_obat: item.kode_obat }
                })
                if (!existing) {
                    const tglKadaluarsa = item.tgl_kadaluarsa ? new Date(item.tgl_kadaluarsa) : null
                    const newItem = await tx.obat.create({
                        data: {
                            kode_obat: item.kode_obat,
                            nama_obat: item.nama_obat,
                            harga: Number(item.harga) || 0,
                            stok: Number(item.stok) || 0,
                            stok_minimal: Number(item.stok_minimal) || 0,
                            jenis: item.jenis,
                            no_batch: item.no_batch || null,
                            tgl_kadaluarsa: tglKadaluarsa
                        }
                    })
                    if (Number(item.stok) > 0) {
                        await tx.logInventori.create({
                            data: {
                                id_obat: newItem.id,
                                perubahan: Number(item.stok),
                                keterangan: "Impor bulk awal",
                                jenis_mutasi: "MASUK",
                                petugas_nama: auth.session?.user?.name || "System"
                            }
                        })
                    }
                    importedCount++
                }
            }
            return importedCount
        })

        revalidatePath("/inventory/medis")
        revalidatePath("/master/obat")
        return { success: true, count }
    } catch (error: any) {
        console.error(error)
        return { error: error.message || "Gagal melakukan import bulk medis" }
    }
}

