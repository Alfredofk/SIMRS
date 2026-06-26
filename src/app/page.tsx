import { getDashboardMetrics } from "@/actions/dashboard"
import { getPolis } from "@/actions/poli"
import DashboardClient from "./DashboardClient"

export const dynamic = 'force-dynamic'

export default async function Home() {
  const [metrics, polis] = await Promise.all([
    getDashboardMetrics(),
    getPolis()
  ])

  // Provide fallback empty array if polis.data is undefined
  const polisData = polis.data || []

  return (
    <DashboardClient metrics={metrics} polis={polisData} />
  )
}
