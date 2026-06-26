import {
    getKamarList,
    getPasienActiveRanap,
    getPasienRanapHistory,
    getTagihanRanapPending
} from "@/actions/ranap"
import prisma from "@/lib/prisma"
import RawatInapClient from "./RawatInapClient"

export const dynamic = 'force-dynamic'

export default async function Page() {
    const [
        resKamar,
        resActive,
        resHistory,
        resPending,
        pasienList,
        dokterList,
        icd9List,
        icd10List
    ] = await Promise.all([
        getKamarList(),
        getPasienActiveRanap(),
        getPasienRanapHistory(),
        getTagihanRanapPending(),
        prisma.pasien.findMany({
            select: { id: true, nama: true, no_rekam_medis: true, nik: true },
            orderBy: { nama: "asc" }
        }),
        prisma.dokter.findMany({
            select: { id: true, nama: true },
            orderBy: { nama: "asc" }
        }),
        prisma.icd9.findMany({
            select: { kode: true, deskripsi: true },
            orderBy: { kode: "asc" }
        }),
        prisma.icd10.findMany({
            select: { kode: true, deskripsi: true },
            orderBy: { kode: "asc" }
        })
    ])

    if (
        resKamar.error ||
        resActive.error ||
        resHistory.error ||
        resPending.error
    ) {
        return (
            <div className="p-8 text-red-500 font-semibold bg-red-50 rounded-xl border border-red-200">
                Error: Gagal memuat data pelayanan rawat inap.
            </div>
        )
    }

    return (
        <RawatInapClient
            initialKamar={resKamar.data || []}
            initialActive={resActive.data || []}
            initialHistory={resHistory.data || []}
            initialPending={resPending.data || []}
            listPasien={pasienList}
            listDokter={dokterList}
            listIcd9={icd9List}
            listIcd10={icd10List}
        />
    )
}
