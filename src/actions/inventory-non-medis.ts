"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { checkActionRole, checkActionAuth } from "@/lib/auth-utils"

// 1. Barang Non Medis CRUD
export async function getBarangNonMedisList(params?: { search?: string; category?: string }) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const where: any = {}
        if (params?.search) {
            where.OR = [
                { nama_barang: { contains: params.search, mode: "insensitive" } },
                { kode_barang: { contains: params.search, mode: "insensitive" } }
            ]
        }
        if (params?.category && params.category !== "ALL") {
            where.kategori = params.category
        }

        const list = await prisma.barangNonMedis.findMany({
            where,
            orderBy: { nama_barang: "asc" }
        })

        return { data: list, error: null }
    } catch (error) {
        console.error("Error getBarangNonMedisList:", error)
        return { data: null, error: "Gagal mengambil data barang non-medis" }
    }
}

export async function createBarangNonMedis(data: {
    kode_barang: string
    nama_barang: string
    kategori: string
    stok: number
    stok_minimal: number
    satuan: string
}) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const existing = await prisma.barangNonMedis.findUnique({
            where: { kode_barang: data.kode_barang }
        })
        if (existing) {
            return { data: null, error: "Kode barang sudah terdaftar." }
        }

        const result = await prisma.$transaction(async (tx) => {
            const newItem = await tx.barangNonMedis.create({
                data: {
                    kode_barang: data.kode_barang,
                    nama_barang: data.nama_barang,
                    kategori: data.kategori,
                    stok: data.stok,
                    stok_minimal: data.stok_minimal,
                    satuan: data.satuan
                }
            })

            // Jika stok awal > 0, catat mutasi masuk
            if (data.stok > 0) {
                await tx.logBarangNonMedis.create({
                    data: {
                        id_barang: newItem.id,
                        perubahan: data.stok,
                        keterangan: "Stok awal saat pendaftaran barang"
                    }
                })
            }

            return newItem
        })

        revalidatePath("/inventory/non-medis")
        return { data: result, error: null }
    } catch (error) {
        console.error("Error createBarangNonMedis:", error)
        return { data: null, error: "Gagal membuat data barang non-medis" }
    }
}

export async function updateBarangNonMedis(
    id: string,
    data: {
        kode_barang: string
        nama_barang: string
        kategori: string
        stok_minimal: number
        satuan: string
    }
) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const existing = await prisma.barangNonMedis.findUnique({
            where: { kode_barang: data.kode_barang }
        })
        if (existing && existing.id !== id) {
            return { data: null, error: "Kode barang sudah terpakai oleh barang lain." }
        }

        const updated = await prisma.barangNonMedis.update({
            where: { id },
            data: {
                kode_barang: data.kode_barang,
                nama_barang: data.nama_barang,
                kategori: data.kategori,
                stok_minimal: data.stok_minimal,
                satuan: data.satuan
            }
        })

        revalidatePath("/inventory/non-medis")
        return { data: updated, error: null }
    } catch (error) {
        console.error("Error updateBarangNonMedis:", error)
        return { data: null, error: "Gagal memperbarui data barang non-medis" }
    }
}

// 2. Permintaan Internal Actions
export async function getPermintaanList(status?: string) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const where: any = {}
        if (status && status !== "ALL") {
            where.status = status
        }

        const list = await prisma.permintaanBarang.findMany({
            where,
            include: {
                poli: true,
                items: {
                    include: {
                        barang: true
                    }
                }
            },
            orderBy: { createdAt: "desc" }
        })

        return { data: list, error: null }
    } catch (error) {
        console.error("Error getPermintaanList:", error)
        return { data: null, error: "Gagal mengambil data permintaan barang" }
    }
}

export async function createPermintaan(data: {
    id_poli?: string | null
    unit_peminta: string
    peminta_nama: string
    catatan?: string
    items: { id_barang: string; jumlah: number }[]
}) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        if (!data.items || data.items.length === 0) {
            return { data: null, error: "Daftar barang permintaan tidak boleh kosong." }
        }

        const nomor = `REQ-${Date.now()}`

        const result = await prisma.permintaanBarang.create({
            data: {
                nomor_permintaan: nomor,
                id_poli: data.id_poli || null,
                unit_peminta: data.unit_peminta,
                peminta_nama: data.peminta_nama,
                catatan: data.catatan || null,
                items: {
                    create: data.items.map((item) => ({
                        id_barang: item.id_barang,
                        jumlah: item.jumlah,
                        jumlah_disetujui: 0
                    }))
                }
            },
            include: {
                items: true
            }
        })

        revalidatePath("/inventory/non-medis")
        return { data: result, error: null }
    } catch (error) {
        console.error("Error createPermintaan:", error)
        return { data: null, error: "Gagal mengajukan permintaan barang" }
    }
}

