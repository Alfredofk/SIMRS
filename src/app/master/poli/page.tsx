import { getPolis } from "@/actions/poli"
import MasterPoliPage from "./PoliClient"

export const dynamic = 'force-dynamic'

export default async function Page() {
    const { data, error } = await getPolis()

    if (error) {
        return <div className="p-8 text-red-500">Error: {error}</div>
    }

    return <MasterPoliPage initialData={data || []} />
}
