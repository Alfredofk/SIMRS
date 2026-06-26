import { getPasiens } from "@/actions/pasien"
import MasterPasienPage from "./PasienClient"

export const dynamic = 'force-dynamic'

export default async function Page() {
    const { data, error } = await getPasiens()

    if (error) {
        return <div className="p-8 text-red-500">Error: {error}</div>
    }

    return <MasterPasienPage initialData={data || []} />
}
