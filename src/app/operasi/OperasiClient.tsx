"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { 
    Search, Plus, Calendar, Clock, Scissors, 
    Printer, Trash2, ShieldAlert, AlertTriangle, CheckCircle2, User, X 
} from "lucide-react"
import { useHospitalSettings } from "@/components/providers/HospitalSettingsProvider"
import { createOperasi, submitRealisasiOperasi, cancelOperasi } from "@/actions/operasi"

type Doctor = {
    id: string
    nama: string
    spesialisasi: string
}

type Patient = {
    id: string
    nama: string
    no_rekam_medis: string
    nik: string
}

type ActiveAdmisi = {
    id: string
    no_admisi: string
    pasien?: { nama: string }
    kamar: { nama_kamar: string; kelas: string }
}

type ActiveAntrean = {
    id: string
    no_antrean: number
    pasien?: { nama: string }
    poli: { nama_poli: string }
}

type OperasiItem = {
    id: string
    no_operasi: string
    jenis: string
    id_pasien: string
    id_dokter_operator: string
    id_dokter_anestesi: string | null
    id_dokter_anak: string | null
    nama_tindakan: string
    tgl_rencana: Date | string
    tgl_realisasi: Date | string | null
    status: string
    biaya_operasi: number
    biaya_anestesi: number
    biaya_sewa_ok: number
    total_biaya: number
    catatan: string | null
    hasil_kesimpulan: string | null
    petugas_nama: string | null
    pasien: Patient
    dokterOperator: Doctor
    dokterAnestesi: Doctor | null
    dokterAnak: Doctor | null
    admisi?: ActiveAdmisi | null
    antrean?: ActiveAntrean | null
}

interface Props {
    initialData: OperasiItem[]
    listDokter: Doctor[]
    listPasien: Patient[]
    activeAdmisi: any[]
    activeAntrean: any[]
}

