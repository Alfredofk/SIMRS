"use server"

import prisma from "@/lib/prisma"
import { checkActionAuth } from "@/lib/auth-utils"

export async function getIcd10List(searchQuery: string) {
    try {
        const auth = await checkActionAuth()
        if (!auth.authorized) {
            return { data: null, error: auth.error }
        }

        const query = searchQuery ? searchQuery.trim() : ""
        if (!query) {
            // Return first 10 general diagnostic codes if search is empty
            const list = await prisma.icd10.findMany({
                take: 10,
                orderBy: { kode: 'asc' }
            })
            return { data: list, error: null }
        }

        const list = await prisma.icd10.findMany({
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
        console.error("Error in getIcd10List:", error)
        return { data: null, error: "Gagal mengambil database ICD-10" }
    }
}
