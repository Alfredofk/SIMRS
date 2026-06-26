"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { 
    Settings, 
    Users, 
    Coins, 
    ClipboardList, 
    Activity, 
    Terminal, 
    Check, 
    AlertCircle, 
    Plus, 
    Search, 
    ShieldCheck, 
    Link,
    Lock,
    Save
} from "lucide-react"
import { 
    updateAppSettings, 
    createUser, 
    updateUserRole, 
    updateTarifLayanan 
} from "@/actions/settings"

type Props = {
    initialSettings: Record<string, string>
    initialUsers: any[]
    initialTarifs: any[]
    initialLogs: any[]
    dokters: any[]
}

export default function SettingsClient({
    initialSettings,
    initialUsers,
    initialTarifs,
    initialLogs,
    dokters
}: Props) {
    const router = useRouter()
    const [activeTab, setActiveTab] = useState<"app" | "users" | "tarifs" | "rm" | "vedika" | "logs">("app")
    const [searchQuery, setSearchQuery] = useState("")

    // Status Feedbacks
    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const [successMsg, setSuccessMsg] = useState<string | null>(null)
    const [loading, setLoading] = useState(false)

    // Form states
    const [appForm, setAppForm] = useState({
        hospital_name: initialSettings.hospital_name || "",
        hospital_address: initialSettings.hospital_address || "",
        hospital_phone: initialSettings.hospital_phone || "",
        inpatient_daily_fee: initialSettings.inpatient_daily_fee || "0"
    })

    const [rmForm, setRmForm] = useState({
        rm_prefix: initialSettings.rm_prefix || "RM-",
        rm_start_number: initialSettings.rm_start_number || "0001"
    })

    const [vedikaForm, setVedikaForm] = useState({
        vedika_endpoint: initialSettings.vedika_endpoint || "",
        vedika_username: initialSettings.vedika_username || "simrs-vedika-user",
        vedika_secret: initialSettings.vedika_secret || "••••••••••••••••"
    })

    const [showAddUser, setShowAddUser] = useState(false)
    const [userForm, setUserForm] = useState({
        username: "",
        nama: "",
        role: "ADMIN" as "ADMIN" | "PENDAFTARAN" | "DOKTER" | "FARMASI" | "KASIR",
        id_dokter: "",
        passwordBaru: ""
    })

    // Edit Tariff State
    const [editingTariffId, setEditingTariffId] = useState<string | null>(null)
    const [tariffForm, setTariffForm] = useState({
        nama: "",
        tarif: 0,
        rujukan: "",
        satuan: "",
        deskripsi: ""
    })

    const triggerFeedback = (success: string | null, error: string | null) => {
        setSuccessMsg(success)
        setErrorMsg(error)
        window.scrollTo({ top: 0, behavior: 'smooth' })
        setTimeout(() => {
            setSuccessMsg(null)
            setErrorMsg(null)
        }, 5000)
    }

    const handleSaveAppSettings = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)
        try {
            const dataToUpdate = [
                { key: "hospital_name", value: appForm.hospital_name },
                { key: "hospital_address", value: appForm.hospital_address },
                { key: "hospital_phone", value: appForm.hospital_phone },
                { key: "inpatient_daily_fee", value: appForm.inpatient_daily_fee }
            ]
            const res = await updateAppSettings(dataToUpdate)
            if (res.success) {
                triggerFeedback("Profil dan pengaturan umum RS berhasil diperbarui!", null)
                router.refresh()
            } else {
                triggerFeedback(null, res.error || "Gagal memperbarui profil RS.")
            }
        } catch (err: any) {
            triggerFeedback(null, err.message)
        } finally {
            setLoading(false)
        }
    }

    const handleSaveRmSettings = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)
        try {
            const dataToUpdate = [
                { key: "rm_prefix", value: rmForm.rm_prefix },
                { key: "rm_start_number", value: rmForm.rm_start_number }
            ]
            const res = await updateAppSettings(dataToUpdate)
            if (res.success) {
                triggerFeedback("Format dan prefix Rekam Medis berhasil disimpan!", null)
                router.refresh()
            } else {
                triggerFeedback(null, res.error || "Gagal memperbarui prefix RM.")
            }
        } catch (err: any) {
            triggerFeedback(null, err.message)
        } finally {
            setLoading(false)
        }
    }

    const handleSaveVedikaSettings = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)
        try {
            const dataToUpdate = [
                { key: "vedika_endpoint", value: vedikaForm.vedika_endpoint },
                { key: "vedika_username", value: vedikaForm.vedika_username },
                { key: "vedika_secret", value: vedikaForm.vedika_secret }
            ]
            const res = await updateAppSettings(dataToUpdate)
            if (res.success) {
                triggerFeedback("Konfigurasi API VEDIKA BPJS berhasil disimpan!", null)
                router.refresh()
            } else {
                triggerFeedback(null, res.error || "Gagal memperbarui konfigurasi VEDIKA.")
            }
        } catch (err: any) {
            triggerFeedback(null, err.message)
        } finally {
            setLoading(false)
        }
    }

    const handleAddUser = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)
        try {
            const res = await createUser({
                username: userForm.username,
                nama: userForm.nama,
                role: userForm.role,
                id_dokter: userForm.role === "DOKTER" ? userForm.id_dokter : null,
                passwordBaru: userForm.passwordBaru
            })
            if (res.success) {
                triggerFeedback(`User '${userForm.username}' berhasil dibuat!`, null)
                setShowAddUser(false)
                setUserForm({
                    username: "",
                    nama: "",
                    role: "ADMIN",
                    id_dokter: "",
                    passwordBaru: ""
                })
                router.refresh()
            } else {
                triggerFeedback(null, res.error || "Gagal membuat user baru.")
            }
        } catch (err: any) {
            triggerFeedback(null, err.message)
        } finally {
            setLoading(false)
        }
    }

    const handleRoleChange = async (userId: string, newRole: any) => {
        setLoading(true)
        try {
            const res = await updateUserRole(userId, newRole)
            if (res.success) {
                triggerFeedback("Role user berhasil diubah!", null)
                router.refresh()
            } else {
                triggerFeedback(null, res.error || "Gagal mengubah role.")
            }
        } catch (err: any) {
            triggerFeedback(null, err.message)
        } finally {
            setLoading(false)
        }
    }

    const startEditTariff = (t: any) => {
        setEditingTariffId(t.id)
        setTariffForm({
            nama: t.nama,
            tarif: t.tarif,
            rujukan: t.rujukan || "",
            satuan: t.satuan || "",
            deskripsi: t.deskripsi || ""
        })
    }

    const handleSaveTariff = async (id: string) => {
        setLoading(true)
        try {
            const res = await updateTarifLayanan(id, tariffForm)
            if (res.success) {
                triggerFeedback("Tarif pelayanan berhasil diperbarui!", null)
                setEditingTariffId(null)
                router.refresh()
            } else {
                triggerFeedback(null, res.error || "Gagal memperbarui tarif.")
            }
        } catch (err: any) {
            triggerFeedback(null, err.message)
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800 font-sans">Pengaturan Program & Sistem SIMRS</h1>
                    <p className="text-sm text-slate-500">Kelola identitas rumah sakit, hak akses admin/petugas, tabel tarif pelayanan medis, dan pantau log audit trail.</p>
                </div>
                <div className="flex items-center gap-2">
                    <Settings className="w-10 h-10 text-indigo-600 animate-spin-slow" />
                </div>
            </div>

            {/* Notification messages */}
            {successMsg && (
                <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 p-4 rounded-lg flex items-center gap-3 animate-fade-in">
                    <Check className="w-5 h-5 text-emerald-600 shrink-0" />
                    <span>{successMsg}</span>
                </div>
            )}
            {errorMsg && (
                <div className="bg-rose-50 border border-rose-300 text-rose-800 p-4 rounded-lg flex items-center gap-3 animate-fade-in">
                    <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
                    <span>{errorMsg}</span>
                </div>
            )}

            {/* Navigation Tabs */}
            <div className="flex border-b border-slate-200 gap-1 overflow-x-auto">
                <button
                    onClick={() => { setActiveTab("app"); setSearchQuery(""); }}
                    className={`px-5 py-3 font-semibold text-sm flex items-center gap-2 border-b-2 transition-all whitespace-nowrap ${
                        activeTab === "app" 
                        ? "border-indigo-600 text-indigo-600 bg-indigo-50/50" 
                        : "border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50"
                    }`}
                >
                    <Settings className="w-4 h-4" />
                    Setting Aplikasi (Profil RS)
                </button>
                <button
                    onClick={() => { setActiveTab("users"); setSearchQuery(""); }}
                    className={`px-5 py-3 font-semibold text-sm flex items-center gap-2 border-b-2 transition-all whitespace-nowrap ${
                        activeTab === "users" 
                        ? "border-indigo-600 text-indigo-600 bg-indigo-50/50" 
                        : "border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50"
                    }`}
                >
                    <Users className="w-4 h-4" />
                    Setting Admin & User
                </button>
                <button
                    onClick={() => { setActiveTab("tarifs"); setSearchQuery(""); }}
                    className={`px-5 py-3 font-semibold text-sm flex items-center gap-2 border-b-2 transition-all whitespace-nowrap ${
                        activeTab === "tarifs" 
                        ? "border-indigo-600 text-indigo-600 bg-indigo-50/50" 
                        : "border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50"
                    }`}
                >
                    <Coins className="w-4 h-4" />
                    Tarif & Jasa Layanan
                </button>
                <button
                    onClick={() => { setActiveTab("rm"); setSearchQuery(""); }}
                    className={`px-5 py-3 font-semibold text-sm flex items-center gap-2 border-b-2 transition-all whitespace-nowrap ${
                        activeTab === "rm" 
                        ? "border-indigo-600 text-indigo-600 bg-indigo-50/50" 
                        : "border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50"
                    }`}
                >
                    <ClipboardList className="w-4 h-4" />
                    Format Rekam Medis
                </button>
                <button
                    onClick={() => { setActiveTab("vedika"); setSearchQuery(""); }}
                    className={`px-5 py-3 font-semibold text-sm flex items-center gap-2 border-b-2 transition-all whitespace-nowrap ${
                        activeTab === "vedika" 
                        ? "border-indigo-600 text-indigo-600 bg-indigo-50/50" 
                        : "border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50"
                    }`}
                >
                    <Link className="w-4 h-4" />
                    Admin VEDIKA BPJS
                </button>
                <button
                    onClick={() => { setActiveTab("logs"); setSearchQuery(""); }}
                    className={`px-5 py-3 font-semibold text-sm flex items-center gap-2 border-b-2 transition-all whitespace-nowrap ${
                        activeTab === "logs" 
                        ? "border-indigo-600 text-indigo-600 bg-indigo-50/50" 
                        : "border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50"
                    }`}
                >
                    <Terminal className="w-4 h-4" />
                    Tracker (Audit Trail)
                </button>
            </div>

            {/* TAB: APP SETTINGS */}
            {activeTab === "app" && (
                <form onSubmit={handleSaveAppSettings} className="bg-white border border-slate-200 rounded-xl p-6 space-y-6 shadow-sm">
                    <div className="border-b pb-3">
                        <h3 className="text-lg font-bold text-slate-800">Profil & Identitas Rumah Sakit</h3>
                        <p className="text-xs text-slate-500">Informasi ini akan tercetak secara dinamis pada kop surat kwitansi, resep, arsip rekam medis, dan surat keluar.</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-1">
                            <label className="text-sm font-semibold text-slate-700">Nama Rumah Sakit / Faskes</label>
                            <input
                                type="text"
                                required
                                value={appForm.hospital_name}
                                onChange={(e) => setAppForm({...appForm, hospital_name: e.target.value})}
                                className="w-full p-2.5 border border-slate-300 rounded-lg text-sm bg-slate-50 focus:bg-white transition-colors"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-sm font-semibold text-slate-700">No. Telp / Call Center</label>
                            <input
                                type="text"
                                required
                                value={appForm.hospital_phone}
                                onChange={(e) => setAppForm({...appForm, hospital_phone: e.target.value})}
                                className="w-full p-2.5 border border-slate-300 rounded-lg text-sm bg-slate-50 focus:bg-white transition-colors"
                            />
                        </div>
                        <div className="space-y-1 md:col-span-2">
                            <label className="text-sm font-semibold text-slate-700">Alamat Lengkap</label>
                            <textarea
                                required
                                value={appForm.hospital_address}
                                onChange={(e) => setAppForm({...appForm, hospital_address: e.target.value})}
                                className="w-full p-2.5 border border-slate-300 rounded-lg text-sm bg-slate-50 focus:bg-white transition-colors h-24"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-sm font-semibold text-slate-700">Tarif Rawat Inap Harian Default (Rp)</label>
                            <input
                                type="number"
                                required
                                min="0"
                                value={appForm.inpatient_daily_fee}
                                onChange={(e) => setAppForm({...appForm, inpatient_daily_fee: e.target.value})}
                                className="w-full p-2.5 border border-slate-300 rounded-lg text-sm bg-slate-50 focus:bg-white transition-colors"
                            />
                        </div>
                    </div>

                    <div className="flex justify-end pt-4 border-t">
                        <button
                            type="submit"
                            disabled={loading}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-6 py-2.5 rounded-lg text-sm flex items-center gap-2 transition-all shadow-sm disabled:bg-indigo-400"
                        >
                            <Save className="w-4 h-4" />
                            {loading ? "Menyimpan..." : "Simpan Profil RS"}
                        </button>
                    </div>
                </form>
            )}

            {/* TAB: USER MANAGEMENT */}
            {activeTab === "users" && (
                <div className="space-y-6">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="relative flex-1 max-w-md">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                            <input
                                type="text"
                                placeholder="Cari username atau nama petugas..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm bg-white"
                            />
                        </div>
                        <button
                            onClick={() => setShowAddUser(!showAddUser)}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-lg text-sm font-semibold flex items-center gap-2 transition-colors shrink-0 shadow-sm"
                        >
                            <Plus className="w-4 h-4" />
                            Tambah User Baru
                        </button>
                    </div>

                    {showAddUser && (
                        <form onSubmit={handleAddUser} className="bg-slate-50 border border-slate-200 p-6 rounded-xl space-y-4 animate-slide-down">
                            <h3 className="font-bold text-slate-800 text-base border-b pb-2">Registrasi Pengguna Baru (SIMRS Staff)</h3>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-600">Username <span className="text-rose-500">*</span></label>
                                    <input
                                        type="text"
                                        required
                                        value={userForm.username}
                                        onChange={(e) => setUserForm({...userForm, username: e.target.value})}
                                        className="w-full p-2 border border-slate-300 rounded bg-white text-sm"
                                        placeholder="cth. suster.nia"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-600">Nama Petugas <span className="text-rose-500">*</span></label>
                                    <input
                                        type="text"
                                        required
                                        value={userForm.nama}
                                        onChange={(e) => setUserForm({...userForm, nama: e.target.value})}
                                        className="w-full p-2 border border-slate-300 rounded bg-white text-sm"
                                        placeholder="cth. Nia Kurniawati"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-600">Password Baru <span className="text-rose-500">*</span></label>
                                    <input
                                        type="password"
                                        required
                                        value={userForm.passwordBaru}
                                        onChange={(e) => setUserForm({...userForm, passwordBaru: e.target.value})}
                                        className="w-full p-2 border border-slate-300 rounded bg-white text-sm"
                                        placeholder="Min. 6 karakter"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-600">Role Sistem <span className="text-rose-500">*</span></label>
                                    <select
                                        value={userForm.role}
                                        onChange={(e: any) => setUserForm({...userForm, role: e.target.value, id_dokter: ""})}
                                        className="w-full p-2 border border-slate-300 rounded bg-white text-sm"
                                    >
                                        <option value="ADMIN">ADMIN / Kepala SIMRS</option>
                                        <option value="PENDAFTARAN">PENDAFTARAN (Loket/Admission)</option>
                                        <option value="DOKTER">DOKTER (Medis/Poli/Ranap)</option>
                                        <option value="FARMASI">FARMASI (Apotek/Gudang)</option>
                                        <option value="KASIR">KASIR / Keuangan</option>
                                    </select>
                                </div>

                                {userForm.role === "DOKTER" && (
                                    <div className="space-y-1">
                                        <label className="text-xs font-semibold text-slate-600">Hubungkan ke Dokter <span className="text-rose-500">*</span></label>
                                        <select
                                            required
                                            value={userForm.id_dokter}
                                            onChange={(e) => setUserForm({...userForm, id_dokter: e.target.value})}
                                            className="w-full p-2 border border-slate-300 rounded bg-white text-sm"
                                        >
                                            <option value="">-- Pilih Dokter --</option>
                                            {dokters.map(d => (
                                                <option key={d.id} value={d.id}>{d.nama} ({d.spesialisasi})</option>
                                            ))}
                                        </select>
                                    </div>
                                )}
                            </div>
                            <div className="flex justify-end gap-2 pt-2 border-t">
                                <button
                                    type="button"
                                    onClick={() => setShowAddUser(false)}
                                    className="px-4 py-2 border border-slate-300 text-slate-600 rounded text-sm hover:bg-slate-100 transition-colors"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-sm font-semibold transition-colors flex items-center gap-2 shadow-sm disabled:bg-indigo-400"
                                >
                                    {loading ? "Menyimpan..." : "Buat User Akun"}
                                </button>
                            </div>
                        </form>
                    )}

                    {/* Users list table */}
                    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                        <table className="w-full border-collapse text-left text-sm text-slate-600">
                            <thead className="bg-slate-50 text-slate-800 font-bold border-b border-slate-200">
                                <tr>
                                    <th className="px-6 py-4">Username</th>
                                    <th className="px-6 py-4">Nama Lengkap</th>
                                    <th className="px-6 py-4">Role RBAC</th>
                                    <th className="px-6 py-4">Dokter Terhubung</th>
                                    <th className="px-6 py-4">Tgl Terdaftar</th>
                                    <th className="px-6 py-4 text-center">Ubah Akses Role</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                                {initialUsers.filter(u => 
                                    u.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
                                    u.nama.toLowerCase().includes(searchQuery.toLowerCase())
                                ).map((u) => (
                                    <tr key={u.id} className="hover:bg-slate-50/50 transition-colors">
                                        <td className="px-6 py-4 font-mono font-bold text-slate-800">{u.username}</td>
                                        <td className="px-6 py-4 font-semibold">{u.nama}</td>
                                        <td className="px-6 py-4">
                                            <span className={`inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                                                u.role === "ADMIN" ? "bg-red-100 text-red-800" :
                                                u.role === "DOKTER" ? "bg-blue-100 text-blue-800" :
                                                u.role === "FARMASI" ? "bg-amber-100 text-amber-800" :
                                                u.role === "KASIR" ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-800"
                                            }`}>
                                                {u.role}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 font-medium text-slate-600">
                                            {u.dokter?.nama || "-"}
                                        </td>
                                        <td className="px-6 py-4 text-slate-500">
                                            {new Date(u.createdAt).toLocaleDateString("id-ID")}
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            <select
                                                value={u.role}
                                                onChange={(e: any) => handleRoleChange(u.id, e.target.value)}
                                                className="p-1 border border-slate-300 rounded text-xs bg-white text-slate-800 focus:outline-none"
                                            >
                                                <option value="ADMIN">ADMIN</option>
                                                <option value="PENDAFTARAN">PENDAFTARAN</option>
                                                <option value="DOKTER">DOKTER</option>
                                                <option value="FARMASI">FARMASI</option>
                                                <option value="KASIR">KASIR</option>
                                            </select>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* TAB: TARIFFS & PRICES */}
            {activeTab === "tarifs" && (
                <div className="space-y-6">
                    <div className="relative max-w-md">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                        <input
                            type="text"
                            placeholder="Cari tarif berdasarkan nama..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm bg-white"
                        />
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                        <table className="w-full border-collapse text-left text-sm text-slate-600">
                            <thead className="bg-slate-50 text-slate-800 font-bold border-b border-slate-200">
                                <tr>
                                    <th className="px-6 py-4">Kategori Layanan</th>
                                    <th className="px-6 py-4">Nama Tindakan / Biaya</th>
                                    <th className="px-6 py-4">Besaran Tarif (Rp)</th>
                                    <th className="px-6 py-4">Nilai Rujukan Lab</th>
                                    <th className="px-6 py-4">Satuan</th>
                                    <th className="px-6 py-4">Keterangan</th>
                                    <th className="px-6 py-4 text-center">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                                {initialTarifs.filter(t => 
                                    t.nama.toLowerCase().includes(searchQuery.toLowerCase())
                                ).map((t) => (
                                    <tr key={t.id} className="hover:bg-slate-50/50 transition-colors">
                                        <td className="px-6 py-4">
                                            <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 uppercase tracking-wider">
                                                {t.kategori}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 font-semibold text-slate-800">
                                            {editingTariffId === t.id ? (
                                                <input
                                                    type="text"
                                                    value={tariffForm.nama}
                                                    onChange={(e) => setTariffForm({...tariffForm, nama: e.target.value})}
                                                    className="p-1.5 border border-slate-300 rounded text-sm w-full font-semibold"
                                                />
                                            ) : (
                                                t.nama
                                            )}
                                        </td>
                                        <td className="px-6 py-4 font-mono font-bold text-slate-800">
                                            {editingTariffId === t.id ? (
                                                <input
                                                    type="number"
                                                    value={tariffForm.tarif}
                                                    onChange={(e) => setTariffForm({...tariffForm, tarif: Number(e.target.value)})}
                                                    className="p-1.5 border border-slate-300 rounded text-sm w-full font-mono text-right"
                                                />
                                            ) : (
                                                `Rp ${Number(t.tarif).toLocaleString("id-ID")}`
                                            )}
                                        </td>
                                        <td className="px-6 py-4 font-mono text-xs">
                                            {editingTariffId === t.id ? (
                                                <input
                                                    type="text"
                                                    value={tariffForm.rujukan}
                                                    onChange={(e) => setTariffForm({...tariffForm, rujukan: e.target.value})}
                                                    className="p-1.5 border border-slate-300 rounded text-xs w-full font-mono"
                                                    placeholder="Rujukan lab"
                                                />
                                            ) : (
                                                t.rujukan || "-"
                                            )}
                                        </td>
                                        <td className="px-6 py-4 font-mono text-xs">
                                            {editingTariffId === t.id ? (
                                                <input
                                                    type="text"
                                                    value={tariffForm.satuan}
                                                    onChange={(e) => setTariffForm({...tariffForm, satuan: e.target.value})}
                                                    className="p-1.5 border border-slate-300 rounded text-xs w-full font-mono"
                                                    placeholder="g/dL, mg/dL..."
                                                />
                                            ) : (
                                                t.satuan || "-"
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-xs text-slate-500">
                                            {editingTariffId === t.id ? (
                                                <input
                                                    type="text"
                                                    value={tariffForm.deskripsi}
                                                    onChange={(e) => setTariffForm({...tariffForm, deskripsi: e.target.value})}
                                                    className="p-1.5 border border-slate-300 rounded text-xs w-full"
                                                />
                                            ) : (
                                                t.deskripsi || "-"
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            {editingTariffId === t.id ? (
                                                <div className="flex justify-center gap-1.5">
                                                    <button
                                                        onClick={() => handleSaveTariff(t.id)}
                                                        className="bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1.5 rounded text-xs font-semibold shadow-sm"
                                                    >
                                                        Simpan
                                                    </button>
                                                    <button
                                                        onClick={() => setEditingTariffId(null)}
                                                        className="border border-slate-300 hover:bg-slate-100 text-slate-600 px-2.5 py-1.5 rounded text-xs font-semibold"
                                                    >
                                                        Batal
                                                    </button>
                                                </div>
                                            ) : (
                                                <button
                                                    onClick={() => startEditTariff(t)}
                                                    className="text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 px-3 py-1.5 border border-indigo-200 rounded text-xs font-semibold transition-all inline-block"
                                                >
                                                    Edit Tarif
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* TAB: MEDICAL RECORD MAPPING */}
            {activeTab === "rm" && (
                <form onSubmit={handleSaveRmSettings} className="bg-white border border-slate-200 rounded-xl p-6 space-y-6 shadow-sm">
                    <div className="border-b pb-3">
                        <h3 className="text-lg font-bold text-slate-800">Prefix & Nomor Rekam Medis Pasien</h3>
                        <p className="text-xs text-slate-500">Konfigurasi generator otomatis nomor Rekam Medis (RM) untuk pendaftaran pasien baru faskes.</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-1">
                            <label className="text-sm font-semibold text-slate-700">Prefix Rekam Medis</label>
                            <input
                                type="text"
                                required
                                value={rmForm.rm_prefix}
                                onChange={(e) => setRmForm({...rmForm, rm_prefix: e.target.value})}
                                className="w-full p-2.5 border border-slate-300 rounded-lg text-sm bg-slate-50 focus:bg-white transition-colors font-mono font-bold"
                            />
                            <p className="text-[10px] text-slate-400">Biasanya berupa huruf pemisah (cth. &ldquo;RM-&rdquo; atau &ldquo;REG-&rdquo;)</p>
                        </div>
                        <div className="space-y-1">
                            <label className="text-sm font-semibold text-slate-700">Nomor Mulai (Start Sequence Range)</label>
                            <input
                                type="text"
                                required
                                value={rmForm.rm_start_number}
                                onChange={(e) => setRmForm({...rmForm, rm_start_number: e.target.value})}
                                className="w-full p-2.5 border border-slate-300 rounded-lg text-sm bg-slate-50 focus:bg-white transition-colors font-mono"
                            />
                        </div>
                    </div>

                    <div className="flex justify-end pt-4 border-t">
                        <button
                            type="submit"
                            disabled={loading}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-6 py-2.5 rounded-lg text-sm flex items-center gap-2 transition-all shadow-sm disabled:bg-indigo-400"
                        >
                            <Save className="w-4 h-4" />
                            {loading ? "Menyimpan..." : "Simpan Prefix RM"}
                        </button>
                    </div>
                </form>
            )}

            {/* TAB: VEDIKA BPJS BRIDGING */}
            {activeTab === "vedika" && (
                <form onSubmit={handleSaveVedikaSettings} className="bg-white border border-slate-200 rounded-xl p-6 space-y-6 shadow-sm">
                    <div className="border-b pb-3 flex items-center gap-2">
                        <ShieldCheck className="w-6 h-6 text-emerald-600 animate-pulse" />
                        <div>
                            <h3 className="text-lg font-bold text-slate-800">Bridging VEDIKA BPJS Kesehatan</h3>
                            <p className="text-xs text-slate-500">Konfigurasi sinkronisasi API data klaim BPJS/SEP digital faskes ke portal Vedika (Verification Digital Klaim).</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-6">
                        <div className="space-y-1">
                            <label className="text-sm font-semibold text-slate-700">Bridging Endpoint Gateway URL</label>
                            <input
                                type="url"
                                required
                                value={vedikaForm.vedika_endpoint}
                                onChange={(e) => setVedikaForm({...vedikaForm, vedika_endpoint: e.target.value})}
                                className="w-full p-2.5 border border-slate-300 rounded-lg text-sm bg-slate-50 focus:bg-white transition-colors font-mono text-indigo-600"
                                placeholder="https://api.bpjs-kesehatan.go.id/vedika-service"
                            />
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-1">
                                <label className="text-sm font-semibold text-slate-700">Consumer Key / Username ID</label>
                                <input
                                    type="text"
                                    required
                                    value={vedikaForm.vedika_username}
                                    onChange={(e) => setVedikaForm({...vedikaForm, vedika_username: e.target.value})}
                                    className="w-full p-2.5 border border-slate-300 rounded-lg text-sm bg-slate-50 focus:bg-white transition-colors font-mono"
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-sm font-semibold text-slate-700">Secret Token / Sign Key</label>
                                <input
                                    type="password"
                                    required
                                    value={vedikaForm.vedika_secret}
                                    onChange={(e) => setVedikaForm({...vedikaForm, vedika_secret: e.target.value})}
                                    className="w-full p-2.5 border border-slate-300 rounded-lg text-sm bg-slate-50 focus:bg-white transition-colors font-mono"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="flex justify-end pt-4 border-t">
                        <button
                            type="submit"
                            disabled={loading}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-6 py-2.5 rounded-lg text-sm flex items-center gap-2 transition-all shadow-sm disabled:bg-indigo-400"
                        >
                            <Save className="w-4 h-4" />
                            {loading ? "Menyimpan..." : "Simpan Config VEDIKA"}
                        </button>
                    </div>
                </form>
            )}

            {/* TAB: AUDIT LOGS (TRACKER) */}
            {activeTab === "logs" && (
                <div className="space-y-6">
                    <div className="border-b pb-3">
                        <h3 className="text-lg font-bold text-slate-800">Tracker & Audit Trail Aktivitas Aplikasi</h3>
                        <p className="text-xs text-slate-500">Mencatat seluruh aktivitas petugas/admin secara real-time yang memodifikasi data SIMRS demi transparansi operasional.</p>
                    </div>

                    <div className="relative max-w-md">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                        <input
                            type="text"
                            placeholder="Filter berdasarkan user, aksi, atau detail..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm bg-white"
                        />
                    </div>

                    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl p-4">
                        <div className="flex items-center gap-2 text-indigo-400 font-mono text-xs mb-3 border-b border-slate-800 pb-2">
                            <Terminal className="w-4 h-4" />
                            <span>LOG CONSOLE: ~ tail -n 100 system.log</span>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-left text-xs font-mono text-slate-300">
                                <thead className="text-indigo-400 border-b border-slate-800">
                                    <tr>
                                        <th className="px-4 py-2">Timestamp</th>
                                        <th className="px-4 py-2">IP Address</th>
                                        <th className="px-4 py-2">User / Role</th>
                                        <th className="px-4 py-2">Action / Command</th>
                                        <th className="px-4 py-2">Details</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800/60">
                                    {initialLogs.filter(l => 
                                        l.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
                                        l.action.toLowerCase().includes(searchQuery.toLowerCase()) ||
                                        l.details.toLowerCase().includes(searchQuery.toLowerCase())
                                    ).map((l) => (
                                        <tr key={l.id} className="hover:bg-slate-800/40 transition-colors">
                                            <td className="px-4 py-3 text-slate-500">{new Date(l.createdAt).toLocaleString("id-ID")}</td>
                                            <td className="px-4 py-3 text-indigo-300/80">{l.ip_address || "127.0.0.1"}</td>
                                            <td className="px-4 py-3">
                                                <strong className="text-white">{l.username}</strong>
                                                <span className="text-[10px] text-slate-500 ml-1.5">[{l.role}]</span>
                                            </td>
                                            <td className="px-4 py-3 text-emerald-400 font-bold">{l.action}</td>
                                            <td className="px-4 py-3 text-slate-400 max-w-md truncate" title={l.details}>
                                                {l.details}
                                            </td>
                                        </tr>
                                    ))}

                                    {initialLogs.length === 0 && (
                                        <tr>
                                            <td colSpan={5} className="px-4 py-8 text-center text-slate-600">
                                                Belum ada log aktivitas terekam.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
