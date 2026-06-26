"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { checkActionAuth, checkActionRole } from "@/lib/auth-utils"
import { logAppAction } from "./settings"

// =========================================================================
// 1. Library Membership (Anggota)
// =========================================================================
export async function getAnggotaList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { data: null, error: auth.error }

        const list = await prisma.anggotaPerpustakaan.findMany({
            include: {
                pasien: {
                    select: { no_rekam_medis: true, no_telp: true }
                },
                pegawai: {
                    select: { nik: true }
                }
            },
            orderBy: { no_anggota: "asc" }
        })
        return { data: list, error: null }
    } catch (e: any) {
        return { data: null, error: e.message || "Gagal memuat daftar anggota" }
    }
}

export async function createAnggota(data: {
    nama: string
    tipe: "PEGAWAI" | "PASIEN" | "UMUM"
    id_pegawai?: string | null
    id_pasien?: string | null
    no_telp?: string | null
}) {
    try {
        const auth = await checkActionRole(["ADMIN", "PENDAFTARAN"])
        if (!auth.authorized) return { success: false, error: auth.error }

        if (!data.nama || !data.tipe) {
            return { success: false, error: "Nama dan Tipe Anggota wajib diisi." }
        }

        // Validate links
        if (data.tipe === "PEGAWAI" && !data.id_pegawai) {
            return { success: false, error: "Pegawai harus dipilih jika tipe Anggota adalah Pegawai." }
        }
        if (data.tipe === "PASIEN" && !data.id_pasien) {
            return { success: false, error: "Pasien harus dipilih jika tipe Anggota adalah Pasien." }
        }

        // Validate duplicates
        if (data.id_pegawai) {
            const dup = await prisma.anggotaPerpustakaan.findUnique({
                where: { id_pegawai: data.id_pegawai }
            })
            if (dup) return { success: false, error: "Pegawai ini sudah terdaftar sebagai anggota perpustakaan." }
        }
        if (data.id_pasien) {
            const dup = await prisma.anggotaPerpustakaan.findUnique({
                where: { id_pasien: data.id_pasien }
            })
            if (dup) return { success: false, error: "Pasien ini sudah terdaftar sebagai anggota perpustakaan." }
        }

        const count = await prisma.anggotaPerpustakaan.count()
        const noAnggota = `LIB-${String(count + 1).padStart(4, "0")}`

        await prisma.anggotaPerpustakaan.create({
            data: {
                no_anggota: noAnggota,
                nama: data.nama,
                tipe: data.tipe,
                id_pegawai: data.id_pegawai || null,
                id_pasien: data.id_pasien || null,
                no_telp: data.no_telp || null,
                status_aktif: true
            }
        })

        await logAppAction("CREATE_MEMBER_LIB", `Mendaftarkan anggota perpustakaan baru: [${noAnggota}] ${data.nama}`)

        revalidatePath("/perpustakaan")
        return { success: true, error: null }
    } catch (e: any) {
        return { success: false, error: e.message || "Gagal membuat anggota perpustakaan" }
    }
}

// =========================================================================
// 2. Library Collections (Koleksi Pustaka)
// =========================================================================
export async function getKoleksiList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { data: null, error: auth.error }

        const list = await prisma.koleksiPustaka.findMany({
            orderBy: { kode_koleksi: "asc" }
        })
        return { data: list, error: null }
    } catch (e: any) {
        return { data: null, error: e.message || "Gagal memuat katalog pustaka" }
    }
}

