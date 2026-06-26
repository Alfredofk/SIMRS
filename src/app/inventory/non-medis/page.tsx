import { getBarangNonMedisList, getPermintaanList, getPengadaanList, getOpnameList, getLogBarangNonMedisList } from "@/actions/inventory-non-medis"
import { getPolis } from "@/actions/poli"
import NonMedisClient from "./NonMedisClient"

export const dynamic = 'force-dynamic'

export default async function Page() {
    const [resBarang, resPermintaan, resPengadaan, resOpname, resLogs, resPoli] = await Promise.all([
        getBarangNonMedisList(),
        getPermintaanList(),
        getPengadaanList(),
        getOpnameList(),
        getLogBarangNonMedisList(),
        getPolis()
    ])

    if (
        resBarang.error ||
        resPermintaan.error ||
        resPengadaan.error ||
        resOpname.error ||
        resLogs.error ||
        resPoli.error
    ) {
        return (
            <div className="p-8 text-red-500 font-semibold bg-red-50 rounded-xl border border-red-200">
                Error: Gagal memuat data inventori non-medis
            </div>
        )
    }

    return (
        <NonMedisClient
            initialBarang={resBarang.data || []}
            initialPermintaan={resPermintaan.data || []}
            initialPengadaan={resPengadaan.data || []}
            initialOpname={resOpname.data || []}
            initialLogs={resLogs.data || []}
            listPoli={resPoli.data || []}
        />
    )
}
