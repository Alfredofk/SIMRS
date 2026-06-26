import { getAnggotaList, getKoleksiList, getPeminjamanList, getInventarisLibList } from "@/actions/perpustakaan"
import { getPasienList } from "@/actions/olah-pasien"
import { getPegawaiList } from "@/actions/kepegawaian"
import PerpustakaanClient from "./PerpustakaanClient"

export const dynamic = "force-dynamic"

export default async function PerpustakaanPage() {
    const anggotaRes = await getAnggotaList()
    const koleksiRes = await getKoleksiList()
    const peminjamanRes = await getPeminjamanList()
    const inventarisRes = await getInventarisLibList()
    const pasienRes = await getPasienList()
    const pegawaiRes = await getPegawaiList()

    return (
        <PerpustakaanClient
            initialAnggota={anggotaRes.data || []}
            initialKoleksi={koleksiRes.data || []}
            initialPeminjaman={peminjamanRes.data || []}
            initialInventaris={inventarisRes.data || []}
            pasiens={pasienRes.data || []}
            pegawais={pegawaiRes.data || []}
        />
    )
}
