"use client"

import React, { createContext, useContext, useEffect, useState } from "react"
import { getAppSettings } from "@/actions/settings"

interface HospitalSettings {
    hospitalName: string
    hospitalAddress: string
    hospitalPhone: string
    loading: boolean
}

const HospitalSettingsContext = createContext<HospitalSettings>({
    hospitalName: "RSUD SIMRS Terpadu V1",
    hospitalAddress: "Jl. Kesehatan No. 12, Jakarta",
    hospitalPhone: "(021) 12345678",
    loading: true
})

export function HospitalSettingsProvider({ children }: { children: React.ReactNode }) {
    const [settings, setSettings] = useState({
        hospitalName: "RSUD SIMRS Terpadu V1",
        hospitalAddress: "Jl. Kesehatan No. 12, Jakarta",
        hospitalPhone: "(021) 12345678",
        loading: true
    })

    useEffect(() => {
        let active = true
        async function loadSettings() {
            try {
                const res = await getAppSettings()
                if (res?.data && active) {
                    setSettings({
                        hospitalName: res.data.hospital_name || "RSUD SIMRS Terpadu V1",
                        hospitalAddress: res.data.hospital_address || "Jl. Kesehatan No. 12, Jakarta",
                        hospitalPhone: res.data.hospital_phone || "(021) 12345678",
                        loading: false
                    })
                }
            } catch (e) {
                console.error("Failed to load global hospital settings", e)
            }
        }
        loadSettings()
        return () => { active = false }
    }, [])

    return (
        <HospitalSettingsContext.Provider value={settings}>
            {children}
        </HospitalSettingsContext.Provider>
    )
}

export function useHospitalSettings() {
    return useContext(HospitalSettingsContext)
}
