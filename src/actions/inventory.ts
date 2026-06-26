"use server"

import prisma from "@/lib/prisma"

export async function getInventoryHistory() {
    try {
        const logs = await prisma.logInventori.findMany({
            include: {
                obat: true
            },
            orderBy: {
                createdAt: 'desc'
            }
        })
        return { data: logs, error: null }
    } catch (error) {
        console.error("Error getInventoryHistory:", error)
        return { data: null, error: "Gagal mengambil riwayat inventori" }
    }
}
