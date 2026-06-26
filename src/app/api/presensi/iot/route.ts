import { NextResponse } from "next/server"
import prisma from "@/lib/prisma"

export async function POST(request: Request) {
    try {
        const body = await request.json()
        const { nik, token } = body

        if (!nik || !token) {
            return NextResponse.json({ error: "NIK dan Token wajib disertakan" }, { status: 400 })
        }

        // Validate secure token
        const secureToken = process.env.PRESENSI_IOT_TOKEN || "simrs_iot_secret_2026"
        if (token !== secureToken) {
            return NextResponse.json({ error: "Token pengaman salah / tidak valid" }, { status: 401 })
        }

        // Find employee
        const pegawai = await prisma.pegawai.findUnique({
            where: { nik }
        })
        if (!pegawai) {
            return NextResponse.json({ error: "Pegawai dengan NIK tersebut tidak ditemukan" }, { status: 404 })
        }

        const now = new Date()
        // Today normalized to start of day
        const today = new Date(now)
        today.setHours(0, 0, 0, 0)

        // Find existing presence log for today
        const existing = await prisma.presensiPegawai.findUnique({
            where: {
                id_pegawai_tanggal: {
                    id_pegawai: pegawai.id,
                    tanggal: today
                }
            }
        })

        if (!existing) {
            // CLOCK IN
            // Standard check-in limit: 08:00 AM
            const limit = new Date(now)
            limit.setHours(8, 0, 0, 0)
            const status = now.getTime() > limit.getTime() ? "TERLAMBAT" : "HADIR"

            const newLog = await prisma.presensiPegawai.create({
                data: {
                    id_pegawai: pegawai.id,
                    tanggal: today,
                    jam_masuk: now,
                    status,
                    metode: "SIDIK_JARI_IOT"
                }
            })

            return NextResponse.json({
                message: "Presensi Masuk Berhasil (Clock In)",
                pegawai: pegawai.nama,
                status,
                jam_masuk: now.toISOString()
            })
        } else if (!existing.jam_pulang) {
            // CLOCK OUT
            const updatedLog = await prisma.presensiPegawai.update({
                where: { id: existing.id },
                data: { jam_pulang: now }
            })

            return NextResponse.json({
                message: "Presensi Pulang Berhasil (Clock Out)",
                pegawai: pegawai.nama,
                jam_pulang: now.toISOString()
            })
        } else {
            // ALREADY CLOCKED IN AND OUT TODAY
            return NextResponse.json({
                message: "Presensi hari ini sudah lengkap (Clock In & Clock Out)",
                pegawai: pegawai.nama,
                jam_masuk: existing.jam_masuk?.toISOString(),
                jam_pulang: existing.jam_pulang?.toISOString()
            })
        }

    } catch (error) {
        console.error("Error in IoT presensi route:", error)
        return NextResponse.json({ error: "Gagal memproses presensi IoT" }, { status: 500 })
    }
}
