import prisma from "@/lib/prisma"
import LaporanClient from "./LaporanClient"

export const dynamic = 'force-dynamic'

export default async function Page() {
    const [icd10List, icd9List] = await Promise.all([
        prisma.icd10.findMany({
            select: { kode: true, deskripsi: true },
            orderBy: { kode: "asc" }
        }),
        prisma.icd9.findMany({
            select: { kode: true, deskripsi: true },
            orderBy: { kode: "asc" }
        })
    ])

    return (
        <LaporanClient 
            listIcd10={icd10List}
            listIcd9={icd9List}
        />
    )
}
