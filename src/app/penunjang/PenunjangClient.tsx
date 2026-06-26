"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { 
    Search, CheckCircle2, AlertTriangle, Printer, Trash2, ShieldCheck,
    FlaskConical, Activity, ClipboardList, Clock, FileText, User, UserCheck, X
} from "lucide-react"
import { useHospitalSettings } from "@/components/providers/HospitalSettingsProvider"
import { submitHasilPenunjang, cancelPermintaanPenunjang } from "@/actions/penunjang"

// Types
type PenunjangItem = {
    id: string
    id_permintaan: string
    nama_pemeriksaan: string
    tarif: number
    nilai_rujukan: string | null
    satuan: string | null
    hasil_nilai: string | null
    hasil_kesimpulan: string | null
}

type Permintaan = {
    id: string
    jenis: string // LABORATORIUM, RADIOLOGI
    id_pasien: string
    id_dokter: string
    id_antrean: string | null
    id_admisi: string | null
    status: string // PENDING, SELESAI, BATAL
    catatan: string | null
    petugas_nama: string | null
    createdAt: Date | string
    updatedAt: Date | string
    pasien: {
        nama: string
        no_rekam_medis: string
        nik: string
        tgl_lahir: Date | string
        alamat: string | null
    }
    dokter: {
        nama: string
        spesialisasi: string
    }
    antrean?: {
        poli: { nama_poli: string }
    } | null
    admisi?: {
        kamar: { nama_kamar: string; kelas: string }
    } | null
    items: PenunjangItem[]
}

interface PenunjangProps {
    initialData: Permintaan[]
}

