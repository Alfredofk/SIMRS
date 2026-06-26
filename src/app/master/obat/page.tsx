import { getObats } from "@/actions/obat"
import MasterObatPage from "./ObatClient"

export const dynamic = 'force-dynamic'

export default async function Page() {
    const { data, error } = await getObats()

    if (error) {
        return <div className="p-8 text-red-500">Error: {error}</div>
    }

    return <MasterObatPage initialData={data || []} />
}
