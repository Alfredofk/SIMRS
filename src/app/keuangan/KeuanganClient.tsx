"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { 
    Coins, Plus, Search, Printer, Landmark, 
    ArrowUpRight, ArrowDownLeft, FileText, Calendar, 
    Calculator, Settings, Trash2, ArrowRightLeft, BookOpen 
} from "lucide-react"
import { useHospitalSettings } from "@/components/providers/HospitalSettingsProvider"

import { 
    getTarifList, createTarif, updateTarif, deleteTarif,
    getAkunList, createAkun, updateAkun,
    getPengeluaranList, createPengeluaran,
    getPemasukanLainList, createPemasukanLain,
    getJurnalList, getBukuBesar, getFinancialStatements
} from "@/actions/keuangan"

interface KeuanganClientProps {
    listPoli: { id: string; nama_poli: string }[]
}

export default function KeuanganClient({ listPoli }: KeuanganClientProps) {
    const { hospitalName, hospitalAddress, hospitalPhone } = useHospitalSettings()
    // General period
    const [startDate, setStartDate] = useState(
        new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString().substring(0, 10)
    )
    const [endDate, setEndDate] = useState(
        new Date().toISOString().substring(0, 10)
    )

    // Main States
    const [activeTab, setActiveTab] = useState("tarif")
    const [tarifs, setTarifs] = useState<any[]>([])
    const [akuns, setAkuns] = useState<any[]>([])
    const [pengeluarans, setPengeluarans] = useState<any[]>([])
    const [pemasukans, setPemasukans] = useState<any[]>([])
    const [jurnals, setJurnals] = useState<any[]>([])
    
    // Buku Besar
    const [selectedAkunId, setSelectedAkunId] = useState("")
    const [bukuBesarData, setBukuBesarData] = useState<any>(null)
    
    // Laporan Keuangan
    const [financials, setFinancials] = useState<any>(null)
    const [selectedReportType, setSelectedReportType] = useState<"labarugi" | "neraca" | "aruskas">("labarugi")

    const [loading, setLoading] = useState(true)
    const [errorMsg, setErrorMsg] = useState("")

    // Modals
    const [isTarifModalOpen, setIsTarifModalOpen] = useState(false)
    const [activeTarif, setActiveTarif] = useState<any>(null) // null for create
    const [formTarifKategori, setFormTarifKategori] = useState("RALAN")
    const [formTarifNama, setFormTarifNama] = useState("")
    const [formTarifHarga, setFormTarifHarga] = useState(0)
    const [formTarifRujukan, setFormTarifRujukan] = useState("")
    const [formTarifSatuan, setFormTarifSatuan] = useState("")
    const [formTarifDeskripsi, setFormTarifDeskripsi] = useState("")

    const [isAkunModalOpen, setIsAkunModalOpen] = useState(false)
    const [activeAkun, setActiveAkun] = useState<any>(null)
    const [formAkunKode, setFormAkunKode] = useState("")
    const [formAkunNama, setFormAkunNama] = useState("")
    const [formAkunKategori, setFormAkunKategori] = useState("ASET")
    const [formAkunSaldoAwal, setFormAkunSaldoAwal] = useState(0)

    const [isExpModalOpen, setIsExpModalOpen] = useState(false)
    const [formExpDate, setFormExpDate] = useState(new Date().toISOString().substring(0, 10))
    const [formExpKategori, setFormExpKategori] = useState("ATK")
    const [formExpJumlah, setFormExpJumlah] = useState(0)
    const [formExpKeterangan, setFormExpKeterangan] = useState("")
    const [formExpAkunBayar, setFormExpAkunBayar] = useState("")
    const [formExpAkunBeban, setFormExpAkunBeban] = useState("")

    const [isRevModalOpen, setIsRevModalOpen] = useState(false)
    const [formRevDate, setFormRevDate] = useState(new Date().toISOString().substring(0, 10))
    const [formRevSumber, setFormRevSumber] = useState("")
    const [formRevJumlah, setFormRevJumlah] = useState(0)
    const [formRevKeterangan, setFormRevKeterangan] = useState("")
    const [formRevAkunTerima, setFormRevAkunTerima] = useState("")
    const [formRevAkunPendapatan, setFormRevAkunPendapatan] = useState("")

    // Searches
    const [searchQuery, setSearchQuery] = useState("")

    const fetchData = async () => {
        setLoading(true)
        setErrorMsg("")
        try {
            if (activeTab === "tarif") {
                const res = await getTarifList()
                if (res.error) setErrorMsg(res.error)
                else setTarifs(res.data || [])
            } else if (activeTab === "akun") {
                const res = await getAkunList()
                if (res.error) setErrorMsg(res.error)
                else {
                    setAkuns(res.data || [])
                    // Auto select first account for Buku Besar if not selected
                    if (res.data && res.data.length > 0 && !selectedAkunId) {
                        setSelectedAkunId(res.data[0].id)
                    }
                }
            } else if (activeTab === "transaksi") {
                const res1 = await getPengeluaranList(startDate, endDate)
                const res2 = await getPemasukanLainList(startDate, endDate)
                const res3 = await getAkunList()
                if (res1.error) setErrorMsg(res1.error)
                else if (res2.error) setErrorMsg(res2.error)
                else if (res3.error) setErrorMsg(res3.error)
                else {
                    setPengeluarans(res1.data || [])
                    setPemasukans(res2.data || [])
                    setAkuns(res3.data || [])
                }
            } else if (activeTab === "jurnal") {
                const res = await getJurnalList(startDate, endDate)
                if (res.error) setErrorMsg(res.error)
                else setJurnals(res.data || [])
            } else if (activeTab === "bukubesar") {
                const res3 = await getAkunList()
                if (res3.data) setAkuns(res3.data)
                
                if (selectedAkunId) {
                    const res = await getBukuBesar(selectedAkunId, startDate, endDate)
                    if (res.error) setErrorMsg(res.error)
                    else setBukuBesarData(res.data)
                }
            } else if (activeTab === "laporan") {
                const res = await getFinancialStatements(startDate, endDate)
                if (res.error) setErrorMsg(res.error)
                else setFinancials(res.data)
            }
        } catch {
            setErrorMsg("Gagal memuat data dari server.")
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchData()
    }, [activeTab, startDate, endDate, selectedAkunId])

    const handleProcessFilter = (e: React.FormEvent) => {
        e.preventDefault()
        fetchData()
    }

    // =========================================================================
    // Tarif Operations
    // =========================================================================
    const handleOpenTarifModal = (t: any = null) => {
        setActiveTarif(t)
        if (t) {
            setFormTarifKategori(t.kategori)
            setFormTarifNama(t.nama)
            setFormTarifHarga(t.tarif)
            setFormTarifRujukan(t.rujukan || "")
            setFormTarifSatuan(t.satuan || "")
            setFormTarifDeskripsi(t.deskripsi || "")
        } else {
            setFormTarifKategori("RALAN")
            setFormTarifNama("")
            setFormTarifHarga(0)
            setFormTarifRujukan("")
            setFormTarifSatuan("")
            setFormTarifDeskripsi("")
        }
        setIsTarifModalOpen(true)
    }

    const handleSaveTarif = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!formTarifNama || formTarifHarga <= 0) {
            alert("Harap lengkapi nama dan tarif (> 0)")
            return
        }

        const data = {
            kategori: formTarifKategori,
            nama: formTarifNama,
            tarif: Number(formTarifHarga),
            rujukan: formTarifRujukan,
            satuan: formTarifSatuan,
            deskripsi: formTarifDeskripsi
        }

        let res
        if (activeTarif) {
            res = await updateTarif(activeTarif.id, data)
        } else {
            res = await createTarif(data)
        }

        if (res.error) {
            alert(res.error)
        } else {
            setIsTarifModalOpen(false)
            fetchData()
        }
    }

    const handleDeleteTarif = async (id: string, kategori: string) => {
        if (!confirm("Apakah Anda yakin ingin menghapus tarif ini?")) return
        const res = await deleteTarif(id, kategori)
        if (res.error) {
            alert(res.error)
        } else {
            fetchData()
        }
    }

    // =========================================================================
    // Akun Operations
    // =========================================================================
    const handleOpenAkunModal = (a: any = null) => {
        setActiveAkun(a)
        if (a) {
            setFormAkunKode(a.kode)
            setFormAkunNama(a.nama)
            setFormAkunKategori(a.kategori)
            setFormAkunSaldoAwal(a.saldo_awal)
        } else {
            setFormAkunKode("")
            setFormAkunNama("")
            setFormAkunKategori("ASET")
            setFormAkunSaldoAwal(0)
        }
        setIsAkunModalOpen(true)
    }

    const handleSaveAkun = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!formAkunKode || !formAkunNama) {
            alert("Harap lengkapi kode dan nama rekening.")
            return
        }

        const data = {
            kode: formAkunKode,
            nama: formAkunNama,
            kategori: formAkunKategori,
            saldo_awal: Number(formAkunSaldoAwal)
        }

        let res
        if (activeAkun) {
            res = await updateAkun(activeAkun.id, data)
        } else {
            res = await createAkun(data)
        }

        if (res.error) {
            alert(res.error)
        } else {
            setIsAkunModalOpen(false)
            fetchData()
        }
    }

    // =========================================================================
    // Transaksi Operations
    // =========================================================================
    const handleOpenExpModal = () => {
        setFormExpDate(new Date().toISOString().substring(0, 10))
        setFormExpKategori("ATK")
        setFormExpJumlah(0)
        setFormExpKeterangan("")
        // Pre-select cash accounts and expense accounts if available
        const cashAcc = akuns.find(a => a.kategori === "ASET" && a.kode.startsWith("102")) || akuns.find(a => a.kategori === "ASET")
        const expAcc = akuns.find(a => a.kategori === "BEBAN")
        setFormExpAkunBayar(cashAcc?.id || "")
        setFormExpAkunBeban(expAcc?.id || "")
        setIsExpModalOpen(true)
    }

    const handleSaveExp = async (e: React.FormEvent) => {
        e.preventDefault()
        if (formExpJumlah <= 0 || !formExpKeterangan || !formExpAkunBayar || !formExpAkunBeban) {
            alert("Harap lengkapi semua kolom.")
            return
        }

        const res = await createPengeluaran({
            tanggal: formExpDate,
            kategori: formExpKategori,
            jumlah: Number(formExpJumlah),
            keterangan: formExpKeterangan,
            id_akun_bayar: formExpAkunBayar,
            id_akun_beban: formExpAkunBeban
        })

        if (res.error) {
            alert(res.error)
        } else {
            setIsExpModalOpen(false)
            fetchData()
        }
    }

    const handleOpenRevModal = () => {
        setFormRevDate(new Date().toISOString().substring(0, 10))
        setFormRevSumber("")
        setFormRevJumlah(0)
        setFormRevKeterangan("")
        const cashAcc = akuns.find(a => a.kategori === "ASET" && a.kode.startsWith("102")) || akuns.find(a => a.kategori === "ASET")
        const revAcc = akuns.find(a => a.kategori === "PENDAPATAN" && a.kode.startsWith("409")) || akuns.find(a => a.kategori === "PENDAPATAN")
        setFormRevAkunTerima(cashAcc?.id || "")
        setFormRevAkunPendapatan(revAcc?.id || "")
        setIsRevModalOpen(true)
    }

    const handleSaveRev = async (e: React.FormEvent) => {
        e.preventDefault()
        if (formRevJumlah <= 0 || !formRevKeterangan || !formRevSumber || !formRevAkunTerima || !formRevAkunPendapatan) {
            alert("Harap lengkapi semua kolom.")
            return
        }

        const res = await createPemasukanLain({
            tanggal: formRevDate,
            sumber: formRevSumber,
            jumlah: Number(formRevJumlah),
            keterangan: formRevKeterangan,
            id_akun_terima: formRevAkunTerima,
            id_akun_pendapatan: formRevAkunPendapatan
        })

        if (res.error) {
            alert(res.error)
        } else {
            setIsRevModalOpen(false)
            fetchData()
        }
    }

    const formatRp = (val: number) => {
        return "Rp" + Math.round(val).toLocaleString("id-ID")
    }

    // Filter tariffs
    const filteredTarifs = tarifs.filter(t => 
        t.nama.toLowerCase().includes(searchQuery.toLowerCase()) || 
        t.kategori.toLowerCase().includes(searchQuery.toLowerCase())
    )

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
                    .print\:hidden {
                        display: none !important;
                    }
                }
            `}</style>

            {/* Header / Top Dashboard */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 print:hidden">
                <div>
                    <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2">
                        <Landmark className="w-8 h-8 text-indigo-600" /> Tarif & Keuangan RS
                    </h2>
                    <p className="text-slate-500 mt-1">
                        Sistem Informasi Akuntansi (SIA) rumah sakit: bagan akun COA, buku jurnal umum, buku besar, pengeluaran harian, pemasukan lain, dan pelaporan keuangan.
                    </p>
                </div>
                
                {/* Print and Filter Options */}
                {(activeTab === "transaksi" || activeTab === "jurnal" || activeTab === "bukubesar" || activeTab === "laporan") && (
                    <form onSubmit={handleProcessFilter} className="flex flex-wrap items-end gap-3 bg-white p-3 border rounded-xl shadow-xs">
                        <div className="space-y-1">
                            <Label htmlFor="start-d" className="text-xs">Mulai</Label>
                            <Input id="start-d" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="h-9 w-40" />
                        </div>
                        <div className="space-y-1">
                            <Label htmlFor="end-d" className="text-xs">Selesai</Label>
                            <Input id="end-d" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="h-9 w-40" />
                        </div>
                        <Button type="submit" disabled={loading} className="h-9 bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-4">
                            {loading ? "Loading..." : "Proses"}
                        </Button>
                        <Button type="button" onClick={() => window.print()} variant="outline" className="h-9 font-bold px-3">
                            <Printer className="w-4 h-4 mr-1.5" /> Cetak
                        </Button>
                    </form>
                )}

                {activeTab === "tarif" && (
                    <Button onClick={() => handleOpenTarifModal()} className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold h-10 px-4">
                        <Plus className="w-4 h-4 mr-1.5" /> Tambah Tarif
                    </Button>
                )}

                {activeTab === "akun" && (
                    <Button onClick={() => handleOpenAkunModal()} className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold h-10 px-4">
                        <Plus className="w-4 h-4 mr-1.5" /> Tambah Rekening
                    </Button>
                )}
            </div>

            {errorMsg && (
                <div className="bg-rose-50 border border-rose-100 rounded-xl p-4 text-center text-sm font-semibold text-rose-600 print:hidden">
                    {errorMsg}
                </div>
            )}

            {/* TAB LIST NAVIGATION */}
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                <TabsList className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 w-full bg-slate-100 p-1 rounded-xl mb-6 print:hidden h-auto gap-1">
                    <TabsTrigger value="tarif" className="font-bold py-2 text-xs">Tarif Pelayanan</TabsTrigger>
                    <TabsTrigger value="akun" className="font-bold py-2 text-xs">Bagan Akun (COA)</TabsTrigger>
                    <TabsTrigger value="transaksi" className="font-bold py-2 text-xs">Pemasukan & Pengeluaran</TabsTrigger>
                    <TabsTrigger value="jurnal" className="font-bold py-2 text-xs">Jurnal Keuangan</TabsTrigger>
                    <TabsTrigger value="bukubesar" className="font-bold py-2 text-xs">Buku Besar</TabsTrigger>
                    <TabsTrigger value="laporan" className="font-bold py-2 text-xs">Laporan Keuangan</TabsTrigger>
                </TabsList>

                {/* ========================================================================= */}
                {/* 1. TAB TARIF PELAYANAN */}
                {/* ========================================================================= */}
                <TabsContent value="tarif" className="space-y-4">
                    <Card className="border shadow-xs">
                        <CardHeader className="bg-slate-50 border-b flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 py-4">
                            <div>
                                <CardTitle className="text-base font-bold text-slate-800">Katalog Tarif Tindakan & Pelayanan RS</CardTitle>
                                <CardDescription className="text-xs text-slate-500">Master biaya kamar rawat inap, pemeriksaan klinik poliklinik ralan/IGD, tarif lab, radiologi, dan bedah.</CardDescription>
                            </div>
                            <div className="relative w-full sm:w-64">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                <Input 
                                    placeholder="Cari tarif / kategori..." 
                                    value={searchQuery} 
                                    onChange={(e) => setSearchQuery(e.target.value)} 
                                    className="pl-9 h-9 border-slate-200 text-xs w-full"
                                />
                            </div>
                        </CardHeader>
                        <CardContent className="p-0">
                            {loading ? (
                                <div className="py-10 text-center text-slate-400 italic font-semibold">Memuat katalog tarif...</div>
                            ) : (
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead className="font-bold">Nama Layanan / Tindakan</TableHead>
                                            <TableHead className="font-bold">Kategori</TableHead>
                                            <TableHead className="font-bold text-right">Tarif</TableHead>
                                            <TableHead className="font-bold">Nilai Normal / Satuan</TableHead>
                                            <TableHead className="font-bold">Keterangan / Deskripsi</TableHead>
                                            <TableHead className="font-bold text-right">Aksi</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {filteredTarifs.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={6} className="text-center italic text-slate-400 py-8">Tidak ada tarif yang cocok.</TableCell>
                                            </TableRow>
                                        ) : (
                                            filteredTarifs.map((t) => (
                                                <TableRow key={t.id} className="hover:bg-slate-50/50">
                                                    <TableCell className="font-semibold text-slate-800">{t.nama}</TableCell>
                                                    <TableCell>
                                                        <Badge className={
                                                            t.kategori === "KAMAR" ? "bg-purple-500" :
                                                            t.kategori === "RALAN" ? "bg-blue-500" :
                                                            t.kategori === "RANAP" ? "bg-emerald-500" :
                                                            t.kategori === "LABORATORIUM" ? "bg-pink-500" :
                                                            t.kategori === "RADIOLOGI" ? "bg-amber-500" :
                                                            "bg-rose-500"
                                                        }>
                                                            {t.kategori}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-right font-mono font-bold text-slate-900">{formatRp(t.tarif)}</TableCell>
                                                    <TableCell className="text-xs text-slate-600 font-medium font-mono">
                                                        {t.rujukan ? `${t.rujukan} ${t.satuan}` : "-"}
                                                    </TableCell>
                                                    <TableCell className="text-xs text-slate-500 max-w-xs truncate">{t.deskripsi || "-"}</TableCell>
                                                    <TableCell className="text-right whitespace-nowrap space-x-1.5">
                                                        <Button onClick={() => handleOpenTarifModal(t)} variant="outline" size="sm" className="h-7 text-[10px] font-bold border-slate-300">
                                                            Edit
                                                        </Button>
                                                        {t.kategori !== "KAMAR" && (
                                                            <Button onClick={() => handleDeleteTarif(t.id, t.kategori)} variant="outline" size="sm" className="h-7 text-[10px] font-bold text-rose-600 hover:text-rose-700 hover:bg-rose-50 border-slate-300">
                                                                Hapus
                                                            </Button>
                                                        )}
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* ========================================================================= */}
                {/* 2. TAB BAGAN AKUN COA */}
                {/* ========================================================================= */}
                <TabsContent value="akun" className="space-y-4">
                    <Card className="border shadow-xs">
                        <CardHeader className="bg-slate-50 border-b py-4">
                            <CardTitle className="text-base font-bold text-slate-800">Chart of Accounts (COA) / Bagan Rekening</CardTitle>
                            <CardDescription className="text-xs text-slate-500">Daftar akun akuntansi double-entry untuk penggolongan laporan keuangan Neraca dan Laba Rugi.</CardDescription>
                        </CardHeader>
                        <CardContent className="p-0">
                            {loading ? (
                                <div className="py-10 text-center text-slate-400 italic font-semibold">Memuat bagan rekening...</div>
                            ) : (
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead className="font-bold">Kode Rekening</TableHead>
                                            <TableHead className="font-bold">Nama Akun</TableHead>
                                            <TableHead className="font-bold">Kategori Laporan</TableHead>
                                            <TableHead className="font-bold text-right">Saldo Awal</TableHead>
                                            <TableHead className="font-bold text-right text-indigo-700">Saldo Saat Ini (Real-Time)</TableHead>
                                            <TableHead className="font-bold text-right">Aksi</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {akuns.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={6} className="text-center italic text-slate-400 py-8">Belum ada akun rekening.</TableCell>
                                            </TableRow>
                                        ) : (
                                            akuns.map((acc) => (
                                                <TableRow key={acc.id} className="hover:bg-slate-50/50">
                                                    <TableCell className="font-mono font-bold text-slate-800">{acc.kode}</TableCell>
                                                    <TableCell className="font-semibold text-slate-800">{acc.nama}</TableCell>
                                                    <TableCell>
                                                        <Badge className={
                                                            acc.kategori === "ASET" ? "bg-emerald-500" :
                                                            acc.kategori === "KEWAJIBAN" ? "bg-rose-500" :
                                                            acc.kategori === "EKUITAS" ? "bg-indigo-500" :
                                                            acc.kategori === "PENDAPATAN" ? "bg-blue-500" :
                                                            "bg-slate-500"
                                                        }>
                                                            {acc.kategori}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-right font-mono text-slate-500">{formatRp(acc.saldo_awal)}</TableCell>
                                                    <TableCell className="text-right font-mono font-bold text-indigo-700 bg-indigo-50/20">{formatRp(acc.saldo_sekarang)}</TableCell>
                                                    <TableCell className="text-right">
                                                        <Button onClick={() => handleOpenAkunModal(acc)} variant="outline" size="sm" className="h-7 text-[10px] font-bold border-slate-300">
                                                            Edit
                                                        </Button>
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* ========================================================================= */}
                {/* 3. TAB PEMASUKAN & PENGELUARAN */}
                {/* ========================================================================= */}
                <TabsContent value="transaksi" className="space-y-6">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* PENGELUARAN HARIAN (EXPENSES) */}
                        <Card className="border shadow-xs">
                            <CardHeader className="bg-slate-50 border-b flex justify-between flex-row items-center py-4">
                                <div>
                                    <CardTitle className="text-base font-bold text-slate-800 flex items-center gap-1.5">
                                        <ArrowUpRight className="w-5 h-5 text-rose-500" /> Log Pengeluaran Harian
                                    </CardTitle>
                                    <CardDescription className="text-[10px] text-slate-500">Mencatat pembelian sarana, ATK, payroll, dan listrik.</CardDescription>
                                </div>
                                <Button onClick={handleOpenExpModal} size="sm" className="bg-rose-600 hover:bg-rose-700 text-white font-bold h-8">
                                    <Plus className="w-3.5 h-3.5 mr-1" /> Catat
                                </Button>
                            </CardHeader>
                            <CardContent className="p-0">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>No. Bukti</TableHead>
                                            <TableHead>Tanggal</TableHead>
                                            <TableHead>Uraian / Keterangan</TableHead>
                                            <TableHead className="text-right">Jumlah</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {pengeluarans.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={4} className="text-center italic text-slate-400 py-6">Tidak ada transaksi pengeluaran.</TableCell>
                                            </TableRow>
                                        ) : (
                                            pengeluarans.map((exp) => (
                                                <TableRow key={exp.id}>
                                                    <TableCell className="font-mono text-xs font-bold text-slate-700">{exp.nomor_transaksi}</TableCell>
                                                    <TableCell className="text-xs text-slate-600">{new Date(exp.tanggal).toLocaleDateString("id-ID")}</TableCell>
                                                    <TableCell>
                                                        <div className="font-medium text-slate-800 text-sm">{exp.keterangan}</div>
                                                        <div className="text-[10px] text-slate-400">Akun: {exp.akunBeban.nama} | Bayar: {exp.akunBayar.nama}</div>
                                                    </TableCell>
                                                    <TableCell className="text-right font-mono font-bold text-rose-600">{formatRp(exp.jumlah)}</TableCell>
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>

                        {/* PEMASUKAN LAIN (OTHER INCOMES) */}
                        <Card className="border shadow-xs">
                            <CardHeader className="bg-slate-50 border-b flex justify-between flex-row items-center py-4">
                                <div>
                                    <CardTitle className="text-base font-bold text-slate-800 flex items-center gap-1.5">
                                        <ArrowDownLeft className="w-5 h-5 text-emerald-500" /> Log Pemasukan Non-Medis
                                    </CardTitle>
                                    <CardDescription className="text-[10px] text-slate-500">Mencatat pendapatan parkir, sewa kantin, bunga bank, dll.</CardDescription>
                                </div>
                                <Button onClick={handleOpenRevModal} size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-8">
                                    <Plus className="w-3.5 h-3.5 mr-1" /> Catat
                                </Button>
                            </CardHeader>
                            <CardContent className="p-0">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>No. Bukti</TableHead>
                                            <TableHead>Tanggal</TableHead>
                                            <TableHead>Uraian / Keterangan</TableHead>
                                            <TableHead className="text-right">Jumlah</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {pemasukans.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={4} className="text-center italic text-slate-400 py-6">Tidak ada transaksi pemasukan lain.</TableCell>
                                            </TableRow>
                                        ) : (
                                            pemasukans.map((rev) => (
                                                <TableRow key={rev.id}>
                                                    <TableCell className="font-mono text-xs font-bold text-slate-700">{rev.nomor_transaksi}</TableCell>
                                                    <TableCell className="text-xs text-slate-600">{new Date(rev.tanggal).toLocaleDateString("id-ID")}</TableCell>
                                                    <TableCell>
                                                        <div className="font-medium text-slate-800 text-sm">{rev.keterangan}</div>
                                                        <div className="text-[10px] text-slate-400">Sumber: {rev.sumber} | Penerima: {rev.akunTerima.nama}</div>
                                                    </TableCell>
                                                    <TableCell className="text-right font-mono font-bold text-emerald-600">{formatRp(rev.jumlah)}</TableCell>
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>
                    </div>
                </TabsContent>

                {/* ========================================================================= */}
                {/* 4. TAB JURNAL KEUANGAN */}
                {/* ========================================================================= */}
                <TabsContent value="jurnal" className="space-y-4">
                    <Card className="border shadow-xs">
                        <CardHeader className="bg-slate-50 border-b py-4">
                            <CardTitle className="text-base font-bold text-slate-800">Buku Jurnal Umum (Double-Entry Ledger)</CardTitle>
                            <CardDescription className="text-xs text-slate-500">Entri transaksi keuangan debet-kredit yang tercatat secara kronologis di database.</CardDescription>
                        </CardHeader>
                        <CardContent className="p-0">
                            {loading ? (
                                <div className="py-10 text-center text-slate-400 italic font-semibold">Memuat data jurnal...</div>
                            ) : jurnals.length === 0 ? (
                                <div className="p-10 text-center italic text-slate-400">Tidak ada entri jurnal pada periode ini.</div>
                            ) : (
                                <div className="divide-y border-t">
                                    {jurnals.map((jur) => (
                                        <div key={jur.id} className="p-4 hover:bg-slate-50/50 transition">
                                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-3">
                                                <div>
                                                    <span className="font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 rounded px-2 py-0.5 text-xs mr-2">{jur.nomor_jurnal}</span>
                                                    <span className="text-xs font-bold text-slate-500">{new Date(jur.tanggal).toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" })}</span>
                                                    <span className="text-xs ml-2 text-slate-400">| Tipe: {jur.tipe}</span>
                                                </div>
                                                <div className="text-sm font-semibold text-slate-900 italic">"{jur.keterangan}"</div>
                                            </div>
                                            
                                            {/* Debit / Credit Rows */}
                                            <div className="bg-slate-50 border rounded-lg overflow-hidden max-w-2xl">
                                                <Table className="text-xs">
                                                    <TableHeader className="bg-slate-100">
                                                        <TableRow className="h-8">
                                                            <TableHead className="py-1.5">Nama Akun / Rekening</TableHead>
                                                            <TableHead className="text-right py-1.5">Debit</TableHead>
                                                            <TableHead className="text-right py-1.5">Kredit</TableHead>
                                                        </TableRow>
                                                    </TableHeader>
                                                    <TableBody>
                                                        {jur.items.map((it: any) => (
                                                            <TableRow key={it.id} className="hover:none h-7">
                                                                <TableCell className={`py-1 ${it.kredit > 0 ? "pl-8 text-slate-500 italic" : "font-semibold text-slate-800"}`}>
                                                                    {it.akun.kode} - {it.akun.nama}
                                                                </TableCell>
                                                                <TableCell className="text-right font-mono text-slate-700 py-1">{it.debit > 0 ? formatRp(it.debit) : "-"}</TableCell>
                                                                <TableCell className="text-right font-mono text-slate-700 py-1">{it.kredit > 0 ? formatRp(it.kredit) : "-"}</TableCell>
                                                            </TableRow>
                                                        ))}
                                                    </TableBody>
                                                </Table>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* ========================================================================= */}
                {/* 5. TAB BUKU BESAR */}
                {/* ========================================================================= */}
                <TabsContent value="bukubesar" className="space-y-4">
                    <div className="flex flex-col sm:flex-row gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm print:hidden">
                        <div className="w-full sm:w-80 space-y-1">
                            <Label htmlFor="bb-acc-select" className="text-xs">Pilih Akun Rekening</Label>
                            <Select value={selectedAkunId} onValueChange={setSelectedAkunId}>
                                <SelectTrigger id="bb-acc-select" className="h-10 border-slate-200 font-semibold text-slate-700">
                                    <SelectValue placeholder="Pilih rekening..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {akuns.map((acc) => (
                                        <SelectItem key={acc.id} value={acc.id} className="font-semibold">{acc.kode} - {acc.nama} ({acc.kategori})</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="flex-1 flex items-end">
                            <p className="text-[10px] text-slate-400 font-medium">Buku besar menampilkan semua pergerakan debit/kredit dan saldo berjalan untuk akun rekening yang dipilih secara urut tanggal.</p>
                        </div>
                    </div>

                    {bukuBesarData && (
                        <Card className="border shadow-xs">
                            <CardHeader className="bg-slate-50 border-b flex justify-between flex-row items-center py-4">
                                <div>
                                    <CardTitle className="text-base font-bold text-slate-800">
                                        Buku Besar Rekening: <span className="text-indigo-600 font-mono">{bukuBesarData.rekening.kode} - {bukuBesarData.rekening.nama}</span>
                                    </CardTitle>
                                    <CardDescription className="text-xs text-slate-500">Periode: {new Date(startDate).toLocaleDateString("id-ID")} s/d {new Date(endDate).toLocaleDateString("id-ID")}</CardDescription>
                                </div>
                                <div className="text-right">
                                    <div className="text-xs text-slate-400 font-bold uppercase">Saldo Awal Periode</div>
                                    <div className="text-lg font-black text-slate-900 font-mono">{formatRp(bukuBesarData.saldo_awal)}</div>
                                </div>
                            </CardHeader>
                            <CardContent className="p-0">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Tanggal</TableHead>
                                            <TableHead>No. Jurnal</TableHead>
                                            <TableHead>Keterangan Transaksi</TableHead>
                                            <TableHead className="text-right">Debit</TableHead>
                                            <TableHead className="text-right">Kredit</TableHead>
                                            <TableHead className="text-right font-bold text-indigo-700 bg-indigo-50/10">Saldo Berjalan</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        <TableRow className="bg-slate-50/50 font-semibold h-9">
                                            <TableCell colSpan={3} className="text-slate-500 pl-4 font-bold text-xs italic">Saldo Awal</TableCell>
                                            <TableCell className="text-right">-</TableCell>
                                            <TableCell className="text-right">-</TableCell>
                                            <TableCell className="text-right font-mono text-slate-700 bg-indigo-50/20">{formatRp(bukuBesarData.saldo_awal)}</TableCell>
                                        </TableRow>
                                        
                                        {bukuBesarData.mutasi.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={6} className="text-center italic text-slate-400 py-8">Tidak ada mutasi transaksi pada periode ini.</TableCell>
                                            </TableRow>
                                        ) : (
                                            bukuBesarData.mutasi.map((mut: any) => (
                                                <TableRow key={mut.id} className="hover:bg-slate-50/50">
                                                    <TableCell className="text-xs">{new Date(mut.tanggal).toLocaleDateString("id-ID")}</TableCell>
                                                    <TableCell className="font-mono text-xs font-bold text-indigo-600">{mut.nomor_jurnal}</TableCell>
                                                    <TableCell className="font-semibold text-slate-800 text-sm">{mut.keterangan}</TableCell>
                                                    <TableCell className="text-right font-mono font-bold text-slate-700">{mut.debit > 0 ? formatRp(mut.debit) : "-"}</TableCell>
                                                    <TableCell className="text-right font-mono font-bold text-slate-700">{mut.kredit > 0 ? formatRp(mut.kredit) : "-"}</TableCell>
                                                    <TableCell className="text-right font-mono font-bold text-indigo-700 bg-indigo-50/20">{formatRp(mut.balance)}</TableCell>
                                                </TableRow>
                                            ))
                                        )}

                                        <TableRow className="bg-slate-100 font-bold border-t-2 h-10">
                                            <TableCell colSpan={3} className="text-slate-700 text-xs uppercase pl-4">Saldo Akhir Periode</TableCell>
                                            <TableCell className="text-right">-</TableCell>
                                            <TableCell className="text-right">-</TableCell>
                                            <TableCell className="text-right font-mono text-indigo-900 bg-indigo-100/30 text-sm">{formatRp(bukuBesarData.saldo_akhir)}</TableCell>
                                        </TableRow>
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>
                    )}
                </TabsContent>

                {/* ========================================================================= */}
                {/* 6. TAB LAPORAN KEUANGAN */}
                {/* ========================================================================= */}
                <TabsContent value="laporan" className="space-y-6">
                    <div className="flex bg-slate-100 p-1.5 rounded-xl max-w-[500px] border gap-1 print:hidden shadow-xs mb-4">
                        <Button 
                            onClick={() => setSelectedReportType("labarugi")}
                            className={`flex-1 text-xs font-bold py-1.5 h-8 rounded-lg ${selectedReportType === "labarugi" ? "bg-white text-slate-900 shadow-sm" : "bg-transparent text-slate-500 hover:text-slate-700"}`}
                        >
                            <FileText className="w-3.5 h-3.5 mr-1" /> Laba Rugi
                        </Button>
                        <Button 
                            onClick={() => setSelectedReportType("neraca")}
                            className={`flex-1 text-xs font-bold py-1.5 h-8 rounded-lg ${selectedReportType === "neraca" ? "bg-white text-slate-900 shadow-sm" : "bg-transparent text-slate-500 hover:text-slate-700"}`}
                        >
                            <Coins className="w-3.5 h-3.5 mr-1" /> Neraca Saldo
                        </Button>
                        <Button 
                            onClick={() => setSelectedReportType("aruskas")}
                            className={`flex-1 text-xs font-bold py-1.5 h-8 rounded-lg ${selectedReportType === "aruskas" ? "bg-white text-slate-900 shadow-sm" : "bg-transparent text-slate-500 hover:text-slate-700"}`}
                        >
                            <ArrowRightLeft className="w-3.5 h-3.5 mr-1" /> Arus Kas
                        </Button>
                    </div>

                    {financials && (
                        <div className="print-section max-w-2xl mx-auto bg-white border shadow-md rounded-xl overflow-hidden p-8 space-y-6">
                            {/* Hospital Letterhead / Header */}
                            <div className="flex justify-between items-start border-b-2 border-slate-900 pb-4">
                                <div>
                                    <h1 className="text-2xl font-black uppercase tracking-tight text-slate-900">{hospitalName}</h1>
                                    <p className="text-xs text-slate-500">Unit Manajemen Keuangan & Akuntabilitas Publik</p>
                                    <p className="text-xs text-slate-500">{hospitalAddress} | Telp: {hospitalPhone}</p>
                                </div>
                                <div className="text-right">
                                    <h2 className="text-base font-bold text-slate-950 uppercase tracking-wide">
                                        {selectedReportType === "labarugi" ? "Laporan Laba Rugi" :
                                         selectedReportType === "neraca" ? "Laporan Neraca Saldo" :
                                         "Laporan Arus Kas (Metode Langsung)"}
                                    </h2>
                                    <p className="text-xs text-slate-500 mt-1">Periode: {new Date(startDate).toLocaleDateString("id-ID")} - {new Date(endDate).toLocaleDateString("id-ID")}</p>
                                </div>
                            </div>

                            {/* REPORT CONTENTS */}
                            
                            {/* A. LABA RUGI */}
                            {selectedReportType === "labarugi" && (
                                <div className="space-y-6 text-sm text-slate-800 font-medium">
                                    {/* Revenues */}
                                    <div className="space-y-2">
                                        <h3 className="font-bold border-b pb-1 text-slate-900 text-xs uppercase tracking-wide">1. PENDAPATAN OPERASIONAL</h3>
                                        <div className="space-y-1.5">
                                            {financials.labaRugi.revenues.map((rev: any) => (
                                                <div key={rev.kode} className="flex justify-between pl-4">
                                                    <span>{rev.kode} - {rev.nama}</span>
                                                    <span className="font-mono">{formatRp(rev.amount)}</span>
                                                </div>
                                            ))}
                                            <div className="flex justify-between border-t pt-1.5 font-bold text-slate-900 pl-2">
                                                <span>TOTAL PENDAPATAN</span>
                                                <span className="font-mono">{formatRp(financials.labaRugi.totalRevenue)}</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Expenses */}
                                    <div className="space-y-2 pt-2">
                                        <h3 className="font-bold border-b pb-1 text-slate-900 text-xs uppercase tracking-wide">2. BEBAN OPERASIONAL</h3>
                                        <div className="space-y-1.5">
                                            {financials.labaRugi.expenses.map((exp: any) => (
                                                <div key={exp.kode} className="flex justify-between pl-4">
                                                    <span>{exp.kode} - {exp.nama}</span>
                                                    <span className="font-mono text-rose-600">({formatRp(exp.amount)})</span>
                                                </div>
                                            ))}
                                            <div className="flex justify-between border-t pt-1.5 font-bold text-slate-900 pl-2">
                                                <span>TOTAL BEBAN</span>
                                                <span className="font-mono text-rose-600">({formatRp(financials.labaRugi.totalExpense)})</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Net Income */}
                                    <div className="flex justify-between border-t-2 border-slate-900 pt-3 text-base font-black bg-slate-50 p-3 rounded-lg">
                                        <span>SURPLUS / DEFISIT BERJALAN (NET INCOME)</span>
                                        <span className={`font-mono ${financials.labaRugi.netIncome >= 0 ? "text-indigo-700" : "text-rose-600"}`}>
                                            {formatRp(financials.labaRugi.netIncome)}
                                        </span>
                                    </div>
                                </div>
                            )}

                            {/* B. NERACA */}
                            {selectedReportType === "neraca" && (
                                <div className="space-y-6 text-sm text-slate-800 font-medium">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                        {/* Aset Side */}
                                        <div className="space-y-2">
                                            <h3 className="font-bold border-b pb-1 text-slate-900 text-xs uppercase tracking-wide">1. AKTIVA (ASSETS)</h3>
                                            <div className="space-y-1.5">
                                                {financials.neraca.assets.map((asset: any) => (
                                                    <div key={asset.kode} className="flex justify-between pl-2">
                                                        <span>{asset.kode} - {asset.nama}</span>
                                                        <span className="font-mono">{formatRp(asset.amount)}</span>
                                                    </div>
                                                ))}
                                                <div className="flex justify-between border-t pt-1.5 font-bold text-slate-900 bg-slate-50/50 p-1">
                                                    <span>TOTAL AKTIVA</span>
                                                    <span className="font-mono">{formatRp(financials.neraca.totalAssets)}</span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Liabilities & Equities Side */}
                                        <div className="space-y-6">
                                            {/* Liabilities */}
                                            <div className="space-y-2">
                                                <h3 className="font-bold border-b pb-1 text-slate-900 text-xs uppercase tracking-wide">2. PASIVA & KEWAJIBAN</h3>
                                                <div className="space-y-1.5">
                                                    {financials.neraca.liabilities.length === 0 ? (
                                                        <div className="text-slate-400 italic text-[11px] pl-2">Tidak ada hutang/kewajiban</div>
                                                    ) : (
                                                        financials.neraca.liabilities.map((lib: any) => (
                                                            <div key={lib.kode} className="flex justify-between pl-2">
                                                                <span>{lib.kode} - {lib.nama}</span>
                                                                <span className="font-mono">{formatRp(lib.amount)}</span>
                                                            </div>
                                                        ))
                                                    )}
                                                    <div className="flex justify-between border-t pt-1.5 font-bold text-slate-900 bg-slate-50/50 p-1">
                                                        <span>TOTAL KEWAJIBAN</span>
                                                        <span className="font-mono">{formatRp(financials.neraca.totalLiabilities)}</span>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Equities */}
                                            <div className="space-y-2">
                                                <h3 className="font-bold border-b pb-1 text-slate-900 text-xs uppercase tracking-wide">3. EKUITAS (EQUITY)</h3>
                                                <div className="space-y-1.5">
                                                    {financials.neraca.equities.map((eq: any) => (
                                                        <div key={eq.kode} className="flex justify-between pl-2">
                                                            <span>{eq.kode} - {eq.nama}</span>
                                                            <span className="font-mono">{formatRp(eq.amount)}</span>
                                                        </div>
                                                    ))}
                                                    <div className="flex justify-between border-t pt-1.5 font-bold text-slate-900 bg-slate-50/50 p-1">
                                                        <span>TOTAL EKUITAS</span>
                                                        <span className="font-mono">{formatRp(financials.neraca.totalEquity)}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Neraca Balance Check */}
                                    <div className="flex justify-between border-t-2 border-slate-950 pt-3 text-base font-black bg-slate-100 p-3 rounded-lg mt-4">
                                        <div>
                                            <span>TOTAL PASIVA (KEWAJIBAN + EKUITAS)</span>
                                            <div className="text-[10px] text-slate-400 font-semibold uppercase mt-0.5">Status Neraca: 
                                                {financials.neraca.isBalanced ? (
                                                    <span className="text-emerald-600 font-bold ml-1">SEIMBANG (BALANCED)</span>
                                                ) : (
                                                    <span className="text-rose-600 font-bold ml-1">TIDAK SEIMBANG</span>
                                                )}
                                            </div>
                                        </div>
                                        <span className="font-mono text-slate-900">
                                            {formatRp(financials.neraca.totalLiabilities + financials.neraca.totalEquity)}
                                        </span>
                                    </div>
                                </div>
                            )}

                            {/* C. CASH FLOW */}
                            {selectedReportType === "aruskas" && (
                                <div className="space-y-6 text-sm text-slate-800 font-medium">
                                    {/* Cash Inflows */}
                                    <div className="space-y-2">
                                        <h3 className="font-bold border-b pb-1 text-slate-900 text-xs uppercase tracking-wide">1. ARUS KAS MASUK (CASH INFLOWS)</h3>
                                        <div className="space-y-1.5">
                                            {financials.cashFlow.inflows.length === 0 ? (
                                                <div className="text-slate-400 italic text-[11px] pl-4">Tidak ada kas masuk</div>
                                            ) : (
                                                financials.cashFlow.inflows.map((inf: any, idx: number) => (
                                                    <div key={idx} className="flex justify-between pl-4">
                                                        <span className="max-w-[400px] truncate">{inf.description}</span>
                                                        <span className="font-mono text-emerald-600">+{formatRp(inf.amount)}</span>
                                                    </div>
                                                ))
                                            )}
                                            <div className="flex justify-between border-t pt-1.5 font-bold text-slate-900 pl-2">
                                                <span>TOTAL KAS MASUK</span>
                                                <span className="font-mono text-emerald-600">+{formatRp(financials.cashFlow.totalInflows)}</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Cash Outflows */}
                                    <div className="space-y-2 pt-2">
                                        <h3 className="font-bold border-b pb-1 text-slate-900 text-xs uppercase tracking-wide">2. ARUS KAS KELUAR (CASH OUTFLOWS)</h3>
                                        <div className="space-y-1.5">
                                            {financials.cashFlow.outflows.length === 0 ? (
                                                <div className="text-slate-400 italic text-[11px] pl-4">Tidak ada kas keluar</div>
                                            ) : (
                                                financials.cashFlow.outflows.map((outf: any, idx: number) => (
                                                    <div key={idx} className="flex justify-between pl-4">
                                                        <span className="max-w-[400px] truncate">{outf.description}</span>
                                                        <span className="font-mono text-rose-600">-{formatRp(outf.amount)}</span>
                                                    </div>
                                                ))
                                            )}
                                            <div className="flex justify-between border-t pt-1.5 font-bold text-slate-900 pl-2">
                                                <span>TOTAL KAS KELUAR</span>
                                                <span className="font-mono text-rose-600">-{formatRp(financials.cashFlow.totalOutflows)}</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Net Cash flow */}
                                    <div className="flex justify-between border-t-2 border-slate-900 pt-3 text-base font-black bg-slate-50 p-3 rounded-lg">
                                        <span>KENAIKAN / PENURUNAN BERSIH KAS (NET CASH FLOW)</span>
                                        <span className={`font-mono ${financials.cashFlow.netCashFlow >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                                            {formatRp(financials.cashFlow.netCashFlow)}
                                        </span>
                                    </div>
                                </div>
                            )}

                            {/* Sign-off section */}
                            <div className="flex justify-between items-end pt-16 border-t border-slate-200">
                                <div className="text-[10px] text-slate-400 italic">
                                    * Laporan keuangan ini diterbitkan secara otomatis oleh SIA SIMRS V1 untuk audit internal.
                                </div>
                                <div className="text-center w-52 text-xs">
                                    <p className="text-slate-500 mb-12">Disetujui oleh Direktur Keuangan,</p>
                                    <p className="font-bold border-b border-slate-900 pb-1">Bambang Susilo, S.E., M.M.</p>
                                    <p className="text-[10px] text-slate-400 uppercase font-semibold mt-0.5">NIP: 19820512/KEU/01</p>
                                </div>
                            </div>
                        </div>
                    )}
                </TabsContent>
            </Tabs>

            {/* ========================================================================= */}
            {/* MODALS */}
            {/* ========================================================================= */}

            {/* 1. MODAL ADD/EDIT TARIF */}
            <Dialog open={isTarifModalOpen} onOpenChange={setIsTarifModalOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>{activeTarif ? "Edit Tarif Layanan" : "Tambah Tarif Layanan Baru"}</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleSaveTarif} className="space-y-4 pt-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="tf-cat">Kategori</Label>
                            <Select value={formTarifKategori} onValueChange={setFormTarifKategori} disabled={!!activeTarif && activeTarif.kategori === "KAMAR"}>
                                <SelectTrigger id="tf-cat">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="RALAN">Rawat Jalan (Poli/IGD)</SelectItem>
                                    <SelectItem value="RANAP">Rawat Inap (Visite/Sewa Bed)</SelectItem>
                                    <SelectItem value="LABORATORIUM">Laboratorium</SelectItem>
                                    <SelectItem value="RADIOLOGI">Radiologi</SelectItem>
                                    <SelectItem value="OPERASI">Paket Bedah / VK</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="tf-nama">Nama Tarif / Tindakan</Label>
                            <Input id="tf-nama" value={formTarifNama} onChange={(e) => setFormTarifNama(e.target.value)} placeholder="Misal: Darah Lengkap / Visite Spesialis" disabled={!!activeTarif && activeTarif.kategori === "KAMAR"} required />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="tf-harga">Besar Tarif (Rupiah)</Label>
                            <Input id="tf-harga" type="number" value={formTarifHarga} onChange={(e) => setFormTarifHarga(Number(e.target.value))} required />
                        </div>

                        {formTarifKategori === "LABORATORIUM" && (
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <Label htmlFor="tf-ruj">Rentang Rujukan</Label>
                                    <Input id="tf-ruj" value={formTarifRujukan} onChange={(e) => setFormTarifRujukan(e.target.value)} placeholder="P:12-16, W:11.5-15" />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="tf-sat">Satuan Hasil</Label>
                                    <Input id="tf-sat" value={formTarifSatuan} onChange={(e) => setFormTarifSatuan(e.target.value)} placeholder="g/dL / mg/dL" />
                                </div>
                            </div>
                        )}

                        <div className="space-y-1.5">
                            <Label htmlFor="tf-desk">Deskripsi singkat</Label>
                            <Textarea id="tf-desk" value={formTarifDeskripsi} onChange={(e) => setFormTarifDeskripsi(e.target.value)} placeholder="Keterangan tindakan..." rows={2} disabled={!!activeTarif && activeTarif.kategori === "KAMAR"} />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsTarifModalOpen(false)}>Batal</Button>
                            <Button type="submit" className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold">Simpan</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* 2. MODAL ADD/EDIT REKENING */}
            <Dialog open={isAkunModalOpen} onOpenChange={setIsAkunModalOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>{activeAkun ? "Edit Akun Rekening" : "Tambah Akun Rekening Baru"}</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleSaveAkun} className="space-y-4 pt-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="ac-kode">Kode Akun / Rekening</Label>
                            <Input id="ac-kode" value={formAkunKode} onChange={(e) => setFormAkunKode(e.target.value)} placeholder="Misal: 101, 102, 401, 501" disabled={!!activeAkun} required />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="ac-nama">Nama Rekening</Label>
                            <Input id="ac-nama" value={formAkunNama} onChange={(e) => setFormAkunNama(e.target.value)} placeholder="Misal: Kas Utama, Pendapatan Ralan" required />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="ac-cat">Kategori Laporan</Label>
                            <Select value={formAkunKategori} onValueChange={setFormAkunKategori} disabled={!!activeAkun}>
                                <SelectTrigger id="ac-cat">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="ASET">ASET (Harta / Kas / Bank / Piutang)</SelectItem>
                                    <SelectItem value="KEWAJIBAN">KEWAJIBAN (Hutang / Deposit Jaminan)</SelectItem>
                                    <SelectItem value="EKUITAS">EKUITAS (Modal / Laba Ditahan)</SelectItem>
                                    <SelectItem value="PENDAPATAN">PENDAPATAN (Revenue Pelayanan/Operasional)</SelectItem>
                                    <SelectItem value="BEBAN">BEBAN (Biaya Operasional/ATK/Gaji)</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="ac-sal">Saldo Awal (Rupiah)</Label>
                            <Input id="ac-sal" type="number" value={formAkunSaldoAwal} onChange={(e) => setFormAkunSaldoAwal(Number(e.target.value))} required />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsAkunModalOpen(false)}>Batal</Button>
                            <Button type="submit" className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold">Simpan</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* 3. MODAL ENTRI PENGELUARAN */}
            <Dialog open={isExpModalOpen} onOpenChange={setIsExpModalOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Catat Pengeluaran Operasional Harian</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleSaveExp} className="space-y-4 pt-2">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="ex-date">Tanggal Transaksi</Label>
                                <Input id="ex-date" type="date" value={formExpDate} onChange={(e) => setFormExpDate(e.target.value)} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="ex-cat">Kategori</Label>
                                <Select value={formExpKategori} onValueChange={setFormExpKategori}>
                                    <SelectTrigger id="ex-cat">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="ATK">Alat Tulis Kantor (ATK)</SelectItem>
                                        <SelectItem value="GAJI">Gaji / Payroll Karyawan</SelectItem>
                                        <SelectItem value="LISTRIK">Listrik, Air & Internet</SelectItem>
                                        <SelectItem value="MEDIS">Obat & BHP Logistik</SelectItem>
                                        <SelectItem value="LAINNYA">Beban Operasional Lainnya</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="ex-akun-byr">Akun Sumber Dana (Kredit)</Label>
                                <Select value={formExpAkunBayar} onValueChange={setFormExpAkunBayar}>
                                    <SelectTrigger id="ex-akun-byr">
                                        <SelectValue placeholder="Pilih..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {akuns.filter(a => a.kategori === "ASET").map(a => (
                                            <SelectItem key={a.id} value={a.id}>{a.kode} - {a.nama}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="ex-akun-bbn">Akun Beban (Debet)</Label>
                                <Select value={formExpAkunBeban} onValueChange={setFormExpAkunBeban}>
                                    <SelectTrigger id="ex-akun-bbn">
                                        <SelectValue placeholder="Pilih..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {akuns.filter(a => a.kategori === "BEBAN").map(a => (
                                            <SelectItem key={a.id} value={a.id}>{a.kode} - {a.nama}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="ex-jumlah">Jumlah Pengeluaran (Rupiah)</Label>
                            <Input id="ex-jumlah" type="number" value={formExpJumlah} onChange={(e) => setFormExpJumlah(Number(e.target.value))} required />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="ex-ket">Uraian / Keterangan Detil</Label>
                            <Textarea id="ex-ket" value={formExpKeterangan} onChange={(e) => setFormExpKeterangan(e.target.value)} placeholder="Keterangan rinci pembelian/pembayaran..." rows={2} required />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsExpModalOpen(false)}>Batal</Button>
                            <Button type="submit" className="bg-rose-600 hover:bg-rose-700 text-white font-bold">Simpan & Buku Jurnal</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* 4. MODAL ENTRI PEMASUKAN LAIN */}
            <Dialog open={isRevModalOpen} onOpenChange={setIsRevModalOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Catat Pemasukan Non-Medis Lainnya</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleSaveRev} className="space-y-4 pt-2">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="rv-date">Tanggal Transaksi</Label>
                                <Input id="rv-date" type="date" value={formRevDate} onChange={(e) => setFormRevDate(e.target.value)} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="rv-sum">Sumber Pemasukan</Label>
                                <Input id="rv-sum" value={formRevSumber} onChange={(e) => setFormRevSumber(e.target.value)} placeholder="Misal: Kantin, Parkir" required />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="rv-akun-tr">Akun Terima Dana (Debet)</Label>
                                <Select value={formRevAkunTerima} onValueChange={setFormRevAkunTerima}>
                                    <SelectTrigger id="rv-akun-tr">
                                        <SelectValue placeholder="Pilih..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {akuns.filter(a => a.kategori === "ASET").map(a => (
                                            <SelectItem key={a.id} value={a.id}>{a.kode} - {a.nama}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="rv-akun-pd">Akun Pendapatan (Kredit)</Label>
                                <Select value={formRevAkunPendapatan} onValueChange={setFormRevAkunPendapatan}>
                                    <SelectTrigger id="rv-akun-pd">
                                        <SelectValue placeholder="Pilih..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {akuns.filter(a => a.kategori === "PENDAPATAN").map(a => (
                                            <SelectItem key={a.id} value={a.id}>{a.kode} - {a.nama}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="rv-jumlah">Jumlah Pemasukan (Rupiah)</Label>
                            <Input id="rv-jumlah" type="number" value={formRevJumlah} onChange={(e) => setFormRevJumlah(Number(e.target.value))} required />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="rv-ket">Keterangan Tambahan</Label>
                            <Textarea id="rv-ket" value={formRevKeterangan} onChange={(e) => setFormRevKeterangan(e.target.value)} placeholder="Rincian pemasukan..." rows={2} required />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsRevModalOpen(false)}>Batal</Button>
                            <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold">Simpan & Buku Jurnal</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    )
}
