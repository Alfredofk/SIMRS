import prisma from "@/lib/prisma"
import { getRujukanList } from "@/actions/rujukan"
import RujukanClient from "./RujukanClient"

export const dynamic = "force-dynamic"

export default async function Page() {
    const listRes = await getRujukanList()
    const initialData = listRes.data || []

    const listDokter = await prisma.dokter.findMany({
        orderBy: { nama: "asc" }
    })

    const listPasien = await prisma.pasien.findMany({
        orderBy: { nama: "asc" }
    })

    // Active inpatient admissions
    const activeAdmisi = await prisma.admisiRanap.findMany({
        where: { status: "RAWAT" },
        include: { pasien: true, kamar: true },
        orderBy: { tgl_masuk: "desc" }
    })

    // Active outpatient queues
    const activeAntrean = await prisma.antrean.findMany({
        where: { status: "MENUNGGU" },
        include: { pasien: true, poli: true },
        orderBy: { tanggal: "desc" }
    })

    return (
        <RujukanClient 
            initialData={initialData} 
            listDokter={listDokter} 
            listPasien={listPasien} 
            activeAdmisi={activeAdmisi} 
            activeAntrean={activeAntrean} 
        />
    )
}
