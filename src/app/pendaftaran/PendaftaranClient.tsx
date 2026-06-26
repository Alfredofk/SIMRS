"use client"

import { useState } from "react"
import { createAntrean, updateStatusAntrean } from "@/actions/antrean"
import { createSEP, checkPesertaBPJS } from "@/actions/bpjs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { MonitorPlay, ExternalLink, Search, Filter, X, ShieldAlert, ShieldCheck } from "lucide-react"
import Link from "next/link"

type Antrean = {
    id: string
    no_antrean: number
    tanggal: Date
    status: string
    pembiayaan: string
    no_sep: string | null
    no_rujukan: string | null
    tipe_registrasi: string
    jenis_pelayanan: string
    tgl_booking: Date | string | null
    triage_level: string | null
    triage_skrining: string | null
    pasien: { nama: string; no_rekam_medis: string }
    poli: { nama_poli: string }
    dokter: { nama: string }
}

type Pasien = { 
    id: string 
    nama: string 
    no_rekam_medis: string 
    nik: string
    no_kartu_bpjs: string | null
    status_bpjs: string | null
}
type Poli = { id: string; nama_poli: string; kode_poli: string }
type Dokter = { id: string; nama: string; id_poli: string }

type Kamar = {
    id: string
    nama_kamar: string
    kelas: string
    tarif_per_hari: number
    total_bed: number
    bed_terisi: number
}

