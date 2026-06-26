"use server"

import prisma from "@/lib/prisma"
import { checkActionAuth } from "@/lib/auth-utils"

// =========================================================================
// Helper: Post Double Entry Journal
// =========================================================================
export async function postJournalEntry(
    tx: any,
    data: {
        tanggal: Date
        keterangan: string
        tipe: "RALAN" | "RANAP" | "PENGELUARAN" | "PEMASUKAN_LAIN" | "UMUM"
        items: {
            id_akun: string
            debit: number
            kredit: number
        }[]
    }
) {
    // 1. Validate Debits and Credits balance
    const totalDebit = data.items.reduce((sum, item) => sum + item.debit, 0)
    const totalKredit = data.items.reduce((sum, item) => sum + item.kredit, 0)

    if (Math.abs(totalDebit - totalKredit) > 0.01) {
        throw new Error(`Jurnal tidak seimbang! Total Debit: ${totalDebit}, Total Kredit: ${totalKredit}`)
    }

    // 2. Generate Jurnal Number
    const count = await tx.jurnalKeuangan.count()
    const nomorJurnal = `JR-${data.tanggal.getFullYear()}-${String(count + 1).padStart(4, "0")}`

    // 3. Create Jurnal Keuangan
    const jurnal = await tx.jurnalKeuangan.create({
        data: {
            nomor_jurnal: nomorJurnal,
            tanggal: data.tanggal,
            keterangan: data.keterangan,
            tipe: data.tipe,
            items: {
                create: data.items.map(item => ({
                    id_akun: item.id_akun,
                    debit: item.debit,
                    kredit: item.kredit
                }))
            }
        }
    })

    return jurnal
}

// =========================================================================
// 1. Tarif Pelayanan Actions
// =========================================================================
export async function getTarifList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { data: null, error: auth.error }

        // Fetch standard tariffs
        const standardTarifs = await prisma.tarifLayanan.findMany({
            orderBy: { kategori: "asc" }
        })

        // Fetch room tariffs from Kamar
        const rooms = await prisma.kamar.findMany({
            orderBy: { kelas: "asc" }
        })

        const roomTarifs = rooms.map(r => ({
            id: r.id,
            kategori: "KAMAR",
            nama: `${r.nama_kamar} (${r.kelas})`,
            tarif: r.tarif_per_hari,
            rujukan: null,
            satuan: null,
            deskripsi: `Kapasitas: ${r.total_bed} Bed (Terisi: ${r.bed_terisi})`
        }))

        return { data: [...roomTarifs, ...standardTarifs], error: null }
    } catch (e: any) {
        return { data: null, error: e.message || "Gagal mengambil daftar tarif" }
    }
}

export async function createTarif(data: {
    kategori: string
    nama: string
    tarif: number
    rujukan?: string
    satuan?: string
    deskripsi?: string
}) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { success: false, error: auth.error }

        await prisma.tarifLayanan.create({
            data: {
                kategori: data.kategori,
                nama: data.nama,
                tarif: data.tarif,
                rujukan: data.rujukan || null,
                satuan: data.satuan || null,
                deskripsi: data.deskripsi || null
            }
        })
        return { success: true, error: null }
    } catch (e: any) {
        return { success: false, error: e.message || "Gagal membuat tarif" }
    }
}

export async function updateTarif(
    id: string,
    data: {
        kategori: string
        nama: string
        tarif: number
        rujukan?: string
        satuan?: string
        deskripsi?: string
    }
) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { success: false, error: auth.error }

        if (data.kategori === "KAMAR") {
            // Update Kamar directly
            await prisma.kamar.update({
                where: { id },
                data: { tarif_per_hari: data.tarif }
            })
        } else {
            await prisma.tarifLayanan.update({
                where: { id },
                data: {
                    kategori: data.kategori,
                    nama: data.nama,
                    tarif: data.tarif,
                    rujukan: data.rujukan || null,
                    satuan: data.satuan || null,
                    deskripsi: data.deskripsi || null
                }
            })
        }
        return { success: true, error: null }
    } catch (e: any) {
        return { success: false, error: e.message || "Gagal memperbarui tarif" }
    }
}

export async function deleteTarif(id: string, kategori: string) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { success: false, error: auth.error }

        if (kategori === "KAMAR") {
            return { success: false, error: "Kamar tidak boleh dihapus dari modul keuangan. Silakan kelola di modul Rawat Inap." }
        }

        await prisma.tarifLayanan.delete({ where: { id } })
        return { success: true, error: null }
    } catch (e: any) {
        return { success: false, error: e.message || "Gagal menghapus tarif" }
    }
}

