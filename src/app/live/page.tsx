import { getAntreans } from "@/actions/antrean"
import { getPolis } from "@/actions/poli"
import LiveQueueClient from "./LiveQueueClient"

export const dynamic = 'force-dynamic'

export default async function LivePage() {
    const [resAntrean, resPolis] = await Promise.all([
        getAntreans(),
        getPolis()
    ])

    const polis = resPolis.data || []
    const initialAntreans = resAntrean.data || []

    return (
        <div className="min-h-screen bg-slate-50">
            <header className="bg-slate-900 text-white p-6 shadow-lg">
                <div className="max-w-7xl mx-auto flex flex-col items-center text-center space-y-2">
                    <h1 className="text-2xl md:text-4xl font-black tracking-tighter">ANTREAN LIVE SIMRS</h1>
                    <p className="text-slate-400 text-sm md:text-base">Pantau giliran periksa Anda secara real-time dari mana saja</p>
                </div>
            </header>

            <main className="max-w-7xl mx-auto p-4 md:p-8">
                <LiveQueueClient initialAntreans={initialAntreans} polis={polis} />
            </main>

            <footer className="p-8 text-center text-slate-400 text-xs border-t mt-12">
                &copy; {new Date().getFullYear()} SIMRS V1 - Sistem Informasi Manajemen Rumah Sakit
            </footer>
        </div>
    )
}
