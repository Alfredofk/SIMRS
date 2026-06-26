"use client"

import React, { useState } from "react"
import { useRouter } from "next/navigation"
import { 
    Mail, Inbox, Send, FolderKanban, Printer, Search, Plus, 
    X, CheckCircle2, User, ChevronRight, FileText, 
    MapPin, AlignLeft, ShieldAlert
} from "lucide-react"
import { createArsip, createSuratMasuk, createSuratKeluar, updateDisposisiMasuk } from "@/actions/surat"

interface ArsipSurat {
    id: string
    kode_arsip: string
    nama_arsip: string
    lokasi_penyimpanan: string
    deskripsi: string | null
}

interface SuratMasuk {
    id: string
    no_agenda: string
    no_surat: string
    pengirim: string
    tgl_surat: Date | string
    tgl_terima: Date | string
    perihal: string
    kategori: string
    status: string
    id_arsip: string | null
    disposisi_kepada: string | null
    catatan: string | null
    petugas_nama: string
    arsip?: ArsipSurat | null
}

interface SuratKeluar {
    id: string
    no_agenda: string
    no_surat: string
    penerima: string
    tgl_surat: Date | string
    perihal: string
    kategori: string
    status: string
    id_arsip: string | null
    penandatangan: string | null
    catatan: string | null
    petugas_nama: string
    arsip?: ArsipSurat | null
}

interface SuratClientProps {
    initialArsips: ArsipSurat[]
    initialMasuks: SuratMasuk[]
    initialKeluars: SuratKeluar[]
}

