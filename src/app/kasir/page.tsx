import { getTagihanPending, getTagihanSelesai } from "@/actions/kasir"
import KasirClient from "./KasirClient"

export const dynamic = 'force-dynamic'

export default async function Page() {
    const [pendingRes, selesaiRes] = await Promise.all([
        getTagihanPending(),
        getTagihanSelesai()
    ])

    if (pendingRes.error || selesaiRes.error) {
        return <div className="p-8 text-red-500">Error: {pendingRes.error || selesaiRes.error}</div>
    }

    return (
        <KasirClient
            initialPending={pendingRes.data || []}
            initialSelesai={selesaiRes.data || []}
        />
    )
}
