import prisma from "@/lib/prisma"
import BarcodeClient from "./BarcodeClient"

export const dynamic = "force-dynamic"

export default async function Page() {
    // Ambil daftar obat dan BHP
    const listObat = await prisma.obat.findMany({
        orderBy: { nama_obat: "asc" }
    })

    return (
        <BarcodeClient listObat={listObat} />
    )
}