export async function createKoleksi(data: {
    judul: string
    pengarang: string
    penerbit?: string | null
    tahun_terbit?: number | null
    kategori: "BUKU" | "EBOOK" | "PENELITIAN"
    isbn_issn?: string | null
    stok_tersedia: number
    lokasi_rak?: string | null
    url_digital?: string | null
    deskripsi?: string | null
}) {
    try {
        const auth = await checkActionRole(["ADMIN", "PENDAFTARAN"])
        if (!auth.authorized) return { success: false, error: auth.error }

        if (!data.judul || !data.pengarang || !data.kategori) {
            return { success: false, error: "Judul, Pengarang, dan Kategori wajib diisi." }
        }

        const count = await prisma.koleksiPustaka.count()
        let prefix = "BOK"
        if (data.kategori === "EBOOK") prefix = "EBK"
        if (data.kategori === "PENELITIAN") prefix = "RES"
        
        const kodeKoleksi = `${prefix}-${String(count + 1).padStart(3, "0")}`

        await prisma.koleksiPustaka.create({
            data: {
                kode_koleksi: kodeKoleksi,
                judul: data.judul,
                pengarang: data.pengarang,
                penerbit: data.penerbit || null,
                tahun_terbit: data.tahun_terbit ? Number(data.tahun_terbit) : null,
                kategori: data.kategori,
                isbn_issn: data.isbn_issn || null,
                stok_tersedia: data.kategori === "BUKU" ? Number(data.stok_tersedia) : 9999, // digital default high
                lokasi_rak: data.lokasi_rak || null,
                url_digital: data.url_digital || null,
                deskripsi: data.deskripsi || null
            }
        })

        await logAppAction("CREATE_COLLECTION_LIB", `Menambahkan koleksi baru: [${kodeKoleksi}] ${data.judul} (${data.kategori})`)

        revalidatePath("/perpustakaan")
        return { success: true, error: null }
    } catch (e: any) {
        return { success: false, error: e.message || "Gagal menambahkan koleksi" }
    }
}

export async function updateKoleksi(id: string, data: {
    judul: string
    pengarang: string
    penerbit?: string | null
    tahun_terbit?: number | null
    isbn_issn?: string | null
    stok_tersedia: number
    lokasi_rak?: string | null
    url_digital?: string | null
    deskripsi?: string | null
}) {
    try {
        const auth = await checkActionRole(["ADMIN", "PENDAFTARAN"])
        if (!auth.authorized) return { success: false, error: auth.error }

        const original = await prisma.koleksiPustaka.findUnique({ where: { id } })
        if (!original) return { success: false, error: "Koleksi tidak ditemukan" }

        await prisma.koleksiPustaka.update({
            where: { id },
            data: {
                judul: data.judul,
                pengarang: data.pengarang,
                penerbit: data.penerbit || null,
                tahun_terbit: data.tahun_terbit ? Number(data.tahun_terbit) : null,
                isbn_issn: data.isbn_issn || null,
                stok_tersedia: original.kategori === "BUKU" ? Number(data.stok_tersedia) : original.stok_tersedia,
                lokasi_rak: data.lokasi_rak || null,
                url_digital: data.url_digital || null,
                deskripsi: data.deskripsi || null
            }
        })

        await logAppAction("UPDATE_COLLECTION_LIB", `Mengubah info koleksi: ${original.kode_koleksi}`)

        revalidatePath("/perpustakaan")
        return { success: true, error: null }
    } catch (e: any) {
        return { success: false, error: e.message || "Gagal memperbarui koleksi" }
    }
}

// =========================================================================
// 3. Library Circulation (Peminjaman & Pengembalian)
// =========================================================================
export async function getPeminjamanList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { data: null, error: auth.error }

        const list = await prisma.peminjamanPustaka.findMany({
            include: {
                anggota: true,
                koleksi: true
            },
            orderBy: { tgl_pinjam: "desc" }
        })
        return { data: list, error: null }
    } catch (e: any) {
        return { data: null, error: e.message || "Gagal memuat log sirkulasi peminjaman" }
    }
}

export async function pinjamKoleksi(data: {
    id_anggota: string
    id_koleksi: string
}) {
    try {
        const auth = await checkActionRole(["ADMIN", "PENDAFTARAN"])
        if (!auth.authorized) return { success: false, error: auth.error }

        const collection = await prisma.koleksiPustaka.findUnique({ where: { id: data.id_koleksi } })
        if (!collection) return { success: false, error: "Koleksi pustaka tidak ditemukan." }

        const member = await prisma.anggotaPerpustakaan.findUnique({ where: { id: data.id_anggota } })
        if (!member) return { success: false, error: "Anggota perpustakaan tidak ditemukan." }

        if (!member.status_aktif) return { success: false, error: "Keanggotaan perpustakaan sedang dinonaktifkan." }

        // Digital collections like Ebook/Research can be borrowed unlimitedly, but for physical BUKU, check stock
        if (collection.kategori === "BUKU") {
            if (collection.stok_tersedia <= 0) {
                return { success: false, error: `Stok buku '${collection.judul}' tidak mencukupi.` }
            }

            // Decrement stock in transaction
            await prisma.$transaction([
                prisma.koleksiPustaka.update({
                    where: { id: collection.id },
                    data: { stok_tersedia: { decrement: 1 } }
                }),
                prisma.peminjamanPustaka.create({
                    data: {
                        id_anggota: data.id_anggota,
                        id_koleksi: data.id_koleksi,
                        status: "DIPINJAM",
                        petugas_nama: auth.session?.user?.name || "Petugas Perpustakaan"
                    }
                })
            ])
        } else {
            // Ebook/Research
            await prisma.peminjamanPustaka.create({
                data: {
                    id_anggota: data.id_anggota,
                    id_koleksi: data.id_koleksi,
                    status: "DIPINJAM",
                    petugas_nama: auth.session?.user?.name || "Petugas Perpustakaan"
                }
            })
        }

        await logAppAction("BORROW_BOOK_LIB", `Meminjamkan pustaka: [${collection.kode_koleksi}] ${collection.judul} kepada [${member.no_anggota}] ${member.nama}`)

        revalidatePath("/perpustakaan")
        return { success: true, error: null }
    } catch (e: any) {
        return { success: false, error: e.message || "Gagal memproses peminjaman" }
    }
}

