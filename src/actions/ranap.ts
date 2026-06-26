"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { checkActionRole, checkActionAuth } from "@/lib/auth-utils"
import { postJournalEntry } from "./keuangan"

// 1. Inpatient Rooms CRUD
export async function getKamarList() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const list = await prisma.kamar.findMany({
            orderBy: { nama_kamar: "asc" }
        })

        return { data: list, error: null }
    } catch (error) {
        console.error("Error getKamarList:", error)
        return { data: null, error: "Gagal mengambil data kamar rawat inap" }
    }
}

export async function createKamar(data: {
    nama_kamar: string
    kelas: string
    tarif_per_hari: number
    total_bed: number
}) {
    try {
        const auth = await checkActionRole(["ADMIN"])
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const room = await prisma.kamar.create({
            data: {
                nama_kamar: data.nama_kamar,
                kelas: data.kelas,
                tarif_per_hari: data.tarif_per_hari,
                total_bed: data.total_bed,
                bed_terisi: 0
            }
        })

        revalidatePath("/rawat-inap")
        return { data: room, error: null }
    } catch (error) {
        console.error("Error createKamar:", error)
        return { data: null, error: "Gagal membuat kamar baru" }
    }
}

// 2. Inpatient Admissions (Check-In)
export async function getPasienActiveRanap() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const list = await prisma.admisiRanap.findMany({
            where: { status: "RAWAT" },
            include: {
                pasien: true,
                kamar: true,
                dokter: true,
                tindakans: true,
                deposits: true
            },
            orderBy: { tgl_masuk: "desc" }
        })

        return { data: list, error: null }
    } catch (error) {
        console.error("Error getPasienActiveRanap:", error)
        return { data: null, error: "Gagal mengambil data pasien aktif ranap" }
    }
}

export async function getPasienRanapHistory() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const list = await prisma.admisiRanap.findMany({
            include: {
                pasien: true,
                kamar: true,
                dokter: true,
                tagihanRanap: true
            },
            orderBy: { tgl_masuk: "desc" }
        })

        return { data: list, error: null }
    } catch (error) {
        console.error("Error getPasienRanapHistory:", error)
        return { data: null, error: "Gagal mengambil riwayat rawat inap" }
    }
}

export async function createAdmisiRanap(data: {
    id_pasien: string
    id_kamar: string
    id_dokter_dpjp: string
    tgl_masuk?: string
}) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        // Validate target patient is not already hospitalized
        const active = await prisma.admisiRanap.findFirst({
            where: { id_pasien: data.id_pasien, status: "RAWAT" }
        })
        if (active) {
            return { data: null, error: "Pasien ini sedang dalam status perawatan rawat inap." }
        }

        // Validate bed occupancy
        const room = await prisma.kamar.findUnique({
            where: { id: data.id_kamar }
        })
        if (!room) {
            return { data: null, error: "Kamar tidak ditemukan." }
        }
        if (room.bed_terisi >= room.total_bed) {
            return { data: null, error: "Kamar sudah penuh (tidak ada bed kosong)." }
        }

        const tglMasuk = data.tgl_masuk ? new Date(data.tgl_masuk) : new Date()

        const count = await prisma.admisiRanap.count()
        const no_admisi = `ADM-RANAP-${tglMasuk.getFullYear()}-${String(count + 1).padStart(4, "0")}`

        const result = await prisma.$transaction(async (tx) => {
            const admisi = await tx.admisiRanap.create({
                data: {
                    no_admisi,
                    id_pasien: data.id_pasien,
                    id_kamar: data.id_kamar,
                    id_dokter_dpjp: data.id_dokter_dpjp,
                    tgl_masuk: tglMasuk,
                    status: "RAWAT"
                }
            })

            // Increment bed_terisi
            await tx.kamar.update({
                where: { id: data.id_kamar },
                data: { bed_terisi: { increment: 1 } }
            })

            return admisi
        })

        revalidatePath("/rawat-inap")
        return { data: result, error: null }
    } catch (error) {
        console.error("Error createAdmisiRanap:", error)
        return { data: null, error: "Gagal memproses pendaftaran admisi ranap" }
    }
}

// 3. Clinical Actions & Pre-payments
export async function createTindakanRanap(data: {
    id_admisi: string
    kode_icd9?: string | null
    nama_tindakan: string
    biaya: number
    petugas_nama: string
}) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const tindakan = await prisma.tindakanRanap.create({
            data: {
                id_admisi: data.id_admisi,
                kode_icd9: data.kode_icd9 || null,
                nama_tindakan: data.nama_tindakan,
                biaya: data.biaya,
                petugas_nama: data.petugas_nama
            }
        })

        revalidatePath("/rawat-inap")
        return { data: tindakan, error: null }
    } catch (error) {
        console.error("Error createTindakanRanap:", error)
        return { data: null, error: "Gagal menyimpan tindakan rawat inap" }
    }
}

