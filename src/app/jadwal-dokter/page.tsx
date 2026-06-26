import prisma from "@/lib/prisma"
import { getJadwalPraktekList } from "@/actions/jadwal-dokter"
import JadwalDokterClient from "./JadwalDokterClient"

export const dynamic = "force-dynamic"

export default async function Page() {
    const jpRes = await getJadwalPraktekList()
    const initialData = jpRes.data || []

    const listDokter = await prisma.dokter.findMany({
        include: {
            poli: true
        },
        orderBy: { nama: "asc" }
    })

    return <JadwalDokterClient initialData={initialData} listDokter={listDokter} />
}
