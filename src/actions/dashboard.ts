"use server"

import prisma from "@/lib/prisma"

export async function getDashboardMetrics() {
    try {
        const today = new Date()
        const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate())
        const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999)

        const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1)
        const startOfYesterday = new Date(startOfDay.getTime() - 24 * 60 * 60 * 1000)
        const endOfYesterday = new Date(endOfDay.getTime() - 24 * 60 * 60 * 1000)

        const startOf7DaysAgo = new Date(startOfDay.getTime() - 6 * 24 * 60 * 60 * 1000)

        const [
            totalPasien,
            totalDokter,
            totalPoli,
            antreanHariIniDb,
            pendapatanLunas,
            pendapatanLunasKemarin,
            pendapatanLunasBulanIni,
            allObats,
            antrean7HariDb,
            topDiagnosaDb
        ] = await Promise.all([
            prisma.pasien.count(),
            prisma.dokter.count(),
            prisma.poli.count(),
            prisma.antrean.findMany({
                where: {
                    tanggal: {
                        gte: startOfDay,
                        lte: endOfDay
                    }
                },
                include: {
                    pasien: true,
                    dokter: true,
                    poli: true
                },
                orderBy: {
                    updatedAt: 'desc'
                }
            }),
            prisma.tagihan.aggregate({
                where: {
                    status: "LUNAS",
                    updatedAt: {
                        gte: startOfDay,
                        lte: endOfDay
                    }
                },
                _sum: {
                    total_biaya: true
                }
            }),
            prisma.tagihan.aggregate({
                where: {
                    status: "LUNAS",
                    updatedAt: {
                        gte: startOfYesterday,
                        lte: endOfYesterday
                    }
                },
                _sum: {
                    total_biaya: true
                }
            }),
            prisma.tagihan.aggregate({
                where: {
                    status: "LUNAS",
                    updatedAt: {
                        gte: startOfMonth,
                        lte: endOfDay
                    }
                },
                _sum: {
                    total_biaya: true
                }
            }),
            prisma.obat.findMany(),
            prisma.antrean.findMany({
                where: {
                    tanggal: {
                        gte: startOf7DaysAgo,
                        lte: endOfDay
                    }
                },
                select: {
                    tanggal: true
                }
            }),
            prisma.rekamMedis.groupBy({
                by: ['kode_icd10'],
                where: {
                    kode_icd10: {
                        not: null
                    }
                },
                _count: {
                    id: true
                },
                orderBy: {
                    _count: {
                        id: 'desc'
                    }
                },
                take: 5
            })
        ])

        const lowStockObats = allObats.filter(o => o.stok <= o.stok_minimal)

        const pendapatanHariIni = pendapatanLunas._sum.total_biaya || 0
        const pendapatanKemarin = pendapatanLunasKemarin._sum.total_biaya || 0
        const pendapatanBulanIni = pendapatanLunasBulanIni._sum.total_biaya || 0

        // Process 7-day visit counts
        const dateCounts: { [key: string]: number } = {}
        for (let i = 6; i >= 0; i--) {
            const d = new Date(startOfDay.getTime() - i * 24 * 60 * 60 * 1000)
            const dateStr = d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })
            dateCounts[dateStr] = 0
        }

        antrean7HariDb.forEach(a => {
            const dateStr = new Date(a.tanggal).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })
            if (dateCounts[dateStr] !== undefined) {
                dateCounts[dateStr]++
            }
        })

        const kunjungan7Hari = Object.keys(dateCounts).map(key => ({
            tanggal: key,
            jumlah: dateCounts[key]
        }))

        // Process top 5 diagnoses
        const icd10Codes = topDiagnosaDb.map(d => d.kode_icd10).filter(Boolean) as string[]
        const icd10Details = icd10Codes.length > 0 ? await prisma.icd10.findMany({
            where: {
                kode: {
                    in: icd10Codes
                }
            }
        }) : []

        const topDiagnosa = topDiagnosaDb.map(d => {
            const detail = icd10Details.find(x => x.kode === d.kode_icd10)
            return {
                kode: d.kode_icd10 || "N/A",
                deskripsi: detail?.deskripsi || "Diagnosa Medis Lainnya",
                jumlah: d._count.id
            }
        })

        return {
            totalPasien,
            totalDokter,
            totalPoli,
            antreanHariIni: antreanHariIniDb,
            pendapatanHariIni,
            pendapatanKemarin,
            pendapatanBulanIni,
            lowStockObats,
            kunjungan7Hari,
            topDiagnosa,
            error: null
        }
    } catch (error) {
        console.error("Failed to fetch dashboard metrics:", error)
        return {
            totalPasien: 0,
            totalDokter: 0,
            totalPoli: 0,
            antreanHariIni: [],
            pendapatanHariIni: 0,
            pendapatanKemarin: 0,
            pendapatanBulanIni: 0,
            lowStockObats: [],
            kunjungan7Hari: [],
            topDiagnosa: [],
            error: "Gagal mengambil data dashboard"
        }
    }
}

export async function getLaporanPendapatanHariIni() {
    try {
        const today = new Date()
        const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate())
        const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999)

        const tagihanLunas = await prisma.tagihan.findMany({
            where: {
                status: "LUNAS",
                updatedAt: {
                    gte: startOfDay,
                    lte: endOfDay
                }
            },
            include: {
                rekamMedis: {
                    include: {
                        pasien: true,
                        dokter: true,
                        antrean: {
                            include: {
                                poli: true
                            }
                        }
                    }
                }
            },
            orderBy: {
                updatedAt: 'desc'
            }
        })

        return { data: tagihanLunas, error: null }

    } catch (error) {
        console.error("Failed to fetch laporan pendapatan:", error)
        return { data: [], error: "Gagal mengambil data laporan pendapatan" }
    }
}
