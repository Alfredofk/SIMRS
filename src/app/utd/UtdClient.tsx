"use client"

import React, { useState } from "react"
import { useRouter } from "next/navigation"
import { 
    Droplet, HeartPulse, Activity, Printer, Search, Plus, 
    X, CheckCircle2, AlertTriangle, ClipboardList, Database, 
    Calendar, User, ShieldAlert, BadgeCheck
} from "lucide-react"
import { createDonor, createPenyerahan, createBhpTransfusi } from "@/actions/utd"

interface Pasien {
    id: string
    no_rekam_medis: string
    nik: string
    nama: string
    golongan_darah?: string
    rhesus?: string
}

interface Obat {
    id: string
    kode_obat: string
    nama_obat: string
    stok: number
    jenis: string
}

interface DonorDarah {
    id: string
    no_donor: string
    nama_donor: string
    nik_donor: string
    no_telp: string | null
    golongan_darah: string
    rhesus: string
    tgl_donor: Date | string
    jumlah_kantong: number
    no_kantong: string
    tgl_kadaluarsa: Date | string
    tensi_darah: string
    berat_badan: number
    kadar_hb: number
    kesimpulan_fit: boolean
    catatan: string | null
    petugas_nama: string
}

interface PenyerahanDarah {
    id: string
    no_transaksi: string
    golongan_darah: string
    rhesus: string
    no_kantong: string
    jumlah_kantong: number
    crossmatch_hasil: string
    tgl_penyerahan: Date | string
    status: string
    dokter_pengirim: string
    catatan: string | null
    petugas_nama: string
    pasienPenerima: {
        id: string
        nama: string
        no_rekam_medis: string
        nik: string
    }
}

interface BhpTransfusi {
    id: string
    nama_bhp: string
    jumlah: number
    jenis_mutasi: string
    no_referensi: string | null
    tanggal: Date | string
    petugas_nama: string
    obat?: Obat | null
}

interface UtdClientProps {
    initialDonors: DonorDarah[]
    initialStok: DonorDarah[]
    initialPenyerahans: PenyerahanDarah[]
    initialBhps: BhpTransfusi[]
    pasiens: Pasien[]
    medisItems: Obat[]
}

