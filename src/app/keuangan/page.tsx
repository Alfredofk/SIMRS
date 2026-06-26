import prisma from "@/lib/prisma"
import KeuanganClient from "./KeuanganClient"

export const metadata = {
    title: "SIMRS - Keuangan & Akuntansi",
    description: "Sistem Informasi Akuntansi & Tarif Pelayanan Rumah Sakit"
}

export default async function KeuanganPage() {
    // Fetch initial standard data for dropdowns
    const listPoli = await prisma.poli.findMany({ orderBy: { nama_poli: "asc" } })

    return (
        <KeuanganClient listPoli={listPoli} />
    )
}
