import { getPermintaanPenunjangList } from "@/actions/penunjang"
import PenunjangClient from "./PenunjangClient"

export const dynamic = 'force-dynamic'

export default async function Page() {
    const res = await getPermintaanPenunjangList()
    const initialList = res.data || []

    return <PenunjangClient initialData={initialList} />
}