// =========================================================================
// 2. Akun & COA Actions
// =========================================================================
export async function getAkunList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { data: null, error: auth.error }

        const accounts = await prisma.akunRekening.findMany({
            orderBy: { kode: "asc" },
            include: {
                jurnalItems: true
            }
        })

        // Dynamically compute balance
        const data = accounts.map(acc => {
            let totalDebits = 0
            let totalCredits = 0
            acc.jurnalItems.forEach(item => {
                totalDebits += item.debit
                totalCredits += item.kredit
            })

            let saldo = acc.saldo_awal
            if (acc.kategori === "ASET" || acc.kategori === "BEBAN") {
                saldo += totalDebits - totalCredits
            } else {
                saldo += totalCredits - totalDebits
            }

            return {
                id: acc.id,
                kode: acc.kode,
                nama: acc.nama,
                kategori: acc.kategori,
                saldo_awal: acc.saldo_awal,
                saldo_sekarang: saldo
            }
        })

        return { data, error: null }
    } catch (e: any) {
        return { data: null, error: e.message || "Gagal mengambil daftar rekening" }
    }
}

export async function createAkun(data: {
    kode: string
    nama: string
    kategori: string
    saldo_awal: number
}) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { success: false, error: auth.error }

        // Check unique code
        const existing = await prisma.akunRekening.findUnique({ where: { kode: data.kode } })
        if (existing) return { success: false, error: "Kode rekening sudah digunakan" }

        await prisma.akunRekening.create({ data })
        return { success: true, error: null }
    } catch (e: any) {
        return { success: false, error: e.message || "Gagal membuat rekening" }
    }
}

export async function updateAkun(
    id: string,
    data: {
        kode: string
        nama: string
        kategori: string
        saldo_awal: number
    }
) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { success: false, error: auth.error }

        await prisma.akunRekening.update({
            where: { id },
            data
        })
        return { success: true, error: null }
    } catch (e: any) {
        return { success: false, error: e.message || "Gagal memperbarui rekening" }
    }
}

// =========================================================================
// 3. Pemasukan & Pengeluaran Actions
// =========================================================================
export async function getPengeluaranList(startDateStr: string, endDateStr: string) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { data: null, error: auth.error }

        const start = new Date(startDateStr)
        start.setHours(0, 0, 0, 0)
        const end = new Date(endDateStr)
        end.setHours(23, 59, 59, 999)

        const list = await prisma.pengeluaranHarian.findMany({
            where: { tanggal: { gte: start, lte: end } },
            include: {
                akunBayar: true,
                akunBeban: true
            },
            orderBy: { tanggal: "desc" }
        })

        return { data: list, error: null }
    } catch (e: any) {
        return { data: null, error: e.message || "Gagal mengambil daftar pengeluaran" }
    }
}

export async function createPengeluaran(data: {
    tanggal: string
    kategori: string
    jumlah: number
    keterangan: string
    id_akun_bayar: string
    id_akun_beban: string
}) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { success: false, error: auth.error }

        const tgl = new Date(data.tanggal)

        await prisma.$transaction(async (tx) => {
            // 1. Create pengeluaran harian log
            const countExp = await tx.pengeluaranHarian.count()
            const nomorTransaksi = `EXP-${tgl.getFullYear()}-${String(countExp + 1).padStart(4, "0")}`

            await tx.pengeluaranHarian.create({
                data: {
                    nomor_transaksi: nomorTransaksi,
                    tanggal: tgl,
                    kategori: data.kategori,
                    jumlah: data.jumlah,
                    keterangan: data.keterangan,
                    id_akun_bayar: data.id_akun_bayar,
                    id_akun_beban: data.id_akun_beban,
                    petugas_nama: auth.session?.user?.name || "Staf Keuangan"
                }
            })

            // 2. Post Jurnal entry
            // Debet: Beban (Expense)
            // Kredit: Kas/Bank (Asset)
            await postJournalEntry(tx, {
                tanggal: tgl,
                keterangan: `Pengeluaran - ${data.keterangan} (No: ${nomorTransaksi})`,
                tipe: "PENGELUARAN",
                items: [
                    { id_akun: data.id_akun_beban, debit: data.jumlah, kredit: 0 },
                    { id_akun: data.id_akun_bayar, debit: 0, kredit: data.jumlah }
                ]
            })
        })

        return { success: true, error: null }
    } catch (e: any) {
        return { success: false, error: e.message || "Gagal mencatat pengeluaran" }
    }
}

