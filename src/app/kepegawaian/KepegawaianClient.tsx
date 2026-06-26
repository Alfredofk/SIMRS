"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { 
    Users, Clock, CreditCard, HeartPulse, AlertOctagon, 
    Plus, Search, Edit3, CheckCircle2, AlertTriangle, FileText, Printer, ShieldAlert
} from "lucide-react"

import {
    createPegawai,
    updatePegawai,
    createPresensiManual,
    generateMonthlyPayroll,
    bayarSlipGaji,
    createMcuRecord,
    createInsidenReport,
    updateInsidenStatus
} from "@/actions/kepegawaian"

// Type definitions
type Pegawai = {
    id: string
    nik: string
    nama: string
    jabatan: string
    status_kepegawaian: string
    gaji_pokok: number
    tunjangan_jabatan: number
    tunjangan_makan: number
    tgl_masuk: Date | string
    id_user: string | null
    id_dokter: string | null
    user?: { username: string } | null
    dokter?: { nama: string; sip: string } | null
}

type Presensi = {
    id: string
    id_pegawai: string
    tanggal: Date | string
    jam_masuk: Date | string | null
    jam_pulang: Date | string | null
    status: string // HADIR, TERLAMBAT, SAKIT, IZIN, ALPA
    metode: string // SIDIK_JARI_IOT, MANUAL
    catatan: string | null
    pegawai: Pegawai
}

type SlipGaji = {
    id: string
    id_pegawai: string
    periode: string
    gaji_pokok: number
    tunjangan_jabatan: number
    tunjangan_kehadiran: number
    potongan_alpa: number
    total_diterima: number
    status: string // PENDING, LUNAS
    tgl_transfer: Date | string | null
    catatan: string | null
    pegawai: Pegawai
}

type McuRecord = {
    id: string
    id_pegawai: string
    tgl_pemeriksaan: Date | string
    tensi_darah: string
    berat_badan: number
    tinggi_badan: number
    kadar_gula: number | null
    kolesterol: number | null
    kesimpulan: string // FIT, FIT_WITH_NOTE, UNFIT
    catatan_medis: string | null
    petugas_pemeriksa: string
    pegawai: Pegawai
}

type InsidenK3 = {
    id: string
    id_pegawai_terlibat: string
    tgl_kejadian: Date | string
    lokasi: string
    deskripsi: string
    tingkat_bahaya: string // HIJAU, KUNING, MERAH
    tindakan_segera: string | null
    status: string // PENDING, INVESTIGASI, SELESAI
    pelapor_nama: string
    pegawai: Pegawai
}

interface KepegawaianClientProps {
    initialPegawai: Pegawai[]
    initialPresensi: Presensi[]
    initialSlip: SlipGaji[]
    initialMcu: McuRecord[]
    initialInsiden: InsidenK3[]
    listUsers: { id: string; username: string; nama: string }[]
    listDokters: { id: string; nama: string }[]
}

