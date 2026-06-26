import { getAllRekamMedisArchive } from "@/actions/rekam-medis"
import { getPolis } from "@/actions/poli"
import RekamMedisArchiveClient from "./RekamMedisArchiveClient"

export const dynamic = 'force-dynamic'

export default async function Page() {
    const [resArchive, resPoli] = await Promise.all([
        getAllRekamMedisArchive(),
        getPolis()
    ])

    if (resArchive.error || resPoli.error) {
        return <div className="p-8 text-red-500">Error: Gagal meload data arsip rekam medis</div>
    }

    return (
        <RekamMedisArchiveClient
            initialArchive={resArchive.data || []}
            listPoli={resPoli.data || []}
        />
    )
}
