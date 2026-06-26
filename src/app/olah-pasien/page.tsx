import { getPasienList, getKelahiranList, getMeninggalList, getTriageList, getTniPolriStats } from "@/actions/olah-pasien"
import OlahPasienClient from "./OlahPasienClient"

export const dynamic = "force-dynamic"

export default async function OlahPasienPage() {
    const pasienRes = await getPasienList()
    const kelahiranRes = await getKelahiranList()
    const meninggalRes = await getMeninggalList()
    const triageRes = await getTriageList()
    const statsRes = await getTniPolriStats()

    return (
        <OlahPasienClient
            initialPasiens={pasienRes.data || []}
            initialKelahirans={kelahiranRes.data || []}
            initialMeninggals={meninggalRes.data || []}
            initialTriages={triageRes.data || []}
            initialStats={statsRes.data || { UMUM: 0, TNI_AD: 0, TNI_AL: 0, TNI_AU: 0, POLRI: 0, PNS_MILITER: 0 }}
        />
    )
}