export async function approvePermintaan(
    id: string,
    itemsToApprove: { id_item: string; jumlah_disetujui: number }[]
) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const permintaan = await prisma.permintaanBarang.findUnique({
            where: { id },
            include: { items: { include: { barang: true } } }
        })

        if (!permintaan) {
            return { data: null, error: "Data pengajuan tidak ditemukan." }
        }

        if (permintaan.status !== "PENDING") {
            return { data: null, error: "Pengajuan ini sudah diproses sebelumnya." }
        }

        const result = await prisma.$transaction(async (tx) => {
            // Proses persetujuan item
            for (const approveInfo of itemsToApprove) {
                const dbItem = permintaan.items.find((it) => it.id === approveInfo.id_item)
                if (!dbItem) continue

                const qtyApproved = approveInfo.jumlah_disetujui
                if (qtyApproved > dbItem.barang.stok) {
                    throw new Error(`Stok barang '${dbItem.barang.nama_barang}' tidak mencukupi. (Stok: ${dbItem.barang.stok}, Disetujui: ${qtyApproved})`)
                }

                // 1. Update jumlah disetujui di item
                await tx.permintaanBarangItem.update({
                    where: { id: dbItem.id },
                    data: { jumlah_disetujui: qtyApproved }
                })

                // 2. Kurangi stok barang jika disetujui > 0
                if (qtyApproved > 0) {
                    await tx.barangNonMedis.update({
                        where: { id: dbItem.id_barang },
                        data: { stok: { decrement: qtyApproved } }
                    })

                    // 3. Catat log mutasi keluar
                    await tx.logBarangNonMedis.create({
                        data: {
                            id_barang: dbItem.id_barang,
                            perubahan: -qtyApproved,
                            keterangan: `Disetujui untuk ${permintaan.unit_peminta} (${permintaan.nomor_permintaan})`
                        }
                    })
                }
            }

            // 4. Update status permintaan menjadi DISETUJUI
            const updatedPermintaan = await tx.permintaanBarang.update({
                where: { id },
                data: { status: "DISETUJUI" },
                include: { items: { include: { barang: true } } }
            })

            return updatedPermintaan
        })

        revalidatePath("/inventory/non-medis")
        return { data: result, error: null }
    } catch (error: any) {
        console.error("Error approvePermintaan:", error)
        return { data: null, error: error.message || "Gagal menyetujui permintaan barang" }
    }
}

export async function rejectPermintaan(id: string) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const permintaan = await prisma.permintaanBarang.findUnique({
            where: { id }
        })

        if (!permintaan) {
            return { data: null, error: "Data pengajuan tidak ditemukan." }
        }

        if (permintaan.status !== "PENDING") {
            return { data: null, error: "Pengajuan ini sudah diproses sebelumnya." }
        }

        const updated = await prisma.permintaanBarang.update({
            where: { id },
            data: { status: "DITOLAK" }
        })

        revalidatePath("/inventory/non-medis")
        return { data: updated, error: null }
    } catch (error) {
        console.error("Error rejectPermintaan:", error)
        return { data: null, error: "Gagal menolak permintaan barang" }
    }
}

// 3. Pengadaan (Procurement) Actions
export async function getPengadaanList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const list = await prisma.pengadaanBarang.findMany({
            include: {
                items: {
                    include: {
                        barang: true
                    }
                }
            },
            orderBy: { createdAt: "desc" }
        })

        return { data: list, error: null }
    } catch (error) {
        console.error("Error getPengadaanList:", error)
        return { data: null, error: "Gagal mengambil data pengadaan" }
    }
}

export async function createPengadaan(data: {
    supplier: string
    catatan?: string
    items: { id_barang: string; jumlah: number; harga_satuan: number }[]
}) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        if (!data.items || data.items.length === 0) {
            return { data: null, error: "Daftar barang PO tidak boleh kosong." }
        }

        const nomor = `PO-${Date.now()}`

        const result = await prisma.pengadaanBarang.create({
            data: {
                nomor_pengadaan: nomor,
                supplier: data.supplier,
                catatan: data.catatan || null,
                status: "DRAFT",
                items: {
                    create: data.items.map((it) => ({
                        id_barang: it.id_barang,
                        jumlah: it.jumlah,
                        harga_satuan: it.harga_satuan
                    }))
                }
            },
            include: {
                items: true
            }
        })

        revalidatePath("/inventory/non-medis")
        return { data: result, error: null }
    } catch (error) {
        console.error("Error createPengadaan:", error)
        return { data: null, error: "Gagal membuat pengadaan baru" }
    }
}

export async function completePengadaan(id: string) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const po = await prisma.pengadaanBarang.findUnique({
            where: { id },
            include: { items: true }
        })

        if (!po) {
            return { data: null, error: "Data PO tidak ditemukan." }
        }

        if (po.status !== "DRAFT") {
            return { data: null, error: "PO ini sudah diproses sebelumnya." }
        }

        const result = await prisma.$transaction(async (tx) => {
            // 1. Tambah stok untuk setiap barang
            for (const item of po.items) {
                await tx.barangNonMedis.update({
                    where: { id: item.id_barang },
                    data: { stok: { increment: item.jumlah } }
                })

                // 2. Buat log mutasi masuk
                await tx.logBarangNonMedis.create({
                    data: {
                        id_barang: item.id_barang,
                        perubahan: item.jumlah,
                        keterangan: `Penerimaan Barang PO (${po.nomor_pengadaan})`
                    }
                })
            }

            // 3. Update status PO menjadi SELESAI
            const updatedPo = await tx.pengadaanBarang.update({
                where: { id },
                data: { status: "SELESAI" },
                include: { items: { include: { barang: true } } }
            })

            return updatedPo
        })

        revalidatePath("/inventory/non-medis")
        return { data: result, error: null }
    } catch (error) {
        console.error("Error completePengadaan:", error)
        return { data: null, error: "Gagal menuntaskan pengadaan barang" }
    }
}

