import { getArsipList, getSuratMasukList, getSuratKeluarList } from "@/actions/surat"
import SuratClient from "./SuratClient"

export const dynamic = "force-dynamic"

export default async function SuratPage() {
    const arsipRes = await getArsipList()
    const masukRes = await getSuratMasukList()
    const keluarRes = await getSuratKeluarList()

    return (
        <SuratClient
            initialArsips={arsipRes.data || []}
            initialMasuks={masukRes.data || []}
            initialKeluars={keluarRes.data || []}
        />
    )
}