export async function createDepositRanap(data: {
    id_admisi: string
    jumlah: number
    petugas_nama: string
}) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const deposit = await prisma.depositRanap.create({
            data: {
                id_admisi: data.id_admisi,
                jumlah: data.jumlah,
                petugas_nama: data.petugas_nama
            }
        })

        revalidatePath("/rawat-inap")
        return { data: deposit, error: null }
    } catch (error) {
        console.error("Error createDepositRanap:", error)
        return { data: null, error: "Gagal menyimpan deposit rawat inap" }
    }
}

// 4. Inpatient Cost Calculations
export async function getSimulasiBiaya(id_admisi: string) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const admisi = await prisma.admisiRanap.findUnique({
            where: { id: id_admisi },
            include: {
                kamar: true,
                tindakans: true,
                deposits: true,
                permintaanPenunjangs: {
                    where: {
                        status: { not: "BATAL" }
                    },
                    include: {
                        items: true
                    }
                },
                operasis: {
                    where: {
                        status: { not: "BATAL" }
                    }
                }
            }
        })

        if (!admisi) {
            return { data: null, error: "Admisi tidak ditemukan" }
        }

        // Room cost calculation
        const checkin = new Date(admisi.tgl_masuk)
        const checkout = admisi.tgl_keluar ? new Date(admisi.tgl_keluar) : new Date()

        // Difference in days (min 1 day)
        const diffMs = Math.abs(checkout.getTime() - checkin.getTime())
        const diffDays = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)))

        const roomCost = diffDays * admisi.kamar.tarif_per_hari
        const actionsCost = admisi.tindakans
            .filter(t => !t.kategori || t.kategori === "TINDAKAN")
            .reduce((sum, t) => sum + t.biaya, 0)
        const medicationFromActionsCost = admisi.tindakans
            .filter(t => t.kategori === "OBAT" || t.kategori === "BHP")
            .reduce((sum, t) => sum + t.biaya, 0)
        const totalDeposit = admisi.deposits.reduce((sum, d) => sum + d.jumlah, 0)

        // Sum penunjang cost from all non-cancelled orders
        const penunjangCost = (admisi.permintaanPenunjangs || []).reduce((sum, p) => {
            return sum + (p.items || []).reduce((itemSum, item) => itemSum + item.tarif, 0)
        }, 0)

        // Sum operasi cost from all non-cancelled surgeries
        const operasisCost = (admisi.operasis || []).reduce((sum, op) => sum + op.total_biaya, 0)

        return {
            data: {
                hari_rawat: diffDays,
                tarif_kamar: admisi.kamar.tarif_per_hari,
                biaya_kamar: roomCost,
                biaya_tindakan: actionsCost,
                biaya_obat: medicationFromActionsCost,
                biaya_penunjang: penunjangCost,
                biaya_operasi: operasisCost,
                total_deposit: totalDeposit
            },
            error: null
        }
    } catch (error) {
        console.error("Error getSimulasiBiaya:", error)
        return { data: null, error: "Gagal menghitung simulasi biaya" }
    }
}

// 5. Checkout (Discharge) & Final Invoicing
export async function checkoutPasienRanap(
    id_admisi: string,
    data: {
        biaya_obat: number
        diagnosa?: string | null
        kode_icd10?: string | null
        cara_keluar?: string | null
        hai_vap?: boolean
        hai_iad?: boolean
        hai_ilo?: boolean
        hai_isk?: boolean
    }
) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const admisi = await prisma.admisiRanap.findUnique({
            where: { id: id_admisi },
            include: { kamar: true }
        })

        if (!admisi) {
            return { data: null, error: "Admisi tidak ditemukan." }
        }
        if (admisi.status !== "RAWAT") {
            return { data: null, error: "Pasien ini sudah checkout sebelumnya." }
        }

        // 1. Calculate costs
        const sim = await getSimulasiBiaya(id_admisi)
        if (sim.error || !sim.data) {
            return { data: null, error: sim.error || "Gagal menghitung tagihan checkout." }
        }

        const now = new Date()
        const roomCost = sim.data.biaya_kamar
        const actionsCost = sim.data.biaya_tindakan
        const medicationCost = data.biaya_obat > 0 ? data.biaya_obat : (sim.data.biaya_obat || 0)
        const penunjangCost = sim.data.biaya_penunjang
        const operasisCost = sim.data.biaya_operasi || 0
        const totalDeposit = sim.data.total_deposit

        const totalTagihan = roomCost + actionsCost + medicationCost + penunjangCost + operasisCost
        const netTagihan = Math.max(0, totalTagihan - totalDeposit)

        const result = await prisma.$transaction(async (tx) => {
            // Update admisi status to DISCHARGE and tgl_keluar to now
            const updatedAdmisi = await tx.admisiRanap.update({
                where: { id: id_admisi },
                data: {
                    status: "DISCHARGE",
                    tgl_keluar: now,
                    diagnosa: data.diagnosa || null,
                    kode_icd10: data.kode_icd10 || null,
                    cara_keluar: data.cara_keluar || "SEMBUH",
                    hai_vap: !!data.hai_vap,
                    hai_iad: !!data.hai_iad,
                    hai_ilo: !!data.hai_ilo,
                    hai_isk: !!data.hai_isk
                }
            })

            // Decrement bed terisi
            await tx.kamar.update({
                where: { id: admisi.id_kamar },
                data: { bed_terisi: { decrement: 1 } }
            })

            // Create TagihanRanap record
            const invoice = await tx.tagihanRanap.create({
                data: {
                    id_admisi,
                    biaya_kamar: roomCost,
                    biaya_tindakan: actionsCost,
                    biaya_obat: medicationCost,
                    biaya_penunjang: penunjangCost,
                    biaya_operasi: operasisCost,
                    total_deposit: totalDeposit,
                    total_tagihan: totalTagihan,
                    net_tagihan: netTagihan,
                    status: "BELUM_DIBAYAR"
                }
            })

            return { updatedAdmisi, invoice }
        })

        revalidatePath("/rawat-inap")
        return { data: result, error: null }
    } catch (error) {
        console.error("Error checkoutPasienRanap:", error)
        return { data: null, error: "Gagal memproses checkout pasien rawat inap" }
    }
}

