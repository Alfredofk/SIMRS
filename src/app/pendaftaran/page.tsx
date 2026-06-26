import { getAntreans } from "@/actions/antrean"
import { getPasiens } from "@/actions/pasien"
import { getPolis } from "@/actions/poli"
import { getDokters } from "@/actions/dokter"
import prisma from "@/lib/prisma"
import PendaftaranClient from "./PendaftaranClient"

export const dynamic = 'force-dynamic'

export default async function Page() {
    const [resAntrean, resPasien, resPoli, resDokter, listKamar] = await Promise.all([
        getAntreans(),
        getPasiens(),
        getPolis(),
        getDokters(),
        prisma.kamar.findMany({
            orderBy: { nama_kamar: "asc" }
        })
    ])

    if (resAntrean.error || resPasien.error || resPoli.error || resDokter.error) {
        return <div className="p-8 text-red-500">Error: Gagal meload data (Antrean/Relasi)</div>
    }

    return (
        <PendaftaranClient
            initialData={resAntrean.data || []}
            listPasien={resPasien.data || []}
            listPoli={resPoli.data || []}
            listDokter={resDokter.data || []}
            listKamar={listKamar}
        />
    )
}
