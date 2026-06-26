import { getDonorList, getStokDarahList, getPenyerahanList, getBhpTransfusiList } from "@/actions/utd"
import { getPasienList } from "@/actions/olah-pasien"
import { getMedisList } from "@/actions/inventory-medis"
import UtdClient from "./UtdClient"

export const dynamic = "force-dynamic"

export default async function UtdPage() {
    const donorRes = await getDonorList()
    const stokRes = await getStokDarahList()
    const penyerahanRes = await getPenyerahanList()
    const bhpRes = await getBhpTransfusiList()
    const pasienRes = await getPasienList()
    const medisRes = await getMedisList()

    return (
        <UtdClient
            initialDonors={donorRes.data || []}
            initialStok={stokRes.data || []}
            initialPenyerahans={penyerahanRes.data || []}
            initialBhps={bhpRes.data || []}
            pasiens={pasienRes.data || []}
            medisItems={medisRes.data || []}
        />
    )
}
