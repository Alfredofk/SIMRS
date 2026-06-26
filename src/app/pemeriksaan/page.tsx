import { getAntreans } from "@/actions/antrean"
import { getObats } from "@/actions/obat"
import PemeriksaanClient from "./PemeriksaanClient"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"

export const dynamic = 'force-dynamic'

export default async function Page() {
    const session = await getServerSession(authOptions)
    const id_dokter = session?.user?.id_dokter

    // Fetch specifically for this doctor if they are a DOKTER role
    const [resAntrean, resObats] = await Promise.all([
        getAntreans(id_dokter || undefined),
        getObats()
    ])

    if (resAntrean.error) {
        return <div className="p-8 text-red-500">Error: Gagal meload data Antrean</div>
    }

    // Filter antrean hari ini saja yang berstatus MENUNGGU atau DIPANGGIL
    const antreanHariIni = (resAntrean.data || []).filter(a => {
        const today = new Date()
        const antreanDate = new Date(a.tanggal)
        const isToday = antreanDate.getDate() === today.getDate() &&
            antreanDate.getMonth() === today.getMonth() &&
            antreanDate.getFullYear() === today.getFullYear()

        return isToday && (a.status === 'MENUNGGU' || a.status === 'DIPANGGIL')
    })

    return (
        <PemeriksaanClient
            initialData={antreanHariIni}
            listObat={resObats.data || []}
        />
    )
}
