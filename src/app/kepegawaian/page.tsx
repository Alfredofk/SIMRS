import {
    getPegawaiList,
    getPresensiList,
    getSlipGajiList,
    getMcuList,
    getInsidenList
} from "@/actions/kepegawaian"
import prisma from "@/lib/prisma"
import KepegawaianClient from "./KepegawaianClient"

export const dynamic = 'force-dynamic'

export default async function Page() {
    const [
        resPegawai,
        resPresensi,
        resSlip,
        resMcu,
        resInsiden,
        usersList,
        doktersList
    ] = await Promise.all([
        getPegawaiList(),
        getPresensiList(),
        getSlipGajiList(),
        getMcuList(),
        getInsidenList(),
        prisma.user.findMany({
            select: { id: true, username: true, nama: true },
            orderBy: { username: "asc" }
        }),
        prisma.dokter.findMany({
            select: { id: true, nama: true },
            orderBy: { nama: "asc" }
        })
    ])

    if (
        resPegawai.error ||
        resPresensi.error ||
        resSlip.error ||
        resMcu.error ||
        resInsiden.error
    ) {
        return (
            <div className="p-8 text-red-500 font-semibold bg-red-50 rounded-xl border border-red-200">
                Error: Gagal memuat data kepegawaian & K3
            </div>
        )
    }

    return (
        <KepegawaianClient
            initialPegawai={resPegawai.data || []}
            initialPresensi={resPresensi.data || []}
            initialSlip={resSlip.data || []}
            initialMcu={resMcu.data || []}
            initialInsiden={resInsiden.data || []}
            listUsers={usersList}
            listDokters={doktersList}
        />
    )
}