// 4. Stok Opname Actions
export async function getOpnameList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const list = await prisma.opnameBarangNonMedis.findMany({
            include: {
                items: {
                    include: {
                        barang: true
                    }
                }
            },
            orderBy: { createdAt: "desc" }
        })

        return { data: list, error: null }
    } catch (error) {
        console.error("Error getOpnameList:", error)
        return { data: null, error: "Gagal mengambil data riwayat opname" }
    }
}

export async function createOpname(data: {
    petugas_nama: string
    catatan?: string
    items: { id_barang: string; stok_fisik: number; keterangan?: string }[]
}) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        if (!data.items || data.items.length === 0) {
            return { data: null, error: "Daftar rekonsiliasi opname tidak boleh kosong." }
        }

        const nomor = `OPN-${Date.now()}`

        const result = await prisma.$transaction(async (tx) => {
            // 1. Buat record Opname utama
            const opname = await tx.opnameBarangNonMedis.create({
                data: {
                    nomor_opname: nomor,
                    status: "SELESAI",
                    petugas_nama: data.petugas_nama,
                    catatan: data.catatan || null
                }
            })

            // 2. Iterasi dan update stok barang serta catat item opname
            for (const opItem of data.items) {
                const dbBarang = await tx.barangNonMedis.findUnique({
                    where: { id: opItem.id_barang }
                })
                if (!dbBarang) continue

                const selisih = opItem.stok_fisik - dbBarang.stok

                // Simpan data detail opname
                await tx.opnameBarangNonMedisItem.create({
                    data: {
                        id_opname: opname.id,
                        id_barang: opItem.id_barang,
                        stok_sistem: dbBarang.stok,
                        stok_fisik: opItem.stok_fisik,
                        selisih: selisih,
                        keterangan: opItem.keterangan || null
                    }
                })

                // Perbarui stok fisik barang
                await tx.barangNonMedis.update({
                    where: { id: opItem.id_barang },
                    data: { stok: opItem.stok_fisik }
                })

                // Catat log mutasi penyesuaian jika selisih != 0
                if (selisih !== 0) {
                    await tx.logBarangNonMedis.create({
                        data: {
                            id_barang: opItem.id_barang,
                            perubahan: selisih,
                            keterangan: `Penyesuaian Stok Opname (${nomor})`
                        }
                    })
                }
            }

            return opname
        })

        revalidatePath("/inventory/non-medis")
        return { data: result, error: null }
    } catch (error) {
        console.error("Error createOpname:", error)
        return { data: null, error: "Gagal membuat stok opname baru" }
    }
}

// 5. Rekap Transaksi Logs
export async function getLogBarangNonMedisList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const logs = await prisma.logBarangNonMedis.findMany({
            include: {
                barang: true
            },
            orderBy: { createdAt: "desc" }
        })

        return { data: logs, error: null }
    } catch (error) {
        console.error("Error getLogBarangNonMedisList:", error)
        return { data: null, error: "Gagal mengambil data log mutasi barang" }
    }
}

export async function bulkCreateBarangNonMedis(data: {
    kode_barang: string
    nama_barang: string
    kategori: string
    stok: number
    stok_minimal: number
    satuan: string
}[]) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { error: auth.error }
        }

        const validData = data.filter(d => d.kode_barang && d.nama_barang && d.satuan)
        if (validData.length === 0) return { error: "Tidak ada data valid untuk diimport" }

        const count = await prisma.$transaction(async (tx) => {
            let importedCount = 0
            for (const item of validData) {
                const existing = await tx.barangNonMedis.findUnique({
                    where: { kode_barang: item.kode_barang }
                })
                if (!existing) {
                    const newItem = await tx.barangNonMedis.create({
                        data: {
                            kode_barang: item.kode_barang,
                            nama_barang: item.nama_barang,
                            kategori: item.kategori || "Umum",
                            stok: Number(item.stok) || 0,
                            stok_minimal: Number(item.stok_minimal) || 0,
                            satuan: item.satuan
                        }
                    })
                    if (Number(item.stok) > 0) {
                        await tx.logBarangNonMedis.create({
                            data: {
                                id_barang: newItem.id,
                                perubahan: Number(item.stok),
                                keterangan: "Impor bulk awal"
                            }
                        })
                    }
                    importedCount++
                }
            }
            return importedCount
        })

        revalidatePath("/inventory/non-medis")
        return { success: true, count }
    } catch (error: any) {
        console.error(error)
        return { error: error.message || "Gagal melakukan import bulk barang non-medis" }
    }
}

