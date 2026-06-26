import { getAppSettings, getUsersList, getTarifLayananList, getTrackerLogs } from "@/actions/settings"
import { getDokters } from "@/actions/dokter"
import SettingsClient from "./SettingsClient"

export const dynamic = "force-dynamic"

export default async function PengaturanPage() {
    const settingsRes = await getAppSettings()
    const usersRes = await getUsersList()
    const tarifRes = await getTarifLayananList()
    const logsRes = await getTrackerLogs()
    const dokterRes = await getDokters()

    return (
        <SettingsClient
            initialSettings={settingsRes.data || {}}
            initialUsers={usersRes.data || []}
            initialTarifs={tarifRes.data || []}
            initialLogs={logsRes.data || []}
            dokters={dokterRes.data || []}
        />
    )
}