export async function getPemasukanLainList(startDateStr: string, endDateStr: string) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { data: null, error: auth.error }

        const start = new Date(startDateStr)
        start.setHours(0, 0, 0, 0)
        const end = new Date(endDateStr)
        end.setHours(23, 59, 59, 999)

        const list = await prisma.pemasukanLain.findMany({
            where: { tanggal: { gte: start, lte: end } },
            include: {
                akunTerima: true,
                akunPendapatan: true
            },
            orderBy: { tanggal: "desc" }
        })

        return { data: list, error: null }
    } catch (e: any) {
        return { data: null, error: e.message || "Gagal mengambil daftar pemasukan" }
    }
}

export async function createPemasukanLain(data: {
    tanggal: string
    sumber: string
    jumlah: number
    keterangan: string
    id_akun_terima: string
    id_akun_pendapatan: string
}) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { success: false, error: auth.error }

        const tgl = new Date(data.tanggal)

        await prisma.$transaction(async (tx) => {
            // 1. Create PemasukanLain record
            const countRev = await tx.pemasukanLain.count()
            const nomorTransaksi = `REV-${tgl.getFullYear()}-${String(countRev + 1).padStart(4, "0")}`

            await tx.pemasukanLain.create({
                data: {
                    nomor_transaksi: nomorTransaksi,
                    tanggal: tgl,
                    sumber: data.sumber,
                    jumlah: data.jumlah,
                    keterangan: data.keterangan,
                    id_akun_terima: data.id_akun_terima,
                    id_akun_pendapatan: data.id_akun_pendapatan,
                    petugas_nama: auth.session?.user?.name || "Staf Keuangan"
                }
            })

            // 2. Post Jurnal entry
            // Debet: Kas/Bank (Asset)
            // Kredit: Pendapatan Lain (Revenue)
            await postJournalEntry(tx, {
                tanggal: tgl,
                keterangan: `Pemasukan Lain - ${data.keterangan} (No: ${nomorTransaksi})`,
                tipe: "PEMASUKAN_LAIN",
                items: [
                    { id_akun: data.id_akun_terima, debit: data.jumlah, kredit: 0 },
                    { id_akun: data.id_akun_pendapatan, debit: 0, kredit: data.jumlah }
                ]
            })
        })

        return { success: true, error: null }
    } catch (e: any) {
        return { success: false, error: e.message || "Gagal mencatat pemasukan" }
    }
}

// =========================================================================
// 4. Jurnal Keuangan Actions
// =========================================================================
export async function getJurnalList(startDateStr: string, endDateStr: string) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { data: null, error: auth.error }

        const start = new Date(startDateStr)
        start.setHours(0, 0, 0, 0)
        const end = new Date(endDateStr)
        end.setHours(23, 59, 59, 999)

        const list = await prisma.jurnalKeuangan.findMany({
            where: { tanggal: { gte: start, lte: end } },
            include: {
                items: {
                    include: { akun: true },
                    orderBy: { debit: "desc" } // Show debits first
                }
            },
            orderBy: { tanggal: "desc" }
        })

        return { data: list, error: null }
    } catch (e: any) {
        return { data: null, error: e.message || "Gagal mengambil daftar jurnal" }
    }
}

