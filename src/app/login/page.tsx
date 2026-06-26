"use client"

import { signIn } from "next-auth/react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Stethoscope } from "lucide-react"

export default function LoginPage() {
    const router = useRouter()
    const [loading, setLoading] = useState(false)
    const [errorMsg, setErrorMsg] = useState("")

    const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        setLoading(true)
        setErrorMsg("")

        const formData = new FormData(e.currentTarget)
        const username = formData.get("username") as string
        const password = formData.get("password") as string

        try {
            const res = await signIn("credentials", {
                username,
                password,
                redirect: false,
            })

            if (res?.error) {
                setErrorMsg("Username atau Password salah")
                setLoading(false)
            } else {
                router.push("/")
                router.refresh()
            }
        } catch (error) {
            setErrorMsg("Terjadi kesalahan. Silakan coba lagi.")
            setLoading(false)
        }
    }

    return (
        <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
            <Card className="w-full max-w-md shadow-lg border-0">
                <CardHeader className="space-y-3 text-center bg-slate-900 text-white rounded-t-xl pb-6">
                    <div className="flex justify-center mt-2">
                        <Stethoscope className="w-12 h-12 text-blue-400" />
                    </div>
                    <CardTitle className="text-2xl tracking-wider">SIMRS V1</CardTitle>
                    <CardDescription className="text-slate-300">
                        Login untuk mengakses Sistem Informasi Manajemen Rumah Sakit
                    </CardDescription>
                </CardHeader>
                <CardContent className="pt-6">
                    <form onSubmit={onSubmit} className="space-y-4">
                        {errorMsg && (
                            <div className="p-3 bg-red-50 text-red-600 text-sm rounded-md border border-red-200">
                                {errorMsg}
                            </div>
                        )}
                        <div className="space-y-2">
                            <Label htmlFor="username">Username</Label>
                            <Input
                                id="username"
                                name="username"
                                type="text"
                                placeholder="Masukkan username (contoh: admin)"
                                required
                                disabled={loading}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="password">Password</Label>
                            <Input
                                id="password"
                                name="password"
                                type="password"
                                placeholder="••••••••"
                                required
                                disabled={loading}
                            />
                        </div>
                        <Button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 h-12 text-lg font-semibold transition-all duration-300" disabled={loading}>
                            {loading ? (
                                <div className="flex items-center space-x-2">
                                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                    <span>Mohon Tunggu...</span>
                                </div>
                            ) : "Masuk ke Sistem"}
                        </Button>
                    </form>

                    <div className="mt-8 pt-6 border-t border-slate-200">
                        <p className="text-xs text-slate-500 font-semibold mb-2 text-center uppercase">Akun Test (Default):</p>
                        <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 font-mono bg-slate-50 p-3 rounded-md border border-slate-200">
                            <div>admin / password</div>
                            <div>dokter1 / password</div>
                            <div>dokter2 / password</div>
                            <div>kasir / password</div>
                            <div>farmasi / password</div>
                            <div className="col-span-2 text-center mt-1 border-t pt-1 border-slate-200">pendaftaran / password</div>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>
    )
}
