import { getServerSession } from "next-auth"
import { authOptions } from "./auth"

export async function checkActionRole(allowedRoles: string[]) {
    const session = await getServerSession(authOptions)
    if (!session || !session.user) {
        return { authorized: false, error: "Sesi Anda telah berakhir. Silakan login kembali." }
    }
    
    const userRole = session.user.role as string
    if (!allowedRoles.includes(userRole)) {
        return { authorized: false, error: "Akses ditolak: Anda tidak memiliki wewenang untuk tindakan ini." }
    }
    
    return { authorized: true, session, error: null }
}

export async function checkActionAuth() {
    const session = await getServerSession(authOptions)
    if (!session || !session.user) {
        return { authorized: false, error: "Sesi Anda telah berakhir. Silakan login kembali." }
    }
    return { authorized: true, session, error: null }
}
