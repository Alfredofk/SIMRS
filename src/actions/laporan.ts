"use server"

import prisma from "@/lib/prisma"
import { checkActionAuth } from "@/lib/auth-utils"

function calculateDays(d1: Date, d2: Date) {
    const date1 = new Date(d1.getFullYear(), d1.getMonth(), d1.getDate())
    const date2 = new Date(d2.getFullYear(), d2.getMonth(), d2.getDate())
    const diffMs = Math.max(0, date2.getTime() - date1.getTime())
    return Math.max(1, Math.round(diffMs / (1000 * 3600 * 24)) + 1)
}

export async function getReportSummary(startDateStr: string, endDateStr: string) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const start = new Date(startDateStr)
        start.setHours(0, 0, 0, 0)
        const end = new Date(endDateStr)
        end.setHours(23, 59, 59, 999)

        const daysInPeriod = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (1000 * 3600 * 24)))

        // 1. Frekuensi Penyakit: Top 10 Outpatient (Ralan) Diagnoses
        const outpatientDiagnoses = await prisma.rekamMedis.groupBy({
            by: ['kode_icd10'],
            where: {
                createdAt: { gte: start, lte: end },
                kode_icd10: { not: null }
            },
            _count: {
                kode_icd10: true
            },
            orderBy: {
                _count: {
                    kode_icd10: 'desc'
                }
            },
            take: 10
        })

        const outpatientTop10 = await Promise.all(
            outpatientDiagnoses.map(async (d) => {
                const icd = await prisma.icd10.findUnique({ where: { kode: d.kode_icd10! } })
                return {
                    kode: d.kode_icd10!,
                    deskripsi: icd?.deskripsi || "Tidak diketahui",
                    jumlah: d._count.kode_icd10
                }
            })
        )

        // 2. Frekuensi Penyakit: Top 10 Inpatient (Ranap) Diagnoses
        const inpatientDiagnoses = await prisma.admisiRanap.groupBy({
            by: ['kode_icd10'],
            where: {
                tgl_keluar: { gte: start, lte: end },
                status: "DISCHARGE",
                kode_icd10: { not: null }
            },
            _count: {
                kode_icd10: true
            },
            orderBy: {
                _count: {
                    kode_icd10: 'desc'
                }
            },
            take: 10
        })

        const inpatientTop10 = await Promise.all(
            inpatientDiagnoses.map(async (d) => {
                const icd = await prisma.icd10.findUnique({ where: { kode: d.kode_icd10! } })
                return {
                    kode: d.kode_icd10!,
                    deskripsi: icd?.deskripsi || "Tidak diketahui",
                    jumlah: d._count.kode_icd10
                }
            })
        )

        // 3. Surveilans Terpadu Penyakit (STP): Default infectious/target diseases
        const stpTargets = [
            { name: "Typhoid Fever", pattern: "A01" },
            { name: "Gastroenteritis (Diare)", pattern: "A09" },
            { name: "DBD (Dengue)", pattern: "A91" },
            { name: "Hipertensi", pattern: "I10" },
            { name: "GERD", pattern: "K21" }
        ]

        const stpReports = await Promise.all(
            stpTargets.map(async (target) => {
                // Outpatient count
                const ralanCount = await prisma.rekamMedis.count({
                    where: {
                        createdAt: { gte: start, lte: end },
                        kode_icd10: { startsWith: target.pattern }
                    }
                })

                // Inpatient count
                const ranapCount = await prisma.admisiRanap.count({
                    where: {
                        tgl_keluar: { gte: start, lte: end },
                        status: "DISCHARGE",
                        kode_icd10: { startsWith: target.pattern }
                    }
                })

                return {
                    penyakit: target.name,
                    icd10Pattern: target.pattern,
                    ralan: ralanCount,
                    ranap: ranapCount,
                    total: ralanCount + ranapCount
                }
            })
        )

        // STP Weekly Trend (split period into up to 4 weeks or segments)
        const weeklyTrends: { week: string; [key: string]: number | string }[] = []
        const segmentDays = Math.ceil(daysInPeriod / 4)
        for (let i = 0; i < 4; i++) {
            const wStart = new Date(start.getTime() + i * segmentDays * 24 * 3600 * 1000)
            const wEnd = new Date(wStart.getTime() + segmentDays * 24 * 3600 * 1000 - 1)
            if (wStart > end) break

            const weekName = `Minggu ${i + 1}`
            const trendEntry: { week: string; [key: string]: number | string } = { week: weekName }

            for (const target of stpTargets) {
                const ralanC = await prisma.rekamMedis.count({
                    where: {
                        createdAt: { gte: wStart, lte: wEnd },
                        kode_icd10: { startsWith: target.pattern }
                    }
                })
                const ranapC = await prisma.admisiRanap.count({
                    where: {
                        tgl_keluar: { gte: wStart, lte: wEnd },
                        status: "DISCHARGE",
                        kode_icd10: { startsWith: target.pattern }
                    }
                })
                trendEntry[target.name] = ralanC + ranapC
            }
            weeklyTrends.push(trendEntry)
        }

        // 4. Sensus Harian Rawat Inap (last 7 days of the period)
        const sensusDays = Math.min(daysInPeriod, 7)
        const sensusHarian: {
            tanggal: string
            sisaAwal: number
            masuk: number
            keluarHidup: number
            keluarMati: number
            sisaAkhir: number
            hariPerawatan: number
        }[] = []

        for (let i = sensusDays - 1; i >= 0; i--) {
            const dStart = new Date(end.getTime() - i * 24 * 3600 * 1000)
            dStart.setHours(0, 0, 0, 0)
            const dEnd = new Date(dStart.getTime())
            dEnd.setHours(23, 59, 59, 999)

            // Pasien masuk hari ini
            const masuk = await prisma.admisiRanap.count({
                where: { tgl_masuk: { gte: dStart, lte: dEnd } }
            })

            // Pasien keluar hidup hari ini
            const keluarHidup = await prisma.admisiRanap.count({
                where: {
                    tgl_keluar: { gte: dStart, lte: dEnd },
                    status: "DISCHARGE",
                    cara_keluar: { not: "MENINGGAL" }
                }
            })

            // Pasien keluar mati hari ini
            const keluarMati = await prisma.admisiRanap.count({
                where: {
                    tgl_keluar: { gte: dStart, lte: dEnd },
                    status: "DISCHARGE",
                    cara_keluar: "MENINGGAL"
                }
            })

            // Sisa pasien akhir hari ini (aktif pada akhir hari ini)
            const sisaAkhir = await prisma.admisiRanap.count({
                where: {
                    tgl_masuk: { lte: dEnd },
                    OR: [
                        { tgl_keluar: null },
                        { tgl_keluar: { gt: dEnd } }
                    ]
                }
            })

            // Sisa awal hari ini = sisa akhir kemarin
            const sisaAwal = sisaAkhir - masuk + keluarHidup + keluarMati

            // Hari perawatan = jumlah hari inap seluruh pasien yang aktif hari ini
            // (Sederhananya: sisa akhir + keluar)
            const hariPerawatan = sisaAkhir + keluarHidup + keluarMati

            sensusHarian.push({
                tanggal: dStart.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }),
                sisaAwal,
                masuk,
                keluarHidup,
                keluarMati,
                sisaAkhir,
                hariPerawatan
            })
        }

        // 5. BOR & ALOS (Bed Occupancy Indicators)
        // Get all beds
        const kamarList = await prisma.kamar.findMany()
        const totalBeds = kamarList.reduce((sum, k) => sum + k.total_bed, 0)

        // Query all admissions relevant to the period
        const allAdmisis = await prisma.admisiRanap.findMany({
            where: {
                tgl_masuk: { lte: end },
                OR: [
                    { tgl_keluar: null },
                    { tgl_keluar: { gte: start } }
                ]
            }
        })

        // Count patient-days (Hari Perawatan)
        let totalHariPerawatan = 0
        allAdmisis.forEach((adm) => {
            const inDate = new Date(Math.max(adm.tgl_masuk.getTime(), start.getTime()))
            const outDate = adm.tgl_keluar ? new Date(Math.min(adm.tgl_keluar.getTime(), end.getTime())) : end
            totalHariPerawatan += calculateDays(inDate, outDate)
        })

        // Discharged patients in period
        const discharges = allAdmisis.filter(
            (adm) => adm.status === "DISCHARGE" && adm.tgl_keluar && adm.tgl_keluar >= start && adm.tgl_keluar <= end
        )
        const totalDischarges = discharges.length

        // Total length of stay of discharged patients
        let totalLos = 0
        discharges.forEach((adm) => {
            totalLos += calculateDays(adm.tgl_masuk, adm.tgl_keluar!)
        })

        // Dead patients
        const deadTotal = discharges.filter((adm) => adm.cara_keluar === "MENINGGAL").length
        const deadOver48 = discharges.filter((adm) => {
            if (adm.cara_keluar !== "MENINGGAL") return false
            const diffMs = adm.tgl_keluar!.getTime() - adm.tgl_masuk.getTime()
            return diffMs >= 48 * 3600 * 1000
        }).length

        // Calculations
        const bor = totalBeds > 0 ? (totalHariPerawatan / (totalBeds * daysInPeriod)) * 100 : 0
        const alos = totalDischarges > 0 ? totalLos / totalDischarges : 0
        const toi = totalDischarges > 0 ? ((totalBeds * daysInPeriod) - totalHariPerawatan) / totalDischarges : 0
        const bto = totalBeds > 0 ? totalDischarges / totalBeds : 0
        const ndr = totalDischarges > 0 ? (deadOver48 / totalDischarges) * 1000 : 0
        const gdr = totalDischarges > 0 ? (deadTotal / totalDischarges) * 1000 : 0

        // Breakdown BOR & ALOS by Kamar Kelas (VIP, KELAS_1, KELAS_2, KELAS_3)
        const kelasBeds: { [key: string]: number } = { VIP: 0, KELAS_1: 0, KELAS_2: 0, KELAS_3: 0 }
        kamarList.forEach((k) => {
            if (kelasBeds[k.kelas] !== undefined) kelasBeds[k.kelas] += k.total_bed
        })

        const kelasBreakdown = await Promise.all(
            Object.keys(kelasBeds).map(async (kelas) => {
                const beds = kelasBeds[kelas]
                const classAdmisis = await prisma.admisiRanap.findMany({
                    where: {
                        kamar: { kelas },
                        tgl_masuk: { lte: end },
                        OR: [
                            { tgl_keluar: null },
                            { tgl_keluar: { gte: start } }
                        ]
                    },
                    include: { kamar: true }
                })

                let classHp = 0
                classAdmisis.forEach((adm) => {
                    const inDate = new Date(Math.max(adm.tgl_masuk.getTime(), start.getTime()))
                    const outDate = adm.tgl_keluar ? new Date(Math.min(adm.tgl_keluar.getTime(), end.getTime())) : end
                    classHp += calculateDays(inDate, outDate)
                })

                const classDischarges = classAdmisis.filter(
                    (adm) => adm.status === "DISCHARGE" && adm.tgl_keluar && adm.tgl_keluar >= start && adm.tgl_keluar <= end
                )
                let classLos = 0
                classDischarges.forEach((adm) => {
                    classLos += calculateDays(adm.tgl_masuk, adm.tgl_keluar!)
                })

                const classBor = beds > 0 ? (classHp / (beds * daysInPeriod)) * 100 : 0
                const classAlos = classDischarges.length > 0 ? classLos / classDischarges.length : 0

                return {
                    kelas,
                    beds,
                    hp: classHp,
                    discharges: classDischarges.length,
                    bor: classBor,
                    alos: classAlos
                }
            })
        )

        // 6. HAIs rates (nosocomial infection rates per 1000 patient-days)

        // Real count in DB based on discharges
        const haisList = await prisma.admisiRanap.findMany({
            where: {
                tgl_keluar: { gte: start, lte: end },
                status: "DISCHARGE"
            }
        })
        let countVap = 0
        let countIad = 0
        let countIlo = 0
        let countIsk = 0
        haisList.forEach((adm) => {
            if (adm.hai_vap) countVap++
            if (adm.hai_iad) countIad++
            if (adm.hai_ilo) countIlo++
            if (adm.hai_isk) countIsk++
        })

        const haisRates = {
            vap: { count: countVap, rate: totalHariPerawatan > 0 ? (countVap / totalHariPerawatan) * 1000 : 0 },
            iad: { count: countIad, rate: totalHariPerawatan > 0 ? (countIad / totalHariPerawatan) * 1000 : 0 },
            ilo: { count: countIlo, rate: totalHariPerawatan > 0 ? (countIlo / totalHariPerawatan) * 1000 : 0 },
            isk: { count: countIsk, rate: totalHariPerawatan > 0 ? (countIsk / totalHariPerawatan) * 1000 : 0 }
        }

        // 7. Skrining Rekap (Triage level & payment aggregate)
        const triageMerah = await prisma.antrean.count({ where: { tanggal: { gte: start, lte: end }, triage_level: "MERAH" } })
        const triageKuning = await prisma.antrean.count({ where: { tanggal: { gte: start, lte: end }, triage_level: "KUNING" } })
        const triageHijau = await prisma.antrean.count({ where: { tanggal: { gte: start, lte: end }, triage_level: "HIJAU" } })
        const triageHitam = await prisma.antrean.count({ where: { tanggal: { gte: start, lte: end }, triage_level: "HITAM" } })

        const payBpjs = await prisma.antrean.count({ where: { tanggal: { gte: start, lte: end }, pembiayaan: "BPJS" } })
        const payUmum = await prisma.antrean.count({ where: { tanggal: { gte: start, lte: end }, pembiayaan: "UMUM" } })

        return {
            data: {
                bor,
                alos,
                toi,
                bto,
                ndr,
                gdr,
                totalBeds,
                totalHariPerawatan,
                totalDischarges,
                daysInPeriod,
                kelasBreakdown,
                outpatientTop10,
                inpatientTop10,
                stpReports,
                weeklyTrends,
                sensusHarian,
                haisRates,
                triage: {
                    merah: triageMerah,
                    kuning: triageKuning,
                    hijau: triageHijau,
                    hitam: triageHitam
                },
                payment: {
                    bpjs: payBpjs,
                    umum: payUmum
                }
            },
            error: null
        }

    } catch (error: any) {
        console.error("Error getReportSummary:", error)
        return { data: null, error: error.message || "Gagal mengolah data laporan" }
    }
}