export default function OperasiClient({ initialData, listDokter, listPasien, activeAdmisi, activeAntrean }: Props) {
    const { hospitalName, hospitalAddress, hospitalPhone } = useHospitalSettings()
    const router = useRouter()
    const { data: session } = useSession()
    const userRole = session?.user?.role || "GUEST"
    const isClinical = ["ADMIN", "DOKTER"].includes(userRole)

    // Filter states
    const [searchQuery, setSearchQuery] = useState("")
    const [filterStatus, setFilterStatus] = useState("ALL") // ALL, PENDING, SELESAI, BATAL
    const [activeTab, setActiveTab] = useState<"OPERASI" | "VK">("OPERASI")

    // Modals state
    const [isScheduleOpen, setIsScheduleOpen] = useState(false)
    const [isRealizeOpen, setIsRealizeOpen] = useState(false)
    const [activeReport, setActiveReport] = useState<OperasiItem | null>(null)
    const [selectedOp, setSelectedOp] = useState<OperasiItem | null>(null)

    // Form: Create Operation state
    const [opJenis, setOpJenis] = useState<"OPERASI" | "VK">("OPERASI")
    const [opPatientId, setOpPatientId] = useState("")
    const [opContext, setOpContext] = useState("NONE") // NONE, RANAP, RALAN
    const [opContextId, setOpContextId] = useState("") // admisiId or antreanId
    const [opDokterOperatorId, setOpDokterOperatorId] = useState("")
    const [opDokterAnestesiId, setOpDokterAnestesiId] = useState("NONE")
    const [opDokterAnakId, setOpDokterAnakId] = useState("NONE")
    const [opTindakan, setOpTindakan] = useState("")
    const [opTglRencana, setOpTglRencana] = useState("")
    const [opCatatan, setOpCatatan] = useState("")
    const [opBiayaTindakan, setOpBiayaTindakan] = useState(0)
    const [opBiayaAnestesi, setOpBiayaAnestesi] = useState(0)
    const [opBiayaSewaOk, setOpBiayaSewaOk] = useState(0)
    const [loadingCreate, setLoadingCreate] = useState(false)

    // Form: Realization state
    const [realTgl, setRealTgl] = useState("")
    const [realKesimpulan, setRealKesimpulan] = useState("")
    const [realPetugas, setRealPetugas] = useState(session?.user?.name || "")
    const [realBiayaTindakan, setRealBiayaTindakan] = useState(0)
    const [realBiayaAnestesi, setRealBiayaAnestesi] = useState(0)
    const [realBiayaSewaOk, setRealBiayaSewaOk] = useState(0)
    const [loadingRealize, setLoadingRealize] = useState(false)

    // Filtered data
    const filteredData = initialData.filter(item => {
        if (item.jenis !== activeTab) return false
        const matchesSearch = item.pasien.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
                              item.pasien.no_rekam_medis.toLowerCase().includes(searchQuery.toLowerCase()) ||
                              item.nama_tindakan.toLowerCase().includes(searchQuery.toLowerCase())
        const matchesStatus = filterStatus === "ALL" || item.status === filterStatus
        return matchesSearch && matchesStatus
    })

    const handleOpenRealize = (item: OperasiItem) => {
        setSelectedOp(item)
        setRealTgl(new Date().toISOString().substring(0, 16))
        setRealKesimpulan("")
        setRealPetugas(session?.user?.name || "")
        setRealBiayaTindakan(item.biaya_operasi)
        setRealBiayaAnestesi(item.biaya_anestesi)
        setRealBiayaSewaOk(item.biaya_sewa_ok)
        setIsRealizeOpen(true)
    }

    const onSubmitSchedule = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!opPatientId || !opDokterOperatorId || !opTindakan || !opTglRencana) {
            alert("Harap isi semua kolom utama.")
            return
        }

        setLoadingCreate(true)
        const res = await createOperasi({
            jenis: opJenis,
            id_pasien: opPatientId,
            id_dokter_operator: opDokterOperatorId,
            id_dokter_anestesi: opDokterAnestesiId === "NONE" ? null : opDokterAnestesiId,
            id_dokter_anak: opDokterAnakId === "NONE" ? null : opDokterAnakId,
            nama_tindakan: opTindakan,
            tgl_rencana: opTglRencana,
            catatan: opCatatan,
            biaya_operasi: opBiayaTindakan,
            biaya_anestesi: opBiayaAnestesi,
            biaya_sewa_ok: opBiayaSewaOk,
            id_antrean: opContext === "RALAN" ? opContextId : null,
            id_admisi: opContext === "RANAP" ? opContextId : null
        })
        setLoadingCreate(false)

        if (res.error) {
            alert(res.error)
        } else {
            setIsScheduleOpen(false)
            setOpPatientId("")
            setOpTindakan("")
            setOpCatatan("")
            router.refresh()
        }
    }

    const onSubmitRealize = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!selectedOp || !realTgl || !realKesimpulan || !realPetugas) {
            alert("Lengkapi tgl realisasi, laporan kesimpulan, dan nama petugas.")
            return
        }

        setLoadingRealize(true)
        const res = await submitRealisasiOperasi(selectedOp.id, {
            tgl_realisasi: realTgl,
            hasil_kesimpulan: realKesimpulan,
            petugas_nama: realPetugas,
            biaya_operasi: realBiayaTindakan,
            biaya_anestesi: realBiayaAnestesi,
            biaya_sewa_ok: realBiayaSewaOk
        })
        setLoadingRealize(false)

        if (res.error) {
            alert(res.error)
        } else {
            setIsRealizeOpen(false)
            router.refresh()
        }
    }

    const handleCancel = async (id: string) => {
        if (!window.confirm("Apakah Anda yakin ingin membatalkan jadwal operasi/VK ini?")) return
        const res = await cancelOperasi(id)
        if (res.error) {
            alert(res.error)
        } else {
            router.refresh()
        }
    }

    const handlePrintReport = (item: OperasiItem) => {
        setActiveReport(item)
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
                    <h2 className="text-3xl font-extrabold tracking-tight text-slate-900">Bedah & Kamar Bersalin (VK)</h2>
                    <p className="text-slate-500 mt-1">Manajemen Penjadwalan Operasi, Tindakan Persalinan, & Otorisasi Laporan Bedah</p>
                </div>
                {isClinical && (
                    <Button onClick={() => { setOpJenis(activeTab); setIsScheduleOpen(true); }} className="bg-blue-600 hover:bg-blue-700 text-white font-semibold">
                        <Plus className="w-4 h-4 mr-2" /> Jadwalkan {activeTab === "OPERASI" ? "Operasi" : "VK / Lahiran"}
                    </Button>
                )}
            </div>

            <Tabs value={activeTab} onValueChange={(val: any) => {
                setActiveTab(val)
                setFilterStatus("ALL")
                setSearchQuery("")
            }} className="w-full print:hidden">
                <TabsList className="grid grid-cols-2 w-full max-w-[480px] bg-slate-100 p-1 rounded-xl h-12 shadow-sm border border-slate-200/50">
                    <TabsTrigger value="OPERASI" className="rounded-lg font-semibold py-2">
                        <Scissors className="w-4 h-4 mr-2" /> Bedah Sentral (Operasi)
                    </TabsTrigger>
                    <TabsTrigger value="VK" className="rounded-lg font-semibold py-2">
                        <Calendar className="w-4 h-4 mr-2" /> Kamar Bersalin (VK)
                    </TabsTrigger>
                </TabsList>

                {/* Filters */}
                <div className="flex flex-col md:flex-row gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm mt-6">
                    <div className="flex-1 relative w-full">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <Input
                            placeholder={`Cari nama pasien, no RM, atau nama tindakan...`}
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
                                <SelectItem value="PENDING">Menunggu Tindakan</SelectItem>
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

                {/* Table list */}
                <TabsContent value={activeTab} className="mt-4 space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg">
                                Antrean Jadwal Tindakan {activeTab === "OPERASI" ? "Operasi/Bedah" : "Persalinan / VK"}
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Kode / No</TableHead>
                                        <TableHead>Waktu Rencana</TableHead>
                                        <TableHead>Pasien / No. RM</TableHead>
                                        <TableHead>Tindakan & Dokter Operator</TableHead>
                                        <TableHead>Estimasi / Biaya</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="text-right">Aksi</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredData.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={7} className="text-center py-10 text-slate-400 italic">
                                                Tidak ada antrean jadwal tindakan saat ini.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        filteredData.map((item) => (
                                            <TableRow key={item.id} className="hover:bg-slate-50/50">
                                                <TableCell className="font-mono text-xs font-bold text-slate-900">
                                                    {item.no_operasi}
                                                </TableCell>
                                                <TableCell className="text-xs font-semibold text-slate-700">
                                                    {formatDate(item.tgl_rencana)}
                                                </TableCell>
                                                <TableCell>
                                                    <div className="font-semibold text-slate-900">{item.pasien.nama}</div>
                                                    <div className="text-xs text-slate-500 font-mono">RM: {item.pasien.no_rekam_medis}</div>
                                                </TableCell>
                                                <TableCell>
                                                    <div className="font-bold text-slate-800">{item.nama_tindakan}</div>
                                                    <div className="text-xs text-slate-500">DPJP: Dr. {item.dokterOperator.nama}</div>
                                                    {item.dokterAnestesi && <div className="text-[10px] text-slate-400">Anestesi: Dr. {item.dokterAnestesi.nama}</div>}
                                                </TableCell>
                                                <TableCell className="font-mono text-sm font-bold text-slate-800">
                                                    {formatRp(item.total_biaya)}
                                                </TableCell>
                                                <TableCell>
                                                    {item.status === "PENDING" && <Badge className="bg-amber-50 text-amber-700 border-amber-200">Scheduled</Badge>}
                                                    {item.status === "SELESAI" && <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200">Selesai</Badge>}
                                                    {item.status === "BATAL" && <Badge className="bg-rose-50 text-rose-700 border-rose-200">Dibatalkan</Badge>}
                                                </TableCell>
                                                <TableCell className="text-right space-x-1 whitespace-nowrap">
                                                    {item.status === "PENDING" && isClinical && (
                                                        <>
                                                            <Button onClick={() => handleOpenRealize(item)} className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold" size="sm">
                                                                Realisasikan
                                                            </Button>
                                                            <Button onClick={() => handleCancel(item.id)} variant="ghost" className="text-red-500 hover:text-red-700 hover:bg-red-50" size="sm">
                                                                <Trash2 className="w-4 h-4" />
                                                            </Button>
                                                        </>
                                                    )}
                                                    {item.status === "SELESAI" && (
                                                        <Button onClick={() => handlePrintReport(item)} variant="outline" className="border-slate-300 hover:bg-slate-50" size="sm">
                                                            <Printer className="w-4 h-4 mr-1 text-slate-600" /> Laporan
                                                        </Button>
                                                    )}
                                                    {item.status === "BATAL" && <span className="text-xs text-slate-400 italic">No Action</span>}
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

            {/* MODAL JADWALKAN OPERASI/VK */}
            <Dialog open={isScheduleOpen} onOpenChange={setIsScheduleOpen}>
                <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Jadwalkan Tindakan {opJenis === "OPERASI" ? "Operasi/Bedah" : "VK/Persalinan"}</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={onSubmitSchedule} className="space-y-4 pt-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="op-pat">Pilih Pasien</Label>
                            <Select value={opPatientId} onValueChange={setOpPatientId}>
                                <SelectTrigger id="op-pat">
                                    <SelectValue placeholder="Pilih pasien..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {listPasien.map((p) => (
                                        <SelectItem key={p.id} value={p.id}>{p.nama} (RM: {p.no_rekam_medis})</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="op-ctx">Context Asal Layanan</Label>
                                <Select value={opContext} onValueChange={(val: any) => { setOpContext(val); setOpContextId(""); }}>
                                    <SelectTrigger id="op-ctx">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="NONE">Tidak Ada (Manual)</SelectItem>
                                        <SelectItem value="RALAN">Rawat Jalan (Poli)</SelectItem>
                                        <SelectItem value="RANAP">Rawat Inap</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            {opContext === "RALAN" && (
                                <div className="space-y-1.5">
                                    <Label htmlFor="op-ctx-id">Pilih Antrean Ralan</Label>
                                    <Select value={opContextId} onValueChange={setOpContextId}>
                                        <SelectTrigger id="op-ctx-id">
                                            <SelectValue placeholder="Pilih..." />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {activeAntrean.map((a) => (
                                                <SelectItem key={a.id} value={a.id}>{a.pasien.nama} ({a.poli.nama_poli})</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}

                            {opContext === "RANAP" && (
                                <div className="space-y-1.5">
                                    <Label htmlFor="op-ctx-id">Pilih Kamar Ranap</Label>
                                    <Select value={opContextId} onValueChange={setOpContextId}>
                                        <SelectTrigger id="op-ctx-id">
                                            <SelectValue placeholder="Pilih..." />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {activeAdmisi.map((adm) => (
                                                <SelectItem key={adm.id} value={adm.id}>{adm.pasien.nama} ({adm.kamar.nama_kamar})</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="op-tind">Nama Tindakan Medis</Label>
                            <Input id="op-tind" value={opTindakan} onChange={(e) => setOpTindakan(e.target.value)} placeholder="Appendektomi / Secsio Caesaria / Normal Delivery" required />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="op-tgl">Tanggal & Jam Rencana</Label>
                            <Input id="op-tgl" type="datetime-local" value={opTglRencana} onChange={(e) => setOpTglRencana(e.target.value)} required />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="op-operator">Dokter Operator (Bedah / Obgyn)</Label>
                            <Select value={opDokterOperatorId} onValueChange={setOpDokterOperatorId}>
                                <SelectTrigger id="op-operator">
                                    <SelectValue placeholder="Pilih..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {listDokter.map((d) => (
                                        <SelectItem key={d.id} value={d.id}>{d.nama} ({d.spesialisasi})</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="op-anes">Dokter Anestesi (Opsional)</Label>
                                <Select value={opDokterAnestesiId} onValueChange={setOpDokterAnestesiId}>
                                    <SelectTrigger id="op-anes">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="NONE">Tidak Ada</SelectItem>
                                        {listDokter.map((d) => (
                                            <SelectItem key={d.id} value={d.id}>{d.nama}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="op-anak">Dokter Anak (Opsional - VK)</Label>
                                <Select value={opDokterAnakId} onValueChange={setOpDokterAnakId}>
                                    <SelectTrigger id="op-anak">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="NONE">Tidak Ada</SelectItem>
                                        {listDokter.map((d) => (
                                            <SelectItem key={d.id} value={d.id}>{d.nama}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="border border-dashed p-3 rounded-lg space-y-3 bg-slate-50/50">
                            <h4 className="text-xs font-bold uppercase text-slate-500">Rencana Anggaran Biaya (Estimasi)</h4>
                            <div className="grid grid-cols-3 gap-2">
                                <div className="space-y-1">
                                    <Label className="text-[10px]">Tindakan (Rp)</Label>
                                    <Input type="number" value={opBiayaTindakan} onChange={(e) => setOpBiayaTindakan(Number(e.target.value))} className="h-8" />
                                </div>
                                <div className="space-y-1">
                                    <Label className="text-[10px]">Anestesi (Rp)</Label>
                                    <Input type="number" value={opBiayaAnestesi} onChange={(e) => setOpBiayaAnestesi(Number(e.target.value))} className="h-8" />
                                </div>
                                <div className="space-y-1">
                                    <Label className="text-[10px]">Sewa OK/Kamar (Rp)</Label>
                                    <Input type="number" value={opBiayaSewaOk} onChange={(e) => setOpBiayaSewaOk(Number(e.target.value))} className="h-8" />
                                </div>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="op-cat">Catatan Indikasi Medis</Label>
                            <Input id="op-cat" value={opCatatan} onChange={(e) => setOpCatatan(e.target.value)} placeholder="Indikasi akut / Gawat darurat" />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsScheduleOpen(false)}>Batal</Button>
                            <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white font-semibold" disabled={loadingCreate}>
                                {loadingCreate ? "Menyimpan..." : "Jadwalkan Tindakan"}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* MODAL REALISASI TINDAKAN */}
            <Dialog open={isRealizeOpen} onOpenChange={setIsRealizeOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Realisasi Laporan Tindakan Bedah/Persalinan</DialogTitle>
                    </DialogHeader>
                    {selectedOp && (
                        <form onSubmit={onSubmitRealize} className="space-y-4 pt-2">
                            <div className="p-3 bg-slate-50 border rounded-lg text-xs space-y-1">
                                <div><strong>Pasien:</strong> {selectedOp.pasien.nama}</div>
                                <div><strong>No. Operasi:</strong> {selectedOp.no_operasi}</div>
                                <div><strong>Tindakan Rencana:</strong> {selectedOp.nama_tindakan}</div>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="real-tgl">Tanggal & Jam Selesai Tindakan</Label>
                                <Input id="real-tgl" type="datetime-local" value={realTgl} onChange={(e) => setRealTgl(e.target.value)} required />
                            </div>

                            <div className="border border-dashed p-3 rounded-lg space-y-3 bg-slate-50/50">
                                <h4 className="text-xs font-bold uppercase text-slate-500">Penyesuaian Biaya Final Realisasi</h4>
                                <div className="grid grid-cols-3 gap-2">
                                    <div className="space-y-1">
                                        <Label className="text-[10px]">Tindakan Operator</Label>
                                        <Input type="number" value={realBiayaTindakan} onChange={(e) => setRealBiayaTindakan(Number(e.target.value))} className="h-8" />
                                    </div>
                                    <div className="space-y-1">
                                        <Label className="text-[10px]">Dokter Anestesi</Label>
                                        <Input type="number" value={realBiayaAnestesi} onChange={(e) => setRealBiayaAnestesi(Number(e.target.value))} className="h-8" />
                                    </div>
                                    <div className="space-y-1">
                                        <Label className="text-[10px]">Sewa OK / VK Room</Label>
                                        <Input type="number" value={realBiayaSewaOk} onChange={(e) => setRealBiayaSewaOk(Number(e.target.value))} className="h-8" />
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="real-kes">Laporan Operasi & Hasil Kesimpulan Pembedahan</Label>
                                <Textarea id="real-kes" rows={4} value={realKesimpulan} onChange={(e) => setRealKesimpulan(e.target.value)} placeholder="Tindakan berjalan lancar, perdarahan minimal, bayi lahir selamat APGAR 9/10, etc." required />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="real-pet">Petugas Penanggung Jawab Laporan (Asisten / Perawat OK)</Label>
                                <Input id="real-pet" value={realPetugas} onChange={(e) => setRealPetugas(e.target.value)} required />
                            </div>

                            <DialogFooter>
                                <Button type="button" variant="outline" onClick={() => setIsRealizeOpen(false)}>Batal</Button>
                                <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold" disabled={loadingRealize}>
                                    {loadingRealize ? "Menyimpan..." : "Simpan Laporan & Selesaikan"}
                                </Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>

            {/* PRINT-FRIENDLY LAPORAN VIEW */}
            {activeReport && (
                <div className="hidden print:block print-section p-8 bg-white max-w-3xl mx-auto space-y-6">
                    <div className="flex justify-between items-start border-b-2 border-slate-900 pb-4">
                        <div>
                            <h1 className="text-2xl font-black uppercase tracking-tight text-slate-900">{hospitalName}</h1>
                            <p className="text-xs text-slate-500">Instalasi Kamar Operasi & Kamar Bersalin (VK)</p>
                            <p className="text-xs text-slate-500">{hospitalAddress} | Telp: {hospitalPhone}</p>
                        </div>
                        <div className="text-right pl-6 border-l border-slate-300">
                            <h2 className="text-lg font-bold text-slate-800">
                                LAPORAN TINDAKAN {activeReport.jenis}
                            </h2>
                            <p className="text-xs font-mono text-slate-500 mt-1">NO-OP: {activeReport.no_operasi}</p>
                            <p className="text-xs text-slate-500">Tanggal: {activeReport.tgl_realisasi ? formatDate(activeReport.tgl_realisasi) : "-"}</p>
                        </div>
                    </div>

                    {/* Patient & Medical Team details */}
                    <div className="grid grid-cols-2 gap-6 text-xs bg-slate-50 p-4 rounded-lg border">
                        <div className="space-y-1">
                            <p className="font-bold text-slate-400 uppercase tracking-wider">PASIEN:</p>
                            <p className="text-sm font-bold text-slate-900">{activeReport.pasien.nama}</p>
                            <p>No. RM: {activeReport.pasien.no_rekam_medis}</p>
                            <p>NIK Pasien: {activeReport.pasien.nik}</p>
                        </div>
                        <div className="space-y-1 text-right">
                            <p className="font-bold text-slate-400 uppercase tracking-wider">TIM MEDIS PELAKSANA:</p>
                            <p className="font-bold text-slate-900">Dr. {activeReport.dokterOperator.nama}</p>
                            <p>Operator Utama / Spesialis</p>
                            {activeReport.dokterAnestesi && <p className="mt-1">Dr. {activeReport.dokterAnestesi.nama} (Spesialis Anestesi)</p>}
                            {activeReport.dokterAnak && <p className="mt-1">Dr. {activeReport.dokterAnak.nama} (Spesialis Anak)</p>}
                        </div>
                    </div>

                    {/* Findings & Conclusion */}
                    <div className="border-t border-slate-300 pt-4 space-y-4 text-xs">
                        <h3 className="font-bold text-sm text-slate-800 uppercase tracking-wider">Laporan Hasil Pembedahan / Persalinan</h3>
                        <div className="bg-slate-50 p-4 rounded border whitespace-pre-wrap leading-relaxed">
                            {activeReport.hasil_kesimpulan}
                        </div>
                        {activeReport.catatan && (
                            <div className="italic text-slate-500">
                                <strong>Catatan Medis Pra-Bedah:</strong> "{activeReport.catatan}"
                            </div>
                        )}
                    </div>

                    {/* Financial Summary */}
                    <div className="border-t border-slate-900 pt-4 space-y-2 text-xs">
                        <h3 className="font-bold text-sm text-slate-800 uppercase tracking-wider">Rincian Finansial Tindakan</h3>
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b font-bold text-slate-600">
                                    <th className="pb-1">Komponen Biaya</th>
                                    <th className="pb-1 text-right">Jumlah Tarif</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td className="py-1">Biaya Tindakan Operator Utama</td>
                                    <td className="py-1 text-right">{formatRp(activeReport.biaya_operasi)}</td>
                                </tr>
                                {activeReport.biaya_anestesi > 0 && (
                                    <tr>
                                        <td className="py-1">Biaya Dokter Anestesi</td>
                                        <td className="py-1 text-right">{formatRp(activeReport.biaya_anestesi)}</td>
                                    </tr>
                                )}
                                {activeReport.biaya_sewa_ok > 0 && (
                                    <tr>
                                        <td className="py-1">Biaya Sewa Ruang OK / VK Room</td>
                                        <td className="py-1 text-right">{formatRp(activeReport.biaya_sewa_ok)}</td>
                                    </tr>
                                )}
                                <tr className="border-t font-bold text-slate-900">
                                    <td className="pt-2 text-base">TOTAL TRANSAKSI BIAYA</td>
                                    <td className="pt-2 text-right text-base font-mono">{formatRp(activeReport.total_biaya)}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    {/* Sign-off section */}
                    <div className="flex justify-between items-end pt-12 border-t border-slate-200">
                        <div className="text-[10px] text-slate-400 italic">
                            * Dokumen laporan hasil bedah sentral/persalinan ini sah diterbitkan secara elektronik oleh SIMRS V1 atas otorisasi dokter operator dan asisten pelaksana.
                        </div>
                        <div className="text-center w-52 text-xs">
                            <p className="text-slate-500 mb-12">Dokter Penanggung Jawab Operator,</p>
                            <p className="font-bold border-b border-slate-900 pb-1">Dr. {activeReport.dokterOperator.nama}</p>
                            <p className="text-[10px] text-slate-400 uppercase font-semibold mt-0.5">OPERATOR DPJP</p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