// 6. Inpatient Cashier Payments
export async function getTagihanRanapPending() {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const list = await prisma.tagihanRanap.findMany({
            where: { status: "BELUM_DIBAYAR" },
            include: {
                admisi: {
                    include: {
                        pasien: true,
                        kamar: true,
                        dokter: true
                    }
                }
            },
            orderBy: { createdAt: "desc" }
        })

        return { data: list, error: null }
    } catch (error) {
        console.error("Error getTagihanRanapPending:", error)
        return { data: null, error: "Gagal mengambil daftar tagihan pending" }
    }
}

export async function bayarTagihanRanap(
    id_tagihan: string,
    uang_bayar: number,
    petugas: string
) {
    try {
        const auth = await checkActionRole(["ADMIN", "KASIR"])
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const result = await prisma.$transaction(async (tx) => {
            const tagihan = await tx.tagihanRanap.findUnique({
                where: { id: id_tagihan },
                include: {
                    admisi: {
                        include: {
                            pasien: true,
                            kamar: true
                        }
                    }
                }
            })
            if (!tagihan) {
                throw new Error("Tagihan tidak ditemukan.")
            }
            if (tagihan.status === "LUNAS") {
                throw new Error("Tagihan ini sudah lunas dibayar.")
            }
            if (uang_bayar < tagihan.net_tagihan) {
                throw new Error(`Uang bayar kurang. Tagihan bersih adalah Rp ${tagihan.net_tagihan.toLocaleString("id-ID")}`)
            }

            // Update status tagihan
            const updated = await tx.tagihanRanap.update({
                where: { id: id_tagihan },
                data: {
                    status: "LUNAS",
                    tgl_bayar: new Date(),
                    petugas_kasir: petugas
                }
            })

            // Post Keuangan Journal Entry
            if (tx.akunRekening && tx.jurnalKeuangan && tagihan.admisi?.pasien) {
                const isBpjs = !!tagihan.admisi.pasien.no_kartu_bpjs
                const payType = isBpjs ? "BPJS" : "UMUM"
                const akunDebet = await tx.akunRekening.findUnique({
                    where: { kode: isBpjs ? "104" : "102" }
                })
                const akunRanap = await tx.akunRekening.findUnique({ where: { kode: "402" } })
                const akunObat = await tx.akunRekening.findUnique({ where: { kode: "405" } })
                const akunPenunjang = await tx.akunRekening.findUnique({ where: { kode: "403" } })
                const akunOperasi = await tx.akunRekening.findUnique({ where: { kode: "404" } })

                const journalItems = []
                if (akunDebet) {
                    journalItems.push({ id_akun: akunDebet.id, debit: tagihan.total_tagihan, kredit: 0 })
                }

                const biayaRanap = tagihan.biaya_kamar + tagihan.biaya_tindakan
                if (biayaRanap > 0 && akunRanap) {
                    journalItems.push({ id_akun: akunRanap.id, debit: 0, kredit: biayaRanap })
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
                        keterangan: `Pendapatan Ranap - ${tagihan.admisi.pasien.nama} (RM: ${tagihan.admisi.pasien.no_rekam_medis}) - Kamar: ${tagihan.admisi.kamar.nama_kamar} - Cara Bayar: ${payType}`,
                        tipe: "RANAP",
                        items: journalItems
                    })
                }
            }

            return updated
        })

        revalidatePath("/rawat-inap")
        return { data: result, error: null }
    } catch (error: any) {
        console.error("Error bayarTagihanRanap:", error)
        return { data: null, error: error.message || "Gagal memproses pembayaran kuitansi ranap" }
    }
}
