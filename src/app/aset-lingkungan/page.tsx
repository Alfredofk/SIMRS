import {
    getAsetList,
    getPengajuanAsetList,
    getCssdList,
    getKontrolAirList,
    getLimbahPadatList,
    getMutuAirList,
    getPestKontrolList
} from "@/actions/aset-lingkungan"
import AsetLingkunganClient from "./AsetLingkunganClient"

export const dynamic = 'force-dynamic'

export default async function Page() {
    const [
        resAset,
        resPengajuan,
        resCssd,
        resAir,
        resLimbah,
        resMutuAir,
        resPest
    ] = await Promise.all([
        getAsetList(),
        getPengajuanAsetList(),
        getCssdList(),
        getKontrolAirList(),
        getLimbahPadatList(),
        getMutuAirList(),
        getPestKontrolList()
    ])

    if (
        resAset.error ||
        resPengajuan.error ||
        resCssd.error ||
        resAir.error ||
        resLimbah.error ||
        resMutuAir.error ||
        resPest.error
    ) {
        return (
            <div className="p-8 text-red-500 font-semibold bg-red-50 rounded-xl border border-red-200">
                Error: Gagal memuat data aset & kesehatan lingkungan (sanitasi).
            </div>
        )
    }

    return (
        <AsetLingkunganClient
            initialAset={resAset.data || []}
            initialPengajuan={resPengajuan.data || []}
            initialCssd={resCssd.data || []}
            initialAir={resAir.data || []}
            initialLimbah={resLimbah.data || []}
            initialMutuAir={resMutuAir.data || []}
            initialPest={resPest.data || []}
        />
    )
}