// =========================================================================
// 5. Buku Besar Actions
// =========================================================================
export async function getBukuBesar(idAkun: string, startDateStr: string, endDateStr: string) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { data: null, error: auth.error }

        const start = new Date(startDateStr)
        start.setHours(0, 0, 0, 0)
        const end = new Date(endDateStr)
        end.setHours(23, 59, 59, 999)

        // 1. Fetch the target account
        const account = await prisma.akunRekening.findUnique({ where: { id: idAkun } })
        if (!account) return { data: null, error: "Rekening tidak ditemukan" }

        // 2. Fetch all journal items before startDate to calculate starting balance
        const pastJurnalItems = await prisma.jurnalItem.findMany({
            where: {
                id_akun: idAkun,
                jurnal: { tanggal: { lt: start } }
            }
        })

        let totalPastDebits = 0
        let totalPastCredits = 0
        pastJurnalItems.forEach(item => {
            totalPastDebits += item.debit
            totalPastCredits += item.kredit
        })

        let startingBalance = account.saldo_awal
        if (account.kategori === "ASET" || account.kategori === "BEBAN") {
            startingBalance += totalPastDebits - totalPastCredits
        } else {
            startingBalance += totalPastCredits - totalPastDebits
        }

        // 3. Fetch journal items in period
        const periodJurnalItems = await prisma.jurnalItem.findMany({
            where: {
                id_akun: idAkun,
                jurnal: { tanggal: { gte: start, lte: end } }
            },
            include: {
                jurnal: true
            },
            orderBy: [
                { jurnal: { tanggal: "asc" } },
                { id: "asc" }
            ]
        })

        // 4. Calculate progressive running balance
        let currentBalance = startingBalance
        const mutations = periodJurnalItems.map(item => {
            if (account.kategori === "ASET" || account.kategori === "BEBAN") {
                currentBalance += item.debit - item.kredit
            } else {
                currentBalance += item.kredit - item.debit
            }

            return {
                id: item.id,
                tanggal: item.jurnal.tanggal,
                nomor_jurnal: item.jurnal.nomor_jurnal,
                keterangan: item.jurnal.keterangan,
                debit: item.debit,
                kredit: item.kredit,
                balance: currentBalance
            }
        })

        return {
            data: {
                rekening: { kode: account.kode, nama: account.nama, kategori: account.kategori },
                saldo_awal: startingBalance,
                mutasi: mutations,
                saldo_akhir: currentBalance
            },
            error: null
        }
    } catch (e: any) {
        return { data: null, error: e.message || "Gagal mengambil data buku besar" }
    }
}