export default function KepegawaianClient({
    initialPegawai,
    initialPresensi,
    initialSlip,
    initialMcu,
    initialInsiden,
    listUsers,
    listDokters
}: KepegawaianClientProps) {
    const router = useRouter()
    const { data: session } = useSession()
    const userRole = session?.user?.role || "GUEST"
    const isAdmin = userRole === "ADMIN"

    // 1. Employee Catalog States
    const [searchPegawai, setSearchPegawai] = useState("")
    const [isAddPegawaiOpen, setIsAddPegawaiOpen] = useState(false)
    const [isEditPegawaiOpen, setIsEditPegawaiOpen] = useState(false)
    const [selectedPegawai, setSelectedPegawai] = useState<Pegawai | null>(null)

    // Form inputs for Pegawai
    const [pegNik, setPegNik] = useState("")
    const [pegNama, setPegNama] = useState("")
    const [pegJabatan, setPegJabatan] = useState("ADMINISTRASI")
    const [pegStatus, setPegStatus] = useState("TETAP")
    const [pegGajiPokok, setPegGajiPokok] = useState(4000000)
    const [pegTunjanganJabatan, setPegTunjanganJabatan] = useState(500000)
    const [pegTunjanganMakan, setPegTunjanganMakan] = useState(300000)
    const [pegIdUser, setPegIdUser] = useState("NONE")
    const [pegIdDokter, setPegIdDokter] = useState("NONE")

    // 2. Presensi States
    const [isKoreksiPresensiOpen, setIsKoreksiPresensiOpen] = useState(false)
    const [searchPresensiName, setSearchPresensiName] = useState("")
    const [korPegawaiId, setKorPegawaiId] = useState("")
    const [korTanggal, setKorTanggal] = useState("")
    const [korMasuk, setKorMasuk] = useState("")
    const [korPulang, setKorPulang] = useState("")
    const [korStatus, setKorStatus] = useState("HADIR")
    const [korCatatan, setKorCatatan] = useState("")

    // 3. Payroll States
    const [payrollPeriode, setPayrollPeriode] = useState("06-2026")
    const [isPrintSlipOpen, setIsPrintSlipOpen] = useState(false)
    const [selectedSlip, setSelectedSlip] = useState<SlipGaji | null>(null)

    // 4. K3 Karyawan States
    const [k3SubTab, setK3SubTab] = useState("mcu")
    const [isAddMcuOpen, setIsAddMcuOpen] = useState(false)
    const [isAddInsidenOpen, setIsAddInsidenOpen] = useState(false)

    // Form inputs MCU
    const [mcuPegawaiId, setMcuPegawaiId] = useState("")
    const [mcuTensi, setMcuTensi] = useState("120/80")
    const [mcuBerat, setMcuBerat] = useState(65)
    const [mcuTinggi, setMcuTinggi] = useState(170)
    const [mcuGula, setMcuGula] = useState(100)
    const [mcuKolesterol, setMcuKolesterol] = useState(180)
    const [mcuKesimpulan, setMcuKesimpulan] = useState("FIT")
    const [mcuCatatan, setMcuCatatan] = useState("")
    const [mcuPemeriksa, setMcuPemeriksa] = useState("")

    // Form inputs Insiden K3
    const [insidenPegawaiId, setInsidenPegawaiId] = useState("")
    const [insidenLokasi, setInsidenLokasi] = useState("")
    const [insidenDeskripsi, setInsidenDeskripsi] = useState("")
    const [insidenBahaya, setInsidenBahaya] = useState("HIJAU")
    const [insidenTindakan, setInsidenTindakan] = useState("")
    const [insidenPelapor, setInsidenPelapor] = useState("")

    // Helpers
    const formatDate = (dateInput: Date | string | null) => {
        if (!dateInput) return "-"
        return new Date(dateInput).toLocaleDateString("id-ID", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        })
    }

    const formatTime = (timeInput: Date | string | null) => {
        if (!timeInput) return "-"
        return new Date(timeInput).toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit"
        })
    }

    const formatDateTime = (dateInput: Date | string | null) => {
        if (!dateInput) return "-"
        return new Date(dateInput).toLocaleDateString("id-ID", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        })
    }

    const formatRp = (angka: number) => {
        return new Intl.NumberFormat("id-ID", {
            style: "currency",
            currency: "IDR",
            minimumFractionDigits: 0
        }).format(angka)
    }

    // HRM Handlers
    const handleOpenAddPegawai = () => {
        setPegNik("")
        setPegNama("")
        setPegJabatan("ADMINISTRASI")
        setPegStatus("TETAP")
        setPegGajiPokok(4000000)
        setPegTunjanganJabatan(500000)
        setPegTunjanganMakan(300000)
        setPegIdUser("NONE")
        setPegIdDokter("NONE")
        setIsAddPegawaiOpen(true)
    }

    const handleOpenEditPegawai = (peg: Pegawai) => {
        setSelectedPegawai(peg)
        setPegNik(peg.nik)
        setPegNama(peg.nama)
        setPegJabatan(peg.jabatan)
        setPegStatus(peg.status_kepegawaian)
        setPegGajiPokok(peg.gaji_pokok)
        setPegTunjanganJabatan(peg.tunjangan_jabatan)
        setPegTunjanganMakan(peg.tunjangan_makan)
        setPegIdUser(peg.id_user || "NONE")
        setPegIdDokter(peg.id_dokter || "NONE")
        setIsEditPegawaiOpen(true)
    }

    const onSubmitPegawai = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!pegNik || !pegNama) {
            alert("NIK dan Nama Pegawai wajib diisi.")
            return
        }
        const res = await createPegawai({
            nik: pegNik,
            nama: pegNama,
            jabatan: pegJabatan,
            status_kepegawaian: pegStatus,
            gaji_pokok: Number(pegGajiPokok),
            tunjangan_jabatan: Number(pegTunjanganJabatan),
            tunjangan_makan: Number(pegTunjanganMakan),
            id_user: pegIdUser === "NONE" ? null : pegIdUser,
            id_dokter: pegIdDokter === "NONE" ? null : pegIdDokter
        })
        if (res.error) {
            alert(res.error)
        } else {
            setIsAddPegawaiOpen(false)
            router.refresh()
        }
    }

    const onEditPegawai = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!selectedPegawai) return
        if (!pegNik || !pegNama) {
            alert("NIK dan Nama Pegawai wajib diisi.")
            return
        }
        const res = await updatePegawai(selectedPegawai.id, {
            nik: pegNik,
            nama: pegNama,
            jabatan: pegJabatan,
            status_kepegawaian: pegStatus,
            gaji_pokok: Number(pegGajiPokok),
            tunjangan_jabatan: Number(pegTunjanganJabatan),
            tunjangan_makan: Number(pegTunjanganMakan),
            id_user: pegIdUser === "NONE" ? null : pegIdUser,
            id_dokter: pegIdDokter === "NONE" ? null : pegIdDokter
        })
        if (res.error) {
            alert(res.error)
        } else {
            setIsEditPegawaiOpen(false)
            router.refresh()
        }
    }

    // Presensi Handlers
    const handleOpenKoreksiPresensi = () => {
        setKorPegawaiId("")
        setKorTanggal(new Date().toISOString().substring(0, 10))
        setKorMasuk("08:00")
        setKorPulang("16:00")
        setKorStatus("HADIR")
        setKorCatatan("")
        setIsKoreksiPresensiOpen(true)
    }

    const onSubmitKoreksiPresensi = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!korPegawaiId || !korTanggal) {
            alert("Pegawai dan Tanggal koreksi wajib diisi.")
            return
        }
        const res = await createPresensiManual({
            id_pegawai: korPegawaiId,
            tanggal: korTanggal,
            jam_masuk: korMasuk || null,
            jam_pulang: korPulang || null,
            status: korStatus,
            catatan: korCatatan
        })
        if (res.error) {
            alert(res.error)
        } else {
            setIsKoreksiPresensiOpen(false)
            router.refresh()
        }
    }

    // Payroll Handlers
    const handleGeneratePayroll = async () => {
        const confirm = window.confirm(`Apakah Anda yakin memproses kalkulasi gaji pegawai untuk periode ${payrollPeriode}?`)
        if (!confirm) return

        const res = await generateMonthlyPayroll(payrollPeriode)
        if (res.error) {
            alert(res.error)
        } else {
            alert("Kalkulasi Slip Gaji Bulanan selesai diproses!")
            router.refresh()
        }
    }

    const handleBayarGaji = async (id: string) => {
        const confirm = window.confirm("Konfirmasi transfer dan bayar slip gaji ini?")
        if (!confirm) return

        const res = await bayarSlipGaji(id)
        if (res.error) {
            alert(res.error)
        } else {
            router.refresh()
        }
    }

    const handlePrintSlip = (slip: SlipGaji) => {
        setSelectedSlip(slip)
        setIsPrintSlipOpen(true)
    }

    const triggerPrint = () => {
        window.print()
    }

    // MCU & K3 Handlers
    const onSubmitMcu = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!mcuPegawaiId || !mcuPemeriksa) {
            alert("Pegawai dan Petugas pemeriksa wajib diisi.")
            return
        }
        const res = await createMcuRecord({
            id_pegawai: mcuPegawaiId,
            tensi_darah: mcuTensi,
            berat_badan: Number(mcuBerat),
            tinggi_badan: Number(mcuTinggi),
            kadar_gula: mcuGula ? Number(mcuGula) : null,
            kolesterol: mcuKolesterol ? Number(mcuKolesterol) : null,
            kesimpulan: mcuKesimpulan,
            catatan_medis: mcuCatatan,
            petugas_pemeriksa: mcuPemeriksa
        })
        if (res.error) {
            alert(res.error)
        } else {
            setIsAddMcuOpen(false)
            router.refresh()
        }
    }

    const onSubmitInsiden = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!insidenPegawaiId || !insidenLokasi || !insidenDeskripsi || !insidenPelapor) {
            alert("Lengkapi semua kolom wajib untuk Laporan Insiden K3.")
            return
        }
        const res = await createInsidenReport({
            id_pegawai_terlibat: insidenPegawaiId,
            lokasi: insidenLokasi,
            deskripsi: insidenDeskripsi,
            tingkat_bahaya: insidenBahaya,
            tindakan_segera: insidenTindakan,
            pelapor_nama: insidenPelapor
        })
        if (res.error) {
            alert(res.error)
        } else {
            setIsAddInsidenOpen(false)
            router.refresh()
        }
    }

    const handleInvestigasiInsiden = async (id: string, newStatus: string) => {
        const res = await updateInsidenStatus(id, newStatus)
        if (res.error) {
            alert(res.error)
        } else {
            router.refresh()
        }
    }

    // Filter calculations
    const filteredPegawai = initialPegawai.filter(p => 
        p.nama.toLowerCase().includes(searchPegawai.toLowerCase()) ||
        p.nik.toLowerCase().includes(searchPegawai.toLowerCase()) ||
        p.jabatan.toLowerCase().includes(searchPegawai.toLowerCase())
    )

    const filteredPresensi = initialPresensi.filter(pr => 
        pr.pegawai.nama.toLowerCase().includes(searchPresensiName.toLowerCase()) ||
        pr.pegawai.nik.toLowerCase().includes(searchPresensiName.toLowerCase())
    )

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center print:hidden">
                <div>
                    <h2 className="text-3xl font-extrabold tracking-tight text-slate-900">
                        Kepegawaian & K3 RS
                    </h2>
                    <p className="text-slate-500 mt-1">
                        Sistem Informasi Kepegawaian, Presensi API IoT, Kalkulator Gaji (Payroll), dan K3 Karyawan
                    </p>
                </div>
            </div>

            <Tabs defaultValue="presensi" className="w-full print:hidden">
                <TabsList className="grid grid-cols-4 w-full bg-slate-100 p-1 rounded-xl h-12 shadow-sm border border-slate-200/50">
                    <TabsTrigger value="presensi" className="rounded-lg font-semibold py-2">
                        <Clock className="w-4 h-4 mr-2" /> Presensi IoT
                    </TabsTrigger>
                    <TabsTrigger value="pegawai" className="rounded-lg font-semibold py-2">
                        <Users className="w-4 h-4 mr-2" /> Data Pegawai
                    </TabsTrigger>
                    <TabsTrigger value="payroll" className="rounded-lg font-semibold py-2">
                        <CreditCard className="w-4 h-4 mr-2" /> Penggajian (Payroll)
                    </TabsTrigger>
                    <TabsTrigger value="k3" className="rounded-lg font-semibold py-2">
                        <HeartPulse className="w-4 h-4 mr-2" /> K3 Rumah Sakit
                    </TabsTrigger>
                </TabsList>

                {/* TAB 1: PRESENSI FINGERPRINT API */}
                <TabsContent value="presensi" className="space-y-6 mt-4">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* IoT API Guide */}
                        <Card className="border-emerald-200 lg:col-span-1 shadow-sm">
                            <CardHeader className="bg-emerald-50/50 border-b border-emerald-100">
                                <CardTitle className="text-emerald-800 flex items-center gap-2 text-lg">
                                    <span className="flex h-3.5 w-3.5 relative">
                                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                        <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-500"></span>
                                    </span>
                                    API Presensi IoT
                                </CardTitle>
                                <CardDescription className="text-emerald-700/90 font-medium">
                                    Panduan integrasi alat sidik jari fisik
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="pt-4 space-y-4 text-xs text-slate-600">
                                <p>Hubungkan mesin sidik jari fisik Anda (ESP32/RFID/Biometrik) ke server dengan spesifikasi berikut:</p>
                                <div className="space-y-2 bg-slate-900 text-slate-100 p-3 rounded-lg font-mono">
                                    <div>
                                        <span className="text-blue-400">POST</span> /api/presensi/iot
                                    </div>
                                    <div className="border-t border-slate-800 pt-1 text-[10px] text-slate-400">
                                        Headers: Content-Type: application/json
                                    </div>
                                    <div className="border-t border-slate-800 pt-1 text-[10px] text-slate-400">
                                        Payload:
                                        <pre className="text-amber-300 mt-0.5">
{`{
  "nik": "PEG-002",
  "token": "simrs_iot_secret_2026"
}`}
                                        </pre>
                                    </div>
                                </div>
                                <div className="p-2.5 bg-amber-50 rounded border border-amber-200 text-[11px] text-amber-800 leading-relaxed">
                                    <strong>Ketentuan Absensi:</strong> Scan pertama adalah Jam Masuk (Clock In). Batas masuk adalah pukul 08:00 AM (lewat dari itu dianggap TERLAMBAT). Scan kedua pada hari yang sama adalah Jam Pulang (Clock Out).
                                </div>
                            </CardContent>
                        </Card>

                        {/* Presensi Logs Table */}
                        <div className="lg:col-span-2 space-y-4">
                            <div className="flex flex-col sm:flex-row gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                                <div className="flex-1 relative">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                    <Input
                                        placeholder="Cari absensi pegawai berdasarkan NIK / Nama..."
                                        className="pl-10 border-slate-200"
                                        value={searchPresensiName}
                                        onChange={(e) => setSearchPresensiName(e.target.value)}
                                    />
                                </div>
                                {isAdmin && (
                                    <Button onClick={handleOpenKoreksiPresensi} variant="outline" className="border-slate-300">
                                        Input Manual / Koreksi
                                    </Button>
                                )}
                            </div>

                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-lg">Log Presensi Harian</CardTitle>
                                    <CardDescription>Riwayat check-in/out pegawai masuk melalui sistem sidik jari IoT atau koreksi manual.</CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Pegawai</TableHead>
                                                <TableHead>Tanggal</TableHead>
                                                <TableHead>Jam Masuk</TableHead>
                                                <TableHead>Jam Pulang</TableHead>
                                                <TableHead>Metode</TableHead>
                                                <TableHead>Status</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {filteredPresensi.length === 0 ? (
                                                <TableRow>
                                                    <TableCell colSpan={6} className="text-center py-10 text-slate-400 italic">
                                                        Belum ada log presensi tercatat.
                                                    </TableCell>
                                                </TableRow>
                                            ) : (
                                                filteredPresensi.map((pr) => (
                                                    <TableRow key={pr.id}>
                                                        <TableCell>
                                                            <div className="font-semibold text-slate-900">{pr.pegawai.nama}</div>
                                                            <div className="text-xs text-slate-500 font-mono">{pr.pegawai.nik} - {pr.pegawai.jabatan}</div>
                                                        </TableCell>
                                                        <TableCell className="text-sm font-medium">{formatDate(pr.tanggal)}</TableCell>
                                                        <TableCell className="font-mono text-sm text-slate-800">{formatTime(pr.jam_masuk)}</TableCell>
                                                        <TableCell className="font-mono text-sm text-slate-800">{formatTime(pr.jam_pulang)}</TableCell>
                                                        <TableCell>
                                                            <Badge variant="secondary">
                                                                {pr.metode === "SIDIK_JARI_IOT" ? "IoT Fingerprint" : "Koreksi HR"}
                                                            </Badge>
                                                        </TableCell>
                                                        <TableCell>
                                                            <Badge className={
                                                                pr.status === "HADIR" ? "bg-emerald-100 text-emerald-800 border-emerald-200" :
                                                                (pr.status === "TERLAMBAT" ? "bg-amber-100 text-amber-800 border-amber-200" :
                                                                (pr.status === "ALPA" ? "bg-rose-100 text-rose-800 border-rose-200" : "bg-blue-100 text-blue-800 border-blue-200"))
                                                            }>
                                                                {pr.status}
                                                            </Badge>
                                                        </TableCell>
                                                    </TableRow>
                                                ))
                                            )}
                                        </TableBody>
                                    </Table>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </TabsContent>

                {/* TAB 2: DATA PEGAWAI (HRM) */}
                <TabsContent value="pegawai" className="space-y-4 mt-4">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                        <div className="flex-1 relative w-full">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <Input
                                placeholder="Cari nama, NIK, atau jabatan pegawai..."
                                className="pl-10 border-slate-200 w-full"
                                value={searchPegawai}
                                onChange={(e) => setSearchPegawai(e.target.value)}
                            />
                        </div>
                        {isAdmin && (
                            <Button onClick={handleOpenAddPegawai} className="bg-blue-600 hover:bg-blue-700 text-white w-full sm:w-auto">
                                <Plus className="w-4 h-4 mr-2" /> Pegawai Baru
                            </Button>
                        )}
                    </div>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg">Katalog Staf & Karyawan</CardTitle>
                            <CardDescription>Master data kepegawaian internal rumah sakit.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>NIK</TableHead>
                                        <TableHead>Nama Pegawai</TableHead>
                                        <TableHead>Jabatan</TableHead>
                                        <TableHead>Status Kerja</TableHead>
                                        <TableHead>Gaji Pokok</TableHead>
                                        <TableHead>Tgl Masuk</TableHead>
                                        {isAdmin && <TableHead className="text-right">Aksi</TableHead>}
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredPegawai.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={isAdmin ? 7 : 6} className="text-center py-10 text-slate-400 italic">
                                                Belum ada data pegawai terdaftar.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        filteredPegawai.map((peg) => (
                                            <TableRow key={peg.id} className="hover:bg-slate-50/50">
                                                <TableCell className="font-mono text-xs font-bold text-slate-600">{peg.nik}</TableCell>
                                                <TableCell>
                                                    <div className="font-semibold text-slate-900">{peg.nama}</div>
                                                    <div className="text-xs text-slate-500">
                                                        {peg.user && <span className="mr-2">Akun: @{peg.user.username}</span>}
                                                        {peg.dokter && <span>Dokter SIP: {peg.dokter.sip}</span>}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="font-medium text-slate-700">{peg.jabatan}</TableCell>
                                                <TableCell>
                                                    <Badge variant="outline" className="border-slate-300">
                                                        {peg.status_kepegawaian}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="font-semibold text-slate-800">{formatRp(peg.gaji_pokok)}</TableCell>
                                                <TableCell className="text-sm text-slate-500">{formatDate(peg.tgl_masuk)}</TableCell>
                                                {isAdmin && (
                                                    <TableCell className="text-right">
                                                        <Button variant="ghost" size="sm" onClick={() => handleOpenEditPegawai(peg)}>
                                                            <Edit3 className="w-3.5 h-3.5 mr-1 text-slate-500" /> Edit
                                                        </Button>
                                                    </TableCell>
                                                )}
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* TAB 3: SYSTEM PENGGAJIAN (PAYROLL) */}
                <TabsContent value="payroll" className="space-y-4 mt-4">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                        <div className="flex items-center gap-3">
                            <Label htmlFor="payroll-period" className="font-bold text-slate-700 whitespace-nowrap">Periode Gaji:</Label>
                            <Input
                                id="payroll-period"
                                placeholder="06-2026"
                                className="w-[120px] font-mono text-center font-bold"
                                value={payrollPeriode}
                                onChange={(e) => setPayrollPeriode(e.target.value)}
                            />
                        </div>
                        {isAdmin && (
                            <Button onClick={handleGeneratePayroll} className="bg-blue-600 hover:bg-blue-700 text-white w-full sm:w-auto">
                                Kalkulasi Gaji Bulanan
                            </Button>
                        )}
                    </div>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg">Slip Pembayaran Pegawai ({payrollPeriode})</CardTitle>
                            <CardDescription>Total slip yang dihitung dinamis berdasarkan kehadiran presensi bulan ini.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Pegawai</TableHead>
                                        <TableHead>Gaji Pokok</TableHead>
                                        <TableHead className="text-emerald-600">Tunj. Kehadiran</TableHead>
                                        <TableHead className="text-rose-600">Pot. Alpa</TableHead>
                                        <TableHead>Total Diterima</TableHead>
                                        <TableHead>Status</TableHead>
                                        {isAdmin && <TableHead className="text-right">Aksi</TableHead>}
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {initialSlip.filter(sl => sl.periode === payrollPeriode).length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={isAdmin ? 7 : 6} className="text-center py-10 text-slate-400 italic">
                                                Belum ada slip gaji yang diproses untuk periode {payrollPeriode}. Silakan jalankan Kalkulasi Gaji.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        initialSlip.filter(sl => sl.periode === payrollPeriode).map((slip) => (
                                            <TableRow key={slip.id} className="hover:bg-slate-50/50">
                                                <TableCell>
                                                    <div className="font-semibold text-slate-900">{slip.pegawai.nama}</div>
                                                    <div className="text-xs text-slate-500">{slip.pegawai.nik} - {slip.pegawai.jabatan}</div>
                                                </TableCell>
                                                <TableCell className="font-mono text-sm">{formatRp(slip.gaji_pokok)}</TableCell>
                                                <TableCell className="font-mono text-sm text-emerald-600">+{formatRp(slip.tunjangan_kehadiran)}</TableCell>
                                                <TableCell className="font-mono text-sm text-rose-600">-{formatRp(slip.potongan_alpa)}</TableCell>
                                                <TableCell className="font-mono font-bold text-slate-900">{formatRp(slip.total_diterima)}</TableCell>
                                                <TableCell>
                                                    {slip.status === "PENDING" ? (
                                                        <Badge className="bg-amber-100 text-amber-800 border-amber-200">Pending</Badge>
                                                    ) : (
                                                        <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200">Dibayar</Badge>
                                                    )}
                                                </TableCell>
                                                {isAdmin && (
                                                    <TableCell className="text-right space-x-1.5 whitespace-nowrap">
                                                        <Button variant="outline" size="sm" onClick={() => handlePrintSlip(slip)}>
                                                            <Printer className="w-3.5 h-3.5 mr-1" /> Slip
                                                        </Button>
                                                        {slip.status === "PENDING" && (
                                                            <Button onClick={() => handleBayarGaji(slip.id)} className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold" size="sm">
                                                                Bayar
                                                            </Button>
                                                        )}
                                                    </TableCell>
                                                )}
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* TAB 4: K3 RUMAH SAKIT */}
                <TabsContent value="k3" className="space-y-4 mt-4">
                    <Tabs value={k3SubTab} onValueChange={setK3SubTab} className="w-full">
                        <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                            <TabsList className="bg-slate-100 p-0.5 rounded-lg h-9">
                                <TabsTrigger value="mcu" className="text-xs py-1 rounded">MCU Karyawan</TabsTrigger>
                                <TabsTrigger value="insiden" className="text-xs py-1 rounded">Laporan Insiden K3</TabsTrigger>
                            </TabsList>

                            {k3SubTab === "mcu" ? (
                                isAdmin && (
                                    <Button size="sm" onClick={() => setIsAddMcuOpen(true)} className="bg-blue-600 hover:bg-blue-700 text-white">
                                        Catat MCU Baru
                                    </Button>
                                )
                            ) : (
                                <Button size="sm" onClick={() => setIsAddInsidenOpen(true)} className="bg-rose-600 hover:bg-rose-700 text-white">
                                    Laporkan Kecelakaan Kerja
                                </Button>
                            )}
                        </div>

                        {/* SUBTAB 4.1: MCU PEGAWAI */}
                        <TabsContent value="mcu" className="pt-3">
                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-lg">Hasil Medical Check-Up Rutin</CardTitle>
                                    <CardDescription>Pemeriksaan berkala untuk memantau kesehatan fisik dan kebugaran karyawan RS.</CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Pegawai</TableHead>
                                                <TableHead>Tanggal Pemeriksaan</TableHead>
                                                <TableHead>Tanda Vital (Tensi / BB / TB)</TableHead>
                                                <TableHead>Lab (Gula / Kolest.)</TableHead>
                                                <TableHead>Hasil / Kesimpulan</TableHead>
                                                <TableHead>Pemeriksa</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {initialMcu.length === 0 ? (
                                                <TableRow>
                                                    <TableCell colSpan={6} className="text-center py-10 text-slate-400 italic">
                                                        Belum ada rekam MCU pegawai terdaftar.
                                                    </TableCell>
                                                </TableRow>
                                            ) : (
                                                initialMcu.map((mcu) => (
                                                    <TableRow key={mcu.id}>
                                                        <TableCell>
                                                            <div className="font-semibold text-slate-900">{mcu.pegawai.nama}</div>
                                                            <div className="text-xs text-slate-500">{mcu.pegawai.nik}</div>
                                                        </TableCell>
                                                        <TableCell className="text-sm font-medium">{formatDate(mcu.tgl_pemeriksaan)}</TableCell>
                                                        <TableCell className="text-xs font-mono text-slate-700">
                                                            <div>Tensi: {mcu.tensi_darah} mmHg</div>
                                                            <div>Berat: {mcu.berat_badan} kg | Tinggi: {mcu.tinggi_badan} cm</div>
                                                        </TableCell>
                                                        <TableCell className="text-xs font-mono text-slate-700">
                                                            <div>Gula Darah: {mcu.kadar_gula || "-"} mg/dL</div>
                                                            <div>Kolesterol: {mcu.kolesterol || "-"} mg/dL</div>
                                                        </TableCell>
                                                        <TableCell>
                                                            <Badge className={
                                                                mcu.kesimpulan === "FIT" ? "bg-emerald-100 text-emerald-800 border-emerald-200" :
                                                                (mcu.kesimpulan === "FIT_WITH_NOTE" ? "bg-amber-100 text-amber-800 border-amber-200" : "bg-rose-100 text-rose-800 border-rose-200")
                                                            }>
                                                                {mcu.kesimpulan === "FIT" ? "Sehat / Fit" : (mcu.kesimpulan === "FIT_WITH_NOTE" ? "Fit dengan Catatan" : "Unfit / Istirahat")}
                                                            </Badge>
                                                            {mcu.catatan_medis && <p className="text-[10px] text-slate-500 mt-1 max-w-[150px] truncate">{mcu.catatan_medis}</p>}
                                                        </TableCell>
                                                        <TableCell className="text-sm text-slate-600 font-medium">{mcu.petugas_pemeriksa}</TableCell>
                                                    </TableRow>
                                                ))
                                            )}
                                        </TableBody>
                                    </Table>
                                </CardContent>
                            </Card>
                        </TabsContent>

                        {/* SUBTAB 4.2: LAPORAN INSIDEN K3 */}
                        <TabsContent value="insiden" className="pt-3">
                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-lg">Log Laporan Kecelakaan & Insiden K3</CardTitle>
                                    <CardDescription>Pencatatan insiden kerja di area rumah sakit untuk proses investigasi keselamatan.</CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Insiden / Tanggal</TableHead>
                                                <TableHead>Pegawai Terlibat</TableHead>
                                                <TableHead>Detail Kejadian</TableHead>
                                                <TableHead>Tingkat Bahaya</TableHead>
                                                <TableHead>Status</TableHead>
                                                {isAdmin && <TableHead className="text-right">Aksi</TableHead>}
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {initialInsiden.length === 0 ? (
                                                <TableRow>
                                                    <TableCell colSpan={isAdmin ? 6 : 5} className="text-center py-10 text-slate-400 italic">
                                                        Belum ada laporan kecelakaan kerja tercatat.
                                                    </TableCell>
                                                </TableRow>
                                            ) : (
                                                initialInsiden.map((ins) => (
                                                    <TableRow key={ins.id} className="hover:bg-slate-50/50">
                                                        <TableCell>
                                                            <div className="font-semibold text-slate-900">{ins.lokasi}</div>
                                                            <div className="text-xs text-slate-500">{formatDateTime(ins.tgl_kejadian)}</div>
                                                        </TableCell>
                                                        <TableCell>
                                                            <div className="font-semibold text-slate-800">{ins.pegawai.nama}</div>
                                                            <div className="text-xs text-slate-500">{ins.pegawai.nik} - {ins.pegawai.jabatan}</div>
                                                        </TableCell>
                                                        <TableCell className="max-w-[200px]">
                                                            <p className="text-xs text-slate-700 font-medium leading-relaxed">{ins.deskripsi}</p>
                                                            {ins.tindakan_segera && <div className="text-[10px] text-emerald-700 mt-1 font-semibold">Tindakan: {ins.tindakan_segera}</div>}
                                                        </TableCell>
                                                        <TableCell>
                                                            <Badge className={
                                                                ins.tingkat_bahaya === "HIJAU" ? "bg-emerald-100 text-emerald-800 border-emerald-200" :
                                                                (ins.tingkat_bahaya === "KUNING" ? "bg-amber-100 text-amber-800 border-amber-200" : "bg-rose-100 text-rose-800 border-rose-200")
                                                            }>
                                                                {ins.tingkat_bahaya === "HIJAU" ? "Rendah (Green)" : (ins.tingkat_bahaya === "KUNING" ? "Sedang (Yellow)" : "Tinggi (Red)")}
                                                            </Badge>
                                                        </TableCell>
                                                        <TableCell>
                                                            {ins.status === "PENDING" ? (
                                                                <Badge className="bg-slate-100 text-slate-800 border-slate-200">Pending</Badge>
                                                            ) : ins.status === "INVESTIGASI" ? (
                                                                <Badge className="bg-amber-100 text-amber-800 border-amber-200">Investigasi</Badge>
                                                            ) : (
                                                                <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200">Selesai</Badge>
                                                            )}
                                                        </TableCell>
                                                        {isAdmin && (
                                                            <TableCell className="text-right space-x-1.5 whitespace-nowrap">
                                                                {ins.status === "PENDING" && (
                                                                    <Button size="xs" onClick={() => handleInvestigasiInsiden(ins.id, "INVESTIGASI")} className="bg-amber-500 hover:bg-amber-600 text-white font-semibold">
                                                                        Investigasi
                                                                    </Button>
                                                                )}
                                                                {ins.status === "INVESTIGASI" && (
                                                                    <Button size="xs" onClick={() => handleInvestigasiInsiden(ins.id, "SELESAI")} className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold">
                                                                        Selesaikan
                                                                    </Button>
                                                                )}
                                                            </TableCell>
                                                        )}
                                                    </TableRow>
                                                ))
                                            )}
                                        </TableBody>
                                    </Table>
                                </CardContent>
                            </Card>
                        </TabsContent>
                    </Tabs>
                </TabsContent>
            </Tabs>

            {/* DIALOG 1: TAMBAH PEGAWAI */}
            <Dialog open={isAddPegawaiOpen} onOpenChange={setIsAddPegawaiOpen}>
                <DialogContent className="sm:max-w-[500px]">
                    <DialogHeader>
                        <DialogTitle>Tambah Pegawai Baru</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={onSubmitPegawai} className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="nik">NIK Pegawai</Label>
                                <Input id="nik" value={pegNik} onChange={(e) => setPegNik(e.target.value)} placeholder="PEG-007" required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="status">Status Kerja</Label>
                                <Select value={pegStatus} onValueChange={setPegStatus}>
                                    <SelectTrigger id="status">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="TETAP">Karyawan Tetap</SelectItem>
                                        <SelectItem value="KONTRAK">Kontrak</SelectItem>
                                        <SelectItem value="PNS">PNS / ASN</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="nama">Nama Lengkap</Label>
                            <Input id="nama" value={pegNama} onChange={(e) => setPegNama(e.target.value)} placeholder="Suster Nia" required />
                        </div>

                        <div className="grid grid-cols-3 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="gaji">Gaji Pokok</Label>
                                <Input id="gaji" type="number" value={pegGajiPokok} onChange={(e) => setPegGajiPokok(Number(e.target.value))} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="tunj-jab">Tunj. Jabatan</Label>
                                <Input id="tunj-jab" type="number" value={pegTunjanganJabatan} onChange={(e) => setPegTunjanganJabatan(Number(e.target.value))} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="tunj-mak">Tunj. Makan</Label>
                                <Input id="tunj-mak" type="number" value={pegTunjanganMakan} onChange={(e) => setPegTunjanganMakan(Number(e.target.value))} required />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="jabatan">Jabatan Fungsional</Label>
                            <Select value={pegJabatan} onValueChange={setPegJabatan}>
                                <SelectTrigger id="jabatan">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="ADMINISTRASI">Staf Administrasi</SelectItem>
                                    <SelectItem value="DOKTER">Dokter Spesialis / Umum</SelectItem>
                                    <SelectItem value="PERAWAT">Perawat Klinis</SelectItem>
                                    <SelectItem value="FARMASI">Apoteker / Asisten Farmasi</SelectItem>
                                    <SelectItem value="KASIR">Kasir Keuangan</SelectItem>
                                    <SelectItem value="K3_OFFICER">Staf K3 Rumah Sakit</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="link-user">Link Akun Login</Label>
                                <Select value={pegIdUser} onValueChange={setPegIdUser}>
                                    <SelectTrigger id="link-user">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="NONE">Belum Ada Akun</SelectItem>
                                        {listUsers.map(u => (
                                            <SelectItem key={u.id} value={u.id}>@{u.username} ({u.nama})</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="link-dokter">Link Reg. Dokter (SIP)</Label>
                                <Select value={pegIdDokter} onValueChange={setPegIdDokter}>
                                    <SelectTrigger id="link-dokter">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="NONE">Bukan Dokter</SelectItem>
                                        {listDokters.map(d => (
                                            <SelectItem key={d.id} value={d.id}>{d.nama}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsAddPegawaiOpen(false)}>Batal</Button>
                            <Button type="submit" className="bg-blue-600 text-white hover:bg-blue-700">Simpan Data</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* DIALOG 2: EDIT PEGAWAI */}
            <Dialog open={isEditPegawaiOpen} onOpenChange={setIsEditPegawaiOpen}>
                <DialogContent className="sm:max-w-[500px]">
                    <DialogHeader>
                        <DialogTitle>Edit Profil Pegawai</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={onEditPegawai} className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-nik">NIK Pegawai</Label>
                                <Input id="edit-nik" value={pegNik} onChange={(e) => setPegNik(e.target.value)} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-status">Status Kerja</Label>
                                <Select value={pegStatus} onValueChange={setPegStatus}>
                                    <SelectTrigger id="edit-status">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="TETAP">Karyawan Tetap</SelectItem>
                                        <SelectItem value="KONTRAK">Kontrak</SelectItem>
                                        <SelectItem value="PNS">PNS / ASN</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="edit-nama">Nama Lengkap</Label>
                            <Input id="edit-nama" value={pegNama} onChange={(e) => setPegNama(e.target.value)} required />
                        </div>

                        <div className="grid grid-cols-3 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-gaji">Gaji Pokok</Label>
                                <Input id="edit-gaji" type="number" value={pegGajiPokok} onChange={(e) => setPegGajiPokok(Number(e.target.value))} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-tunj-jab">Tunj. Jabatan</Label>
                                <Input id="edit-tunj-jab" type="number" value={pegTunjanganJabatan} onChange={(e) => setPegTunjanganJabatan(Number(e.target.value))} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-tunj-mak">Tunj. Makan</Label>
                                <Input id="edit-tunj-mak" type="number" value={pegTunjanganMakan} onChange={(e) => setPegTunjanganMakan(Number(e.target.value))} required />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="edit-jabatan">Jabatan Fungsional</Label>
                            <Select value={pegJabatan} onValueChange={setPegJabatan}>
                                <SelectTrigger id="edit-jabatan">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="ADMINISTRASI">Staf Administrasi</SelectItem>
                                    <SelectItem value="DOKTER">Dokter Spesialis / Umum</SelectItem>
                                    <SelectItem value="PERAWAT">Perawat Klinis</SelectItem>
                                    <SelectItem value="FARMASI">Apoteker / Asisten Farmasi</SelectItem>
                                    <SelectItem value="KASIR">Kasir Keuangan</SelectItem>
                                    <SelectItem value="K3_OFFICER">Staf K3 Rumah Sakit</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-link-user">Link Akun Login</Label>
                                <Select value={pegIdUser} onValueChange={setPegIdUser}>
                                    <SelectTrigger id="edit-link-user">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="NONE">Belum Ada Akun</SelectItem>
                                        {listUsers.map(u => (
                                            <SelectItem key={u.id} value={u.id}>@{u.username} ({u.nama})</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-link-dokter">Link Reg. Dokter (SIP)</Label>
                                <Select value={pegIdDokter} onValueChange={setPegIdDokter}>
                                    <SelectTrigger id="edit-link-dokter">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="NONE">Bukan Dokter</SelectItem>
                                        {listDokters.map(d => (
                                            <SelectItem key={d.id} value={d.id}>{d.nama}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsEditPegawaiOpen(false)}>Batal</Button>
                            <Button type="submit" className="bg-blue-600 text-white hover:bg-blue-700">Perbarui Profil</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* DIALOG 3: KOREKSI PRESENSI MANUAL */}
            <Dialog open={isKoreksiPresensiOpen} onOpenChange={setIsKoreksiPresensiOpen}>
                <DialogContent className="sm:max-w-[450px]">
                    <DialogHeader>
                        <DialogTitle>Koreksi Kehadiran Pegawai</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={onSubmitKoreksiPresensi} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="kor-peg">Pegawai</Label>
                            <Select value={korPegawaiId} onValueChange={setKorPegawaiId}>
                                <SelectTrigger id="kor-peg" className="border-slate-200">
                                    <SelectValue placeholder="Pilih Pegawai..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {initialPegawai.map(p => (
                                        <SelectItem key={p.id} value={p.id}>[{p.nik}] {p.nama}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="kor-tgl">Tanggal</Label>
                                <Input id="kor-tgl" type="date" value={korTanggal} onChange={(e) => setKorTanggal(e.target.value)} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="kor-status">Status Kehadiran</Label>
                                <Select value={korStatus} onValueChange={setKorStatus}>
                                    <SelectTrigger id="kor-status">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="HADIR">Hadir Tepat Waktu</SelectItem>
                                        <SelectItem value="TERLAMBAT">Hadir Terlambat</SelectItem>
                                        <SelectItem value="SAKIT">Sakit (Dengan Surat)</SelectItem>
                                        <SelectItem value="IZIN">Izin Alasan Penting</SelectItem>
                                        <SelectItem value="ALPA">Mangkir / Alpa</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="kor-in">Jam Masuk (Koreksi)</Label>
                                <Input id="kor-in" type="time" value={korMasuk} onChange={(e) => setKorMasuk(e.target.value)} />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="kor-out">Jam Pulang (Koreksi)</Label>
                                <Input id="kor-out" type="time" value={korPulang} onChange={(e) => setKorPulang(e.target.value)} />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="kor-cat">Catatan / Alasan Koreksi</Label>
                            <Input id="kor-cat" value={korCatatan} onChange={(e) => setKorCatatan(e.target.value)} placeholder="Contoh: Dinas luar kota, lupa tap sidik jari" />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsKoreksiPresensiOpen(false)}>Batal</Button>
                            <Button type="submit" className="bg-blue-600 text-white hover:bg-blue-700">Simpan Kehadiran</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* DIALOG 4: RECORD MCU KARYAWAN */}
            <Dialog open={isAddMcuOpen} onOpenChange={setIsAddMcuOpen}>
                <DialogContent className="sm:max-w-[500px]">
                    <DialogHeader>
                        <DialogTitle>Catat MCU Rutin Karyawan</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={onSubmitMcu} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="mcu-peg">Pegawai Pemeriksa</Label>
                            <Select value={mcuPegawaiId} onValueChange={setMcuPegawaiId}>
                                <SelectTrigger id="mcu-peg" className="border-slate-200">
                                    <SelectValue placeholder="Pilih Pegawai..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {initialPegawai.map(p => (
                                        <SelectItem key={p.id} value={p.id}>[{p.nik}] {p.nama}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="grid grid-cols-3 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="mcu-tensi">Tensi Darah (mmHg)</Label>
                                <Input id="mcu-tensi" value={mcuTensi} onChange={(e) => setMcuTensi(e.target.value)} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="mcu-bb">Berat Badan (kg)</Label>
                                <Input id="mcu-bb" type="number" value={mcuBerat} onChange={(e) => setMcuBerat(Number(e.target.value))} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="mcu-tb">Tinggi Badan (cm)</Label>
                                <Input id="mcu-tb" type="number" value={mcuTinggi} onChange={(e) => setMcuTinggi(Number(e.target.value))} required />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="mcu-gula">Kadar Gula Darah (mg/dL)</Label>
                                <Input id="mcu-gula" type="number" value={mcuGula} onChange={(e) => setMcuGula(Number(e.target.value))} />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="mcu-kole">Kolesterol (mg/dL)</Label>
                                <Input id="mcu-kole" type="number" value={mcuKolesterol} onChange={(e) => setMcuKolesterol(Number(e.target.value))} />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="mcu-kes">Kesimpulan Kebugaran</Label>
                                <Select value={mcuKesimpulan} onValueChange={setMcuKesimpulan}>
                                    <SelectTrigger id="mcu-kes">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="FIT">Fit (Sehat Walafiat)</SelectItem>
                                        <SelectItem value="FIT_WITH_NOTE">Fit dengan Catatan Medis</SelectItem>
                                        <SelectItem value="UNFIT">Unfit (Butuh Istirahat/Rujukan)</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="mcu-pem">Petugas Dokter Pemeriksa</Label>
                                <Input id="mcu-pem" value={mcuPemeriksa} onChange={(e) => setMcuPemeriksa(e.target.value)} placeholder="dr. Budi Santoso" required />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="mcu-cat">Catatan Medis Detil</Label>
                            <Textarea id="mcu-cat" value={mcuCatatan} onChange={(e) => setMcuCatatan(e.target.value)} placeholder="Hasil laboratorium atau saran dokter K3" />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsAddMcuOpen(false)}>Batal</Button>
                            <Button type="submit" className="bg-blue-600 text-white hover:bg-blue-700">Simpan Rekam Kesehatan</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* DIALOG 5: LAPORAN KECELAKAAN INSIDEN K3 */}
            <Dialog open={isAddInsidenOpen} onOpenChange={setIsAddInsidenOpen}>
                <DialogContent className="sm:max-w-[500px]">
                    <DialogHeader>
                        <DialogTitle>Laporan Kecelakaan Kerja / K3</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={onSubmitInsiden} className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="ins-peg">Karyawan Terlibat</Label>
                                <Select value={insidenPegawaiId} onValueChange={setInsidenPegawaiId}>
                                    <SelectTrigger id="ins-peg" className="border-slate-200">
                                        <SelectValue placeholder="Pilih Karyawan..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {initialPegawai.map(p => (
                                            <SelectItem key={p.id} value={p.id}>[{p.nik}] {p.nama}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="ins-level">Tingkat Risiko Bahaya</Label>
                                <Select value={insidenBahaya} onValueChange={setInsidenBahaya}>
                                    <SelectTrigger id="ins-level">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="HIJAU">Ringan (Hijau)</SelectItem>
                                        <SelectItem value="KUNING">Sedang (Kuning)</SelectItem>
                                        <SelectItem value="MERAH">Berat / Fatal (Merah)</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="ins-lok">Lokasi Kejadian</Label>
                                <Input id="ins-lok" value={insidenLokasi} onChange={(e) => setInsidenLokasi(e.target.value)} placeholder="Tangga Selasar UGD / Gizi" required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="ins-pel">Nama Pelapor / Saksi</Label>
                                <Input id="ins-pel" value={insidenPelapor} onChange={(e) => setInsidenPelapor(e.target.value)} placeholder="Perawat Budi" required />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="ins-des">Deskripsi Lengkap Kejadian</Label>
                            <Textarea id="ins-des" value={insidenDeskripsi} onChange={(e) => setInsidenDeskripsi(e.target.value)} placeholder="Terpeleset akibat lantai basah pasca pengepelan yang belum terpasang tanda warning sign..." required />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="ins-act">Tindakan Pertolongan Pertama / Segera</Label>
                            <Input id="ins-act" value={insidenTindakan} onChange={(e) => setInsidenTindakan(e.target.value)} placeholder="Irigasi luka robek, kompres es, dipasang warning sign" />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsAddInsidenOpen(false)}>Batal</Button>
                            <Button type="submit" className="bg-rose-600 text-white hover:bg-rose-700 font-semibold">Kirim Laporan</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* DIALOG 6: FORMAL PRINT SLIP GAJI */}
            <Dialog open={isPrintSlipOpen} onOpenChange={setIsPrintSlipOpen}>
                <DialogContent className="sm:max-w-[450px] p-0 overflow-hidden bg-white border border-slate-300">
                    {selectedSlip && (
                        <div className="p-6 space-y-6" id="printed-slip">
                            {/* Kop Struk */}
                            <div className="text-center space-y-1">
                                <h3 className="text-xl font-bold uppercase tracking-wider text-slate-800">SIMRS V1</h3>
                                <p className="text-xs text-slate-500 font-medium">SLIP GAJI RESMI KARYAWAN</p>
                                <div className="border-b border-dashed border-slate-300 pt-2" />
                            </div>

                            {/* Info Karyawan */}
                            <div className="text-xs grid grid-cols-2 gap-y-2 text-slate-700">
                                <div><strong>Nama:</strong> {selectedSlip.pegawai.nama}</div>
                                <div><strong>NIK:</strong> {selectedSlip.pegawai.nik}</div>
                                <div><strong>Jabatan:</strong> {selectedSlip.pegawai.jabatan}</div>
                                <div><strong>Periode:</strong> {selectedSlip.periode}</div>
                                <div><strong>Status:</strong> {selectedSlip.status}</div>
                                <div><strong>Tgl Transfer:</strong> {selectedSlip.tgl_transfer ? formatDate(selectedSlip.tgl_transfer) : "-"}</div>
                            </div>

                            <div className="border-b border-dashed border-slate-300" />

                            {/* Rincian Pemasukan */}
                            <div className="space-y-2">
                                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide">Penerimaan & Tunjangan</h4>
                                <div className="text-xs space-y-1.5 text-slate-700 font-mono">
                                    <div className="flex justify-between">
                                        <span>Gaji Pokok:</span>
                                        <span>{formatRp(selectedSlip.gaji_pokok)}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span>Tunjangan Jabatan:</span>
                                        <span>{formatRp(selectedSlip.tunjangan_jabatan)}</span>
                                    </div>
                                    <div className="flex justify-between text-emerald-700">
                                        <span>Tunjangan Kehadiran:</span>
                                        <span>+{formatRp(selectedSlip.tunjangan_kehadiran)}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Rincian Potongan */}
                            <div className="space-y-2">
                                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide">Potongan & Denda</h4>
                                <div className="text-xs space-y-1.5 text-rose-700 font-mono">
                                    <div className="flex justify-between">
                                        <span>Denda Alpa/Absen:</span>
                                        <span>-{formatRp(selectedSlip.potongan_alpa)}</span>
                                    </div>
                                </div>
                            </div>

                            <div className="border-b border-dashed border-slate-300" />

                            {/* Total Akhir */}
                            <div className="flex justify-between font-bold text-base text-slate-900 uppercase">
                                <span>Total Diterima:</span>
                                <span className="font-mono">{formatRp(selectedSlip.total_diterima)}</span>
                            </div>

                            {/* Footer */}
                            <div className="text-center text-[10px] text-slate-400 italic pt-4">
                                Harap simpan slip ini sebagai tanda terima gaji yang sah.
                            </div>

                            {/* Aksi Print */}
                            <div className="flex gap-2 pt-4 border-t border-slate-100 justify-end print:hidden">
                                <Button type="button" variant="outline" onClick={() => setIsPrintSlipOpen(false)}>Tutup</Button>
                                <Button onClick={triggerPrint} className="bg-slate-900 text-white hover:bg-slate-800">
                                    <Printer className="w-4 h-4 mr-2" /> Cetak Slip Gaji
                                </Button>
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* PRINT-ONLY CONTAINER STYLING */}
            <style jsx global>{`
                @media print {
                    body * {
                        visibility: hidden;
                    }
                    #printed-slip, #printed-slip * {
                        visibility: visible;
                    }
                    #printed-slip {
                        position: absolute;
                        left: 0;
                        top: 0;
                        width: 100%;
                        border: none !important;
                        padding: 0 !important;
                    }
                    .print\\:hidden {
                        display: none !important;
                    }
                }
            `}</style>
        </div>
    )
}
