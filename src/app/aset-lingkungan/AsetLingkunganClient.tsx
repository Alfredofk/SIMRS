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
    Layers, Plus, Search, CheckCircle2, AlertTriangle, Trash2,
    ShieldCheck, Droplet, Flame, Compass, ClipboardList, UserCheck, ShieldAlert
} from "lucide-react"

import {
    createAset,
    updateAset,
    mutasiAset,
    createPengajuanAset,
    approvePengajuanAset,
    rejectPengajuanAset,
    createCssdRecord,
    createKontrolAirRecord,
    createLimbahPadatRecord,
    createMutuAirRecord,
    createPestKontrolRecord
} from "@/actions/aset-lingkungan"

// Types
type Aset = {
    id: string
    kode_aset: string
    nama_barang: string
    kategori: string
    merk: string | null
    nomor_seri: string | null
    lokasi_awal: string
    tanggal_beli: Date | string
    harga_beli: number
    kondisi: string // BAIK, RUSAK_RINGAN, RUSAK_BERAT
    status: string // AKTIF, DIPINJAM, SERVICE, DISKUALIFIKASI
    sirkulasis?: Sirkulasi[]
    sterilisasis?: Cssd[]
}

type Sirkulasi = {
    id: string
    id_aset: string
    tanggal: Date | string
    tipe: string
    lokasi_asal: string
    lokasi_tujuan: string
    catatan: string | null
    petugas_nama: string
}

type Pengajuan = {
    id: string
    nomor_pengajuan: string
    nama_barang: string
    jumlah: number
    estimasi_harga: number
    unit_peminta: string
    status: string
    tgl_pengajuan: Date | string
    peminta_nama: string
}

type Cssd = {
    id: string
    nomor_sterilisasi: string
    nama_instrumen: string
    id_aset: string | null
    tgl_sterilisasi: Date | string
    metode: string
    status: string
    tgl_kadaluarsa: Date | string
    operator_nama: string
    aset?: Aset | null
}

type KontrolAir = {
    id: string
    tanggal: Date | string
    meter_awal_pdam: number
    meter_akhir_pdam: number
    meter_awal_tanah: number
    meter_akhir_tanah: number
    konsumsi_pdam: number
    konsumsi_tanah: number
    petugas_nama: string
}

type LimbahPadat = {
    id: string
    tanggal: Date | string
    jenis_limbah: string
    berat_kg: number
    vendor_tujuan: string
    no_manifes: string | null
    petugas_nama: string
}

type MutuAir = {
    id: string
    tanggal: Date | string
    ph: number
    bod_mg_l: number
    cod_mg_l: number
    tss_mg_l: number
    status: string
    petugas_nama: string
}

type Pest = {
    id: string
    tanggal: Date | string
    lokasi: string
    jenis_hama: string
    tindakan: string
    petugas_nama: string
}

interface AsetLingkunganProps {
    initialAset: Aset[]
    initialPengajuan: Pengajuan[]
    initialCssd: Cssd[]
    initialAir: KontrolAir[]
    initialLimbah: LimbahPadat[]
    initialMutuAir: MutuAir[]
    initialPest: Pest[]
}

