"use client"

import { useEffect } from "react"

export function PWARegister() {
    useEffect(() => {
        if ("serviceWorker" in navigator && window.location.hostname !== "localhost") {
            // Only register in production or if needed for debugging.
            // Actually, for the user to see it during "dev" (if they access via IP/domain), 
            // we might want it. But locally it works too.
            navigator.serviceWorker
                .register("/sw.js")
                .then((registration) => {
                    console.log("Service Worker registered with scope:", registration.scope)
                })
                .catch((error) => {
                    console.error("Service Worker registration failed:", error)
                })
        } else if ("serviceWorker" in navigator) {
            // Register locally too for testing
            navigator.serviceWorker.register("/sw.js")
        }
    }, [])

    return null
}
