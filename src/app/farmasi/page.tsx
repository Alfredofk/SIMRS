import { getResepPending } from "@/actions/farmasi"
import FarmasiClient from "./FarmasiClient"

export const dynamic = 'force-dynamic'

export default async function Page() {
    const { data, error } = await getResepPending()

    if (error) {
        return <div className="p-8 text-red-500">Error: {error}</div>
    }

    return <FarmasiClient initialData={data || []} />
}
