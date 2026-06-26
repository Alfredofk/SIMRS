import { getInventoryHistory } from "@/actions/inventory"
import HistoryClient from "./HistoryClient"

export const dynamic = 'force-dynamic'

export default async function Page() {
    const { data, error } = await getInventoryHistory()

    if (error) {
        return <div className="p-8 text-red-500">Error: {error}</div>
    }

    return <HistoryClient initialData={data || []} />
}
