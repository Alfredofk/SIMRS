import { getDokters } from "@/actions/dokter"
import { getPolis } from "@/actions/poli"
import MasterDokterPage from "./DokterClient"

export const dynamic = 'force-dynamic'

export default async function Page() {
    const [resDokters, resPolis] = await Promise.all([
        getDokters(),
        getPolis()
    ])

    if (resDokters.error || resPolis.error) {
        return <div className="p-8 text-red-500">Error: Gagal meload data (Dokter/Poli)</div>
    }

    // Passing data dari server ke UI Client
    return <MasterDokterPage
        initialData={resDokters.data || []}
        listPoli={resPolis.data || []}
    />
}