export default function UtdClient({
    initialDonors,
    initialStok,
    initialPenyerahans,
    initialBhps,
    pasiens,
    medisItems
}: UtdClientProps) {
    const router = useRouter()
    const [activeTab, setActiveTab] = useState<"stok-donor" | "penyerahan" | "bhp">("stok-donor")

    // Donors & Stock state
    const [donors, setDonors] = useState<DonorDarah[]>(initialDonors)
    const [stok, setStok] = useState<DonorDarah[]>(initialStok)
    const [searchDonor, setSearchDonor] = useState("")
    const [showDonorModal, setShowDonorModal] = useState(false)
    const [activePrintDonor, setActivePrintDonor] = useState<DonorDarah | null>(null)

    // Form Donor State
    const [formDataDonor, setFormDataDonor] = useState({
        nama_donor: "",
        nik_donor: "",
        no_telp: "",
        id_pasien_donor: "",
        golongan_darah: "O",
        rhesus: "POSITIF",
        tgl_donor: new Date().toISOString().substring(0, 16),
        jumlah_kantong: 1,
        no_kantong: "",
        tensi_darah: "120/80",
        berat_badan: 65,
        kadar_hb: 14.2,
        kesimpulan_fit: true,
        catatan: ""
    })

    // Penyerahan State
    const [penyerahans, setPenyerahans] = useState<PenyerahanDarah[]>(initialPenyerahans)
    const [searchPenerima, setSearchPenerima] = useState("")
    const [showPenyerahanModal, setShowPenyerahanModal] = useState(false)
    const [activePrintPenyerahan, setActivePrintPenyerahan] = useState<PenyerahanDarah | null>(null)

    // Form Penyerahan State
    const [formDataPenyerahan, setFormDataPenyerahan] = useState({
        id_pasien_penerima: "",
        golongan_darah: "O",
        rhesus: "POSITIF",
        no_kantong: "",
        jumlah_kantong: 1,
        crossmatch_hasil: "COMPATIBLE",
        tgl_penyerahan: new Date().toISOString().substring(0, 16),
        dokter_pengirim: "",
        catatan: ""
    })

    // BHP State
    const [bhps, setBhps] = useState<BhpTransfusi[]>(initialBhps)
    const [showBhpModal, setShowBhpModal] = useState(false)
    const [formDataBhp, setFormDataBhp] = useState({
        nama_bhp: "",
        id_obat: "",
        jumlah: 1,
        jenis_mutasi: "PENGGUNAAN_DONOR",
        no_referensi: ""
    })

    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const [successMsg, setSuccessMsg] = useState<string | null>(null)
    const [loading, setLoading] = useState(false)

    // Statistics calculations
    const stats = {
        totalStok: stok.length,
        A: stok.filter(s => s.golongan_darah === "A").length,
        B: stok.filter(s => s.golongan_darah === "B").length,
        AB: stok.filter(s => s.golongan_darah === "AB").length,
        O: stok.filter(s => s.golongan_darah === "O").length,
        expiringSoon: stok.filter(s => {
            const exp = new Date(s.tgl_kadaluarsa).getTime()
            const diffDays = Math.ceil((exp - Date.now()) / (1000 * 60 * 60 * 24))
            return diffDays > 0 && diffDays <= 7
        }).length
    }

    // Filter donor list
    const filteredDonors = donors.filter(d => 
        d.nama_donor.toLowerCase().includes(searchDonor.toLowerCase()) ||
        d.nik_donor.includes(searchDonor) ||
        d.no_kantong.toLowerCase().includes(searchDonor.toLowerCase())
    )

    // Filter penyerahan list
    const filteredPenyerahans = penyerahans.filter(p => 
        p.pasienPenerima.nama.toLowerCase().includes(searchPenerima.toLowerCase()) ||
        p.no_transaksi.toLowerCase().includes(searchPenerima.toLowerCase()) ||
        p.no_kantong.toLowerCase().includes(searchPenerima.toLowerCase())
    )

    // Handle Donor Submit
    const handleDonorSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setErrorMsg(null)
        setSuccessMsg(null)
        setLoading(true)

        const res = await createDonor(formDataDonor)
        setLoading(false)

        if (res.success) {
            setSuccessMsg("Catatan donor darah berhasil disimpan!")
            setShowDonorModal(false)
            // Reset form
            setFormDataDonor({
                nama_donor: "",
                nik_donor: "",
                no_telp: "",
                id_pasien_donor: "",
                golongan_darah: "O",
                rhesus: "POSITIF",
                tgl_donor: new Date().toISOString().substring(0, 16),
                jumlah_kantong: 1,
                no_kantong: "",
                tensi_darah: "120/80",
                berat_badan: 65,
                kadar_hb: 14.2,
                kesimpulan_fit: true,
                catatan: ""
            })
            router.refresh()
            // We reload lists in real-world, here simulate refresh or update local state after refresh
            setTimeout(() => window.location.reload(), 1000)
        } else {
            setErrorMsg(res.error || "Gagal menyimpan data donor")
        }
    }

    // Handle Penyerahan Submit
    const handlePenyerahanSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setErrorMsg(null)
        setSuccessMsg(null)
        setLoading(true)

        const res = await createPenyerahan(formDataPenyerahan)
        setLoading(false)

        if (res.success) {
            setSuccessMsg("Proses penyerahan darah berhasil diselesaikan!")
            setShowPenyerahanModal(false)
            setFormDataPenyerahan({
                id_pasien_penerima: "",
                golongan_darah: "O",
                rhesus: "POSITIF",
                no_kantong: "",
                jumlah_kantong: 1,
                crossmatch_hasil: "COMPATIBLE",
                tgl_penyerahan: new Date().toISOString().substring(0, 16),
                dokter_pengirim: "",
                catatan: ""
            })
            router.refresh()
            setTimeout(() => window.location.reload(), 1000)
        } else {
            setErrorMsg(res.error || "Gagal memproses penyerahan")
        }
    }

    // Handle BHP Submit
    const handleBhpSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setErrorMsg(null)
        setSuccessMsg(null)
        setLoading(true)

        // If id_obat is selected, auto-fill name
        let selectedObatName = formDataBhp.nama_bhp
        if (formDataBhp.id_obat) {
            const matched = medisItems.find(m => m.id === formDataBhp.id_obat)
            if (matched) selectedObatName = matched.nama_obat
        }

        const res = await createBhpTransfusi({
            ...formDataBhp,
            nama_bhp: selectedObatName
        })
        setLoading(false)

        if (res.success) {
            setSuccessMsg("Pemakaian BHP berhasil dicatat!")
            setShowBhpModal(false)
            setFormDataBhp({
                nama_bhp: "",
                id_obat: "",
                jumlah: 1,
                jenis_mutasi: "PENGGUNAAN_DONOR",
                no_referensi: ""
            })
            router.refresh()
            setTimeout(() => window.location.reload(), 1000)
        } else {
            setErrorMsg(res.error || "Gagal mencatat pemakaian BHP")
        }
    }

    return (
        <div className="flex-1 p-6 bg-slate-950 text-slate-100 min-h-screen">
            {/* Standard Dashboard Print Layout CSS */}
            <style jsx global>{`
                @media print {
                    body * {
                        visibility: hidden;
                    }
                    .print-section, .print-section * {
                        visibility: visible;
                    }
                    .print-section {
                        position: absolute;
                        left: 0;
                        top: 0;
                        width: 100%;
                        background: white !important;
                        color: black !important;
                    }
                    aside, header, nav, button, .no-print {
                        display: none !important;
                    }
                }
            `}</style>

            {/* HEADER */}
            <div className="flex justify-between items-center mb-6 no-print">
                <div>
                    <h1 className="text-3xl font-extrabold tracking-tight text-white flex items-center gap-3">
                        <HeartPulse className="w-9 h-9 text-rose-500 animate-pulse" />
                        Unit Transfusi Darah (UTD)
                    </h1>
                    <p className="text-slate-400 text-sm mt-1">
                        Sistem manajemen donor, stok kantong darah terintegrasi, dan disposisi BHP.
                    </p>
                </div>
            </div>

            {/* NOTIFICATIONS */}
            {successMsg && (
                <div className="mb-6 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center gap-3 no-print">
                    <CheckCircle2 className="w-5 h-5" />
                    <span>{successMsg}</span>
                </div>
            )}
            {errorMsg && (
                <div className="mb-6 p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center gap-3 no-print">
                    <ShieldAlert className="w-5 h-5" />
                    <span>{errorMsg}</span>
                </div>
            )}

            {/* STATS OVERVIEW */}
            <div className="grid grid-cols-2 md:grid-cols-6 gap-4 mb-6 no-print">
                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-col justify-between">
                    <span className="text-slate-400 text-xs font-semibold uppercase">Total Stok</span>
                    <div className="flex items-end justify-between mt-2">
                        <span className="text-3xl font-bold text-white">{stats.totalStok}</span>
                        <Droplet className="w-6 h-6 text-rose-500 fill-rose-500" />
                    </div>
                </div>
                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-col justify-between">
                    <span className="text-slate-400 text-xs font-semibold uppercase">Golongan A</span>
                    <div className="flex items-end justify-between mt-2">
                        <span className="text-3xl font-bold text-white">{stats.A}</span>
                        <span className="text-sm font-bold text-red-400 bg-red-500/10 px-2 py-0.5 rounded">Kantong</span>
                    </div>
                </div>
                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-col justify-between">
                    <span className="text-slate-400 text-xs font-semibold uppercase">Golongan B</span>
                    <div className="flex items-end justify-between mt-2">
                        <span className="text-3xl font-bold text-white">{stats.B}</span>
                        <span className="text-sm font-bold text-red-400 bg-red-500/10 px-2 py-0.5 rounded">Kantong</span>
                    </div>
                </div>
                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-col justify-between">
                    <span className="text-slate-400 text-xs font-semibold uppercase">Golongan AB</span>
                    <div className="flex items-end justify-between mt-2">
                        <span className="text-3xl font-bold text-white">{stats.AB}</span>
                        <span className="text-sm font-bold text-red-400 bg-red-500/10 px-2 py-0.5 rounded">Kantong</span>
                    </div>
                </div>
                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-col justify-between">
                    <span className="text-slate-400 text-xs font-semibold uppercase">Golongan O</span>
                    <div className="flex items-end justify-between mt-2">
                        <span className="text-3xl font-bold text-white">{stats.O}</span>
                        <span className="text-sm font-bold text-red-400 bg-red-500/10 px-2 py-0.5 rounded">Kantong</span>
                    </div>
                </div>
                <div className={`p-4 rounded-xl border flex flex-col justify-between ${stats.expiringSoon > 0 ? 'bg-amber-500/10 border-amber-500/30' : 'bg-slate-900 border-slate-800'}`}>
                    <span className="text-slate-400 text-xs font-semibold uppercase">Hampir Expired</span>
                    <div className="flex items-end justify-between mt-2">
                        <span className={`text-3xl font-bold ${stats.expiringSoon > 0 ? 'text-amber-400' : 'text-white'}`}>{stats.expiringSoon}</span>
                        <AlertTriangle className={`w-6 h-6 ${stats.expiringSoon > 0 ? 'text-amber-400' : 'text-slate-600'}`} />
                    </div>
                </div>
            </div>

            {/* NAVIGATION TABS */}
            <div className="flex border-b border-slate-800 mb-6 no-print">
                <button
                    onClick={() => setActiveTab("stok-donor")}
                    className={`px-5 py-3 font-semibold text-sm transition-all border-b-2 flex items-center gap-2 ${activeTab === "stok-donor" ? 'border-rose-500 text-rose-400' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
                >
                    <Droplet className="w-4 h-4" />
                    Stok & Donor Darah
                </button>
                <button
                    onClick={() => setActiveTab("penyerahan")}
                    className={`px-5 py-3 font-semibold text-sm transition-all border-b-2 flex items-center gap-2 ${activeTab === "penyerahan" ? 'border-rose-500 text-rose-400' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
                >
                    <Activity className="w-4 h-4" />
                    Penyerahan Darah (Transfusi)
                </button>
                <button
                    onClick={() => setActiveTab("bhp")}
                    className={`px-5 py-3 font-semibold text-sm transition-all border-b-2 flex items-center gap-2 ${activeTab === "bhp" ? 'border-rose-500 text-rose-400' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
                >
                    <Database className="w-4 h-4" />
                    BHP Transfusi
                </button>
            </div>

            {/* TAB CONTENT: STOK & DONOR */}
            {activeTab === "stok-donor" && (
                <div className="space-y-6 no-print">
                    {/* AVAILABLE STOCK STORAGE */}
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
                        <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                            <Database className="w-5 h-5 text-rose-500" />
                            Penyimpanan Stok Kantong Darah Aktif
                        </h2>
                        
                        {stok.length === 0 ? (
                            <div className="p-8 text-center text-slate-500 bg-slate-950 rounded-xl border border-slate-800">
                                <ShieldAlert className="w-12 h-12 mx-auto mb-2 text-slate-600" />
                                <p>Tidak ada stok kantong darah aktif yang tersedia.</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                                {stok.map(item => {
                                    const expDate = new Date(item.tgl_kadaluarsa)
                                    const diffDays = Math.ceil((expDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
                                    return (
                                        <div key={item.id} className="p-4 rounded-xl bg-slate-950 border border-slate-800 hover:border-rose-500/40 transition-all flex flex-col justify-between">
                                            <div className="flex justify-between items-start">
                                                <div className="w-10 h-10 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-500 font-extrabold text-lg">
                                                    {item.golongan_darah}
                                                </div>
                                                <span className="text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded font-bold uppercase">
                                                    RH {item.rhesus === "POSITIF" ? "+" : "-"}
                                                </span>
                                            </div>
                                            <div className="mt-4">
                                                <p className="text-xs text-slate-500">No. Kantong</p>
                                                <p className="text-sm font-mono font-bold text-slate-200">{item.no_kantong}</p>
                                            </div>
                                            <div className="mt-2 pt-2 border-t border-slate-900 flex justify-between items-center">
                                                <span className="text-[10px] text-slate-400">Exp: {new Date(item.tgl_kadaluarsa).toLocaleDateString("id-ID")}</span>
                                                <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${diffDays <= 7 ? 'bg-amber-500/10 text-amber-400' : 'bg-slate-900 text-slate-400'}`}>
                                                    {diffDays} hari
                                                </span>
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </div>

                    {/* DONORS RECORDS */}
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                            <h2 className="text-xl font-bold text-white flex items-center gap-2">
                                <User className="w-5 h-5 text-rose-500" />
                                Catatan Registrasi Donor Darah
                            </h2>
                            <div className="flex items-center gap-3 w-full md:w-auto">
                                <div className="relative flex-1 md:w-64">
                                    <Search className="absolute left-3 top-3 w-4 h-4 text-slate-500" />
                                    <input
                                        type="text"
                                        placeholder="Cari donor (Nama, NIK, Kantong)..."
                                        value={searchDonor}
                                        onChange={(e) => setSearchDonor(e.target.value)}
                                        className="w-full pl-9 pr-4 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 text-sm focus:outline-none focus:border-rose-500"
                                    />
                                </div>
                                <button
                                    onClick={() => setShowDonorModal(true)}
                                    className="flex items-center gap-2 bg-rose-600 hover:bg-rose-500 px-4 py-2 rounded-xl text-white font-semibold text-sm transition-all"
                                >
                                    <Plus className="w-4 h-4" />
                                    Daftar Donor
                                </button>
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-slate-800 text-slate-400 text-xs font-semibold uppercase">
                                        <th className="py-3 px-4">No. Donor</th>
                                        <th className="py-3 px-4">Nama Donor / NIK</th>
                                        <th className="py-3 px-4">Gol. Darah</th>
                                        <th className="py-3 px-4">No. Kantong</th>
                                        <th className="py-3 px-4">Skrining Hb / Tensi</th>
                                        <th className="py-3 px-4">Status</th>
                                        <th className="py-3 px-4">Tgl Donor</th>
                                        <th className="py-3 px-4 text-right">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800/40 text-sm text-slate-300">
                                    {filteredDonors.length === 0 ? (
                                        <tr>
                                            <td colSpan={8} className="py-8 text-center text-slate-500">
                                                Tidak ada catatan donor ditemukan.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredDonors.map(d => (
                                            <tr key={d.id} className="hover:bg-slate-950/40 transition-colors">
                                                <td className="py-3.5 px-4 font-semibold text-white">{d.no_donor}</td>
                                                <td className="py-3.5 px-4">
                                                    <p className="font-semibold text-slate-200">{d.nama_donor}</p>
                                                    <p className="text-xs text-slate-500">NIK: {d.nik_donor}</p>
                                                </td>
                                                <td className="py-3.5 px-4">
                                                    <span className="font-extrabold text-rose-500 bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/20 text-xs">
                                                        {d.golongan_darah} (Rh {d.rhesus === "POSITIF" ? "+" : "-"})
                                                    </span>
                                                </td>
                                                <td className="py-3.5 px-4 font-mono text-slate-200">{d.no_kantong}</td>
                                                <td className="py-3.5 px-4">
                                                    <p className="text-slate-300">HB: {d.kadar_hb} g/dL</p>
                                                    <p className="text-xs text-slate-500">TD: {d.tensi_darah} mmHg</p>
                                                </td>
                                                <td className="py-3.5 px-4">
                                                    {d.kesimpulan_fit ? (
                                                        <span className="inline-flex items-center gap-1 text-xs bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-2.5 py-0.5 rounded-full font-semibold">
                                                            <BadgeCheck className="w-3.5 h-3.5" /> Fit
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1 text-xs bg-rose-500/10 border border-rose-500/20 text-rose-400 px-2.5 py-0.5 rounded-full font-semibold">
                                                            <ShieldAlert className="w-3.5 h-3.5" /> Unfit
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="py-3.5 px-4 text-xs text-slate-400">
                                                    {new Date(d.tgl_donor).toLocaleDateString("id-ID")}
                                                </td>
                                                <td className="py-3.5 px-4 text-right">
                                                    <button
                                                        onClick={() => setActivePrintDonor(d)}
                                                        className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors"
                                                        title="Cetak Kartu Donor"
                                                    >
                                                        <Printer className="w-4 h-4" />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB CONTENT: PENYERAHAN */}
            {activeTab === "penyerahan" && (
                <div className="space-y-6 no-print">
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                            <h2 className="text-xl font-bold text-white flex items-center gap-2">
                                <ClipboardList className="w-5 h-5 text-rose-500" />
                                Log Transfusi & Penyerahan Darah
                            </h2>
                            <div className="flex items-center gap-3 w-full md:w-auto">
                                <div className="relative flex-1 md:w-64">
                                    <Search className="absolute left-3 top-3 w-4 h-4 text-slate-500" />
                                    <input
                                        type="text"
                                        placeholder="Cari transaksi (Pasien, No, Kantong)..."
                                        value={searchPenerima}
                                        onChange={(e) => setSearchPenerima(e.target.value)}
                                        className="w-full pl-9 pr-4 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 text-sm focus:outline-none focus:border-rose-500"
                                    />
                                </div>
                                <button
                                    onClick={() => setShowPenyerahanModal(true)}
                                    className="flex items-center gap-2 bg-rose-600 hover:bg-rose-500 px-4 py-2 rounded-xl text-white font-semibold text-sm transition-all"
                                >
                                    <Plus className="w-4 h-4" />
                                    Serah Terima
                                </button>
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-slate-800 text-slate-400 text-xs font-semibold uppercase">
                                        <th className="py-3 px-4">No. Transaksi</th>
                                        <th className="py-3 px-4">Pasien Penerima</th>
                                        <th className="py-3 px-4">Gol. Darah</th>
                                        <th className="py-3 px-4">No. Kantong</th>
                                        <th className="py-3 px-4">Hasil Crossmatch</th>
                                        <th className="py-3 px-4">Dokter Pengirim</th>
                                        <th className="py-3 px-4">Tgl Transfusi</th>
                                        <th className="py-3 px-4 text-right">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800/40 text-sm text-slate-300">
                                    {filteredPenyerahans.length === 0 ? (
                                        <tr>
                                            <td colSpan={8} className="py-8 text-center text-slate-500">
                                                Tidak ada catatan penyerahan ditemukan.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredPenyerahans.map(p => (
                                            <tr key={p.id} className="hover:bg-slate-950/40 transition-colors">
                                                <td className="py-3.5 px-4 font-semibold text-white">{p.no_transaksi}</td>
                                                <td className="py-3.5 px-4">
                                                    <p className="font-semibold text-slate-200">{p.pasienPenerima.nama}</p>
                                                    <p className="text-xs text-slate-500">RM: {p.pasienPenerima.no_rekam_medis}</p>
                                                </td>
                                                <td className="py-3.5 px-4">
                                                    <span className="font-extrabold text-rose-500 bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/20 text-xs">
                                                        {p.golongan_darah} (Rh {p.rhesus === "POSITIF" ? "+" : "-"})
                                                    </span>
                                                </td>
                                                <td className="py-3.5 px-4 font-mono text-slate-200">{p.no_kantong}</td>
                                                <td className="py-3.5 px-4">
                                                    <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-semibold ${p.crossmatch_hasil === "COMPATIBLE" ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'}`}>
                                                        {p.crossmatch_hasil}
                                                    </span>
                                                </td>
                                                <td className="py-3.5 px-4">{p.dokter_pengirim}</td>
                                                <td className="py-3.5 px-4 text-xs text-slate-400">
                                                    {new Date(p.tgl_penyerahan).toLocaleDateString("id-ID")}
                                                </td>
                                                <td className="py-3.5 px-4 text-right">
                                                    <button
                                                        onClick={() => setActivePrintPenyerahan(p)}
                                                        className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors"
                                                        title="Cetak Berita Acara"
                                                    >
                                                        <Printer className="w-4 h-4" />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB CONTENT: BHP */}
            {activeTab === "bhp" && (
                <div className="space-y-6 no-print">
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-xl font-bold text-white flex items-center gap-2">
                                <Database className="w-5 h-5 text-rose-500" />
                                Pemakaian BHP Transfusi UTD
                            </h2>
                            <button
                                onClick={() => setShowBhpModal(true)}
                                className="flex items-center gap-2 bg-rose-600 hover:bg-rose-500 px-4 py-2 rounded-xl text-white font-semibold text-sm transition-all"
                            >
                                <Plus className="w-4 h-4" />
                                Catat BHP
                            </button>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-slate-800 text-slate-400 text-xs font-semibold uppercase">
                                        <th className="py-3 px-4">Tanggal</th>
                                        <th className="py-3 px-4">Nama Item BHP</th>
                                        <th className="py-3 px-4">Kuantitas</th>
                                        <th className="py-3 px-4">Jenis Mutasi</th>
                                        <th className="py-3 px-4">No. Referensi</th>
                                        <th className="py-3 px-4">Petugas</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800/40 text-sm text-slate-300">
                                    {bhps.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="py-8 text-center text-slate-500">
                                                Tidak ada pemakaian BHP dicatat.
                                            </td>
                                        </tr>
                                    ) : (
                                        bhps.map(b => (
                                            <tr key={b.id} className="hover:bg-slate-950/40 transition-colors">
                                                <td className="py-3 px-4 text-xs text-slate-400">
                                                    {new Date(b.tanggal).toLocaleString("id-ID")}
                                                </td>
                                                <td className="py-3 px-4">
                                                    <p className="font-semibold text-slate-200">{b.nama_bhp}</p>
                                                    {b.obat && <p className="text-[10px] text-slate-500">Kode: {b.obat.kode_obat}</p>}
                                                </td>
                                                <td className="py-3 px-4 font-bold text-rose-400">{b.jumlah} Pcs</td>
                                                <td className="py-3 px-4 text-xs">{b.jenis_mutasi}</td>
                                                <td className="py-3 px-4 font-mono text-xs">{b.no_referensi || "-"}</td>
                                                <td className="py-3 px-4 text-xs text-slate-400">{b.petugas_nama}</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL: DAFTAR DONOR */}
            {showDonorModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 no-print">
                    <div className="bg-slate-900 border border-slate-800 w-full max-w-2xl rounded-2xl p-6 shadow-2xl overflow-y-auto max-h-[90vh]">
                        <div className="flex justify-between items-center pb-4 border-b border-slate-800 mb-4">
                            <h3 className="text-lg font-bold text-white flex items-center gap-2">
                                <Plus className="w-5 h-5 text-rose-500" />
                                Pendaftaran Donor Darah Baru
                            </h3>
                            <button onClick={() => setShowDonorModal(false)} className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleDonorSubmit} className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-400 mb-1">Cari Pasien (Opsional)</label>
                                    <select
                                        value={formDataDonor.id_pasien_donor}
                                        onChange={(e) => {
                                            const val = e.target.value
                                            const matched = pasiens.find(p => p.id === val)
                                            setFormDataDonor(prev => ({
                                                ...prev,
                                                id_pasien_donor: val,
                                                nama_donor: matched ? matched.nama : prev.nama_donor,
                                                nik_donor: matched ? matched.nik : prev.nik_donor,
                                                golongan_darah: (matched?.golongan_darah || prev.golongan_darah).toUpperCase()
                                            }))
                                        }}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-rose-500"
                                    >
                                        <option value="">-- Bukan Pasien Terdaftar --</option>
                                        {pasiens.map(p => (
                                            <option key={p.id} value={p.id}>{p.nama} ({p.no_rekam_medis})</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-400 mb-1">Nama Lengkap Donor *</label>
                                    <input
                                        type="text"
                                        required
                                        value={formDataDonor.nama_donor}
                                        onChange={(e) => setFormDataDonor(prev => ({ ...prev, nama_donor: e.target.value }))}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-rose-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-400 mb-1">NIK (KTP) Donor *</label>
                                    <input
                                        type="text"
                                        required
                                        value={formDataDonor.nik_donor}
                                        onChange={(e) => setFormDataDonor(prev => ({ ...prev, nik_donor: e.target.value }))}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-rose-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-400 mb-1">No. Telp</label>
                                    <input
                                        type="text"
                                        value={formDataDonor.no_telp}
                                        onChange={(e) => setFormDataDonor(prev => ({ ...prev, no_telp: e.target.value }))}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-rose-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-400 mb-1">Golongan Darah *</label>
                                    <select
                                        value={formDataDonor.golongan_darah}
                                        onChange={(e) => setFormDataDonor(prev => ({ ...prev, golongan_darah: e.target.value }))}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-rose-500"
                                    >
                                        <option value="O">O</option>
                                        <option value="A">A</option>
                                        <option value="B">B</option>
                                        <option value="AB">AB</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-400 mb-1">Rhesus *</label>
                                    <select
                                        value={formDataDonor.rhesus}
                                        onChange={(e) => setFormDataDonor(prev => ({ ...prev, rhesus: e.target.value }))}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-rose-500"
                                    >
                                        <option value="POSITIF">POSITIF (+)</option>
                                        <option value="NEGATIF">NEGATIF (-)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-400 mb-1">Nomor Kantong Darah *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. BAG-O-005"
                                        value={formDataDonor.no_kantong}
                                        onChange={(e) => setFormDataDonor(prev => ({ ...prev, no_kantong: e.target.value }))}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-rose-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-400 mb-1">Tanggal Donor *</label>
                                    <input
                                        type="datetime-local"
                                        required
                                        value={formDataDonor.tgl_donor}
                                        onChange={(e) => setFormDataDonor(prev => ({ ...prev, tgl_donor: e.target.value }))}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-rose-500"
                                    />
                                </div>
                            </div>

                            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/80 space-y-3">
                                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                                    <Activity className="w-4 h-4 text-rose-500" />
                                    Skrining Pra-Donor
                                </h4>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div>
                                        <label className="block text-xs text-slate-400 mb-1">Tensi Darah (mmHg)</label>
                                        <input
                                            type="text"
                                            value={formDataDonor.tensi_darah}
                                            onChange={(e) => setFormDataDonor(prev => ({ ...prev, tensi_darah: e.target.value }))}
                                            className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-sm text-slate-200 focus:outline-none focus:border-rose-500"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs text-slate-400 mb-1">Berat Badan (Kg)</label>
                                        <input
                                            type="number"
                                            value={formDataDonor.berat_badan}
                                            onChange={(e) => setFormDataDonor(prev => ({ ...prev, berat_badan: Number(e.target.value) }))}
                                            className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-sm text-slate-200 focus:outline-none focus:border-rose-500"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs text-slate-400 mb-1">Kadar HB (g/dL)</label>
                                        <input
                                            type="number"
                                            step="0.1"
                                            value={formDataDonor.kadar_hb}
                                            onChange={(e) => setFormDataDonor(prev => ({ ...prev, kadar_hb: Number(e.target.value) }))}
                                            className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-sm text-slate-200 focus:outline-none focus:border-rose-500"
                                        />
                                    </div>
                                </div>
                                <div className="flex items-center gap-3 pt-2">
                                    <input
                                        type="checkbox"
                                        id="kesimpulan_fit"
                                        checked={formDataDonor.kesimpulan_fit}
                                        onChange={(e) => setFormDataDonor(prev => ({ ...prev, kesimpulan_fit: e.target.checked }))}
                                        className="rounded border-slate-800 text-rose-600 focus:ring-rose-500 bg-slate-900 w-4 h-4"
                                    />
                                    <label htmlFor="kesimpulan_fit" className="text-sm font-semibold text-slate-300">
                                        Donor Lolos Pemeriksaan & Fit untuk Donor
                                    </label>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-400 mb-1">Catatan Tambahan</label>
                                <textarea
                                    value={formDataDonor.catatan}
                                    onChange={(e) => setFormDataDonor(prev => ({ ...prev, catatan: e.target.value }))}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-rose-500 h-16"
                                />
                            </div>

                            <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
                                <button
                                    type="button"
                                    onClick={() => setShowDonorModal(false)}
                                    className="px-4 py-2 border border-slate-800 rounded-xl text-slate-300 hover:bg-slate-800 text-sm font-semibold"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="px-5 py-2 bg-rose-600 hover:bg-rose-500 disabled:bg-rose-800 rounded-xl text-white text-sm font-semibold transition-all"
                                >
                                    {loading ? "Menyimpan..." : "Simpan Data Donor"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL: PENYERAHAN DARAH */}
            {showPenyerahanModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 no-print">
                    <div className="bg-slate-900 border border-slate-800 w-full max-w-2xl rounded-2xl p-6 shadow-2xl overflow-y-auto max-h-[90vh]">
                        <div className="flex justify-between items-center pb-4 border-b border-slate-800 mb-4">
                            <h3 className="text-lg font-bold text-white flex items-center gap-2">
                                <Plus className="w-5 h-5 text-rose-500" />
                                Penyerahan Darah / Transfusi Pasien
                            </h3>
                            <button onClick={() => setShowPenyerahanModal(false)} className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handlePenyerahanSubmit} className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-400 mb-1">Pilih Pasien Penerima *</label>
                                    <select
                                        required
                                        value={formDataPenyerahan.id_pasien_penerima}
                                        onChange={(e) => setFormDataPenyerahan(prev => ({ ...prev, id_pasien_penerima: e.target.value }))}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-rose-500"
                                    >
                                        <option value="">-- Pilih Pasien Penerima --</option>
                                        {pasiens.map(p => (
                                            <option key={p.id} value={p.id}>{p.nama} ({p.no_rekam_medis})</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-400 mb-1">Dokter Pengirim (DPJP) *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. dr. Budi Santoso"
                                        value={formDataPenyerahan.dokter_pengirim}
                                        onChange={(e) => setFormDataPenyerahan(prev => ({ ...prev, dokter_pengirim: e.target.value }))}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-rose-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-400 mb-1">Golongan Darah *</label>
                                    <select
                                        value={formDataPenyerahan.golongan_darah}
                                        onChange={(e) => setFormDataPenyerahan(prev => ({ ...prev, golongan_darah: e.target.value }))}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-rose-500"
                                    >
                                        <option value="O">O</option>
                                        <option value="A">A</option>
                                        <option value="B">B</option>
                                        <option value="AB">AB</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-400 mb-1">Rhesus *</label>
                                    <select
                                        value={formDataPenyerahan.rhesus}
                                        onChange={(e) => setFormDataPenyerahan(prev => ({ ...prev, rhesus: e.target.value }))}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-rose-500"
                                    >
                                        <option value="POSITIF">POSITIF (+)</option>
                                        <option value="NEGATIF">NEGATIF (-)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-400 mb-1">Nomor Kantong Tersedia *</label>
                                    <select
                                        required
                                        value={formDataPenyerahan.no_kantong}
                                        onChange={(e) => setFormDataPenyerahan(prev => ({ ...prev, no_kantong: e.target.value }))}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-rose-500"
                                    >
                                        <option value="">-- Pilih Kantong Darah --</option>
                                        {stok
                                            .filter(s => s.golongan_darah === formDataPenyerahan.golongan_darah && s.rhesus === formDataPenyerahan.rhesus)
                                            .map(s => (
                                                <option key={s.id} value={s.no_kantong}>{s.no_kantong} (Exp: {new Date(s.tgl_kadaluarsa).toLocaleDateString("id-ID")})</option>
                                            ))
                                        }
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-400 mb-1">Hasil Crossmatch *</label>
                                    <select
                                        value={formDataPenyerahan.crossmatch_hasil}
                                        onChange={(e) => setFormDataPenyerahan(prev => ({ ...prev, crossmatch_hasil: e.target.value }))}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-rose-500"
                                    >
                                        <option value="COMPATIBLE">COMPATIBLE (Sesuai)</option>
                                        <option value="INCOMPATIBLE">INCOMPATIBLE (Tidak Sesuai)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-400 mb-1">Jumlah Kantong</label>
                                    <input
                                        type="number"
                                        disabled
                                        value={formDataPenyerahan.jumlah_kantong}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-500 focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-400 mb-1">Tanggal Penyerahan *</label>
                                    <input
                                        type="datetime-local"
                                        required
                                        value={formDataPenyerahan.tgl_penyerahan}
                                        onChange={(e) => setFormDataPenyerahan(prev => ({ ...prev, tgl_penyerahan: e.target.value }))}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-rose-500"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-400 mb-1">Catatan</label>
                                <textarea
                                    value={formDataPenyerahan.catatan}
                                    onChange={(e) => setFormDataPenyerahan(prev => ({ ...prev, catatan: e.target.value }))}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-rose-500 h-16"
                                />
                            </div>

                            <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
                                <button
                                    type="button"
                                    onClick={() => setShowPenyerahanModal(false)}
                                    className="px-4 py-2 border border-slate-800 rounded-xl text-slate-300 hover:bg-slate-800 text-sm font-semibold"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="px-5 py-2 bg-rose-600 hover:bg-rose-500 disabled:bg-rose-800 rounded-xl text-white text-sm font-semibold transition-all"
                                >
                                    {loading ? "Menyimpan..." : "Selesaikan Transfusi"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL: CATAT BHP */}
            {showBhpModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 no-print">
                    <div className="bg-slate-900 border border-slate-800 w-full max-w-md rounded-2xl p-6 shadow-2xl">
                        <div className="flex justify-between items-center pb-4 border-b border-slate-800 mb-4">
                            <h3 className="text-lg font-bold text-white flex items-center gap-2">
                                <Plus className="w-5 h-5 text-rose-500" />
                                Catat Pemakaian BHP Transfusi
                            </h3>
                            <button onClick={() => setShowBhpModal(false)} className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleBhpSubmit} className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-400 mb-1">Pilih dari Inventori Medis (BHP) *</label>
                                <select
                                    value={formDataBhp.id_obat}
                                    onChange={(e) => setFormDataBhp(prev => ({ ...prev, id_obat: e.target.value }))}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-rose-500"
                                >
                                    <option value="">-- Entry Manual (Bukan Stok Master) --</option>
                                    {medisItems
                                        .filter(m => m.jenis === "BHP" || m.jenis === "ALKES")
                                        .map(m => (
                                            <option key={m.id} value={m.id}>{m.nama_obat} (Stok: {m.stok})</option>
                                        ))
                                    }
                                </select>
                            </div>

                            {!formDataBhp.id_obat && (
                                <div>
                                    <label className="block text-xs font-semibold text-slate-400 mb-1">Nama Item BHP Manual *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Jarum Blood Bag"
                                        value={formDataBhp.nama_bhp}
                                        onChange={(e) => setFormDataBhp(prev => ({ ...prev, nama_bhp: e.target.value }))}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-rose-500"
                                    />
                                </div>
                            )}

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-400 mb-1">Jumlah Pemakaian *</label>
                                    <input
                                        type="number"
                                        required
                                        min="1"
                                        value={formDataBhp.jumlah}
                                        onChange={(e) => setFormDataBhp(prev => ({ ...prev, jumlah: Number(e.target.value) }))}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-rose-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-400 mb-1">Jenis Mutasi *</label>
                                    <select
                                        value={formDataBhp.jenis_mutasi}
                                        onChange={(e) => setFormDataBhp(prev => ({ ...prev, jenis_mutasi: e.target.value }))}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-rose-500"
                                    >
                                        <option value="PENGGUNAAN_DONOR">DONOR</option>
                                        <option value="PENGGUNAAN_PENYERAHAN">TRANSFUSI</option>
                                        <option value="PENYESUAIAN">PENYESUAIAN</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-400 mb-1">No. Referensi (Donor / Transaksi)</label>
                                <input
                                    type="text"
                                    placeholder="e.g. DONOR-2026-0001"
                                    value={formDataBhp.no_referensi}
                                    onChange={(e) => setFormDataBhp(prev => ({ ...prev, no_referensi: e.target.value }))}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-rose-500"
                                />
                            </div>

                            <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
                                <button
                                    type="button"
                                    onClick={() => setShowBhpModal(false)}
                                    className="px-4 py-2 border border-slate-800 rounded-xl text-slate-300 hover:bg-slate-800 text-sm font-semibold"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="px-5 py-2 bg-rose-600 hover:bg-rose-500 disabled:bg-rose-800 rounded-xl text-white text-sm font-semibold transition-all"
                                >
                                    {loading ? "Menyimpan..." : "Simpan BHP"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* PRINT DRAFT: KARTU DONOR DARAH */}
            {activePrintDonor && (
                <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50 no-print">
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 w-full max-w-lg">
                        <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-800">
                            <span className="text-white font-bold">Cetak Kartu Donor Darah</span>
                            <button onClick={() => setActivePrintDonor(null)} className="p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Printable Area */}
                        <div className="print-section p-6 border-2 border-dashed border-red-500 rounded-xl bg-white text-black max-w-sm mx-auto">
                            <div className="text-center border-b-2 border-red-600 pb-3 mb-4">
                                <h3 className="text-lg font-bold text-red-600 tracking-wider">UNIT TRANSFUSI DARAH</h3>
                                <p className="text-[10px] font-semibold text-slate-600">RUMAH SAKIT SIMRS V1 BANDUNG</p>
                                <p className="text-[8px] text-slate-500">Jl. Merdeka No. 100, Bandung | Telp (022) 123456</p>
                            </div>
                            <div className="space-y-2 text-xs">
                                <div className="flex justify-between">
                                    <span className="text-slate-500">No. Donor:</span>
                                    <span className="font-bold text-slate-900">{activePrintDonor.no_donor}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Nama Donor:</span>
                                    <span className="font-bold text-slate-900 uppercase">{activePrintDonor.nama_donor}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500">NIK:</span>
                                    <span className="font-mono text-slate-900">{activePrintDonor.nik_donor}</span>
                                </div>
                                <div className="flex justify-between items-center py-2 border-y border-slate-100 my-2">
                                    <span className="text-slate-500">GOLONGAN DARAH:</span>
                                    <span className="font-extrabold text-lg text-red-600 bg-red-100 px-3 py-1 rounded">
                                        {activePrintDonor.golongan_darah} (Rh {activePrintDonor.rhesus === "POSITIF" ? "+" : "-"})
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500">No. Kantong:</span>
                                    <span className="font-mono text-slate-900">{activePrintDonor.no_kantong}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Kadar Hb:</span>
                                    <span>{activePrintDonor.kadar_hb} g/dL</span>
                                </div>
                                <div className="flex justify-between text-[10px] pt-4 text-slate-500">
                                    <span>Tgl Donor: {new Date(activePrintDonor.tgl_donor).toLocaleDateString("id-ID")}</span>
                                    <span>Petugas: {activePrintDonor.petugas_nama}</span>
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-end gap-3 mt-6">
                            <button
                                onClick={() => setActivePrintDonor(null)}
                                className="px-4 py-2 border border-slate-800 rounded-xl text-slate-300 hover:bg-slate-800 text-sm font-semibold"
                            >
                                Tutup
                            </button>
                            <button
                                onClick={() => window.print()}
                                className="flex items-center gap-2 bg-red-600 hover:bg-red-500 px-5 py-2 rounded-xl text-white font-semibold text-sm transition-all"
                            >
                                <Printer className="w-4 h-4" />
                                Cetak Kartu
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* PRINT DRAFT: BERITA ACARA TRANSFUSI */}
            {activePrintPenyerahan && (
                <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50 no-print">
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 w-full max-w-2xl overflow-y-auto max-h-[90vh]">
                        <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-800">
                            <span className="text-white font-bold">Cetak Lembar Berita Acara Transfusi</span>
                            <button onClick={() => setActivePrintPenyerahan(null)} className="p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Printable Area */}
                        <div className="print-section p-8 bg-white text-black font-serif text-sm">
                            {/* Kop Surat */}
                            <div className="flex items-center gap-4 border-b-2 border-black pb-4 mb-6">
                                <div className="w-12 h-12 rounded-full border-2 border-red-600 flex items-center justify-center font-extrabold text-red-600 text-2xl">
                                    +
                                </div>
                                <div className="flex-1">
                                    <h2 className="text-xl font-extrabold tracking-wide text-slate-900">RUMAH SAKIT UMUM SIMRS V1</h2>
                                    <p className="text-xs text-slate-600 font-sans">KOMPLEK PELAYANAN UNIT TRANSFUSI DARAH (UTD)</p>
                                    <p className="text-[10px] text-slate-500 font-sans">Jl. Merdeka No. 100, Kota Bandung | Telp: (022) 123456 | Email: utd@simrs.id</p>
                                </div>
                            </div>

                            <div className="text-center mb-6">
                                <h3 className="text-base font-bold underline uppercase tracking-wider">BERITA ACARA TRANSFUSI & PENYERAHAN DARAH</h3>
                                <p className="text-xs font-mono text-slate-500">No. Transaksi: {activePrintPenyerahan.no_transaksi}</p>
                            </div>

                            <p className="mb-4">
                                Pada hari ini, tanggal <strong>{new Date(activePrintPenyerahan.tgl_penyerahan).toLocaleDateString("id-ID")}</strong>, telah dilaksanakan serah terima kantong darah untuk keperluan transfusi medis klinis dengan detail sebagai berikut:
                            </p>

                            {/* Pasien & Transfusi Info */}
                            <div className="grid grid-cols-2 gap-4 border border-slate-200 rounded-lg p-4 mb-6 font-sans text-xs">
                                <div>
                                    <h4 className="font-bold text-slate-900 mb-2 border-b pb-1 text-[11px] uppercase">IDENTITAS PASIEN PENERIMA</h4>
                                    <p className="mb-1"><span className="text-slate-500 w-24 inline-block">Nama Pasien:</span> <strong className="text-black">{activePrintPenyerahan.pasienPenerima.nama}</strong></p>
                                    <p className="mb-1"><span className="text-slate-500 w-24 inline-block">No. Rekam Medis:</span> <span className="font-semibold">{activePrintPenyerahan.pasienPenerima.no_rekam_medis}</span></p>
                                    <p className="mb-1"><span className="text-slate-500 w-24 inline-block">NIK Penerima:</span> {activePrintPenyerahan.pasienPenerima.nik}</p>
                                </div>
                                <div>
                                    <h4 className="font-bold text-slate-900 mb-2 border-b pb-1 text-[11px] uppercase">Rincian Kantong & Uji</h4>
                                    <p className="mb-1"><span className="text-slate-500 w-24 inline-block">Nomor Kantong:</span> <strong className="font-mono text-black">{activePrintPenyerahan.no_kantong}</strong></p>
                                    <p className="mb-1"><span className="text-slate-500 w-24 inline-block">Golongan Darah:</span> <span className="font-bold text-red-600">{activePrintPenyerahan.golongan_darah} (Rh {activePrintPenyerahan.rhesus === "POSITIF" ? "+" : "-"})</span></p>
                                    <p className="mb-1"><span className="text-slate-500 w-24 inline-block">Uji Crossmatch:</span> <span className="font-bold text-emerald-600">{activePrintPenyerahan.crossmatch_hasil}</span></p>
                                    <p className="mb-1"><span className="text-slate-500 w-24 inline-block">Dokter Pengirim:</span> {activePrintPenyerahan.dokter_pengirim}</p>
                                </div>
                            </div>

                            <p className="mb-6">
                                Kantong darah tersebut di atas telah dinyatakan layak, kompatibel, dan aman untuk diberikan kepada pasien yang bersangkutan melalui pengawasan tim medis.
                            </p>

                            {/* Tanda Tangan */}
                            <div className="grid grid-cols-2 gap-8 text-center mt-12 font-sans text-xs">
                                <div>
                                    <p>Petugas UTD,</p>
                                    <div className="h-16"></div>
                                    <p className="font-bold underline">{activePrintPenyerahan.petugas_nama}</p>
                                    <p className="text-[10px] text-slate-500">Staf Transfusi RS</p>
                                </div>
                                <div>
                                    <p>Dokter Penanggung Jawab,</p>
                                    <div className="h-16"></div>
                                    <p className="font-bold underline">{activePrintPenyerahan.dokter_pengirim}</p>
                                    <p className="text-[10px] text-slate-500">DPJP Pengirim</p>
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-end gap-3 mt-6">
                            <button
                                onClick={() => setActivePrintPenyerahan(null)}
                                className="px-4 py-2 border border-slate-800 rounded-xl text-slate-300 hover:bg-slate-800 text-sm font-semibold"
                            >
                                Tutup
                            </button>
                            <button
                                onClick={() => window.print()}
                                className="flex items-center gap-2 bg-red-600 hover:bg-red-500 px-5 py-2 rounded-xl text-white font-semibold text-sm transition-all"
                            >
                                <Printer className="w-4 h-4" />
                                Cetak Surat
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