export default function SuratClient({
    initialArsips,
    initialMasuks,
    initialKeluars
}: SuratClientProps) {
    const router = useRouter()
    const [activeTab, setActiveTab] = useState<"masuk" | "keluar" | "arsip">("masuk")

    // Lists states
    const [arsips, setArsips] = useState<ArsipSurat[]>(initialArsips)
    const [masuks, setMasuks] = useState<SuratMasuk[]>(initialMasuks)
    const [keluars, setKeluars] = useState<SuratKeluar[]>(initialKeluars)

    const [searchQuery, setSearchQuery] = useState("")
    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const [successMsg, setSuccessMsg] = useState<string | null>(null)
    const [loading, setLoading] = useState(false)

    // Modals
    const [showMasukModal, setShowMasukModal] = useState(false)
    const [showKeluarModal, setShowKeluarModal] = useState(false)
    const [showArsipModal, setShowArsipModal] = useState(false)
    const [disposisiTarget, setDisposisiTarget] = useState<SuratMasuk | null>(null)
    const [disposisiInput, setDisposisiInput] = useState("")
    const [activePrintSurat, setActivePrintSurat] = useState<SuratKeluar | null>(null)

    // Form inputs
    const [formMasuk, setFormMasuk] = useState({
        no_surat: "",
        pengirim: "",
        tgl_surat: new Date().toISOString().substring(0, 10),
        tgl_terima: new Date().toISOString().substring(0, 10),
        perihal: "",
        kategori: "DINAS",
        id_arsip: "",
        disposisi_kepada: "",
        catatan: ""
    })

    const [formKeluar, setFormKeluar] = useState({
        no_surat: "",
        penerima: "",
        tgl_surat: new Date().toISOString().substring(0, 10),
        perihal: "",
        kategori: "DINAS",
        id_arsip: "",
        penandatangan: "Direktur SIMRS V1",
        catatan: ""
    })

    const [formArsip, setFormArsip] = useState({
        kode_arsip: "",
        nama_arsip: "",
        lokasi_penyimpanan: "",
        deskripsi: ""
    })

    // Stats
    const stats = {
        totalMasuk: masuks.length,
        totalKeluar: keluars.length,
        totalArsip: arsips.length,
        totalDisposisi: masuks.filter(m => m.status === "DISPOSISI").length
    }

    // Filter lists
    const filteredMasuks = masuks.filter(m => 
        m.no_surat.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.pengirim.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.perihal.toLowerCase().includes(searchQuery.toLowerCase())
    )

    const filteredKeluars = keluars.filter(k => 
        k.no_surat.toLowerCase().includes(searchQuery.toLowerCase()) ||
        k.penerima.toLowerCase().includes(searchQuery.toLowerCase()) ||
        k.perihal.toLowerCase().includes(searchQuery.toLowerCase())
    )

    // Submits
    const handleMasukSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setErrorMsg(null)
        setSuccessMsg(null)
        setLoading(true)

        const res = await createSuratMasuk(formMasuk)
        setLoading(false)

        if (res.success) {
            setSuccessMsg("Surat masuk berhasil disimpan!")
            setShowMasukModal(false)
            setFormMasuk({
                no_surat: "",
                pengirim: "",
                tgl_surat: new Date().toISOString().substring(0, 10),
                tgl_terima: new Date().toISOString().substring(0, 10),
                perihal: "",
                kategori: "DINAS",
                id_arsip: "",
                disposisi_kepada: "",
                catatan: ""
            })
            router.refresh()
            setTimeout(() => window.location.reload(), 1000)
        } else {
            setErrorMsg(res.error || "Gagal menyimpan surat masuk")
        }
    }

    const handleKeluarSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setErrorMsg(null)
        setSuccessMsg(null)
        setLoading(true)

        const res = await createSuratKeluar(formKeluar)
        setLoading(false)

        if (res.success) {
            setSuccessMsg("Surat keluar berhasil disimpan!")
            setShowKeluarModal(false)
            setFormKeluar({
                no_surat: "",
                penerima: "",
                tgl_surat: new Date().toISOString().substring(0, 10),
                perihal: "",
                kategori: "DINAS",
                id_arsip: "",
                penandatangan: "Direktur SIMRS V1",
                catatan: ""
            })
            router.refresh()
            setTimeout(() => window.location.reload(), 1000)
        } else {
            setErrorMsg(res.error || "Gagal menyimpan surat keluar")
        }
    }

    const handleArsipSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setErrorMsg(null)
        setSuccessMsg(null)
        setLoading(true)

        const res = await createArsip(formArsip)
        setLoading(false)

        if (res.success) {
            setSuccessMsg("Rak/Lemari arsip berhasil dibuat!")
            setShowArsipModal(false)
            setFormArsip({
                kode_arsip: "",
                nama_arsip: "",
                lokasi_penyimpanan: "",
                deskripsi: ""
            })
            router.refresh()
            setTimeout(() => window.location.reload(), 1000)
        } else {
            setErrorMsg(res.error || "Gagal menyimpan rak arsip")
        }
    }

    const handleDisposisiSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!disposisiTarget) return

        setErrorMsg(null)
        setSuccessMsg(null)
        setLoading(true)

        const res = await updateDisposisiMasuk(disposisiTarget.id, disposisiInput)
        setLoading(false)

        if (res.success) {
            setSuccessMsg(`Surat berhasil didisposisikan kepada ${disposisiInput}!`)
            setDisposisiTarget(null)
            setDisposisiInput("")
            router.refresh()
            setTimeout(() => window.location.reload(), 1000)
        } else {
            setErrorMsg(res.error || "Gagal mengirimkan disposisi")
        }
    }

    return (
        <div className="flex-1 p-6 bg-slate-50 text-slate-800 min-h-screen">
            {/* Standard Print Styling */}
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
                    <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-3">
                        <Mail className="w-9 h-9 text-sky-500" />
                        Manajemen Surat & Kearsipan
                    </h1>
                    <p className="text-slate-500 text-sm mt-1">
                        Pelacakan surat masuk dengan alur disposisi pimpinan, surat keluar, dan pengarsipan box fisik.
                    </p>
                </div>
            </div>

            {/* NOTIFICATIONS */}
            {successMsg && (
                <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-3 no-print">
                    <CheckCircle2 className="w-5 h-5" />
                    <span>{successMsg}</span>
                </div>
            )}
            {errorMsg && (
                <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center gap-3 no-print">
                    <ShieldAlert className="w-5 h-5" />
                    <span>{errorMsg}</span>
                </div>
            )}

            {/* METRICS */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6 no-print">
                <div className="p-4 rounded-xl bg-white border border-slate-200 flex justify-between items-center">
                    <div>
                        <span className="text-slate-500 text-xs font-semibold uppercase block">Surat Masuk</span>
                        <span className="text-3xl font-bold text-slate-900 mt-1 block">{stats.totalMasuk}</span>
                    </div>
                    <Inbox className="w-8 h-8 text-sky-400" />
                </div>
                <div className="p-4 rounded-xl bg-white border border-slate-200 flex justify-between items-center">
                    <div>
                        <span className="text-slate-500 text-xs font-semibold uppercase block">Surat Keluar</span>
                        <span className="text-3xl font-bold text-slate-900 mt-1 block">{stats.totalKeluar}</span>
                    </div>
                    <Send className="w-8 h-8 text-indigo-400" />
                </div>
                <div className="p-4 rounded-xl bg-white border border-slate-200 flex justify-between items-center">
                    <div>
                        <span className="text-slate-500 text-xs font-semibold uppercase block">Total Disposisi</span>
                        <span className="text-3xl font-bold text-slate-900 mt-1 block">{stats.totalDisposisi}</span>
                    </div>
                    <ChevronRight className="w-8 h-8 text-emerald-800" />
                </div>
                <div className="p-4 rounded-xl bg-white border border-slate-200 flex justify-between items-center">
                    <div>
                        <span className="text-slate-500 text-xs font-semibold uppercase block">Kategori Arsip</span>
                        <span className="text-3xl font-bold text-slate-900 mt-1 block">{stats.totalArsip}</span>
                    </div>
                    <FolderKanban className="w-8 h-8 text-amber-400" />
                </div>
            </div>

            {/* TABS */}
            <div className="flex border-b border-slate-200 mb-6 no-print">
                <button
                    onClick={() => { setActiveTab("masuk"); setSearchQuery(""); }}
                    className={`px-5 py-3 font-semibold text-sm transition-all border-b-2 flex items-center gap-2 ${activeTab === "masuk" ? 'border-sky-500 text-sky-400' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                >
                    <Inbox className="w-4 h-4" />
                    Surat Masuk
                </button>
                <button
                    onClick={() => { setActiveTab("keluar"); setSearchQuery(""); }}
                    className={`px-5 py-3 font-semibold text-sm transition-all border-b-2 flex items-center gap-2 ${activeTab === "keluar" ? 'border-sky-500 text-sky-400' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                >
                    <Send className="w-4 h-4" />
                    Surat Keluar
                </button>
                <button
                    onClick={() => { setActiveTab("arsip"); setSearchQuery(""); }}
                    className={`px-5 py-3 font-semibold text-sm transition-all border-b-2 flex items-center gap-2 ${activeTab === "arsip" ? 'border-sky-500 text-sky-400' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                >
                    <FolderKanban className="w-4 h-4" />
                    Kearsipan Fisik
                </button>
            </div>

            {/* TAB CONTENT: SURAT MASUK */}
            {activeTab === "masuk" && (
                <div className="space-y-6 no-print">
                    <div className="bg-white border border-slate-200 rounded-2xl p-6">
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                                <Inbox className="w-5 h-5 text-sky-500" />
                                Rekapitulasi Surat Masuk
                            </h2>
                            <div className="flex items-center gap-3 w-full md:w-auto">
                                <div className="relative flex-1 md:w-64">
                                    <Search className="absolute left-3 top-3 w-4 h-4 text-slate-500" />
                                    <input
                                        type="text"
                                        placeholder="Cari perihal, pengirim, no..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-slate-800 text-sm focus:outline-none focus:border-sky-500"
                                    />
                                </div>
                                <button
                                    onClick={() => setShowMasukModal(true)}
                                    className="flex items-center gap-2 bg-sky-600 hover:bg-sky-500 px-4 py-2 rounded-xl text-slate-900 font-semibold text-sm transition-all"
                                >
                                    <Plus className="w-4 h-4" />
                                    Catat Surat Masuk
                                </button>
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-slate-200 text-slate-500 text-xs font-semibold uppercase">
                                        <th className="py-3 px-4">No. Agenda</th>
                                        <th className="py-3 px-4">No. Surat / Pengirim</th>
                                        <th className="py-3 px-4">Perihal</th>
                                        <th className="py-3 px-4">Arsip Fisik</th>
                                        <th className="py-3 px-4">Disposisi</th>
                                        <th className="py-3 px-4">Kategori</th>
                                        <th className="py-3 px-4 text-right">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200 text-sm text-slate-600">
                                    {filteredMasuks.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="py-8 text-center text-slate-500">
                                                Tidak ada surat masuk ditemukan.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredMasuks.map(m => (
                                            <tr key={m.id} className="hover:bg-slate-50/40 transition-colors">
                                                <td className="py-3.5 px-4 font-semibold text-slate-900">{m.no_agenda}</td>
                                                <td className="py-3.5 px-4">
                                                    <p className="font-semibold text-slate-700">{m.no_surat}</p>
                                                    <p className="text-xs text-slate-500">{m.pengirim}</p>
                                                </td>
                                                <td className="py-3.5 px-4">
                                                    <p className="text-slate-600 font-semibold">{m.perihal}</p>
                                                    <p className="text-xs text-slate-500">Tgl Surat: {new Date(m.tgl_surat).toLocaleDateString("id-ID")}</p>
                                                </td>
                                                <td className="py-3.5 px-4">
                                                    {m.arsip ? (
                                                        <div>
                                                            <p className="text-slate-600 text-xs font-semibold">{m.arsip.nama_arsip}</p>
                                                            <p className="text-[10px] text-slate-500">{m.arsip.lokasi_penyimpanan}</p>
                                                        </div>
                                                    ) : (
                                                        <span className="text-xs text-slate-600">Belum diarsip</span>
                                                    )}
                                                </td>
                                                <td className="py-3.5 px-4">
                                                    {m.disposisi_kepada ? (
                                                        <span className="text-xs bg-emerald-50 border border-emerald-200 text-emerald-800 px-2 py-0.5 rounded font-semibold uppercase">
                                                            Kepada: {m.disposisi_kepada}
                                                        </span>
                                                    ) : (
                                                        <span className="text-xs text-slate-600">Belum didisposisi</span>
                                                    )}
                                                </td>
                                                <td className="py-3.5 px-4">
                                                    <span className="text-xs bg-slate-800 px-2 py-0.5 rounded border border-slate-700 font-semibold">
                                                        {m.kategori}
                                                    </span>
                                                </td>
                                                <td className="py-3.5 px-4 text-right">
                                                    <button
                                                        onClick={() => { setDisposisiTarget(m); setDisposisiInput(m.disposisi_kepada || ""); }}
                                                        className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-700 hover:text-slate-900 rounded-lg text-xs font-semibold transition-all"
                                                    >
                                                        Disposisi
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

            {/* TAB CONTENT: SURAT KELUAR */}
            {activeTab === "keluar" && (
                <div className="space-y-6 no-print">
                    <div className="bg-white border border-slate-200 rounded-2xl p-6">
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                                <Send className="w-5 h-5 text-indigo-500" />
                                Rekapitulasi Surat Keluar
                            </h2>
                            <div className="flex items-center gap-3 w-full md:w-auto">
                                <div className="relative flex-1 md:w-64">
                                    <Search className="absolute left-3 top-3 w-4 h-4 text-slate-500" />
                                    <input
                                        type="text"
                                        placeholder="Cari perihal, penerima, no..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-slate-800 text-sm focus:outline-none focus:border-sky-500"
                                    />
                                </div>
                                <button
                                    onClick={() => setShowKeluarModal(true)}
                                    className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 px-4 py-2 rounded-xl text-slate-900 font-semibold text-sm transition-all"
                                >
                                    <Plus className="w-4 h-4" />
                                    Buat Surat Keluar
                                </button>
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-slate-200 text-slate-500 text-xs font-semibold uppercase">
                                        <th className="py-3 px-4">No. Agenda</th>
                                        <th className="py-3 px-4">No. Surat / Penerima</th>
                                        <th className="py-3 px-4">Perihal</th>
                                        <th className="py-3 px-4">Arsip Fisik</th>
                                        <th className="py-3 px-4">Penandatangan</th>
                                        <th className="py-3 px-4">Kategori</th>
                                        <th className="py-3 px-4 text-right">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200 text-sm text-slate-600">
                                    {filteredKeluars.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="py-8 text-center text-slate-500">
                                                Tidak ada surat keluar ditemukan.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredKeluars.map(k => (
                                            <tr key={k.id} className="hover:bg-slate-50/40 transition-colors">
                                                <td className="py-3.5 px-4 font-semibold text-slate-900">{k.no_agenda}</td>
                                                <td className="py-3.5 px-4">
                                                    <p className="font-semibold text-slate-700">{k.no_surat}</p>
                                                    <p className="text-xs text-slate-500">Kirim ke: {k.penerima}</p>
                                                </td>
                                                <td className="py-3.5 px-4">
                                                    <p className="text-slate-600 font-semibold">{k.perihal}</p>
                                                    <p className="text-xs text-slate-500">Tgl: {new Date(k.tgl_surat).toLocaleDateString("id-ID")}</p>
                                                </td>
                                                <td className="py-3.5 px-4">
                                                    {k.arsip ? (
                                                        <div>
                                                            <p className="text-slate-600 text-xs font-semibold">{k.arsip.nama_arsip}</p>
                                                            <p className="text-[10px] text-slate-500">{k.arsip.lokasi_penyimpanan}</p>
                                                        </div>
                                                    ) : (
                                                        <span className="text-xs text-slate-600">Belum diarsip</span>
                                                    )}
                                                </td>
                                                <td className="py-3.5 px-4">{k.penandatangan || "-"}</td>
                                                <td className="py-3.5 px-4">
                                                    <span className="text-xs bg-slate-800 px-2 py-0.5 rounded border border-slate-700 font-semibold">
                                                        {k.kategori}
                                                    </span>
                                                </td>
                                                <td className="py-3.5 px-4 text-right">
                                                    <button
                                                        onClick={() => setActivePrintSurat(k)}
                                                        className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-500 hover:text-slate-900 transition-colors"
                                                        title="Cetak Surat Keluar"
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

            {/* TAB CONTENT: KEARSIPAN FISIK */}
            {activeTab === "arsip" && (
                <div className="space-y-6 no-print">
                    <div className="bg-white border border-slate-200 rounded-2xl p-6">
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                                <FolderKanban className="w-5 h-5 text-amber-500" />
                                Pengarsipan Fisik (Lemari / Rak)
                            </h2>
                            <button
                                onClick={() => setShowArsipModal(true)}
                                className="flex items-center gap-2 bg-amber-600 hover:bg-amber-500 px-4 py-2 rounded-xl text-slate-900 font-semibold text-sm transition-all"
                            >
                                <Plus className="w-4 h-4" />
                                Buat Lemari/Rak Baru
                            </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            {arsips.length === 0 ? (
                                <div className="col-span-3 p-8 text-center text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
                                    Belum ada kategori/rak kearsipan terdaftar.
                                </div>
                            ) : (
                                arsips.map(a => (
                                    <div key={a.id} className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col justify-between hover:border-amber-500/30 transition-all">
                                        <div>
                                            <div className="flex justify-between items-center mb-3">
                                                <span className="text-xs bg-amber-500/10 border border-amber-500/20 text-amber-400 px-2 py-0.5 rounded font-mono font-bold">
                                                    {a.kode_arsip}
                                                </span>
                                                <MapPin className="w-4 h-4 text-slate-500" />
                                            </div>
                                            <h3 className="font-bold text-slate-900 text-base mb-1">{a.nama_arsip}</h3>
                                            <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-2 mb-3">
                                                <AlignLeft className="w-3.5 h-3.5 text-slate-500" />
                                                Lokasi: <span className="text-slate-900 font-semibold">{a.lokasi_penyimpanan}</span>
                                            </p>
                                        </div>
                                        {a.deskripsi && (
                                            <p className="text-xs text-slate-500 border-t border-slate-900 pt-3 mt-1 italic">
                                                {a.deskripsi}
                                            </p>
                                        )}
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL: DISPOSISI SURAT */}
            {disposisiTarget && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 no-print">
                    <div className="bg-white border border-slate-200 w-full max-w-md rounded-2xl p-6 shadow-2xl">
                        <div className="flex justify-between items-center pb-4 border-b border-slate-200 mb-4">
                            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                                Disposisi Surat Masuk
                            </h3>
                            <button onClick={() => setDisposisiTarget(null)} className="p-1 hover:bg-slate-800 rounded-lg text-slate-500 hover:text-slate-900">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleDisposisiSubmit} className="space-y-4">
                            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 mb-4">
                                <p className="text-xs text-slate-500">No. Surat: {disposisiTarget.no_surat}</p>
                                <p className="text-sm font-bold text-slate-700 mt-1">{disposisiTarget.perihal}</p>
                                <p className="text-xs text-slate-500 mt-1">Pengirim: {disposisiTarget.pengirim}</p>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-500 mb-1">Disposisi Kepada (Jabatan / Nama) *</label>
                                <input
                                    type="text"
                                    required
                                    placeholder="e.g. Direktur Utama, Kepala Keperawatan"
                                    value={disposisiInput}
                                    onChange={(e) => setDisposisiInput(e.target.value)}
                                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-sky-500"
                                />
                            </div>

                            <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
                                <button
                                    type="button"
                                    onClick={() => setDisposisiTarget(null)}
                                    className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-800 text-sm font-semibold"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="px-5 py-2 bg-sky-600 hover:bg-sky-500 rounded-xl text-slate-900 text-sm font-semibold transition-all"
                                >
                                    {loading ? "Mengirim..." : "Kirim Disposisi"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL: TAMBAH SURAT MASUK */}
            {showMasukModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 no-print">
                    <div className="bg-white border border-slate-200 w-full max-w-2xl rounded-2xl p-6 shadow-2xl overflow-y-auto max-h-[90vh]">
                        <div className="flex justify-between items-center pb-4 border-b border-slate-200 mb-4">
                            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                                <Inbox className="w-5 h-5 text-sky-500" />
                                Catat Surat Masuk Baru
                            </h3>
                            <button onClick={() => setShowMasukModal(false)} className="p-1 hover:bg-slate-800 rounded-lg text-slate-500 hover:text-slate-900">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleMasukSubmit} className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 mb-1">Nomor Surat Masuk *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. 05/DINKES/V/2026"
                                        value={formMasuk.no_surat}
                                        onChange={(e) => setFormMasuk(prev => ({ ...prev, no_surat: e.target.value }))}
                                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-sky-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 mb-1">Pengirim *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. BPJS Cabang Utama"
                                        value={formMasuk.pengirim}
                                        onChange={(e) => setFormMasuk(prev => ({ ...prev, pengirim: e.target.value }))}
                                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-sky-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 mb-1">Tanggal Surat *</label>
                                    <input
                                        type="date"
                                        required
                                        value={formMasuk.tgl_surat}
                                        onChange={(e) => setFormMasuk(prev => ({ ...prev, tgl_surat: e.target.value }))}
                                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-sky-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 mb-1">Tanggal Terima *</label>
                                    <input
                                        type="date"
                                        required
                                        value={formMasuk.tgl_terima}
                                        onChange={(e) => setFormMasuk(prev => ({ ...prev, tgl_terima: e.target.value }))}
                                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-sky-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 mb-1">Kategori Surat *</label>
                                    <select
                                        value={formMasuk.kategori}
                                        onChange={(e) => setFormMasuk(prev => ({ ...prev, kategori: e.target.value }))}
                                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-sky-500"
                                    >
                                        <option value="DINAS">DINAS / RESMI</option>
                                        <option value="UNDANGAN">UNDANGAN</option>
                                        <option value="KEPUTUSAN">SK / KEPUTUSAN</option>
                                        <option value="TAGIHAN">INVOICE / TAGIHAN</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 mb-1">Lokasi Arsip Fisik</label>
                                    <select
                                        value={formMasuk.id_arsip}
                                        onChange={(e) => setFormMasuk(prev => ({ ...prev, id_arsip: e.target.value }))}
                                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-sky-500"
                                    >
                                        <option value="">-- Pilih Lemari/Rak Penyimpanan --</option>
                                        {arsips.map(a => (
                                            <option key={a.id} value={a.id}>{a.nama_arsip} ({a.lokasi_penyimpanan})</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 mb-1">Disposisi Awal (Opsional)</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Kepala Bagian Keuangan"
                                        value={formMasuk.disposisi_kepada}
                                        onChange={(e) => setFormMasuk(prev => ({ ...prev, disposisi_kepada: e.target.value }))}
                                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-sky-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 mb-1">Perihal / Hal *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. MoU Kerjasama BPJS"
                                        value={formMasuk.perihal}
                                        onChange={(e) => setFormMasuk(prev => ({ ...prev, perihal: e.target.value }))}
                                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-sky-500"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-500 mb-1">Catatan Surat</label>
                                <textarea
                                    value={formMasuk.catatan}
                                    onChange={(e) => setFormMasuk(prev => ({ ...prev, catatan: e.target.value }))}
                                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-sky-500 h-16"
                                />
                            </div>

                            <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
                                <button
                                    type="button"
                                    onClick={() => setShowMasukModal(false)}
                                    className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-800 text-sm font-semibold"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="px-5 py-2 bg-sky-600 hover:bg-sky-500 disabled:bg-sky-800 rounded-xl text-slate-900 text-sm font-semibold transition-all"
                                >
                                    {loading ? "Menyimpan..." : "Simpan Surat Masuk"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL: TAMBAH SURAT KELUAR */}
            {showKeluarModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 no-print">
                    <div className="bg-white border border-slate-200 w-full max-w-2xl rounded-2xl p-6 shadow-2xl overflow-y-auto max-h-[90vh]">
                        <div className="flex justify-between items-center pb-4 border-b border-slate-200 mb-4">
                            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                                <Send className="w-5 h-5 text-indigo-500" />
                                Catat Surat Keluar Baru
                            </h3>
                            <button onClick={() => setShowKeluarModal(false)} className="p-1 hover:bg-slate-800 rounded-lg text-slate-500 hover:text-slate-900">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleKeluarSubmit} className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 mb-1">Nomor Surat Keluar *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. 120/RSU-DIR/V/2026"
                                        value={formKeluar.no_surat}
                                        onChange={(e) => setFormKeluar(prev => ({ ...prev, no_surat: e.target.value }))}
                                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-indigo-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 mb-1">Penerima *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Dinas Kesehatan Jawa Barat"
                                        value={formKeluar.penerima}
                                        onChange={(e) => setFormKeluar(prev => ({ ...prev, penerima: e.target.value }))}
                                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-indigo-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 mb-1">Tanggal Surat *</label>
                                    <input
                                        type="date"
                                        required
                                        value={formKeluar.tgl_surat}
                                        onChange={(e) => setFormKeluar(prev => ({ ...prev, tgl_surat: e.target.value }))}
                                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-indigo-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 mb-1">Penandatangan Surat</label>
                                    <input
                                        type="text"
                                        value={formKeluar.penandatangan}
                                        onChange={(e) => setFormKeluar(prev => ({ ...prev, penandatangan: e.target.value }))}
                                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-indigo-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 mb-1">Kategori Surat *</label>
                                    <select
                                        value={formKeluar.kategori}
                                        onChange={(e) => setFormKeluar(prev => ({ ...prev, kategori: e.target.value }))}
                                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-indigo-500"
                                    >
                                        <option value="DINAS">DINAS / RESMI</option>
                                        <option value="UNDANGAN">UNDANGAN</option>
                                        <option value="KEPUTUSAN">SK / KEPUTUSAN</option>
                                        <option value="TAGIHAN">INVOICE / TAGIHAN</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 mb-1">Lokasi Arsip Fisik</label>
                                    <select
                                        value={formKeluar.id_arsip}
                                        onChange={(e) => setFormKeluar(prev => ({ ...prev, id_arsip: e.target.value }))}
                                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-indigo-500"
                                    >
                                        <option value="">-- Pilih Lemari/Rak Penyimpanan --</option>
                                        {arsips.map(a => (
                                            <option key={a.id} value={a.id}>{a.nama_arsip} ({a.lokasi_penyimpanan})</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block text-xs font-semibold text-slate-500 mb-1">Perihal / Hal *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Laporan Bulanan Keuangan Faskes"
                                        value={formKeluar.perihal}
                                        onChange={(e) => setFormKeluar(prev => ({ ...prev, perihal: e.target.value }))}
                                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-indigo-500"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-500 mb-1">Isi / Catatan Ringkas Surat Keluar</label>
                                <textarea
                                    value={formKeluar.catatan}
                                    onChange={(e) => setFormKeluar(prev => ({ ...prev, catatan: e.target.value }))}
                                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-indigo-500 h-16"
                                />
                            </div>

                            <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
                                <button
                                    type="button"
                                    onClick={() => setShowKeluarModal(false)}
                                    className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-800 text-sm font-semibold"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-800 rounded-xl text-slate-900 text-sm font-semibold transition-all"
                                >
                                    {loading ? "Menyimpan..." : "Simpan Surat Keluar"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL: TAMBAH LEMARI/RAK ARSIP */}
            {showArsipModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 no-print">
                    <div className="bg-white border border-slate-200 w-full max-w-md rounded-2xl p-6 shadow-2xl">
                        <div className="flex justify-between items-center pb-4 border-b border-slate-200 mb-4">
                            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                                <Plus className="w-5 h-5 text-amber-500" />
                                Tambah Lemari/Rak Arsip Fisik
                            </h3>
                            <button onClick={() => setShowArsipModal(false)} className="p-1 hover:bg-slate-800 rounded-lg text-slate-500 hover:text-slate-900">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleArsipSubmit} className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 mb-1">Kode Arsip / Indeks *</label>
                                <input
                                    type="text"
                                    required
                                    placeholder="e.g. ARS-005"
                                    value={formArsip.kode_arsip}
                                    onChange={(e) => setFormArsip(prev => ({ ...prev, kode_arsip: e.target.value }))}
                                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-amber-500"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 mb-1">Nama Folder Kategori *</label>
                                <input
                                    type="text"
                                    required
                                    placeholder="e.g. Surat Masuk BPJS"
                                    value={formArsip.nama_arsip}
                                    onChange={(e) => setFormArsip(prev => ({ ...prev, nama_arsip: e.target.value }))}
                                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-amber-500"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 mb-1">Lokasi Penyimpanan Fisik *</label>
                                <input
                                    type="text"
                                    required
                                    placeholder="e.g. Lemari C, Rak 3, Box 1"
                                    value={formArsip.lokasi_penyimpanan}
                                    onChange={(e) => setFormArsip(prev => ({ ...prev, lokasi_penyimpanan: e.target.value }))}
                                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-amber-500"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 mb-1">Deskripsi Tambahan</label>
                                <textarea
                                    value={formArsip.deskripsi}
                                    onChange={(e) => setFormArsip(prev => ({ ...prev, deskripsi: e.target.value }))}
                                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-amber-500 h-16"
                                />
                            </div>

                            <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
                                <button
                                    type="button"
                                    onClick={() => setShowArsipModal(false)}
                                    className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-800 text-sm font-semibold"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="px-5 py-2 bg-amber-600 hover:bg-amber-500 disabled:bg-amber-800 rounded-xl text-slate-900 text-sm font-semibold transition-all"
                                >
                                    {loading ? "Menyimpan..." : "Simpan Rak Arsip"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* PRINT PREVIEW: SURAT KELUAR RESMI */}
            {activePrintSurat && (
                <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50 no-print">
                    <div className="bg-white border border-slate-200 rounded-2xl p-6 w-full max-w-3xl overflow-y-auto max-h-[90vh]">
                        <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-200">
                            <span className="text-slate-900 font-bold">Cetak Surat Keluar Resmi</span>
                            <button onClick={() => setActivePrintSurat(null)} className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-800 rounded-lg">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Printable Section */}
                        <div className="print-section p-12 bg-white text-black font-serif text-sm">
                            {/* Kop Surat */}
                            <div className="flex items-center gap-6 border-b-4 border-double border-black pb-4 mb-6">
                                <div className="w-14 h-14 rounded-full border-2 border-sky-600 flex items-center justify-center font-extrabold text-sky-600 text-3xl font-sans">
                                    H
                                </div>
                                <div className="flex-1">
                                    <h2 className="text-2xl font-extrabold tracking-wide text-slate-900">RUMAH SAKIT UMUM SIMRS V1</h2>
                                    <p className="text-xs text-slate-600 font-sans font-semibold">UNIT ADMINISTRASI & KORESPONDENSI RS</p>
                                    <p className="text-[10px] text-slate-500 font-sans">Jl. Merdeka No. 100, Kota Bandung | Telp: (022) 123456 | Email: sekretariat@simrs.id</p>
                                </div>
                            </div>

                            {/* Metadata Surat */}
                            <div className="grid grid-cols-2 gap-4 mb-6 font-sans text-xs">
                                <div className="space-y-1">
                                    <p><span className="text-slate-500 w-20 inline-block">Nomor:</span> <strong className="text-black">{activePrintSurat.no_surat}</strong></p>
                                    <p><span className="text-slate-500 w-20 inline-block">Lampiran:</span> -</p>
                                    <p><span className="text-slate-500 w-20 inline-block">Perihal:</span> <span className="font-bold underline">{activePrintSurat.perihal}</span></p>
                                </div>
                                <div className="text-right">
                                    <p>Bandung, {new Date(activePrintSurat.tgl_surat).toLocaleDateString("id-ID", { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                                </div>
                            </div>

                            {/* Isi Surat */}
                            <div className="space-y-4 text-justify leading-relaxed">
                                <p>Kepada Yth,</p>
                                <p className="font-bold uppercase pl-4">
                                    {activePrintSurat.penerima}
                                </p>
                                <p>Di Tempat.</p>

                                <div className="h-4"></div>
                                <p>Dengan hormat,</p>
                                <p>
                                    Sehubungan dengan kebutuhan operasional medis di lingkungan Rumah Sakit Umum SIMRS V1, melalui surat resmi ini kami sampaikan permohonan/pemberitahuan terkait dengan: <strong>{activePrintSurat.perihal}</strong>.
                                </p>

                                {activePrintSurat.catatan ? (
                                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg italic font-sans text-slate-700 text-xs">
                                        &ldquo;{activePrintSurat.catatan}&rdquo;
                                    </div>
                                ) : (
                                    <p>
                                        Adapun lampiran, data dukung, dan informasi teknis detail terkait perihal surat di atas telah kami sertakan pada berkas lampiran yang terpisah untuk dapat dipergunakan sebagaimana mestinya.
                                    </p>
                                )}

                                <p>
                                    Demikian surat permohonan ini kami sampaikan, atas perhatian dan kerjasama Bapak/Ibu pimpinan instansi terkait, kami ucapkan terima kasih yang sebesar-besarnya.
                                </p>
                            </div>

                            {/* Penandatangan */}
                            <div className="flex justify-end mt-12 font-sans text-xs">
                                <div className="text-center w-64">
                                    <p>Hormat kami,</p>
                                    <p className="font-bold">{activePrintSurat.penandatangan || "Direktur Utama SIMRS"}</p>
                                    <div className="h-20"></div>
                                    <p className="font-bold underline uppercase">{activePrintSurat.penandatangan || "DIREKTUR UTAMA"}</p>
                                    <p className="text-[10px] text-slate-500">NIP: 198205102008011002</p>
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-end gap-3 mt-6">
                            <button
                                onClick={() => setActivePrintSurat(null)}
                                className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-800 text-sm font-semibold"
                            >
                                Tutup
                            </button>
                            <button
                                onClick={() => window.print()}
                                className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 px-5 py-2 rounded-xl text-slate-900 font-semibold text-sm transition-all"
                            >
                                <Printer className="w-4 h-4" />
                                Cetak Surat Keluar
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