export default function PendaftaranClient({
    initialData,
    listPasien,
    listPoli,
    listDokter,
    listKamar
}: {
    initialData: Antrean[],
    listPasien: Pasien[],
    listPoli: Poli[],
    listDokter: Dokter[],
    listKamar: Kamar[]
}) {
    const [isOpen, setIsOpen] = useState(false)
    const [loading, setLoading] = useState(false)
    const [errorMsg, setErrorMsg] = useState("")

    // Filter states
    const [searchQuery, setSearchQuery] = useState("")
    const [filterPoli, setFilterPoli] = useState("ALL")
    const [filterDokter, setFilterDokter] = useState("ALL")
    const [filterStatus, setFilterStatus] = useState("ALL")

    // Pendaftaran Form states
    const [selectedPasienId, setSelectedPasienId] = useState<string>("")
    const [selectedPoli, setSelectedPoli] = useState<string>("")
    const [selectedDokterId, setSelectedDokterId] = useState<string>("")
    const [tipeRegistrasi, setTipeRegistrasi] = useState<string>("WALK_IN")
    const [jenisPelayanan, setJenisPelayanan] = useState<string>("RALAN")
    const [tglBooking, setTglBooking] = useState<string>("")
    const [triageLevel, setTriageLevel] = useState<string>("")
    const [triageSkrining, setTriageSkrining] = useState<string>("")
    const [pembiayaan, setPembiayaan] = useState<string>("UMUM")
    const [noRujukan, setNoRujukan] = useState<string>("")
    const [noSep, setNoSep] = useState<string>("")
    const [generatingSep, setGeneratingSep] = useState(false)

    // BPJS Verification states
    const [isBpjsVerified, setIsBpjsVerified] = useState(false)
    const [bpjsChecking, setBpjsChecking] = useState(false)
    const [bpjsData, setBpjsData] = useState<any>(null)
    const [bpjsError, setBpjsError] = useState<string>("")

    const selectedPasien = listPasien.find(p => p.id === selectedPasienId)
    const dokterFiltered = listDokter.filter(d => selectedPoli ? d.id_poli === selectedPoli : true)

    // Main data filtering logic
    const filteredData = initialData.filter(antrean => {
        const matchesSearch = antrean.pasien.nama.toLowerCase().includes(searchQuery.toLowerCase()) || 
                              antrean.pasien.no_rekam_medis.toLowerCase().includes(searchQuery.toLowerCase())
        const matchesPoli = filterPoli === "ALL" || antrean.poli.nama_poli === filterPoli
        const matchesDokter = filterDokter === "ALL" || antrean.dokter.nama === filterDokter
        const matchesStatus = filterStatus === "ALL" || antrean.status === filterStatus
        
        return matchesSearch && matchesPoli && matchesDokter && matchesStatus
    })

    const resetFilters = () => {
        setSearchQuery("")
        setFilterPoli("ALL")
        setFilterDokter("ALL")
        setFilterStatus("ALL")
    }

    const handleOpenChange = (open: boolean) => {
        setIsOpen(open)
        if (open) {
            setSelectedPasienId("")
            setSelectedPoli("")
            setSelectedDokterId("")
            setTipeRegistrasi("WALK_IN")
            setJenisPelayanan("RALAN")
            setTglBooking("")
            setTriageLevel("")
            setTriageSkrining("")
            setPembiayaan("UMUM")
            setNoRujukan("")
            setNoSep("")
            setErrorMsg("")
            setIsBpjsVerified(false)
            setBpjsChecking(false)
            setBpjsData(null)
            setBpjsError("")
        }
    }

    const handleJenisPelayananChange = (val: string) => {
        setJenisPelayanan(val)
        if (val === "IGD") {
            const igd = listPoli.find(p => p.kode_poli === "IGD")
            if (igd) {
                setSelectedPoli(igd.id)
                const doc = listDokter.find(d => d.id_poli === igd.id)
                if (doc) {
                    setSelectedDokterId(doc.id)
                }
            }
            setTriageLevel("HIJAU")
            setTriageSkrining("")
        } else {
            setSelectedPoli("")
            setSelectedDokterId("")
            setTriageLevel("")
            setTriageSkrining("")
        }
    }

    async function handleVerifyBPJS() {
        if (!selectedPasien) return

        const identitas = selectedPasien.no_kartu_bpjs || selectedPasien.nik
        if (!identitas) {
            setBpjsError("Pasien tidak memiliki No. Kartu BPJS atau NIK terdaftar.")
            return
        }

        setBpjsChecking(true)
        setBpjsError("")
        setBpjsData(null)
        setIsBpjsVerified(false)

        try {
            const res = await checkPesertaBPJS(
                identitas,
                selectedPasien.no_kartu_bpjs ? "kartu" : "nik"
            )

            if (res.error) {
                setBpjsError(res.error)
            } else if (res.data && res.data.peserta) {
                const peserta = res.data.peserta
                if (peserta.statusPeserta?.keterangan === "AKTIF") {
                    setBpjsData(peserta)
                    setIsBpjsVerified(true)
                } else {
                    setBpjsError(`Status peserta tidak aktif: ${peserta.statusPeserta?.keterangan || "TIDAK AKTIF"}`)
                }
            } else {
                setBpjsError("Data peserta BPJS tidak ditemukan.")
            }
        } catch (err) {
            setBpjsError("Terjadi kesalahan koneksi saat memverifikasi BPJS.")
        } finally {
            setBpjsChecking(false)
        }
    }

    async function handleGenerateSEP() {
        if (!selectedPasien) {
            alert("Silakan pilih pasien terlebih dahulu.")
            return
        }
        const noKartu = selectedPasien.no_kartu_bpjs || (bpjsData && bpjsData.noKartu)
        if (!noKartu) {
            alert("Pasien ini belum memiliki Nomor Kartu BPJS terdaftar.")
            return
        }
        if (!noRujukan) {
            alert("Masukkan Nomor Rujukan terlebih dahulu.")
            return
        }
        if (!selectedPoli) {
            alert("Pilih Poliklinik tujuan terlebih dahulu.")
            return
        }

        setGeneratingSep(true)
        const res = await createSEP(
            noKartu,
            noRujukan,
            "Rujukan Faskes Tingkat 1", // Mock diagnosa
            selectedPoli
        )
        setGeneratingSep(false)

        if (res.error) {
            alert(res.error)
        } else if (res.data && res.data.sep) {
            setNoSep(res.data.sep.noSep)
            alert(`Berhasil menerbitkan SEP BPJS: ${res.data.sep.noSep}`)
        }
    }

    async function onSubmit(formData: FormData) {
        setLoading(true)
        setErrorMsg("")
        
        // Append controlled state values
        formData.set("id_pasien", selectedPasienId)
        formData.set("id_poli", selectedPoli)
        formData.set("id_dokter", selectedDokterId)
        formData.set("pembiayaan", pembiayaan)
        formData.set("tipe_registrasi", tipeRegistrasi)
        formData.set("jenis_pelayanan", jenisPelayanan)
        if (tipeRegistrasi === "BOOKING") {
            formData.set("tgl_booking", tglBooking)
        }
        if (jenisPelayanan === "IGD") {
            formData.set("triage_level", triageLevel)
        }
        if (triageSkrining) {
            formData.set("triage_skrining", triageSkrining)
        }
        
        if (pembiayaan === "BPJS") {
            formData.set("no_sep", noSep)
            formData.set("no_rujukan", noRujukan)
        }

        const res = await createAntrean(formData)
        setLoading(false)
        if (res.error) {
            setErrorMsg(res.error)
        } else {
            setIsOpen(false)
        }
    }

    async function handleStatus(id: string, newStatus: string) {
        await updateStatusAntrean(id, newStatus)
    }

    // Info Kamar Bed Occupancy Stats
    const getKamarStats = () => {
        const stats = {
            VIP: { filled: 0, total: 0 },
            KELAS_1: { filled: 0, total: 0 },
            KELAS_2: { filled: 0, total: 0 },
            KELAS_3: { filled: 0, total: 0 }
        }

        listKamar.forEach(k => {
            const cls = k.kelas as keyof typeof stats
            if (stats[cls]) {
                stats[cls].filled += k.bed_terisi
                stats[cls].total += k.total_bed
            }
        })

        return stats
    }
    const kamarStats = getKamarStats()
    const classLabels: Record<string, string> = {
        VIP: "Kamar VIP",
        KELAS_1: "Kelas 1",
        KELAS_2: "Kelas 2",
        KELAS_3: "Kelas 3"
    }

    const formatDate = (date: Date | string | null) => {
        if (!date) return "-"
        return new Date(date).toLocaleDateString("id-ID", {
            day: "2-digit",
            month: "short"
        })
    }

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight text-slate-900">Pendaftaran & Antrean</h2>
                    <p className="text-slate-500">Daftarkan pasien ke Poliklinik tujuan</p>
                </div>
            </div>

            {/* Real-time Room/Bed Occupancy Widget */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="col-span-1 sm:col-span-4 flex items-center justify-between border-b pb-2 mb-1">
                    <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                        Info Kamar Rawat Inap (Real-time Bed Availability)
                    </h3>
                    <span className="text-xs text-slate-400 font-medium">Auto-synced</span>
                </div>
                {Object.entries(kamarStats).map(([kelas, data]) => {
                    const available = Math.max(0, data.total - data.filled)
                    const percent = data.total > 0 ? (data.filled / data.total) * 100 : 0
                    return (
                        <div key={kelas} className="p-3 bg-slate-50 rounded-lg border border-slate-100 space-y-2">
                            <div className="flex justify-between items-start">
                                <div>
                                    <p className="text-xs font-bold text-slate-700">{classLabels[kelas] || kelas}</p>
                                    <p className="text-[10px] text-slate-500 font-medium">Total: {data.total} Bed</p>
                                </div>
                                <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                    available > 0 ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-red-50 text-red-700 border border-red-200"
                                }`}>
                                    {available} Kosong
                                </span>
                            </div>
                            <div className="space-y-1">
                                <div className="w-full bg-slate-200 rounded-full h-1.5">
                                    <div 
                                        className={`h-1.5 rounded-full transition-all duration-500 ${
                                            percent === 100 ? "bg-rose-500" : (percent > 75 ? "bg-amber-500" : "bg-emerald-500")
                                        }`} 
                                        style={{ width: `${percent}%` }}
                                    />
                                </div>
                                <div className="flex justify-between text-[9px] text-slate-500 font-semibold">
                                    <span>Keterisian: {percent.toFixed(0)}%</span>
                                    <span>{data.filled} Bed Terisi</span>
                                </div>
                            </div>
                        </div>
                    )
                })}
            </div>

            <div className="flex justify-between items-center">
                <div className="invisible h-0"></div> {/* spacer */}
                <div className="flex space-x-3">
                    <Link href="/live" target="_blank">
                        <Button variant="outline" className="text-blue-600 border-blue-200 hover:bg-blue-50 space-x-2">
                            <MonitorPlay className="w-4 h-4" />
                            <span>Monitor Antrean (Publik)</span>
                            <ExternalLink className="w-3 h-3 opacity-50" />
                        </Button>
                    </Link>
                    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
                        <DialogTrigger asChild>
                            <Button>Pendaftaran Antrean Baru</Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
                            <DialogHeader>
                                <DialogTitle>Buat Tiket Antrean</DialogTitle>
                            </DialogHeader>
                            <form action={onSubmit} className="space-y-4 pt-4">
                                {errorMsg && <p className="text-red-500 text-sm">{errorMsg}</p>}

                                <div className="space-y-2">
                                    <Label htmlFor="id_pasien">Pilih Pasien (Cari No RM)</Label>
                                    <Select 
                                        name="id_pasien" 
                                        value={selectedPasienId} 
                                        onValueChange={(val) => {
                                            setSelectedPasienId(val)
                                            setIsBpjsVerified(false)
                                            setBpjsData(null)
                                            setBpjsError("")
                                            setNoSep("")
                                            setNoRujukan("")
                                        }} 
                                        required
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder="Pilih Pasien Terdaftar..." />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {listPasien.map(p => (
                                                <SelectItem key={p.id} value={p.id}>{p.no_rekam_medis} - {p.nama}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label htmlFor="jenis_pelayanan">Jenis Pelayanan</Label>
                                        <Select value={jenisPelayanan} onValueChange={handleJenisPelayananChange}>
                                            <SelectTrigger>
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="RALAN">Rawat Jalan (Ralan)</SelectItem>
                                                <SelectItem value="IGD">Gawat Darurat (IGD)</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="tipe_registrasi">Tipe Pendaftaran</Label>
                                        <Select value={tipeRegistrasi} onValueChange={setTipeRegistrasi}>
                                            <SelectTrigger>
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="WALK_IN">Walk-In (Loket)</SelectItem>
                                                <SelectItem value="BOOKING">Booking (Online)</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>

                                {tipeRegistrasi === "BOOKING" && (
                                    <div className="space-y-2 animate-in slide-in-from-top-1 duration-200">
                                        <Label htmlFor="tgl_booking">Tanggal Rencana Booking</Label>
                                        <Input 
                                            id="tgl_booking"
                                            type="date"
                                            value={tglBooking}
                                            onChange={(e) => setTglBooking(e.target.value)}
                                            required
                                            min={new Date().toISOString().substring(0, 10)}
                                        />
                                    </div>
                                )}

                                <div className="space-y-2">
                                    <Label htmlFor="id_poli">Poliklinik Tujuan</Label>
                                    <Select 
                                        name="id_poli" 
                                        value={selectedPoli} 
                                        onValueChange={(val) => {
                                            setSelectedPoli(val)
                                            setSelectedDokterId("")
                                        }} 
                                        required
                                        disabled={jenisPelayanan === "IGD"}
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder="Pilih Poli..." />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {listPoli.map(p => (
                                                <SelectItem key={p.id} value={p.id}>{p.nama_poli}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="id_dokter">Pilih Dokter</Label>
                                    <Select 
                                        name="id_dokter" 
                                        value={selectedDokterId}
                                        onValueChange={setSelectedDokterId}
                                        required 
                                        disabled={!selectedPoli || jenisPelayanan === "IGD"}
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder={selectedPoli ? "Pilih Dokter..." : "Pilih Poli Terlebih Dahulu"} />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {dokterFiltered.map(d => (
                                                <SelectItem key={d.id} value={d.id}>{d.nama}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                {jenisPelayanan === "IGD" && (
                                    <div className="space-y-4 p-3 bg-red-50 border border-red-200 rounded-lg animate-in slide-in-from-top-1 duration-200">
                                        <div className="space-y-2">
                                            <Label className="text-red-800 font-bold">Klasifikasi Triage IGD</Label>
                                            <div className="grid grid-cols-4 gap-1">
                                                {[
                                                    { level: "MERAH", label: "Merah", bg: "bg-red-600 hover:bg-red-700 text-white font-extrabold text-[10px]" },
                                                    { level: "KUNING", label: "Kuning", bg: "bg-amber-400 hover:bg-amber-500 text-slate-900 font-bold text-[10px]" },
                                                    { level: "HIJAU", label: "Hijau", bg: "bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px]" },
                                                    { level: "HITAM", label: "Hitam", bg: "bg-slate-900 hover:bg-slate-800 text-white font-bold text-[10px]" }
                                                ].map((t) => (
                                                    <Button
                                                        key={t.level}
                                                        type="button"
                                                        className={`${t.bg} h-8 ${triageLevel === t.level ? "ring-2 ring-blue-500 scale-105 border-white border" : "opacity-60"}`}
                                                        onClick={() => setTriageLevel(t.level)}
                                                    >
                                                        {t.label}
                                                    </Button>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <div className="space-y-2">
                                    <Label htmlFor="triage_skrining">
                                        {jenisPelayanan === "IGD" ? "Skrining Keluhan / Triage Medis" : "Skrining Awal Visual / Catatan Nyeri (Opsional)"}
                                    </Label>
                                    <Input
                                        id="triage_skrining"
                                        placeholder={jenisPelayanan === "IGD" ? "Mis. Skala nyeri 8, patah tulang lengan, sesak napas" : "Mis. Pasien nyeri sendi sedang (skala 4)"}
                                        value={triageSkrining}
                                        onChange={(e) => setTriageSkrining(e.target.value)}
                                        required={jenisPelayanan === "IGD"}
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="pembiayaan">Metode Pembayaran</Label>
                                    <Select 
                                        value={pembiayaan} 
                                        onValueChange={(val) => {
                                            setPembiayaan(val)
                                            setIsBpjsVerified(false)
                                            setBpjsData(null)
                                            setBpjsError("")
                                            setNoSep("")
                                            setNoRujukan("")
                                        }}
                                    >
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="UMUM">UMUM / MANDIRI</SelectItem>
                                            <SelectItem value="BPJS">BPJS KESEHATAN</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                {pembiayaan === "BPJS" && (
                                    <div className="space-y-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
                                        <h4 className="text-sm font-bold text-slate-800 flex items-center gap-1.5 border-b pb-2 mb-2">
                                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                            Integrasi Bridging BPJS VClaim
                                        </h4>
                                        {selectedPasien ? (
                                            selectedPasien.no_kartu_bpjs || selectedPasien.nik ? (
                                                <div className="space-y-3">
                                                    {/* Status verifikasi */}
                                                    {!isBpjsVerified && !bpjsChecking && (
                                                        <div className="flex flex-col gap-2 p-3 bg-white border border-slate-200 rounded-lg shadow-sm">
                                                            <div className="flex justify-between items-center">
                                                                <div>
                                                                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wide">ID Pengenal</p>
                                                                    <p className="text-sm font-mono font-bold text-slate-700">
                                                                        {selectedPasien.no_kartu_bpjs ? `No. Kartu: ${selectedPasien.no_kartu_bpjs}` : `NIK: ${selectedPasien.nik}`}
                                                                    </p>
                                                                </div>
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    onClick={handleVerifyBPJS}
                                                                    className="bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1"
                                                                >
                                                                    <ShieldCheck className="w-4 h-4" />
                                                                    <span>Verifikasi</span>
                                                                </Button>
                                                            </div>
                                                            {bpjsError && (
                                                                <p className="text-xs text-red-500 font-medium mt-1 bg-red-50 p-2 rounded border border-red-100 flex items-start gap-1">
                                                                    <ShieldAlert className="w-3.5 h-3.5 text-red-500 shrink-0 mt-0.5" />
                                                                    <span>{bpjsError}</span>
                                                                </p>
                                                            )}
                                                        </div>
                                                    )}

                                                    {bpjsChecking && (
                                                        <div className="flex flex-col items-center justify-center p-6 bg-white border border-slate-200 rounded-lg shadow-sm space-y-2">
                                                            <span className="w-8 h-8 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin"></span>
                                                            <p className="text-xs text-slate-500 font-medium">Menghubungkan ke BPJS VClaim...</p>
                                                        </div>
                                                    )}

                                                    {isBpjsVerified && bpjsData && (
                                                        <div className="relative overflow-hidden rounded-xl border border-emerald-500/30 bg-gradient-to-br from-emerald-600 to-teal-700 text-white p-4 shadow-md animate-in fade-in duration-300">
                                                            <div className="absolute right-[-20px] bottom-[-20px] opacity-10 pointer-events-none">
                                                                <ShieldCheck className="w-32 h-32 text-white" />
                                                            </div>
                                                            
                                                            <div className="flex justify-between items-start border-b border-white/20 pb-2 mb-3">
                                                                <div>
                                                                    <h5 className="text-[9px] uppercase tracking-wider font-extrabold text-emerald-100">KARTU DIGITAL PESERTA</h5>
                                                                    <p className="text-sm font-bold tracking-wide">BPJS KESEHATAN</p>
                                                                </div>
                                                                <span className="text-[9px] px-2 py-0.5 rounded-full bg-white/20 border border-white/10 font-bold">
                                                                    {bpjsData.jenisPeserta?.keterangan || "PBI / PPU"}
                                                                </span>
                                                            </div>
                                                            
                                                            <div className="space-y-2 text-xs">
                                                                <div>
                                                                    <p className="text-[8px] text-emerald-100 uppercase tracking-tight">Nama Lengkap</p>
                                                                    <p className="font-bold text-sm truncate">{bpjsData.nama}</p>
                                                                </div>
                                                                
                                                                <div className="grid grid-cols-2 gap-2">
                                                                    <div>
                                                                        <p className="text-[8px] text-emerald-100 uppercase tracking-tight">Nomor Kartu</p>
                                                                        <p className="font-mono font-bold tracking-wider">{bpjsData.noKartu}</p>
                                                                    </div>
                                                                    <div>
                                                                        <p className="text-[8px] text-emerald-100 uppercase tracking-tight">NIK</p>
                                                                        <p className="font-mono font-bold">{bpjsData.nik}</p>
                                                                    </div>
                                                                </div>
                                                                
                                                                <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-white/10">
                                                                    <div>
                                                                        <p className="text-[8px] text-emerald-100 uppercase tracking-tight">Faskes Tingkat I</p>
                                                                        <p className="font-semibold text-[10px] truncate" title={bpjsData.provUmum?.nmProvider}>
                                                                            {bpjsData.provUmum?.nmProvider || "-"}
                                                                        </p>
                                                                    </div>
                                                                    <div className="text-right">
                                                                        <p className="text-[8px] text-emerald-100 uppercase tracking-tight">Status</p>
                                                                        <span className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-950 bg-white px-2 py-0.5 rounded-full mt-0.5 border border-emerald-200 shadow-sm leading-none">
                                                                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                                                            {bpjsData.statusPeserta?.keterangan}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* Rujukan dan SEP (Hanya jika terverifikasi) */}
                                                    {isBpjsVerified && (
                                                        <div className="space-y-3 pt-3 border-t border-slate-200">
                                                            <div className="space-y-1">
                                                                <Label htmlFor="no_rujukan" className="text-xs font-semibold text-slate-700">No. Rujukan Faskes 1</Label>
                                                                <Input 
                                                                    id="no_rujukan" 
                                                                    placeholder="Mis. 130101010424Y00028"
                                                                    value={noRujukan}
                                                                    onChange={(e) => setNoRujukan(e.target.value)}
                                                                />
                                                            </div>
                                                            <div className="space-y-1">
                                                                <Label htmlFor="no_sep" className="text-xs font-semibold text-slate-700">Nomor SEP (Surat Eligibilitas Peserta)</Label>
                                                                <div className="flex gap-2">
                                                                    <Input 
                                                                       id="no_sep" 
                                                                       placeholder="Otomatis setelah terbit"
                                                                       value={noSep}
                                                                       readOnly
                                                                       className="bg-slate-100 font-mono text-xs text-emerald-800 font-bold border-emerald-200"
                                                                    />
                                                                    <Button 
                                                                       type="button" 
                                                                       variant="secondary"
                                                                       size="sm"
                                                                       onClick={handleGenerateSEP}
                                                                       disabled={generatingSep || !noRujukan}
                                                                    >
                                                                       {generatingSep ? "Memproses..." : "Terbitkan SEP"}
                                                                    </Button>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            ) : (
                                                <div className="text-xs text-red-700 bg-red-50 p-2.5 rounded border border-red-200 flex items-start gap-1.5">
                                                    <ShieldAlert className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
                                                    <p>Pasien belum memiliki No. Kartu BPJS maupun NIK yang terdaftar. Silakan edit profil pasien terlebih dahulu di Master Pasien.</p>
                                                </div>
                                            )
                                        ) : (
                                            <p className="text-xs text-slate-500">Silakan pilih pasien untuk memeriksa kartu BPJS.</p>
                                        )}
                                    </div>
                                )}

                                <Button 
                                    type="submit" 
                                    className="w-full" 
                                    disabled={loading || (pembiayaan === "BPJS" && (!noSep || !isBpjsVerified))}
                                >
                                    {loading ? "Memproses..." : "Daftar & Cetak Antrean"}
                                </Button>
                            </form>
                        </DialogContent>
                    </Dialog>
                </div>
            </div>

            <div className="flex flex-col md:flex-row gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <Input 
                        placeholder="Cari Nama Pasien atau No. RM..." 
                        className="pl-10"
                        value={searchQuery}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
                    />
                </div>
                <div className="flex flex-wrap gap-2">
                    <Select value={filterPoli} onValueChange={setFilterPoli}>
                        <SelectTrigger className="w-[180px]">
                            <SelectValue placeholder="Semua Poli" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="ALL">Semua Poli</SelectItem>
                            {listPoli.map(p => (
                                <SelectItem key={p.id} value={p.nama_poli}>{p.nama_poli}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    <Select value={filterDokter} onValueChange={setFilterDokter}>
                        <SelectTrigger className="w-[180px]">
                            <SelectValue placeholder="Semua Dokter" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="ALL">Semua Dokter</SelectItem>
                            {listDokter.map(d => (
                                <SelectItem key={d.id} value={d.nama}>{d.nama}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    <Select value={filterStatus} onValueChange={setFilterStatus}>
                        <SelectTrigger className="w-[140px]">
                            <SelectValue placeholder="Semua Status" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="ALL">Semua Status</SelectItem>
                            <SelectItem value="MENUNGGU">Menunggu</SelectItem>
                            <SelectItem value="DIPANGGIL">Dipanggil</SelectItem>
                            <SelectItem value="SELESAI">Selesai</SelectItem>
                            <SelectItem value="BATAL">Batal</SelectItem>
                        </SelectContent>
                    </Select>

                    {(searchQuery || filterPoli !== "ALL" || filterDokter !== "ALL" || filterStatus !== "ALL") && (
                        <Button variant="ghost" size="icon" onClick={resetFilters} title="Reset Filter">
                            <X className="w-4 h-4" />
                        </Button>
                    )}
                </div>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Daftar Antrean Hari Ini</CardTitle>
                    <CardDescription>Pantau dan kelola status pemanggilan pasien di seluruh poli.</CardDescription>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>No Antrean</TableHead>
                                <TableHead>Pasien</TableHead>
                                <TableHead>Poli & Dokter</TableHead>
                                <TableHead>Detail Registrasi</TableHead>
                                <TableHead>Waktu</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead className="text-right">Aksi</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredData.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={7} className="text-center text-slate-500 py-6">
                                        {initialData.length === 0 ? "Belum ada pasien mendaftar" : "Tidak ada data yang cocok dengan filter"}
                                    </TableCell>
                                </TableRow>
                            ) : (
                                filteredData.map((antrean) => (
                                    <TableRow key={antrean.id}>
                                        <TableCell>
                                            <span className="text-lg font-bold text-slate-800 bg-slate-100 px-3 py-1 rounded">
                                                {antrean.no_antrean}
                                            </span>
                                        </TableCell>
                                        <TableCell>
                                            <p className="font-medium text-slate-900">{antrean.pasien.nama}</p>
                                            <p className="text-xs text-slate-500">{antrean.pasien.no_rekam_medis}</p>
                                            {antrean.pembiayaan === 'BPJS' ? (
                                                <div className="mt-1 flex flex-col gap-0.5">
                                                    <span className="self-start text-[10px] bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded border border-emerald-200 font-semibold leading-none">
                                                        BPJS KESEHATAN
                                                     </span>
                                                     {antrean.no_sep && (
                                                         <span className="text-[10px] text-slate-500 font-mono mt-0.5">
                                                             SEP: {antrean.no_sep}
                                                         </span>
                                                     )}
                                                </div>
                                            ) : (
                                                <span className="mt-1 inline-block text-[10px] bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded border border-blue-200 font-semibold leading-none">
                                                    UMUM / MANDIRI
                                                </span>
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            <p className="text-sm">{antrean.poli.nama_poli}</p>
                                            <p className="text-xs text-slate-500">{antrean.dokter.nama}</p>
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex flex-col gap-1">
                                                <div className="flex gap-1 flex-wrap">
                                                    {antrean.jenis_pelayanan === "IGD" ? (
                                                        <span className="text-[10px] bg-rose-500 text-white px-2 py-0.5 rounded font-extrabold shadow-sm leading-none">
                                                            IGD
                                                        </span>
                                                    ) : (
                                                        <span className="text-[10px] bg-blue-600 text-white px-2 py-0.5 rounded font-bold shadow-sm leading-none">
                                                            RALAN
                                                        </span>
                                                    )}
                                                    {antrean.tipe_registrasi === "BOOKING" ? (
                                                        <span className="text-[9px] bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded border border-indigo-200 font-bold leading-none">
                                                            BOOKING {antrean.tgl_booking ? `(${formatDate(antrean.tgl_booking)})` : ""}
                                                        </span>
                                                    ) : (
                                                        <span className="text-[9px] bg-slate-50 text-slate-600 px-1.5 py-0.5 rounded border border-slate-200 font-medium leading-none">
                                                            WALK-IN
                                                        </span>
                                                    )}
                                                </div>
                                                {antrean.jenis_pelayanan === "IGD" && antrean.triage_level && (
                                                    <div className="flex items-center gap-1.5">
                                                        <span className={`w-2.5 h-2.5 rounded-full ${
                                                            antrean.triage_level === "MERAH" ? "bg-red-500 animate-pulse" :
                                                            antrean.triage_level === "KUNING" ? "bg-amber-400" :
                                                            antrean.triage_level === "HIJAU" ? "bg-emerald-500" : "bg-neutral-900"
                                                        }`} />
                                                        <span className="text-[10px] font-bold text-slate-700">Triage: {antrean.triage_level}</span>
                                                    </div>
                                                )}
                                                {antrean.triage_skrining && (
                                                    <p className="text-[10px] text-slate-500 italic max-w-[200px] truncate" title={antrean.triage_skrining}>
                                                        Skrining: "{antrean.triage_skrining}"
                                                    </p>
                                                )}
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-sm">
                                            {new Date(antrean.tanggal).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                                        </TableCell>
                                        <TableCell>
                                            <span className={`inline-flex items-center rounded-md px-2 py-1 text-xs font-medium ring-1 ring-inset ${antrean.status === 'MENUNGGU' ? 'bg-yellow-50 text-yellow-800 ring-yellow-600/20' :
                                                antrean.status === 'DIPANGGIL' ? 'bg-blue-50 text-blue-700 ring-blue-700/10' :
                                                    antrean.status === 'SELESAI' ? 'bg-green-50 text-green-700 ring-green-600/20' :
                                                        'bg-red-50 text-red-700 ring-red-600/10'
                                                }`}>
                                                {antrean.status}
                                            </span>
                                        </TableCell>
                                        <TableCell className="text-right space-x-2">
                                            {antrean.status === 'MENUNGGU' && (
                                                <Button variant="outline" size="sm" onClick={() => handleStatus(antrean.id, 'DIPANGGIL')}>
                                                    Panggil
                                                </Button>
                                            )}
                                            {antrean.status === 'DIPANGGIL' && (
                                                <Button variant="default" className="bg-green-600 hover:bg-green-700" size="sm" onClick={() => handleStatus(antrean.id, 'SELESAI')}>
                                                    Selesai
                                                </Button>
                                            )}
                                            {antrean.status !== 'BATAL' && antrean.status !== 'SELESAI' && (
                                                <Button variant="destructive" size="sm" onClick={() => handleStatus(antrean.id, 'BATAL')}>
                                                    Batal
                                                </Button>
                                            )}
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    )
}
