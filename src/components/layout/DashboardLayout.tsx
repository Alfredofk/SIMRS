"use client"

import { Sidebar } from "./Sidebar"
import { usePathname } from "next/navigation"

export function DashboardLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname()
    const isLive = pathname === "/live"
    const isLogin = pathname === "/login"

    if (isLive || isLogin) {
        return <div className="min-h-screen bg-slate-50">{children}</div>
    }

    return (
        <div className="flex min-h-screen bg-slate-50">
            <Sidebar />
            <main className="flex-1 min-w-0">
                <header className="bg-white border-b h-16 flex items-center px-8 sticky top-0 z-10 print:hidden">
                    <h2 className="text-xl font-semibold text-slate-800">Sistem Informasi Manajemen Rumah Sakit</h2>
                </header>
                <div className="p-8">
                    {children}
                </div>
            </main>
        </div>
    )
}

