import {
    getMedisList,
    getPermintaanMedisList,
    getPengadaanMedisList,
    getOpnameMedisList,
    getRekapMedisStocks,
    getDaruratStokList
} from "@/actions/inventory-medis"
import { getPolis } from "@/actions/poli"
import MedisClient from "./MedisClient"

export const dynamic = 'force-dynamic'

export default async function Page() {
    const [
        resMedis,
        resPermintaan,
        resPengadaan,
        resOpname,
        resRekap,
        resDarurat,
        resPoli
    ] = await Promise.all([
        getMedisList(),
        getPermintaanMedisList(),
        getPengadaanMedisList(),
        getOpnameMedisList(),
        getRekapMedisStocks(),
        getDaruratStokList(),
        getPolis()
    ])

    if (
        resMedis.error ||
        resPermintaan.error ||
        resPengadaan.error ||
        resOpname.error ||
        resRekap.error ||
        resDarurat.error ||
        resPoli.error
    ) {
        return (
            <div className="p-8 text-red-500 font-semibold bg-red-50 rounded-xl border border-red-200">
                Error: Gagal memuat data inventori medis & alkes
            </div>
        )
    }

    return (
        <MedisClient
            initialMedis={resMedis.data || []}
            initialPermintaan={resPermintaan.data || []}
            initialPengadaan={resPengadaan.data || []}
            initialOpname={resOpname.data || []}
            initialRekap={resRekap.data || []}
            initialDarurat={resDarurat.data || { menipis: [], hampirExpired: [] }}
            listPoli={resPoli.data || []}
        />
    )
}