export async function kembalikanKoleksi(id: string) {
    try {
        const auth = await checkActionRole(["ADMIN", "PENDAFTARAN"])
        if (!auth.authorized) return { success: false, error: auth.error }

        const loan = await prisma.peminjamanPustaka.findUnique({
            where: { id },
            include: { koleksi: true, anggota: true }
        })
        if (!loan) return { success: false, error: "Data peminjaman tidak ditemukan." }
        if (loan.status === "KEMBALI") return { success: false, error: "Buku sudah pernah dikembalikan." }

        if (loan.koleksi.kategori === "BUKU") {
            await prisma.$transaction([
                prisma.koleksiPustaka.update({
                    where: { id: loan.koleksi.id },
                    data: { stok_tersedia: { increment: 1 } }
                }),
                prisma.peminjamanPustaka.update({
                    where: { id },
                    data: {
                        status: "KEMBALI",
                        tgl_kembali: new Date()
                    }
                })
            ])
        } else {
            await prisma.peminjamanPustaka.update({
                where: { id },
                data: {
                    status: "KEMBALI",
                    tgl_kembali: new Date()
                }
            })
        }

        await logAppAction("RETURN_BOOK_LIB", `Penerimaan pengembalian pustaka: [${loan.koleksi.kode_koleksi}] ${loan.koleksi.judul} dari [${loan.anggota.no_anggota}] ${loan.anggota.nama}`)

        revalidatePath("/perpustakaan")
        return { success: true, error: null }
    } catch (e: any) {
        return { success: false, error: e.message || "Gagal memproses pengembalian" }
    }
}

// =========================================================================
// 4. Library Physical Inventory (Inventaris)
// =========================================================================
export async function getInventarisLibList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { data: null, error: auth.error }

        const list = await prisma.inventarisPerpustakaan.findMany({
            orderBy: { kode_inventaris: "asc" }
        })
        return { data: list, error: null }
    } catch (e: any) {
        return { data: null, error: e.message || "Gagal memuat inventaris perpustakaan" }
    }
}

export async function createInventarisLib(data: {
    nama_barang: string
    kondisi: "BAIK" | "RUSAK"
    lokasi: string
    jumlah: number
}) {
    try {
        const auth = await checkActionRole(["ADMIN", "PENDAFTARAN"])
        if (!auth.authorized) return { success: false, error: auth.error }

        if (!data.nama_barang || !data.kondisi || !data.lokasi || !data.jumlah) {
            return { success: false, error: "Nama barang, kondisi, lokasi, dan jumlah wajib diisi." }
        }

        const count = await prisma.inventarisPerpustakaan.count()
        const kodeInventaris = `INV-LIB-${String(count + 1).padStart(3, "0")}`

        await prisma.inventarisPerpustakaan.create({
            data: {
                kode_inventaris: kodeInventaris,
                nama_barang: data.nama_barang,
                kondisi: data.kondisi,
                lokasi: data.lokasi,
                jumlah: Number(data.jumlah)
            }
        })

        await logAppAction("CREATE_INVENTORY_LIB", `Menambahkan barang inventaris perpustakaan: [${kodeInventaris}] ${data.nama_barang}`)

        revalidatePath("/perpustakaan")
        return { success: true, error: null }
    } catch (e: any) {
        return { success: false, error: e.message || "Gagal menambahkan inventaris perpustakaan" }
    }
}
