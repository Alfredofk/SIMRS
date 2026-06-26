"use server"

import prisma from "@/lib/prisma"
import { checkActionAuth } from "@/lib/auth-utils"

export async function getIcd9List(searchQuery: string) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const query = searchQuery ? searchQuery.trim() : ""
        if (!query) {
            // Return first 10 general procedure codes if search is empty
            const list = await prisma.icd9.findMany({
                take: 10,
                orderBy: { kode: 'asc' }
            })
            return { data: list, error: null }
        }

        const list = await prisma.icd9.findMany({
            where: {
                OR: [
                    { kode: { contains: query, mode: 'insensitive' } },
                    { deskripsi: { contains: query, mode: 'insensitive' } }
                ]
            },
            take: 10,
            orderBy: { kode: 'asc' }
        })

        return { data: list, error: null }
    } catch (error: any) {
        console.error("Error in getIcd9List:", error)
        return { data: null, error: "Gagal mengambil database ICD-9" }
    }
}