// =========================================================================
// 6. Laporan Keuangan (Neraca, Laba Rugi, Cash Flow)
// =========================================================================
export async function getFinancialStatements(startDateStr: string, endDateStr: string) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) return { data: null, error: auth.error }

        const start = new Date(startDateStr)
        start.setHours(0, 0, 0, 0)
        const end = new Date(endDateStr)
        end.setHours(23, 59, 59, 999)

        // 1. Fetch Chart of Accounts & Jurnal Items in/out period
        const accounts = await prisma.akunRekening.findMany({
            include: {
                jurnalItems: {
                    include: { jurnal: true }
                }
            }
        })

        // Process dynamic balances:
        // - Balance before period (for balance sheet starting point)
        // - Balance during period (for income statement / calculations)
        // - Final balance (for balance sheet)
        const accountsWithBalances = accounts.map(acc => {
            let totalPastDebits = 0
            let totalPastCredits = 0
            let totalPeriodDebits = 0
            let totalPeriodCredits = 0

            acc.jurnalItems.forEach(item => {
                if (item.jurnal.tanggal < start) {
                    totalPastDebits += item.debit
                    totalPastCredits += item.kredit
                } else if (item.jurnal.tanggal <= end) {
                    totalPeriodDebits += item.debit
                    totalPeriodCredits += item.kredit
                }
            })

            const isDebitor = acc.kategori === "ASET" || acc.kategori === "BEBAN"

            const saldoAwalPeriod = acc.saldo_awal + (isDebitor ? (totalPastDebits - totalPastCredits) : (totalPastCredits - totalPastDebits))
            const netMutationPeriod = isDebitor ? (totalPeriodDebits - totalPeriodCredits) : (totalPeriodCredits - totalPeriodDebits)
            const saldoAkhir = saldoAwalPeriod + netMutationPeriod

            return {
                id: acc.id,
                kode: acc.kode,
                nama: acc.nama,
                kategori: acc.kategori,
                saldo_awal_period: saldoAwalPeriod,
                debet_period: totalPeriodDebits,
                kredit_period: totalPeriodCredits,
                net_mutation_period: netMutationPeriod,
                saldo_akhir: saldoAkhir
            }
        })

        // A. LABA RUGI (INCOME STATEMENT)
        // Revenues (PENDAPATAN)
        const revenues = accountsWithBalances.filter(a => a.kategori === "PENDAPATAN")
        const totalRevenue = revenues.reduce((sum, r) => sum + r.net_mutation_period, 0) // Net revenue mutation is credits - debits

        // Expenses (BEBAN)
        const expenses = accountsWithBalances.filter(a => a.kategori === "BEBAN")
        const totalExpense = expenses.reduce((sum, e) => sum + e.net_mutation_period, 0) // Net expense mutation is debits - credits

        const labaRugiNet = totalRevenue - totalExpense

        // B. NERACA (BALANCE SHEET)
        // Assets (ASET)
        const assets = accountsWithBalances.filter(a => a.kategori === "ASET")
        const totalAssets = assets.reduce((sum, a) => sum + a.saldo_akhir, 0)

        // Liabilities (KEWAJIBAN)
        const liabilities = accountsWithBalances.filter(a => a.kategori === "KEWAJIBAN")
        const totalLiabilities = liabilities.reduce((sum, l) => sum + l.saldo_akhir, 0)

        // Equity (EKUITAS)
        const equities = accountsWithBalances.filter(a => a.kategori === "EKUITAS")
        const totalStaticEquity = equities.reduce((sum, e) => sum + e.saldo_akhir, 0)

        // Net income is added to equity (as Retained Earnings) to make Neraca balance!
        const totalEquity = totalStaticEquity + labaRugiNet

        // C. ARUS KAS (CASH FLOW - DIRECT METHOD)
        // Cash/Bank Accounts are ASET with codes starting with '10' (e.g. 101, 102, 103)
        const cashAccounts = accounts.filter(a => a.kategori === "ASET" && (a.kode.startsWith("101") || a.kode.startsWith("102") || a.kode.startsWith("103")))
        const cashAccountIds = cashAccounts.map(c => c.id)

        // Inflows (All debits to cash/bank accounts in the period)
        const cashInflows: { description: string; amount: number }[] = []
        // Outflows (All credits to cash/bank accounts in the period)
        const cashOutflows: { description: string; amount: number }[] = []

        // Fetch Jurnal Items affecting cash
        const cashJurnalItems = await prisma.jurnalItem.findMany({
            where: {
                id_akun: { in: cashAccountIds },
                jurnal: { tanggal: { gte: start, lte: end } }
            },
            include: {
                jurnal: {
                    include: {
                        items: {
                            include: { akun: true }
                        }
                    }
                }
            }
        })

        cashJurnalItems.forEach(item => {
            // Find counter-parties
            const counterparts = item.jurnal.items.filter(i => i.id_akun !== item.id_akun)
            const counterpartNames = counterparts.map(c => c.akun.nama).join(", ") || "Transaksi Lain"

            if (item.debit > 0) {
                cashInflows.push({
                    description: `${item.jurnal.keterangan} (Sumber: ${counterpartNames})`,
                    amount: item.debit
                })
            }
            if (item.kredit > 0) {
                cashOutflows.push({
                    description: `${item.jurnal.keterangan} (Tujuan: ${counterpartNames})`,
                    amount: item.kredit
                })
            }
        })

        const totalCashIn = cashInflows.reduce((sum, c) => sum + c.amount, 0)
        const totalCashOut = cashOutflows.reduce((sum, c) => sum + c.amount, 0)
        const netCashFlow = totalCashIn - totalCashOut

        return {
            data: {
                labaRugi: {
                    revenues: revenues.map(r => ({ kode: r.kode, nama: r.nama, amount: r.net_mutation_period })),
                    totalRevenue,
                    expenses: expenses.map(e => ({ kode: e.kode, nama: e.nama, amount: e.net_mutation_period })),
                    totalExpense,
                    netIncome: labaRugiNet
                },
                neraca: {
                    assets: assets.map(a => ({ kode: a.kode, nama: a.nama, amount: a.saldo_akhir })),
                    totalAssets,
                    liabilities: liabilities.map(l => ({ kode: l.kode, nama: l.nama, amount: l.saldo_akhir })),
                    totalLiabilities,
                    equities: [
                        ...equities.map(e => ({ kode: e.kode, nama: e.nama, amount: e.saldo_akhir })),
                        { kode: "399", nama: "Laba Rugi Berjalan", amount: labaRugiNet }
                    ],
                    totalEquity,
                    isBalanced: Math.abs(totalAssets - (totalLiabilities + totalEquity)) < 0.01
                },
                cashFlow: {
                    inflows: cashInflows,
                    totalInflows: totalCashIn,
                    outflows: cashOutflows,
                    totalOutflows: totalCashOut,
                    netCashFlow
                }
            },
            error: null
        }
    } catch (e: any) {
        return { data: null, error: e.message || "Gagal mengolah laporan keuangan" }
    }
}