export default function AsetLingkunganClient({
    initialAset,
    initialPengajuan,
    initialCssd,
    initialAir,
    initialLimbah,
    initialMutuAir,
    initialPest
}: AsetLingkunganProps) {
    const router = useRouter()
    const { data: session } = useSession()
    const userRole = session?.user?.role || "GUEST"
    const isAdmin = userRole === "ADMIN"

    // Tab sub-states
    const [searchAset, setSearchAset] = useState("")
    const [searchPengajuan, setSearchPengajuan] = useState("")

    // Dialog control states
    const [isAddAsetOpen, setIsAddAsetOpen] = useState(false)
    const [isEditAsetOpen, setIsEditAsetOpen] = useState(false)
    const [isMutasiOpen, setIsMutasiOpen] = useState(false)
    const [isAddPengajuanOpen, setIsAddPengajuanOpen] = useState(false)
    const [isAddCssdOpen, setIsAddCssdOpen] = useState(false)
    const [isAddAirOpen, setIsAddAirOpen] = useState(false)
    const [isAddLimbahOpen, setIsAddLimbahOpen] = useState(false)
    const [isAddIpalOpen, setIsAddIpalOpen] = useState(false)
    const [isAddPestOpen, setIsAddPestOpen] = useState(false)

    // Selection states
    const [selectedAset, setSelectedAset] = useState<Aset | null>(null)

    // Form inputs: Aset
    const [asetKode, setAsetKode] = useState("")
    const [asetNama, setAsetNama] = useState("")
    const [asetKategori, setAsetKategori] = useState("MEDIS")
    const [asetMerk, setAsetMerk] = useState("")
    const [asetNoSeri, setAsetNoSeri] = useState("")
    const [asetLokasi, setAsetLokasi] = useState("")
    const [asetTglBeli, setAsetTglBeli] = useState(new Date().toISOString().substring(0, 10))
    const [asetHarga, setAsetHarga] = useState(1000000)
    const [asetKondisi, setAsetKondisi] = useState("BAIK")
    const [asetStatus, setAsetStatus] = useState("AKTIF")

    // Form inputs: Mutasi
    const [mutasiTipe, setMutasiTipe] = useState("MUTASI")
    const [mutasiTujuan, setMutasiTujuan] = useState("")
    const [mutasiCatatan, setMutasiCatatan] = useState("")

    // Form inputs: Pengajuan
    const [reqNama, setReqNama] = useState("")
    const [reqJumlah, setReqJumlah] = useState(1)
    const [reqHarga, setReqHarga] = useState(500000)
    const [reqUnit, setReqUnit] = useState("Poli Umum")
    const [reqPeminta, setReqPeminta] = useState(session?.user?.name || "")

    // Form inputs: CSSD
    const [cssdNama, setCssdNama] = useState("")
    const [cssdAsetId, setCssdAsetId] = useState("NONE")
    const [cssdTgl, setCssdTgl] = useState(new Date().toISOString().substring(0, 10))
    const [cssdMetode, setCssdMetode] = useState("AUTOCLAVE")
    const [cssdOperator, setCssdOperator] = useState("")

    // Form inputs: Air
    const [airTgl, setAirTgl] = useState(new Date().toISOString().substring(0, 10))
    const [airAwalPdam, setAirAwalPdam] = useState(0)
    const [airAkhirPdam, setAirAkhirPdam] = useState(0)
    const [airAwalTanah, setAirAwalTanah] = useState(0)
    const [airAkhirTanah, setAirAkhirTanah] = useState(0)
    const [airPetugas, setAirPetugas] = useState("")

    // Form inputs: Limbah
    const [limbahTgl, setLimbahTgl] = useState(new Date().toISOString().substring(0, 10))
    const [limbahJenis, setLimbahJenis] = useState("MEDIS_B3")
    const [limbahBerat, setLimbahBerat] = useState(5)
    const [limbahVendor, setLimbahVendor] = useState("PT. Waste Management Indonesia")
    const [limbahManifes, setLimbahManifes] = useState("")
    const [limbahPetugas, setLimbahPetugas] = useState("")

    // Form inputs: IPAL / Mutu Air
    const [ipalTgl, setIpalTgl] = useState(new Date().toISOString().substring(0, 10))
    const [ipalPh, setIpalPh] = useState(7.0)
    const [ipalBod, setIpalBod] = useState(15.0)
    const [ipalCod, setIpalCod] = useState(40.0)
    const [ipalTss, setIpalTss] = useState(10.0)
    const [ipalPetugas, setIpalPetugas] = useState("")

    // Form inputs: Pest Kontrol
    const [pestTgl, setPestTgl] = useState(new Date().toISOString().substring(0, 10))
    const [pestLokasi, setPestLokasi] = useState("")
    const [pestHama, setPestHama] = useState("NYAMUK")
    const [pestTindakan, setPestTindakan] = useState("")
    const [pestPetugas, setPestPetugas] = useState("")

    // Handlers: Aset CRUD
    const handleOpenAddAset = () => {
        setAsetKode(`AST-${new Date().getTime().toString().substring(7)}`)
        setAsetNama("")
        setAsetKategori("MEDIS")
        setAsetMerk("")
        setAsetNoSeri("")
        setAsetLokasi("")
        setAsetTglBeli(new Date().toISOString().substring(0, 10))
        setAsetHarga(1000000)
        setAsetKondisi("BAIK")
        setAsetStatus("AKTIF")
        setIsAddAsetOpen(true)
    }

    const onSubmitAset = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!asetNama || !asetLokasi) {
            alert("Nama Aset dan Lokasi wajib diisi.")
            return
        }
        const res = await createAset({
            kode_aset: asetKode,
            nama_barang: asetNama,
            kategori: asetKategori,
            merk: asetMerk,
            nomor_seri: asetNoSeri,
            lokasi_awal: asetLokasi,
            tanggal_beli: asetTglBeli,
            harga_beli: Number(asetHarga),
            kondisi: asetKondisi,
            status: asetStatus
        })
        if (res.error) {
            alert(res.error)
        } else {
            setIsAddAsetOpen(false)
            router.refresh()
        }
    }

    const handleOpenEditAset = (aset: Aset) => {
        setSelectedAset(aset)
        setAsetKode(aset.kode_aset)
        setAsetNama(aset.nama_barang)
        setAsetKategori(aset.kategori)
        setAsetMerk(aset.merk || "")
        setAsetNoSeri(aset.nomor_seri || "")
        setAsetLokasi(aset.lokasi_awal)
        setAsetTglBeli(new Date(aset.tanggal_beli).toISOString().substring(0, 10))
        setAsetHarga(aset.harga_beli)
        setAsetKondisi(aset.kondisi)
        setAsetStatus(aset.status)
        setIsEditAsetOpen(true)
    }

    const onEditAset = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!selectedAset) return
        if (!asetNama || !asetLokasi) {
            alert("Nama Aset dan Lokasi wajib diisi.")
            return
        }
        const res = await updateAset(selectedAset.id, {
            kode_aset: asetKode,
            nama_barang: asetNama,
            kategori: asetKategori,
            merk: asetMerk,
            nomor_seri: asetNoSeri,
            lokasi_awal: asetLokasi,
            tanggal_beli: asetTglBeli,
            harga_beli: Number(asetHarga),
            kondisi: asetKondisi,
            status: asetStatus
        })
        if (res.error) {
            alert(res.error)
        } else {
            setIsEditAsetOpen(false)
            router.refresh()
        }
    }

    const handleOpenMutasi = (aset: Aset) => {
        setSelectedAset(aset)
        setMutasiTipe("MUTASI")
        setMutasiTujuan("")
        setMutasiCatatan("")
        setIsMutasiOpen(true)
    }

    const onSubmitMutasi = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!selectedAset) return
        if (!mutasiTujuan) {
            alert("Lokasi tujuan wajib diisi.")
            return
        }
        const res = await mutasiAset(selectedAset.id, {
            tipe: mutasiTipe,
            lokasi_tujuan: mutasiTujuan,
            catatan: mutasiCatatan
        })
        if (res.error) {
            alert(res.error)
        } else {
            setIsMutasiOpen(false)
            router.refresh()
        }
    }

    // Handlers: Pengajuan
    const handleOpenAddPengajuan = () => {
        setReqNama("")
        setReqJumlah(1)
        setReqHarga(500000)
        setReqUnit("Poli Umum")
        setReqPeminta(session?.user?.name || "")
        setIsAddPengajuanOpen(true)
    }

    const onSubmitPengajuan = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!reqNama || !reqPeminta) {
            alert("Lengkapi semua kolom wajib.")
            return
        }
        const res = await createPengajuanAset({
            nama_barang: reqNama,
            jumlah: Number(reqJumlah),
            estimasi_harga: Number(reqHarga),
            unit_peminta: reqUnit,
            peminta_nama: reqPeminta
        })
        if (res.error) {
            alert(res.error)
        } else {
            setIsAddPengajuanOpen(false)
            router.refresh()
        }
    }

    const handleApprovePengajuan = async (id: string) => {
        const confirm = window.confirm("Apakah Anda yakin menyetujui pengajuan aset ini?")
        if (!confirm) return
        const res = await approvePengajuanAset(id)
        if (res.error) alert(res.error)
        else router.refresh()
    }

    const handleRejectPengajuan = async (id: string) => {
        const confirm = window.confirm("Apakah Anda yakin menolak pengajuan aset ini?")
        if (!confirm) return
        const res = await rejectPengajuanAset(id)
        if (res.error) alert(res.error)
        else router.refresh()
    }

    // Handlers: CSSD
    const handleOpenAddCssd = () => {
        setCssdNama("")
        setCssdAsetId("NONE")
        setCssdTgl(new Date().toISOString().substring(0, 10))
        setCssdMetode("AUTOCLAVE")
        setCssdOperator("")
        setIsAddCssdOpen(true)
    }

    const onSubmitCssd = async (e: React.FormEvent) => {
        e.preventDefault()
        const targetNama = cssdAsetId !== "NONE" 
            ? (initialAset.find(a => a.id === cssdAsetId)?.nama_barang || "") 
            : cssdNama

        if (!targetNama || !cssdOperator) {
            alert("Nama Instrumen dan Operator wajib diisi.")
            return
        }

        const res = await createCssdRecord({
            nama_instrumen: targetNama,
            id_aset: cssdAsetId === "NONE" ? null : cssdAsetId,
            tgl_sterilisasi: cssdTgl,
            metode: cssdMetode,
            operator_nama: cssdOperator
        })
        if (res.error) {
            alert(res.error)
        } else {
            setIsAddCssdOpen(false)
            router.refresh()
        }
    }

    // Handlers: Sanitasi (Air, Limbah, IPAL, Pest)
    const onSubmitAir = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!airPetugas) {
            alert("Nama petugas penginput wajib diisi.")
            return
        }
        const res = await createKontrolAirRecord({
            tanggal: airTgl,
            meter_awal_pdam: Number(airAwalPdam),
            meter_akhir_pdam: Number(airAkhirPdam),
            meter_awal_tanah: Number(airAwalTanah),
            meter_akhir_tanah: Number(airAkhirTanah),
            petugas_nama: airPetugas
        })
        if (res.error) alert(res.error)
        else {
            setIsAddAirOpen(false)
            router.refresh()
        }
    }

    const onSubmitLimbah = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!limbahVendor || !limbahPetugas) {
            alert("Vendor tujuan dan petugas wajib diisi.")
            return
        }
        const res = await createLimbahPadatRecord({
            tanggal: limbahTgl,
            jenis_limbah: limbahJenis,
            berat_kg: Number(limbahBerat),
            vendor_tujuan: limbahVendor,
            no_manifes: limbahManifes,
            petugas_nama: limbahPetugas
        })
        if (res.error) alert(res.error)
        else {
            setIsAddLimbahOpen(false)
            router.refresh()
        }
    }

    const onSubmitIpal = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!ipalPetugas) {
            alert("Nama petugas laboratorium wajib diisi.")
            return
        }
        const res = await createMutuAirRecord({
            tanggal: ipalTgl,
            ph: Number(ipalPh),
            bod_mg_l: Number(ipalBod),
            cod_mg_l: Number(ipalCod),
            tss_mg_l: Number(ipalTss),
            petugas_nama: ipalPetugas
        })
        if (res.error) alert(res.error)
        else {
            setIsAddIpalOpen(false)
            router.refresh()
        }
    }

    const onSubmitPest = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!pestLokasi || !pestTindakan || !pestPetugas) {
            alert("Lokasi, tindakan, dan petugas pelaksana wajib diisi.")
            return
        }
        const res = await createPestKontrolRecord({
            tanggal: pestTgl,
            lokasi: pestLokasi,
            jenis_hama: pestHama,
            tindakan: pestTindakan,
            petugas_nama: pestPetugas
        })
        if (res.error) alert(res.error)
        else {
            setIsAddPestOpen(false)
            router.refresh()
        }
    }

    // Helper formatting
    const formatDate = (date: Date | string | null) => {
        if (!date) return "-"
        return new Date(date).toLocaleDateString("id-ID", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        })
    }

    const formatRp = (angka: number) => {
        return new Intl.NumberFormat("id-ID", {
            style: "currency",
            currency: "IDR",
            minimumFractionDigits: 0
        }).format(angka)
    }

    // Calculations & Filters
    const filteredAset = initialAset.filter(a => 
        a.nama_barang.toLowerCase().includes(searchAset.toLowerCase()) ||
        a.kode_aset.toLowerCase().includes(searchAset.toLowerCase()) ||
        (a.merk && a.merk.toLowerCase().includes(searchAset.toLowerCase()))
    )

    const filteredPengajuan = initialPengajuan.filter(p => 
        p.nama_barang.toLowerCase().includes(searchPengajuan.toLowerCase()) ||
        p.nomor_pengajuan.toLowerCase().includes(searchPengajuan.toLowerCase()) ||
        p.unit_peminta.toLowerCase().includes(searchPengajuan.toLowerCase())
    )

    // Expiry check helper for CSSD (30 days limit check)
    const checkCssdExpired = (kadaluarsaDate: Date | string) => {
        const kadal = new Date(kadaluarsaDate)
        return kadal.getTime() < new Date().getTime()
    }

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-3xl font-extrabold tracking-tight text-slate-900">
                    Aset & Kesehatan Lingkungan
                </h2>
                <p className="text-slate-500 mt-1">
                    Pengelolaan Inventaris Rumah Sakit, Sterilisasi CSSD, Serta Pemantauan Higiene Sanitasi Lingkungan
                </p>
            </div>

            <Tabs defaultValue="aset" className="w-full">
                <TabsList className="grid grid-cols-4 w-full bg-slate-100 p-1 rounded-xl h-12 shadow-sm border border-slate-200/50">
                    <TabsTrigger value="aset" className="rounded-lg font-semibold py-2">
                        <Layers className="w-4 h-4 mr-2" /> Aset & Sirkulasi
                    </TabsTrigger>
                    <TabsTrigger value="cssd" className="rounded-lg font-semibold py-2">
                        <ShieldCheck className="w-4 h-4 mr-2" /> Sterilisasi CSSD
                    </TabsTrigger>
                    <TabsTrigger value="sanitasi" className="rounded-lg font-semibold py-2">
                        <Droplet className="w-4 h-4 mr-2" /> Air & Limbah Padat
                    </TabsTrigger>
                    <TabsTrigger value="mutu" className="rounded-lg font-semibold py-2">
                        <Flame className="w-4 h-4 mr-2" /> Kualitas IPAL & Pest
                    </TabsTrigger>
                </TabsList>

                {/* TAB 1: ASSET & LOGISTICS */}
                <TabsContent value="aset" className="space-y-6 mt-4">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <Card className="bg-blue-50 border-blue-200">
                            <CardContent className="pt-4 text-center">
                                <div className="text-sm font-semibold text-blue-700">Total Aset</div>
                                <div className="text-2xl font-extrabold text-blue-900 mt-1">{initialAset.length} unit</div>
                            </CardContent>
                        </Card>
                        <Card className="bg-emerald-50 border-emerald-200">
                            <CardContent className="pt-4 text-center">
                                <div className="text-sm font-semibold text-emerald-700">Kondisi Baik</div>
                                <div className="text-2xl font-extrabold text-emerald-900 mt-1">
                                    {initialAset.filter(a => a.kondisi === "BAIK").length} unit
                                </div>
                            </CardContent>
                        </Card>
                        <Card className="bg-amber-50 border-amber-200">
                            <CardContent className="pt-4 text-center">
                                <div className="text-sm font-semibold text-amber-700">Rusak / Perlu Servis</div>
                                <div className="text-2xl font-extrabold text-amber-900 mt-1">
                                    {initialAset.filter(a => a.kondisi !== "BAIK" || a.status === "SERVICE").length} unit
                                </div>
                            </CardContent>
                        </Card>
                        <Card className="bg-rose-50 border-rose-200">
                            <CardContent className="pt-4 text-center">
                                <div className="text-sm font-semibold text-rose-700">Dipinjam Ruangan</div>
                                <div className="text-2xl font-extrabold text-rose-900 mt-1">
                                    {initialAset.filter(a => a.status === "DIPINJAM").length} unit
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                        <div className="flex-1 relative w-full">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <Input
                                placeholder="Cari nama aset, kode barcode, atau merk..."
                                className="pl-10 border-slate-200 w-full"
                                value={searchAset}
                                onChange={(e) => setSearchAset(e.target.value)}
                            />
                        </div>
                        {isAdmin && (
                            <Button onClick={handleOpenAddAset} className="bg-blue-600 hover:bg-blue-700 text-white w-full sm:w-auto">
                                <Plus className="w-4 h-4 mr-2" /> Daftarkan Aset Baru
                            </Button>
                        )}
                    </div>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg">Katalog Registri Aset & Inventaris</CardTitle>
                            <CardDescription>Daftar sarana, prasarana, mebel, dan instrumen medis rumah sakit.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Kode Aset</TableHead>
                                        <TableHead>Nama Barang</TableHead>
                                        <TableHead>Lokasi / Ruangan</TableHead>
                                        <TableHead>Nilai Aset</TableHead>
                                        <TableHead>Kondisi</TableHead>
                                        <TableHead>Status</TableHead>
                                        {isAdmin && <TableHead className="text-right">Aksi</TableHead>}
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredAset.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={isAdmin ? 7 : 6} className="text-center py-10 text-slate-400 italic">
                                                Belum ada aset terdaftar.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        filteredAset.map((aset) => (
                                            <TableRow key={aset.id} className="hover:bg-slate-50/50">
                                                <TableCell className="font-mono text-xs font-bold text-slate-600">{aset.kode_aset}</TableCell>
                                                <TableCell>
                                                    <div className="font-semibold text-slate-900">{aset.nama_barang}</div>
                                                    <div className="text-xs text-slate-500">
                                                        Merk: {aset.merk || "-"} | S/N: {aset.nomor_seri || "-"}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="font-medium text-slate-700">{aset.lokasi_awal}</TableCell>
                                                <TableCell className="font-mono text-xs font-semibold text-slate-800">
                                                    <div>{formatRp(aset.harga_beli)}</div>
                                                    <div className="text-[10px] text-slate-500 font-normal">Beli: {formatDate(aset.tanggal_beli)}</div>
                                                </TableCell>
                                                <TableCell>
                                                    <Badge className={
                                                        aset.kondisi === "BAIK" ? "bg-emerald-100 text-emerald-800 border-emerald-200" :
                                                        (aset.kondisi === "RUSAK_RINGAN" ? "bg-amber-100 text-amber-800 border-amber-200" : "bg-rose-100 text-rose-800 border-rose-200")
                                                    }>
                                                        {aset.kondisi === "BAIK" ? "Baik" : (aset.kondisi === "RUSAK_RINGAN" ? "Rusak Ringan" : "Rusak Berat")}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant="outline" className={
                                                        aset.status === "AKTIF" ? "border-emerald-500 text-emerald-700" :
                                                        (aset.status === "DIPINJAM" ? "border-sky-500 text-sky-700" : "border-amber-500 text-amber-700")
                                                    }>
                                                        {aset.status}
                                                    </Badge>
                                                </TableCell>
                                                {isAdmin && (
                                                    <TableCell className="text-right space-x-1 whitespace-nowrap">
                                                        <Button variant="outline" size="sm" onClick={() => handleOpenMutasi(aset)}>
                                                            Mutasi / Servis
                                                        </Button>
                                                        <Button variant="ghost" size="sm" onClick={() => handleOpenEditAset(aset)}>
                                                            Edit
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

                    {/* Sirkulasi Movement Logs */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg">Log Sirkulasi Pergerakan Aset</CardTitle>
                            <CardDescription>Riwayat historis perpindahan lokasi, peminjaman, dan penanganan perbaikan aset.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Tanggal</TableHead>
                                        <TableHead>Aset</TableHead>
                                        <TableHead>Tipe Sirkulasi</TableHead>
                                        <TableHead>Perpindahan Lokasi</TableHead>
                                        <TableHead>Catatan</TableHead>
                                        <TableHead>Petugas</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {initialAset.flatMap(a => (a.sirkulasis || []).map(s => ({ ...s, aset: a }))).length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={6} className="text-center py-8 text-slate-400 italic">
                                                Belum ada log sirkulasi perpindahan aset.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        initialAset
                                            .flatMap(a => (a.sirkulasis || []).map(s => ({ ...s, aset: a })))
                                            .sort((x, y) => new Date(y.tanggal).getTime() - new Date(x.tanggal).getTime())
                                            .slice(0, 15)
                                            .map((s) => (
                                                <TableRow key={s.id}>
                                                    <TableCell className="text-xs text-slate-600 font-medium">{formatDate(s.tanggal)}</TableCell>
                                                    <TableCell>
                                                        <div className="font-semibold text-slate-900">{s.aset.nama_barang}</div>
                                                        <div className="text-[10px] text-slate-500 font-mono">{s.aset.kode_aset}</div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge className={
                                                            s.tipe === "PINJAM" ? "bg-purple-100 text-purple-800 border-purple-200" :
                                                            (s.tipe === "SERVICE" ? "bg-amber-100 text-amber-800 border-amber-200" :
                                                            (s.tipe === "KEMBALI" ? "bg-teal-100 text-teal-800 border-teal-200" : "bg-blue-100 text-blue-800 border-blue-200"))
                                                        }>
                                                            {s.tipe}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-xs font-semibold text-slate-800">
                                                        {s.lokasi_asal} &rarr; {s.lokasi_tujuan}
                                                    </TableCell>
                                                    <TableCell className="text-xs text-slate-600 italic max-w-[200px] truncate">{s.catatan || "-"}</TableCell>
                                                    <TableCell className="text-xs text-slate-700 font-medium">{s.petugas_nama}</TableCell>
                                                </TableRow>
                                            ))
                                    )}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>

                    {/* Procurement proposals */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <Card className="lg:col-span-2 shadow-sm">
                            <CardHeader>
                                <CardTitle className="text-lg">Pengajuan Pengadaan Aset & Inventaris</CardTitle>
                                <CardDescription>Daftar permintaan aset baru dari unit/poliklinik kerja.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableRow>
                                                <TableHead>Nomor / Barang</TableHead>
                                                <TableHead>Unit Peminta</TableHead>
                                                <TableHead>Kuantitas & Estimasi</TableHead>
                                                <TableHead>Status</TableHead>
                                                {isAdmin && <TableHead className="text-right">Aksi</TableHead>}
                                            </TableRow>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {filteredPengajuan.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={isAdmin ? 5 : 4} className="text-center py-8 text-slate-400 italic">
                                                    Belum ada pengajuan pengadaan aset.
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            filteredPengajuan.map((p) => (
                                                <TableRow key={p.id}>
                                                    <TableCell>
                                                        <div className="font-semibold text-slate-900">{p.nama_barang}</div>
                                                        <div className="text-[10px] text-slate-500 font-mono">{p.nomor_pengajuan} | {formatDate(p.tgl_pengajuan)}</div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="font-semibold text-slate-800">{p.unit_peminta}</div>
                                                        <div className="text-[10px] text-slate-500">Oleh: {p.peminta_nama}</div>
                                                    </TableCell>
                                                    <TableCell className="font-mono text-xs font-semibold text-slate-700">
                                                        <div>Jml: {p.jumlah} unit</div>
                                                        <div>Est: {formatRp(p.estimasi_harga)}</div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge className={
                                                            p.status === "PENDING" ? "bg-slate-100 text-slate-800 border-slate-200" :
                                                            (p.status === "DISETUJUI" ? "bg-emerald-100 text-emerald-800 border-emerald-200" : "bg-rose-100 text-rose-800 border-rose-200")
                                                        }>
                                                            {p.status}
                                                        </Badge>
                                                    </TableCell>
                                                    {isAdmin && (
                                                        <TableCell className="text-right space-x-1.5 whitespace-nowrap">
                                                            {p.status === "PENDING" && (
                                                                <>
                                                                    <Button size="xs" onClick={() => handleApprovePengajuan(p.id)} className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold">
                                                                        Setuju
                                                                    </Button>
                                                                    <Button size="xs" onClick={() => handleRejectPengajuan(p.id)} className="bg-rose-600 hover:bg-rose-700 text-white font-semibold">
                                                                        Tolak
                                                                    </Button>
                                                                </>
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

                        {/* Proposal form */}
                        <Card className="shadow-sm">
                            <CardHeader>
                                <CardTitle className="text-lg">Ajukan Pengadaan</CardTitle>
                                <CardDescription>Usulkan pembelian alat/aset baru untuk operasional ruangan.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <form onSubmit={onSubmitPengajuan} className="space-y-4">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="req-nama">Nama Barang / Aset</Label>
                                        <Input id="req-nama" value={reqNama} onChange={(e) => setReqNama(e.target.value)} placeholder="Timbangan Bayi Digital" required />
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <Label htmlFor="req-jml">Jumlah</Label>
                                            <Input id="req-jml" type="number" value={reqJumlah} onChange={(e) => setReqJumlah(Number(e.target.value))} required />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label htmlFor="req-harga">Estimasi Harga (Satuan)</Label>
                                            <Input id="req-harga" type="number" value={reqHarga} onChange={(e) => setReqHarga(Number(e.target.value))} required />
                                        </div>
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="req-unit">Unit Peminta</Label>
                                        <Input id="req-unit" value={reqUnit} onChange={(e) => setReqUnit(e.target.value)} required />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="req-peminta">Nama Pemohon</Label>
                                        <Input id="req-peminta" value={reqPeminta} onChange={(e) => setReqPeminta(e.target.value)} required />
                                    </div>
                                    <Button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold">
                                        Kirim Pengajuan
                                    </Button>
                                </form>
                            </CardContent>
                        </Card>
                    </div>
                </TabsContent>

                {/* TAB 2: CSSD STERILIZATION */}
                <TabsContent value="cssd" className="space-y-6 mt-4">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <Card className="lg:col-span-2">
                            <CardHeader>
                                <CardTitle className="text-lg">Log Sterilisasi CSSD (Central Sterile Supply Department)</CardTitle>
                                <CardDescription>Daftar penanganan penyuplai ke-sterilan instrumen bedah/medis rumah sakit.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Nomor Steril</TableHead>
                                            <TableHead>Nama Instrumen</TableHead>
                                            <TableHead>Tanggal Steril / Kadaluarsa</TableHead>
                                            <TableHead>Metode</TableHead>
                                            <TableHead>Status</TableHead>
                                            <TableHead>Operator</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {initialCssd.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={6} className="text-center py-10 text-slate-400 italic">
                                                    Belum ada instrumen bedah disterilisasi.
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            initialCssd.map((c) => {
                                                const isExpired = checkCssdExpired(c.tgl_kadaluarsa)
                                                return (
                                                    <TableRow key={c.id}>
                                                        <TableCell className="font-mono text-xs font-bold text-slate-600">{c.nomor_sterilisasi}</TableCell>
                                                        <TableCell>
                                                            <div className="font-semibold text-slate-900">{c.nama_instrumen}</div>
                                                            {c.aset && (
                                                                <div className="text-[10px] text-slate-500 font-mono">Linked Aset: {c.aset.kode_aset}</div>
                                                            )}
                                                        </TableCell>
                                                        <TableCell className="text-xs">
                                                            <div className="font-medium text-slate-800">Steril: {formatDate(c.tgl_sterilisasi)}</div>
                                                            <div className="text-rose-600 font-semibold">Kadal: {formatDate(c.tgl_kadaluarsa)}</div>
                                                        </TableCell>
                                                        <TableCell className="text-xs font-medium text-slate-700">{c.metode}</TableCell>
                                                        <TableCell>
                                                            {isExpired ? (
                                                                <Badge className="bg-rose-100 text-rose-800 border-rose-200">KADALUARSA (Expired)</Badge>
                                                            ) : (
                                                                <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200">STERIL</Badge>
                                                            )}
                                                        </TableCell>
                                                        <TableCell className="text-xs text-slate-700 font-medium">{c.operator_nama}</TableCell>
                                                    </TableRow>
                                                )
                                            })
                                        )}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>

                        {/* CSSD sterilizer form */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-lg">Catat Sterilisasi Baru</CardTitle>
                                <CardDescription>Catat tindakan sterilisasi instrumen medis/alat bedah.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <form onSubmit={onSubmitCssd} className="space-y-4">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="cssd-aset">Hubungkan ke Aset Master (Opsional)</Label>
                                        <Select value={cssdAsetId} onValueChange={setCssdAsetId}>
                                            <SelectTrigger id="cssd-aset">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="NONE">Tulis Instrumen Bebas (Tanpa Aset)</SelectItem>
                                                {initialAset.filter(a => a.kategori === "MEDIS").map((a) => (
                                                    <SelectItem key={a.id} value={a.id}>{a.kode_aset} - {a.nama_barang}</SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    {cssdAsetId === "NONE" && (
                                        <div className="space-y-1.5">
                                            <Label htmlFor="cssd-nama">Nama Instrumen Medis</Label>
                                            <Input id="cssd-nama" value={cssdNama} onChange={(e) => setCssdNama(e.target.value)} placeholder="Surgical Forceps Set" required />
                                        </div>
                                    )}

                                    <div className="space-y-1.5">
                                        <Label htmlFor="cssd-tgl">Tanggal Sterilisasi</Label>
                                        <Input id="cssd-tgl" type="date" value={cssdTgl} onChange={(e) => setCssdTgl(e.target.value)} required />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="cssd-metode">Metode Steril</Label>
                                        <Select value={cssdMetode} onValueChange={setCssdMetode}>
                                            <SelectTrigger id="cssd-metode">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="AUTOCLAVE">Autoclave (Panas-Basah)</SelectItem>
                                                <SelectItem value="ETHYLENE_OXIDE">Ethylene Oxide (Gas)</SelectItem>
                                                <SelectItem value="KIMIA">Sterilisasi Kimia Cair</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="cssd-operator">Operator Pelaksana</Label>
                                        <Input id="cssd-operator" value={cssdOperator} onChange={(e) => setCssdOperator(e.target.value)} placeholder="Perawat Handoko" required />
                                    </div>

                                    <Button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold">
                                        Simpan Rekam CSSD
                                    </Button>
                                </form>
                            </CardContent>
                        </Card>
                    </div>
                </TabsContent>

                {/* TAB 3: WATER & WASTE */}
                <TabsContent value="sanitasi" className="space-y-6 mt-4">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* 3.1. PDAM & Ground Water Monitoring */}
                        <Card>
                            <CardHeader className="flex flex-row justify-between items-center pb-2">
                                <div>
                                    <CardTitle className="text-lg">Kontrol Pemakaian Air Bersih</CardTitle>
                                    <CardDescription>Pemantauan debit penggunaan Air PDAM & Air Tanah.</CardDescription>
                                </div>
                                <Button size="sm" onClick={() => setIsAddAirOpen(true)} className="bg-blue-600 hover:bg-blue-700 text-white">
                                    Input Log Air
                                </Button>
                            </CardHeader>
                            <CardContent>
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Tanggal</TableHead>
                                            <TableHead>PDAM (Awal/Akhir)</TableHead>
                                            <TableHead>Konsumsi PDAM</TableHead>
                                            <TableHead>Tanah (Awal/Akhir)</TableHead>
                                            <TableHead>Konsumsi Tanah</TableHead>
                                            <TableHead>Petugas</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {initialAir.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={6} className="text-center py-8 text-slate-400 italic">
                                                    Belum ada log air tercatat.
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            initialAir.map((a) => (
                                                <TableRow key={a.id}>
                                                    <TableCell className="text-xs font-semibold">{formatDate(a.tanggal)}</TableCell>
                                                    <TableCell className="text-xs font-mono">{a.meter_awal_pdam} - {a.meter_akhir_pdam}</TableCell>
                                                    <TableCell className="text-xs font-mono font-bold text-sky-700">{a.konsumsi_pdam} m³</TableCell>
                                                    <TableCell className="text-xs font-mono">{a.meter_awal_tanah} - {a.meter_akhir_tanah}</TableCell>
                                                    <TableCell className="text-xs font-mono font-bold text-emerald-700">{a.konsumsi_tanah} m³</TableCell>
                                                    <TableCell className="text-xs text-slate-600">{a.petugas_nama}</TableCell>
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>

                        {/* 3.2. Solid Waste Log B3 / Non-Medis */}
                        <Card>
                            <CardHeader className="flex flex-row justify-between items-center pb-2">
                                <div>
                                    <CardTitle className="text-lg">Limbah Padat Rumah Sakit</CardTitle>
                                    <CardDescription>Pencatatan sampah padat medis (B3) dan non-medis.</CardDescription>
                                </div>
                                <Button size="sm" onClick={() => setIsAddLimbahOpen(true)} className="bg-rose-600 hover:bg-rose-700 text-white">
                                    Timbang Limbah
                                </Button>
                            </CardHeader>
                            <CardContent>
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Tanggal</TableHead>
                                            <TableHead>Jenis Sampah</TableHead>
                                            <TableHead>Berat Timbangan</TableHead>
                                            <TableHead>Vendor & Nomor Manifes</TableHead>
                                            <TableHead>Petugas</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {initialLimbah.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={5} className="text-center py-8 text-slate-400 italic">
                                                    Belum ada log sampah tercatat.
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            initialLimbah.map((l) => (
                                                <TableRow key={l.id}>
                                                    <TableCell className="text-xs font-semibold">{formatDate(l.tanggal)}</TableCell>
                                                    <TableCell>
                                                        <Badge className={
                                                            l.jenis_limbah === "MEDIS_B3" ? "bg-rose-100 text-rose-800 border-rose-200" : "bg-slate-100 text-slate-800 border-slate-200"
                                                        }>
                                                            {l.jenis_limbah === "MEDIS_B3" ? "Medis / B3" : "Non-Medis"}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="font-mono text-xs font-bold text-slate-900">{l.berat_kg} kg</TableCell>
                                                    <TableCell className="text-xs text-slate-700">
                                                        <div className="font-medium">{l.vendor_tujuan}</div>
                                                        {l.no_manifes && <div className="text-[10px] text-slate-500 font-mono">Manifes: {l.no_manifes}</div>}
                                                    </TableCell>
                                                    <TableCell className="text-xs text-slate-600">{l.petugas_nama}</TableCell>
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>
                    </div>
                </TabsContent>

                {/* TAB 4: IPAL COMPLIANCE & PESTS */}
                <TabsContent value="mutu" className="space-y-6 mt-4">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* IPAL Compliance Log */}
                        <Card className="lg:col-span-2">
                            <CardHeader className="flex flex-row justify-between items-center pb-2">
                                <div>
                                    <CardTitle className="text-lg">Kualitas Air Limbah IPAL</CardTitle>
                                    <CardDescription>Log laboratorium harian pengolahan limbah cair rumah sakit.</CardDescription>
                                </div>
                                <Button size="sm" onClick={() => setIsAddIpalOpen(true)} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                                    Catat Lab IPAL
                                </Button>
                            </CardHeader>
                            <CardContent>
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Tanggal</TableHead>
                                            <TableHead>Parameter Lab</TableHead>
                                            <TableHead>Baku Mutu Standard</TableHead>
                                            <TableHead>Kelayakan</TableHead>
                                            <TableHead>Petugas Lab</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {initialMutuAir.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={5} className="text-center py-10 text-slate-400 italic">
                                                    Belum ada parameter laboratorium tercatat.
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            initialMutuAir.map((m) => (
                                                <TableRow key={m.id} className={m.status === "TIDAK_MEMENUHI" ? "bg-rose-50/50 hover:bg-rose-50" : ""}>
                                                    <TableCell className="text-xs font-semibold">{formatDate(m.tanggal)}</TableCell>
                                                    <TableCell className="text-xs font-mono text-slate-700">
                                                        <div>pH: <span className={m.ph < 6 || m.ph > 9 ? "text-rose-600 font-bold" : "text-slate-800 font-semibold"}>{m.ph}</span></div>
                                                        <div>BOD: <span className={m.bod_mg_l > 30 ? "text-rose-600 font-bold" : "text-slate-800 font-semibold"}>{m.bod_mg_l} mg/L</span></div>
                                                        <div>COD: <span className={m.cod_mg_l > 100 ? "text-rose-600 font-bold" : "text-slate-800 font-semibold"}>{m.cod_mg_l} mg/L</span></div>
                                                        <div>TSS: <span className={m.tss_mg_l > 30 ? "text-rose-600 font-bold" : "text-slate-800 font-semibold"}>{m.tss_mg_l} mg/L</span></div>
                                                    </TableCell>
                                                    <TableCell className="text-[10px] text-slate-500 leading-relaxed font-medium">
                                                        <div>pH: 6.0 - 9.0</div>
                                                        <div>BOD: &le; 30 mg/L</div>
                                                        <div>COD: &le; 100 mg/L</div>
                                                        <div>TSS: &le; 30 mg/L</div>
                                                    </TableCell>
                                                    <TableCell>
                                                        {m.status === "MEMENUHI" ? (
                                                            <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200">LAYAK (Memenuhi)</Badge>
                                                        ) : (
                                                            <Badge className="bg-rose-100 text-rose-800 border-rose-200">BAHAYA (Overlimit)</Badge>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="text-xs font-medium text-slate-600">{m.petugas_nama}</TableCell>
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>

                        {/* Pest Control logs */}
                        <Card>
                            <CardHeader className="flex flex-row justify-between items-center pb-2">
                                <div>
                                    <CardTitle className="text-lg">Pengendalian Hama</CardTitle>
                                    <CardDescription>Log inspeksi hama & penyemprotan.</CardDescription>
                                </div>
                                <Button size="sm" onClick={() => setIsAddPestOpen(true)} className="bg-slate-700 hover:bg-slate-800 text-white">
                                    Lapor Hama
                                </Button>
                            </CardHeader>
                            <CardContent>
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Tanggal / Area</TableHead>
                                            <TableHead>Hama / Tindakan</TableHead>
                                            <TableHead>Petugas</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {initialPest.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={3} className="text-center py-8 text-slate-400 italic">
                                                    Belum ada temuan hama.
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            initialPest.map((p) => (
                                                <TableRow key={p.id}>
                                                    <TableCell className="text-xs">
                                                        <div className="font-semibold text-slate-900">{p.lokasi}</div>
                                                        <div className="text-[10px] text-slate-500">{formatDate(p.tanggal)}</div>
                                                    </TableCell>
                                                    <TableCell className="text-xs">
                                                        <Badge variant="outline" className="border-slate-300 font-bold">{p.jenis_hama}</Badge>
                                                        <p className="text-[11px] text-slate-600 mt-1 italic leading-relaxed">{p.tindakan}</p>
                                                    </TableCell>
                                                    <TableCell className="text-xs font-medium text-slate-700">{p.petugas_nama}</TableCell>
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>
                    </div>
                </TabsContent>
            </Tabs>

            {/* DIALOGS SECTION */}
            {/* 1. Tambah Aset */}
            <Dialog open={isAddAsetOpen} onOpenChange={setIsAddAsetOpen}>
                <DialogContent className="sm:max-w-[500px]">
                    <DialogHeader>
                        <DialogTitle>Daftarkan Aset Baru</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={onSubmitAset} className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="aset-kode">Kode Barcode Aset</Label>
                                <Input id="aset-kode" value={asetKode} onChange={(e) => setAsetKode(e.target.value)} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="aset-kat">Kategori Aset</Label>
                                <Select value={asetKategori} onValueChange={setAsetKategori}>
                                    <SelectTrigger id="aset-kat">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="MEDIS">Alat Medis / Klinis</SelectItem>
                                        <SelectItem value="ELEKTRONIK">Elektronik & IT</SelectItem>
                                        <SelectItem value="MEBEL">Mebel & Fasilitas Kamar</SelectItem>
                                        <SelectItem value="KENDARAAN">Kendaraan Operasional</SelectItem>
                                        <SelectItem value="LAINNYA">Lain-lain</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="aset-nama">Nama Aset / Inventaris</Label>
                            <Input id="aset-nama" value={asetNama} onChange={(e) => setAsetNama(e.target.value)} placeholder="Defibrillator Bedah IBS" required />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="aset-merk">Merk</Label>
                                <Input id="aset-merk" value={asetMerk} onChange={(e) => setAsetMerk(e.target.value)} placeholder="Philips" />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="aset-sn">Nomor Seri (S/N)</Label>
                                <Input id="aset-sn" value={asetNoSeri} onChange={(e) => setAsetNoSeri(e.target.value)} placeholder="PH-992-XX" />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="aset-lok">Lokasi Penempatan Awal</Label>
                            <Input id="aset-lok" value={asetLokasi} onChange={(e) => setAsetLokasi(e.target.value)} placeholder="Ruang Operasi IBS" required />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="aset-harga">Harga Beli (Rp)</Label>
                                <Input id="aset-harga" type="number" value={asetHarga} onChange={(e) => setAsetHarga(Number(e.target.value))} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="aset-tgl">Tanggal Beli</Label>
                                <Input id="aset-tgl" type="date" value={asetTglBeli} onChange={(e) => setAsetTglBeli(e.target.value)} required />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="aset-kon">Kondisi Barang</Label>
                                <Select value={asetKondisi} onValueChange={setAsetKondisi}>
                                    <SelectTrigger id="aset-kon">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="BAIK">Kondisi Baik</SelectItem>
                                        <SelectItem value="RUSAK_RINGAN">Rusak Ringan</SelectItem>
                                        <SelectItem value="RUSAK_BERAT">Rusak Berat</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="aset-stat">Status Awal</Label>
                                <Select value={asetStatus} onValueChange={setAsetStatus}>
                                    <SelectTrigger id="aset-stat">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="AKTIF">Aktif / Siap Pakai</SelectItem>
                                        <SelectItem value="SERVICE">Sedang Perbaikan</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsAddAsetOpen(false)}>Batal</Button>
                            <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white font-semibold">Simpan Aset</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* 2. Edit Aset */}
            <Dialog open={isEditAsetOpen} onOpenChange={setIsEditAsetOpen}>
                <DialogContent className="sm:max-w-[500px]">
                    <DialogHeader>
                        <DialogTitle>Edit Data Aset</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={onEditAset} className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-kode">Kode Barcode Aset</Label>
                                <Input id="edit-kode" value={asetKode} onChange={(e) => setAsetKode(e.target.value)} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-kat">Kategori Aset</Label>
                                <Select value={asetKategori} onValueChange={setAsetKategori}>
                                    <SelectTrigger id="edit-kat">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="MEDIS">Alat Medis / Klinis</SelectItem>
                                        <SelectItem value="ELEKTRONIK">Elektronik & IT</SelectItem>
                                        <SelectItem value="MEBEL">Mebel & Fasilitas Kamar</SelectItem>
                                        <SelectItem value="KENDARAAN">Kendaraan Operasional</SelectItem>
                                        <SelectItem value="LAINNYA">Lain-lain</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="edit-nama">Nama Aset / Inventaris</Label>
                            <Input id="edit-nama" value={asetNama} onChange={(e) => setAsetNama(e.target.value)} required />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-merk">Merk</Label>
                                <Input id="edit-merk" value={asetMerk} onChange={(e) => setAsetMerk(e.target.value)} />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-sn">Nomor Seri (S/N)</Label>
                                <Input id="edit-sn" value={asetNoSeri} onChange={(e) => setAsetNoSeri(e.target.value)} />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="edit-lok">Lokasi Penempatan</Label>
                            <Input id="edit-lok" value={asetLokasi} onChange={(e) => setAsetLokasi(e.target.value)} required />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-harga">Harga Beli (Rp)</Label>
                                <Input id="edit-harga" type="number" value={asetHarga} onChange={(e) => setAsetHarga(Number(e.target.value))} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-tgl">Tanggal Beli</Label>
                                <Input id="edit-tgl" type="date" value={asetTglBeli} onChange={(e) => setAsetTglBeli(e.target.value)} required />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-kon">Kondisi Barang</Label>
                                <Select value={asetKondisi} onValueChange={setAsetKondisi}>
                                    <SelectTrigger id="edit-kon">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="BAIK">Kondisi Baik</SelectItem>
                                        <SelectItem value="RUSAK_RINGAN">Rusak Ringan</SelectItem>
                                        <SelectItem value="RUSAK_BERAT">Rusak Berat</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-stat">Status</Label>
                                <Select value={asetStatus} onValueChange={setAsetStatus}>
                                    <SelectTrigger id="edit-stat">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="AKTIF">Aktif / Siap Pakai</SelectItem>
                                        <SelectItem value="DIPINJAM">Dipinjam Ruangan</SelectItem>
                                        <SelectItem value="SERVICE">Sedang Perbaikan</SelectItem>
                                        <SelectItem value="DISKUALIFIKASI">Diskualifikasi / Afkir</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsEditAsetOpen(false)}>Batal</Button>
                            <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white font-semibold">Simpan Perubahan</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* 3. Mutasi Aset */}
            <Dialog open={isMutasiOpen} onOpenChange={setIsMutasiOpen}>
                <DialogContent className="sm:max-w-[400px]">
                    <DialogHeader>
                        <DialogTitle>Mutasi / Servis Aset</DialogTitle>
                    </DialogHeader>
                    {selectedAset && (
                        <form onSubmit={onSubmitMutasi} className="space-y-4">
                            <div className="p-3 bg-slate-50 rounded-lg text-xs space-y-1">
                                <div><strong>Nama:</strong> {selectedAset.nama_barang}</div>
                                <div><strong>Kode:</strong> {selectedAset.kode_aset}</div>
                                <div><strong>Lokasi Saat Ini:</strong> {selectedAset.lokasi_awal}</div>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="mutasi-tipe">Tipe Transaksi</Label>
                                <Select value={mutasiTipe} onValueChange={setMutasiTipe}>
                                    <SelectTrigger id="mutasi-tipe">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="MUTASI">Mutasi Lokasi Ruangan</SelectItem>
                                        <SelectItem value="PINJAM">Peminjaman Sementara</SelectItem>
                                        <SelectItem value="KEMBALI">Pengembalian Peminjaman</SelectItem>
                                        <SelectItem value="SERVICE">Kirim ke Teknisi / Servis</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="mutasi-tujuan">Lokasi / Ruangan Tujuan</Label>
                                <Input id="mutasi-tujuan" value={mutasiTujuan} onChange={(e) => setMutasiTujuan(e.target.value)} placeholder="Poli Anak / IPSRS" required />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="mutasi-catatan">Catatan Sirkulasi</Label>
                                <Textarea id="mutasi-catatan" value={mutasiCatatan} onChange={(e) => setMutasiCatatan(e.target.value)} placeholder="Alasan mutasi / detail servis..." />
                            </div>

                            <DialogFooter>
                                <Button type="button" variant="outline" onClick={() => setIsMutasiOpen(false)}>Batal</Button>
                                <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white font-semibold">Simpan Mutasi</Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>

            {/* 4. Dialog Log Air */}
            <Dialog open={isAddAirOpen} onOpenChange={setIsAddAirOpen}>
                <DialogContent className="sm:max-w-[450px]">
                    <DialogHeader>
                        <DialogTitle>Catat Pemakaian Air Bersih</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={onSubmitAir} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="air-tgl">Tanggal Pencatatan</Label>
                            <Input id="air-tgl" type="date" value={airTgl} onChange={(e) => setAirTgl(e.target.value)} required />
                        </div>

                        <div className="grid grid-cols-2 gap-4 border p-3 rounded-lg bg-slate-50/50">
                            <div className="col-span-2 text-xs font-bold text-sky-800">Meteran PDAM (m³)</div>
                            <div className="space-y-1.5">
                                <Label htmlFor="air-pdam-awal">Meter Awal</Label>
                                <Input id="air-pdam-awal" type="number" value={airAwalPdam} onChange={(e) => setAirAwalPdam(Number(e.target.value))} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="air-pdam-akhir">Meter Akhir</Label>
                                <Input id="air-pdam-akhir" type="number" value={airAkhirPdam} onChange={(e) => setAirAkhirPdam(Number(e.target.value))} required />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4 border p-3 rounded-lg bg-slate-50/50">
                            <div className="col-span-2 text-xs font-bold text-emerald-800">Meteran Air Tanah / Deep Well (m³)</div>
                            <div className="space-y-1.5">
                                <Label htmlFor="air-tanah-awal">Meter Awal</Label>
                                <Input id="air-tanah-awal" type="number" value={airAwalTanah} onChange={(e) => setAirAwalTanah(Number(e.target.value))} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="air-tanah-akhir">Meter Akhir</Label>
                                <Input id="air-tanah-akhir" type="number" value={airAkhirTanah} onChange={(e) => setAirAkhirTanah(Number(e.target.value))} required />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="air-petugas">Petugas Pencatat</Label>
                            <Input id="air-petugas" value={airPetugas} onChange={(e) => setAirPetugas(e.target.value)} placeholder="Sanitarian Rudi" required />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsAddAirOpen(false)}>Batal</Button>
                            <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white font-semibold">Simpan Log Air</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* 5. Dialog Limbah */}
            <Dialog open={isAddLimbahOpen} onOpenChange={setIsAddLimbahOpen}>
                <DialogContent className="sm:max-w-[450px]">
                    <DialogHeader>
                        <DialogTitle>Pencatatan Limbah Padat RS</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={onSubmitLimbah} className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="limbah-tgl">Tanggal Timbang</Label>
                                <Input id="limbah-tgl" type="date" value={limbahTgl} onChange={(e) => setLimbahTgl(e.target.value)} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="limbah-jenis">Jenis Limbah</Label>
                                <Select value={limbahJenis} onValueChange={setLimbahJenis}>
                                    <SelectTrigger id="limbah-jenis">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="MEDIS_B3">Sampah Medis / Bahan Berbahaya (B3)</SelectItem>
                                        <SelectItem value="NON_MEDIS">Sampah Domestik / Non-Medis</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="limbah-berat">Berat Limbah (kg)</Label>
                                <Input id="limbah-berat" type="number" step="0.1" value={limbahBerat} onChange={(e) => setLimbahBerat(Number(e.target.value))} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="limbah-man">No. Manifes Manifest B3 (Opsional)</Label>
                                <Input id="limbah-man" value={limbahManifes} onChange={(e) => setLimbahManifes(e.target.value)} placeholder="MNF-2026-xxx" />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="limbah-vendor">Tujuan Pembuangan / Vendor Berlisensi</Label>
                            <Input id="limbah-vendor" value={limbahVendor} onChange={(e) => setLimbahVendor(e.target.value)} placeholder="PT. Waste Management Indonesia" required />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="limbah-petugas">Petugas Timbang / Penginput</Label>
                            <Input id="limbah-petugas" value={limbahPetugas} onChange={(e) => setLimbahPetugas(e.target.value)} placeholder="Sanitarian Rudi" required />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsAddLimbahOpen(false)}>Batal</Button>
                            <Button type="submit" className="bg-rose-600 hover:bg-rose-700 text-white font-semibold">Simpan Timbangan</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* 6. Dialog IPAL */}
            <Dialog open={isAddIpalOpen} onOpenChange={setIsAddIpalOpen}>
                <DialogContent className="sm:max-w-[450px]">
                    <DialogHeader>
                        <DialogTitle>Catat Kualitas Baku Mutu Air Limbah (IPAL)</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={onSubmitIpal} className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="ipal-tgl">Tanggal Uji Lab</Label>
                                <Input id="ipal-tgl" type="date" value={ipalTgl} onChange={(e) => setIpalTgl(e.target.value)} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="ipal-ph">pH Air (Standard: 6.0 - 9.0)</Label>
                                <Input id="ipal-ph" type="number" step="0.1" value={ipalPh} onChange={(e) => setIpalPh(Number(e.target.value))} required />
                            </div>
                        </div>

                        <div className="grid grid-cols-3 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="ipal-bod">BOD (&le; 30 mg/L)</Label>
                                <Input id="ipal-bod" type="number" value={ipalBod} onChange={(e) => setIpalBod(Number(e.target.value))} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="ipal-cod">COD (&le; 100 mg/L)</Label>
                                <Input id="ipal-cod" type="number" value={ipalCod} onChange={(e) => setIpalCod(Number(e.target.value))} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="ipal-tss">TSS (&le; 30 mg/L)</Label>
                                <Input id="ipal-tss" type="number" value={ipalTss} onChange={(e) => setIpalTss(Number(e.target.value))} required />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="ipal-petugas">Laboran Pemeriksa / Petugas</Label>
                            <Input id="ipal-petugas" value={ipalPetugas} onChange={(e) => setIpalPetugas(e.target.value)} placeholder="Laboran Siska" required />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsAddIpalOpen(false)}>Batal</Button>
                            <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold">Simpan Uji IPAL</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* 7. Dialog Pest Control */}
            <Dialog open={isAddPestOpen} onOpenChange={setIsAddPestOpen}>
                <DialogContent className="sm:max-w-[450px]">
                    <DialogHeader>
                        <DialogTitle>Laporan Pengendalian Hama (Pest Control)</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={onSubmitPest} className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="pest-tgl">Tanggal Inspeksi</Label>
                                <Input id="pest-tgl" type="date" value={pestTgl} onChange={(e) => setPestTgl(e.target.value)} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="pest-hama">Jenis Hama Temuan</Label>
                                <Select value={pestHama} onValueChange={setPestHama}>
                                    <SelectTrigger id="pest-hama">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="NYAMUK">Nyamuk / Jentik Air</SelectItem>
                                        <SelectItem value="TIKUS">Tikus / Rodentia</SelectItem>
                                        <SelectItem value="KECOA">Kecoa / Serangga Merayap</SelectItem>
                                        <SelectItem value="RAYAP">Rayap Kayu</SelectItem>
                                        <SelectItem value="LALAT">Lalat / Serangga Terbang</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="pest-lok">Lokasi / Area Temuan Hama</Label>
                            <Input id="pest-lok" value={pestLokasi} onChange={(e) => setPestLokasi(e.target.value)} placeholder="Selasar bangsal Melati & Gudang Dapur Gizi" required />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="pest-tind">Tindakan Pembasmian / Pencegahan</Label>
                            <Textarea id="pest-tind" value={pestTindakan} onChange={(e) => setPestTindakan(e.target.value)} placeholder="Fogging thermal pest control & pemberian larvasida abate di penampungan air..." required />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="pest-petugas">Petugas Pelaksana</Label>
                            <Input id="pest-petugas" value={pestPetugas} onChange={(e) => setPestPetugas(e.target.value)} placeholder="Teknisi Pestisindo" required />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsAddPestOpen(false)}>Batal</Button>
                            <Button type="submit" className="bg-slate-700 hover:bg-slate-800 text-white font-semibold">Simpan Laporan</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    )
}