export default function PenunjangClient({ initialData }: PenunjangProps) {
    const { hospitalName, hospitalAddress, hospitalPhone } = useHospitalSettings()
    const router = useRouter()
    const { data: session } = useSession()
    const userRole = session?.user?.role || "GUEST"
    const isDoctorOrAdminOrFarmasi = ["ADMIN", "DOKTER", "FARMASI"].includes(userRole)

    // Filter states
    const [searchQuery, setSearchQuery] = useState("")
    const [filterStatus, setFilterStatus] = useState("ALL") // ALL, PENDING, SELESAI, BATAL
    const [activeTab, setActiveTab] = useState<"LABORATORIUM" | "RADIOLOGI">("LABORATORIUM")

    // Modal & Selection states
    const [selectedRequest, setSelectedRequest] = useState<Permintaan | null>(null)
    const [activePrintRequest, setActivePrintRequest] = useState<Permintaan | null>(null)
    const [isInputOpen, setIsInputOpen] = useState(false)
    const [loadingSubmit, setLoadingSubmit] = useState(false)

    // Form inputs state
    const [petugasNama, setPetugasNama] = useState(session?.user?.name || "")
    const [resultsState, setResultsState] = useState<{ [itemId: string]: { value: string; conclusion?: string } }>({})

    // Filtered data
    const filteredData = initialData.filter(req => {
        if (req.jenis !== activeTab) return false
        
        const matchesSearch = req.pasien.nama.toLowerCase().includes(searchQuery.toLowerCase()) || 
                              req.pasien.no_rekam_medis.toLowerCase().includes(searchQuery.toLowerCase())
        const matchesStatus = filterStatus === "ALL" || req.status === filterStatus

        return matchesSearch && matchesStatus
    })

    const handleOpenInput = (req: Permintaan) => {
        setSelectedRequest(req)
        setPetugasNama(session?.user?.name || "")
        
        // Initialize results state with existing values if any
        const initialResults: any = {}
        req.items.forEach(item => {
            initialResults[item.id] = {
                value: item.hasil_nilai || "",
                conclusion: item.hasil_kesimpulan || "Normal"
            }
        })
        setResultsState(initialResults)
        setIsInputOpen(true)
    }

    const onSubmitResults = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!selectedRequest || !petugasNama) {
            alert("Nama petugas pengisi harus diisi.")
            return
        }

        const itemsPayload = selectedRequest.items.map(item => {
            const state = resultsState[item.id] || { value: "", conclusion: "Normal" }
            return {
                id: item.id,
                hasil_nilai: state.value,
                hasil_kesimpulan: state.conclusion
            }
        })

        if (itemsPayload.some(i => !i.hasil_nilai.trim())) {
            alert("Harap isi seluruh hasil pemeriksaan.")
            return
        }

        setLoadingSubmit(true)
        const res = await submitHasilPenunjang(selectedRequest.id, petugasNama, itemsPayload)
        setLoadingSubmit(false)

        if (res.error) {
            alert(res.error)
        } else {
            setIsInputOpen(false)
            router.refresh()
        }
    }

    const handleCancelRequest = async (reqId: string) => {
        const confirm = window.confirm("Apakah Anda yakin ingin membatalkan permintaan pemeriksaan penunjang ini?")
        if (!confirm) return

        const res = await cancelPermintaanPenunjang(reqId)
        if (res.error) {
            alert(res.error)
        } else {
            router.refresh()
        }
    }

    const handlePrintReport = (req: Permintaan) => {
        setActivePrintRequest(req)
        setTimeout(() => {
            window.print()
        }, 300)
    }

    const formatRp = (angka: number) => {
        return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(angka)
    }

    const formatDate = (date: Date | string) => {
        return new Date(date).toLocaleString('id-ID', {
            day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
        })
    }

    const calculateAge = (tglLahir: Date | string) => {
        return new Date().getFullYear() - new Date(tglLahir).getFullYear()
    }

    return (
        <div className="space-y-6">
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
                    }
                    .print\\:hidden {
                        display: none !important;
                    }
                }
            `}</style>

            <div className="flex justify-between items-center print:hidden">
                <div>
                    <h2 className="text-3xl font-extrabold tracking-tight text-slate-900">Penunjang Medis</h2>
                    <p className="text-slate-500 mt-1">Laboratorium Patologi Klinik & Instalasi Radiologi/Imaging</p>
                </div>
            </div>

            <Tabs value={activeTab} onValueChange={(val: any) => {
                setActiveTab(val)
                setFilterStatus("ALL")
                setSearchQuery("")
            }} className="w-full print:hidden">
                <TabsList className="grid grid-cols-2 w-full max-w-[480px] bg-slate-100 p-1 rounded-xl h-12 shadow-sm border border-slate-200/50">
                    <TabsTrigger value="LABORATORIUM" className="rounded-lg font-semibold py-2">
                        <FlaskConical className="w-4 h-4 mr-2" /> Laboratorium
                    </TabsTrigger>
                    <TabsTrigger value="RADIOLOGI" className="rounded-lg font-semibold py-2">
                        <Activity className="w-4 h-4 mr-2" /> Radiologi & Scan
                    </TabsTrigger>
                </TabsList>

                {/* Dashboard Stats */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-6">
                    <Card className="bg-blue-50 border-blue-200">
                        <CardContent className="pt-4 text-center">
                            <div className="text-sm font-semibold text-blue-700">Total Permintaan</div>
                            <div className="text-2xl font-extrabold text-blue-900 mt-1">
                                {initialData.filter(r => r.jenis === activeTab).length} Order
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="bg-amber-50 border-amber-200">
                        <CardContent className="pt-4 text-center">
                            <div className="text-sm font-semibold text-amber-700">Menunggu Hasil</div>
                            <div className="text-2xl font-extrabold text-amber-900 mt-1">
                                {initialData.filter(r => r.jenis === activeTab && r.status === "PENDING").length} Antrean
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="bg-emerald-50 border-emerald-200">
                        <CardContent className="pt-4 text-center">
                            <div className="text-sm font-semibold text-emerald-700">Selesai Diperiksa</div>
                            <div className="text-2xl font-extrabold text-emerald-900 mt-1">
                                {initialData.filter(r => r.jenis === activeTab && r.status === "SELESAI").length} Pasien
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="bg-rose-50 border-rose-200">
                        <CardContent className="pt-4 text-center">
                            <div className="text-sm font-semibold text-rose-700">Order Dibatalkan</div>
                            <div className="text-2xl font-extrabold text-rose-900 mt-1">
                                {initialData.filter(r => r.jenis === activeTab && r.status === "BATAL").length} Kasus
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Filters Row */}
                <div className="flex flex-col md:flex-row gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm mt-6">
                    <div className="flex-1 relative w-full">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <Input
                            placeholder="Cari berdasarkan nama pasien atau no RM..."
                            className="pl-10 border-slate-200 w-full"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                    <div className="flex gap-2">
                        <Select value={filterStatus} onValueChange={setFilterStatus}>
                            <SelectTrigger className="w-[180px]">
                                <SelectValue placeholder="Semua Status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="ALL">Semua Status</SelectItem>
                                <SelectItem value="PENDING">Menunggu Hasil</SelectItem>
                                <SelectItem value="SELESAI">Selesai</SelectItem>
                                <SelectItem value="BATAL">Dibatalkan</SelectItem>
                            </SelectContent>
                        </Select>

                        {(searchQuery || filterStatus !== "ALL") && (
                            <Button variant="ghost" size="icon" onClick={() => { setSearchQuery(""); setFilterStatus("ALL"); }}>
                                <X className="w-4 h-4" />
                            </Button>
                        )}
                    </div>
                </div>

                {/* TAB CONTENT: Laboratorium & Radiologi Tables */}
                <TabsContent value={activeTab} className="mt-4 space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg">
                                Antrean Pemeriksaan {activeTab === "LABORATORIUM" ? "Laboratorium Klinik" : "Radiologi & Scan"}
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Waktu Request</TableHead>
                                        <TableHead>Pasien / No. RM</TableHead>
                                        <TableHead>Dokter & Layanan Asal</TableHead>
                                        <TableHead>Daftar Pemeriksaan</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="text-right">Aksi</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredData.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={6} className="text-center py-10 text-slate-400 italic">
                                                Tidak ada antrean permintaan penunjang saat ini.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        filteredData.map((req) => (
                                            <TableRow key={req.id} className="hover:bg-slate-50/50">
                                                <TableCell className="text-xs font-medium">
                                                    {formatDate(req.createdAt)}
                                                </TableCell>
                                                <TableCell>
                                                    <div className="font-semibold text-slate-900">{req.pasien.nama}</div>
                                                    <div className="text-xs text-slate-500 font-mono">RM: {req.pasien.no_rekam_medis} | Usia: {calculateAge(req.pasien.tgl_lahir)} th</div>
                                                </TableCell>
                                                <TableCell>
                                                    <div className="font-medium text-slate-700">Dr. {req.dokter.nama}</div>
                                                    <div className="text-xs text-slate-500 font-medium">
                                                        {req.admisi ? (
                                                            <Badge variant="secondary" className="text-[10px] py-0">{req.admisi.kamar.nama_kamar} ({req.admisi.kamar.kelas})</Badge>
                                                        ) : (
                                                            <Badge variant="outline" className="text-[10px] py-0 bg-blue-50 text-blue-700">{req.antrean?.poli.nama_poli || "Rawat Jalan"}</Badge>
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <div className="flex flex-wrap gap-1 max-w-xs">
                                                        {req.items.map((item) => (
                                                            <span key={item.id} className="text-[10px] bg-slate-100 border px-1.5 py-0.5 rounded font-semibold text-slate-700 whitespace-nowrap">
                                                                {item.nama_pemeriksaan}
                                                            </span>
                                                        ))}
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    {req.status === "PENDING" && (
                                                        <Badge className="bg-amber-50 text-amber-700 border border-amber-200">
                                                            Pending
                                                        </Badge>
                                                    )}
                                                    {req.status === "SELESAI" && (
                                                        <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                            Selesai
                                                        </Badge>
                                                    )}
                                                    {req.status === "BATAL" && (
                                                        <Badge className="bg-rose-50 text-rose-700 border border-rose-200">
                                                            Dibatalkan
                                                        </Badge>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-right space-x-1.5 whitespace-nowrap">
                                                    {req.status === "PENDING" && isDoctorOrAdminOrFarmasi && (
                                                        <>
                                                            <Button onClick={() => handleOpenInput(req)} className="bg-blue-600 hover:bg-blue-700 text-white font-semibold" size="sm">
                                                                Input Hasil
                                                            </Button>
                                                            <Button onClick={() => handleCancelRequest(req.id)} variant="ghost" className="text-red-500 hover:text-red-700 hover:bg-red-50" size="sm">
                                                                <Trash2 className="w-4 h-4" />
                                                            </Button>
                                                        </>
                                                    )}
                                                    {req.status === "SELESAI" && (
                                                        <Button onClick={() => handlePrintReport(req)} variant="outline" className="border-slate-300 hover:bg-slate-50" size="sm">
                                                            <Printer className="w-4 h-4 mr-1.5 text-slate-600" /> Cetak Hasil
                                                        </Button>
                                                    )}
                                                    {req.status === "BATAL" && (
                                                        <span className="text-xs text-slate-400 italic">No Action</span>
                                                    )}
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>

            {/* MODAL INPUT HASIL PEMERIKSAAN */}
            <Dialog open={isInputOpen} onOpenChange={setIsInputOpen}>
                <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Input Hasil Pemeriksaan Klinis ({activeTab})</DialogTitle>
                    </DialogHeader>
                    {selectedRequest && (
                        <form onSubmit={onSubmitResults} className="space-y-4 pt-2">
                            <div className="grid grid-cols-2 gap-4 p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                                <div><strong>Pasien:</strong> {selectedRequest.pasien.nama}</div>
                                <div><strong>No. RM:</strong> {selectedRequest.pasien.no_rekam_medis}</div>
                                <div><strong>Dokter Pengirim:</strong> Dr. {selectedRequest.dokter.nama}</div>
                                <div>
                                    <strong>Ruang / Unit:</strong>{" "}
                                    {selectedRequest.admisi ? selectedRequest.admisi.kamar.nama_kamar : selectedRequest.antrean?.poli.nama_poli || "Ralan"}
                                </div>
                                {selectedRequest.catatan && (
                                    <div className="col-span-2 mt-1 p-1.5 bg-blue-50/50 text-blue-900 border border-blue-100 rounded">
                                        <strong>Catatan Indikasi Dokter:</strong> "{selectedRequest.catatan}"
                                    </div>
                                )}
                            </div>

                            {activeTab === "LABORATORIUM" ? (
                                <div className="space-y-3">
                                    <Label className="text-xs uppercase text-slate-500 font-bold tracking-wider">Item Detail Hasil Lab</Label>
                                    <div className="border border-slate-200 rounded-lg overflow-hidden text-xs">
                                        <div className="grid grid-cols-[1.5fr_1fr_1fr_1.2fr] bg-slate-50 p-2.5 font-bold border-b border-slate-200 text-slate-700 gap-2">
                                            <div>Parameter Tes</div>
                                            <div className="text-center">Rentang Normal</div>
                                            <div className="text-center">Hasil</div>
                                            <div className="text-right">Kondisi / Kesimpulan</div>
                                        </div>
                                        <div className="divide-y divide-slate-100 bg-white">
                                            {selectedRequest.items.map((item) => {
                                                const state = resultsState[item.id] || { value: "", conclusion: "Normal" }
                                                return (
                                                    <div key={item.id} className="grid grid-cols-[1.5fr_1fr_1fr_1.2fr] p-2.5 items-center gap-2">
                                                        <div className="font-bold text-slate-700 truncate" title={item.nama_pemeriksaan}>{item.nama_pemeriksaan}</div>
                                                        <div className="text-center text-slate-500">
                                                            {item.nilai_rujukan} <span className="text-[10px] ml-0.5">{item.satuan}</span>
                                                        </div>
                                                        <div className="flex justify-center w-full">
                                                            <Input
                                                                value={state.value}
                                                                onChange={(e) => setResultsState({
                                                                    ...resultsState,
                                                                    [item.id]: { ...state, value: e.target.value }
                                                                })}
                                                                placeholder="Nilai"
                                                                className="h-8 text-center w-full max-w-[100px] font-bold"
                                                                required
                                                            />
                                                        </div>
                                                        <div className="flex justify-end w-full">
                                                            <select
                                                                value={state.conclusion}
                                                                onChange={(e) => setResultsState({
                                                                    ...resultsState,
                                                                    [item.id]: { ...state, conclusion: e.target.value }
                                                                })}
                                                                className="h-8 text-xs border rounded px-2 bg-white w-full max-w-[130px]"
                                                            >
                                                                <option value="Normal">Normal</option>
                                                                <option value="Tinggi">Tinggi / Elevated</option>
                                                                <option value="Rendah">Rendah / Low</option>
                                                                <option value="Abnormal">Abnormal Patologis</option>
                                                            </select>
                                                        </div>
                                                    </div>
                                                )
                                            })}
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    <Label className="text-xs uppercase text-slate-500 font-bold tracking-wider">Hasil Bacaan Foto / Scanner</Label>
                                    {selectedRequest.items.map((item) => {
                                        const state = resultsState[item.id] || { value: "", conclusion: "Normal" }
                                        return (
                                            <div key={item.id} className="space-y-2 border border-slate-200 p-3 rounded-lg bg-white shadow-sm">
                                                <div className="font-bold text-slate-800 border-b pb-1 text-sm flex justify-between">
                                                    <span>Pemeriksaan: {item.nama_pemeriksaan}</span>
                                                    <span className="text-xs text-slate-400 font-mono">Tarif: {formatRp(item.tarif)}</span>
                                                </div>
                                                <div className="space-y-1">
                                                    <Label className="text-[10px] text-slate-500 uppercase">Deskripsi Interpretasi Foto Klinis</Label>
                                                    <Textarea
                                                        rows={4}
                                                        value={state.value}
                                                        onChange={(e) => setResultsState({
                                                            ...resultsState,
                                                            [item.id]: { ...state, value: e.target.value }
                                                        })}
                                                        placeholder="Ketik deskripsi pembacaan citra radiologi (findings) secara lengkap di sini..."
                                                        required
                                                    />
                                                </div>
                                                <div className="space-y-1">
                                                    <Label className="text-[10px] text-slate-500 uppercase">Kesimpulan Diagnosa (Kesan)</Label>
                                                    <Input
                                                        value={state.conclusion || ""}
                                                        onChange={(e) => setResultsState({
                                                            ...resultsState,
                                                            [item.id]: { ...state, conclusion: e.target.value }
                                                        })}
                                                        placeholder="Kesan: Kardiomegali / Bronkopneumonia / Tak tampak kelainan"
                                                        required
                                                    />
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            )}

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <Label htmlFor="petugas-nama">Petugas Pemeriksa (Analis/Radiografer)</Label>
                                    <Input
                                        id="petugas-nama"
                                        value={petugasNama}
                                        onChange={(e) => setPetugasNama(e.target.value)}
                                        placeholder="Nama analis pelaksana"
                                        required
                                    />
                                </div>
                            </div>

                            <DialogFooter>
                                <Button type="button" variant="outline" onClick={() => setIsInputOpen(false)} disabled={loadingSubmit}>
                                    Batal
                                </Button>
                                <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white font-semibold" disabled={loadingSubmit}>
                                    {loadingSubmit ? "Menyimpan..." : "Simpan Hasil & Selesaikan"}
                                </Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>

            {/* PRINT-FRIENDLY POPUP VIEW */}
            {activePrintRequest && (
                <div className="hidden print:block print-section p-8 bg-white max-w-3xl mx-auto space-y-6">
                    <div className="flex justify-between items-start border-b-2 border-slate-900 pb-4">
                        <div>
                            <h1 className="text-2xl font-black uppercase tracking-tight text-slate-900">{hospitalName}</h1>
                            <p className="text-xs text-slate-500">Instalasi Laboratorium & Radiologi Terpadu</p>
                            <p className="text-xs text-slate-500">{hospitalAddress} | Telp: {hospitalPhone}</p>
                        </div>
                        <div className="text-right pl-6 border-l border-slate-300">
                            <h2 className="text-lg font-bold text-slate-800">
                                LAPORAN HASIL {activePrintRequest.jenis}
                            </h2>
                            <p className="text-xs font-mono text-slate-500 mt-1">ID-REQ: {activePrintRequest.id.substring(0, 10).toUpperCase()}</p>
                            <p className="text-xs text-slate-500">Tanggal: {formatDate(activePrintRequest.updatedAt)}</p>
                        </div>
                    </div>

                    {/* Patient and Header info */}
                    <div className="grid grid-cols-2 gap-6 text-xs bg-slate-50 p-4 rounded-lg border">
                        <div className="space-y-1">
                            <p className="font-bold text-slate-400 uppercase tracking-wider">PASIEN:</p>
                            <p className="text-sm font-bold text-slate-900">{activePrintRequest.pasien.nama}</p>
                            <p>No. RM: {activePrintRequest.pasien.no_rekam_medis}</p>
                            <p>NIK Pasien: {activePrintRequest.pasien.nik}</p>
                            <p>Tgl Lahir / Usia: {new Date(activePrintRequest.pasien.tgl_lahir).toLocaleDateString("id-ID")} ({calculateAge(activePrintRequest.pasien.tgl_lahir)} tahun)</p>
                            {activePrintRequest.pasien.alamat && <p>Alamat: {activePrintRequest.pasien.alamat}</p>}
                        </div>
                        <div className="space-y-1 text-right">
                            <p className="font-bold text-slate-400 uppercase tracking-wider">PENGIRIM & LAYANAN:</p>
                            <p className="font-bold text-slate-900">Dr. {activePrintRequest.dokter.nama}</p>
                            <p>Spesialisasi: {activePrintRequest.dokter.spesialisasi}</p>
                            <p className="mt-2">
                                <strong>Layanan Asal:</strong>{" "}
                                {activePrintRequest.admisi ? (
                                    <span className="font-semibold text-slate-800">Rawat Inap - {activePrintRequest.admisi.kamar.nama_kamar} ({activePrintRequest.admisi.kamar.kelas})</span>
                                ) : (
                                    <span className="font-semibold text-slate-800">Rawat Jalan - {activePrintRequest.antrean?.poli.nama_poli || "Poli Umum"}</span>
                                )}
                            </p>
                            {activePrintRequest.catatan && (
                                <p className="text-[10px] text-slate-500 italic mt-2">Catatan Pengirim: "{activePrintRequest.catatan}"</p>
                            )}
                        </div>
                    </div>

                    {/* Findings Table */}
                    <div className="border-t border-slate-900 pt-4">
                        {activePrintRequest.jenis === "LABORATORIUM" ? (
                            <table className="w-full text-xs border-collapse">
                                <thead>
                                    <tr className="border-b-2 border-slate-300 font-bold text-slate-800 text-left">
                                        <th className="pb-2">Parameter Pemeriksaan</th>
                                        <th className="pb-2 text-center">Nilai Rujukan Normal</th>
                                        <th className="pb-2 text-center">Hasil Nilai Pasien</th>
                                        <th className="pb-2 text-right">Kondisi / Kesimpulan</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200 text-slate-700">
                                    {activePrintRequest.items.map((item) => (
                                        <tr key={item.id}>
                                            <td className="py-2.5 font-semibold text-slate-800">{item.nama_pemeriksaan}</td>
                                            <td className="py-2.5 text-center text-slate-500">{item.nilai_rujukan} {item.satuan}</td>
                                            <td className="py-2.5 text-center font-bold text-slate-900">{item.hasil_nilai} {item.satuan}</td>
                                            <td className="py-2.5 text-right font-semibold">
                                                {item.hasil_kesimpulan === "Normal" ? (
                                                    <span className="text-emerald-700">NORMAL</span>
                                                ) : (
                                                    <span className="text-rose-700 uppercase">{item.hasil_kesimpulan || "ABNORMAL"}</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        ) : (
                            <div className="space-y-6">
                                <h3 className="font-bold text-sm text-slate-800 border-b pb-1 uppercase tracking-wider">Laporan Eksplanasi Radiologis</h3>
                                {activePrintRequest.items.map((item) => (
                                    <div key={item.id} className="space-y-3 bg-slate-50/50 p-4 rounded border">
                                        <div className="flex justify-between border-b pb-1 text-slate-700 font-bold text-xs">
                                            <span>PEMERIKSAAN: {item.nama_pemeriksaan}</span>
                                        </div>
                                        <div className="space-y-1.5 text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
                                            <strong>Temuan Klinis (Findings):</strong>
                                            <p className="bg-white p-2.5 border rounded">{item.hasil_nilai}</p>
                                        </div>
                                        <div className="text-xs text-slate-900">
                                            <strong>Kesimpulan Diagnosa (Kesan/Impression):</strong>
                                            <p className="mt-1 font-bold text-blue-900 uppercase">"{item.hasil_kesimpulan || "-"}"</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Sign-off section */}
                    <div className="flex justify-between items-end pt-12 border-t border-slate-200">
                        <div className="text-[10px] text-slate-400 italic">
                            * Dokumen laporan ini diterbitkan secara elektronik oleh SIMRS V1 atas otorisasi petugas laboran/radiografer yang bertanda tangan.
                        </div>
                        <div className="text-center w-52 text-xs">
                            <p className="text-slate-500 mb-12">Petugas Pemeriksa Pelaksana,</p>
                            <p className="font-bold border-b border-slate-900 pb-1">{activePrintRequest.petugas_nama || "N/A"}</p>
                            <p className="text-[10px] text-slate-400 uppercase font-semibold mt-0.5">{activePrintRequest.jenis} ANALYST STAFF</p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
