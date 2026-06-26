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
    Search, Plus, Edit3, ClipboardList, ShoppingCart, 
    Layers, FileText, AlertTriangle, UserCheck, RefreshCw, Clock,
    Download, FileUp
} from "lucide-react"
import * as XLSX from "xlsx"
import { downloadExcelTemplate } from "@/lib/bulk-utils"

import {
    createMedisItem,
    updateMedisItem,
    createPermintaanMedis,
    approvePermintaanMedis,
    rejectPermintaanMedis,
    createPengadaanMedis,
    completePengadaanMedis,
    createOpnameMedis,
    getSirkulasiMedis,
    getRekapMedisStocks,
    bulkCreateMedisItem
} from "@/actions/inventory-medis"

// Type Definitions
type MedisItem = {
    id: string
    kode_obat: string
    nama_obat: string
    harga: number
    stok: number
    stok_minimal: number
    jenis: string // OBAT, BHP, ALKES
    no_batch: string | null
    tgl_kadaluarsa: Date | string | null
    createdAt: Date | string

}

type PermintaanItem = {
    id: string
    id_obat: string
    jumlah: number
    jumlah_disetujui: number
    obat: MedisItem
}

type PermintaanMedis = {
    id: string
    nomor_permintaan: string
    id_poli: string | null
    unit_peminta: string
    status: string
    peminta_nama: string
    catatan: string | null
    createdAt: Date | string
    poli?: { nama_poli: string } | null
    items: PermintaanItem[]
}

type PengadaanItem = {
    id: string
    id_obat: string
    jumlah: number
    harga_satuan: number
    obat: MedisItem
}

type PengadaanMedis = {
    id: string
    nomor_pengadaan: string
    supplier: string
    status: string
    tgl_pengadaan: Date | string
    catatan: string | null
    createdAt: Date | string
    items: PengadaanItem[]
}

type OpnameItem = {
    id: string
    stok_sistem: number
    stok_fisik: number
    selisih: number
    keterangan: string | null
    obat: MedisItem
}

type OpnameMedis = {
    id: string
    nomor_opname: string
    status: string
    petugas_nama: string
    catatan: string | null
    createdAt: Date | string
    items: OpnameItem[]
}

type RekapStock = {
    id: string
    kode_obat: string
    nama_obat: string
    jenis: string
    satuan: string
    stok_awal: number
    total_masuk: number
    total_keluar: number
    stok_akhir: number
}

type LogInventori = {
    id: string
    id_obat: string
    perubahan: number
    keterangan: string | null
    jenis_mutasi: string | null
    petugas_nama: string | null
    createdAt: Date | string
}

interface MedisClientProps {
    initialMedis: MedisItem[]
    initialPermintaan: PermintaanMedis[]
    initialPengadaan: PengadaanMedis[]
    initialOpname: OpnameMedis[]
    initialRekap: RekapStock[]
    initialDarurat: {
        menipis: MedisItem[]
        hampirExpired: MedisItem[]
    }
    listPoli: { id: string; nama_poli: string }[]
}

export default function MedisClient({
    initialMedis,
    initialPermintaan,
    initialPengadaan,
    initialOpname,
    initialRekap,
    initialDarurat,
    listPoli
}: MedisClientProps) {
    const router = useRouter()
    const { data: session } = useSession()
    const userRole = session?.user?.role || "GUEST"
    const canApprove = userRole === "ADMIN" || userRole === "FARMASI"

    // Custom alerts & toasts states
    const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null)
    const [confirmImport, setConfirmImport] = useState<{
        count: number
        fileName: string
        notes?: string
        onConfirm: () => void
    } | null>(null)
    const [loading, setLoading] = useState(false)

    const showToast = (type: "success" | "error", message: string) => {
        setToast({ type, message })
        setTimeout(() => setToast(null), 5000)
    }

    const downloadTemplate = () => {
        downloadExcelTemplate(
            "Template_Inventori_Medis.xlsx",
            "Template Medis",
            [
                { kode_obat: "AKS-01", nama_obat: "Kassa Steril 10x10", harga: 15000, stok: 50, stok_minimal: 5, jenis: "BHP", no_batch: "BCH-991", tgl_kadaluarsa: "2027-12-31" }
            ],
            [
                { nama_kolom: "kode_obat", tipe: "Bebas", wajib: "Ya", keterangan: "Kode barang medis/alkes/obat unik" },
                { nama_kolom: "nama_obat", tipe: "Huruf & Angka", wajib: "Ya", keterangan: "Nama lengkap barang" },
                { nama_kolom: "harga", tipe: "Angka", wajib: "Ya", keterangan: "Harga satuan barang medis" },
                { nama_kolom: "stok", tipe: "Angka", wajib: "Ya", keterangan: "Jumlah stok fisik awal" },
                { nama_kolom: "stok_minimal", tipe: "Angka", wajib: "Ya", keterangan: "Batas minimum stok untuk alerts" },
                { nama_kolom: "jenis", tipe: "Pilihan", wajib: "Ya", keterangan: "Pilihan jenis: OBAT, BHP, ALKES" },
                { nama_kolom: "no_batch", tipe: "Bebas", wajib: "Tidak", keterangan: "Nomor batch produksi barang" },
                { nama_kolom: "tgl_kadaluarsa", tipe: "Tanggal (YYYY-MM-DD)", wajib: "Tidak", keterangan: "Tanggal kadaluarsa barang dengan format YYYY-MM-DD (contoh: 2027-12-31)" }
            ]
        )
    }

    const handleImportExcel = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return

        const reader = new FileReader()
        reader.onload = async (event) => {
            const data = event.target?.result
            const workbook = XLSX.read(data, { type: 'binary' })
            const sheetName = workbook.SheetNames[0]
            const sheet = workbook.Sheets[sheetName]
            const parsedData = XLSX.utils.sheet_to_json(sheet) as any[]
            
            if (parsedData.length === 0) {
                showToast("error", "Berkas excel tidak memiliki data yang valid")
                return
            }

            setConfirmImport({
                count: parsedData.length,
                fileName: file.name,
                notes: "Pastikan kolom jenis hanya berisi OBAT, BHP, atau ALKES. Data dengan kode yang sudah ada akan dilewati.",
                onConfirm: async () => {
                    setConfirmImport(null)
                    setLoading(true)
                    const res = await bulkCreateMedisItem(parsedData)
                    setLoading(false)

                    if (res.error) {
                        showToast("error", res.error)
                    } else {
                        showToast("success", `Berhasil mengimport ${res.count} data barang medis & alkes`)
                        router.refresh()
                    }
                }
            })
        }
        reader.readAsBinaryString(file)
        e.target.value = ""
    }

    // 1. Catalog States
    const [searchMedis, setSearchMedis] = useState("")
    const [filterJenis, setFilterJenis] = useState("ALL")
    const [isAddMedisOpen, setIsAddMedisOpen] = useState(false)
    const [isEditMedisOpen, setIsEditMedisOpen] = useState(false)
    const [selectedEditMedis, setSelectedEditMedis] = useState<MedisItem | null>(null)

    // Form inputs for Medis Item
    const [inputKode, setInputKode] = useState("")
    const [inputNama, setInputNama] = useState("")
    const [inputHarga, setInputHarga] = useState(0)
    const [inputStok, setInputStok] = useState(0)
    const [inputMin, setInputMin] = useState(10)
    const [inputJenis, setInputJenis] = useState("OBAT")
    const [inputBatch, setInputBatch] = useState("")

    const [inputKadaluarsa, setInputKadaluarsa] = useState("")

    // 2. Permintaan Ruangan States
    const [isAddPermintaanOpen, setIsAddPermintaanOpen] = useState(false)
    const [isDetailPermintaanOpen, setIsDetailPermintaanOpen] = useState(false)
    const [selectedPermintaan, setSelectedPermintaan] = useState<PermintaanMedis | null>(null)
    const [reqUnit, setReqUnit] = useState("")
    const [reqPoli, setReqPoli] = useState("NONE")
    const [reqPeminta, setReqPeminta] = useState("")
    const [reqCatatan, setReqCatatan] = useState("")
    const [reqItems, setReqItems] = useState<{ id_obat: string; jumlah: number }[]>([
        { id_obat: "", jumlah: 1 }
    ])
    const [approvedQuantities, setApprovedQuantities] = useState<{ [itemId: string]: number }>({})

    // 3. Pengadaan States
    const [isAddPengadaanOpen, setIsAddPengadaanOpen] = useState(false)
    const [isDetailPengadaanOpen, setIsDetailPengadaanOpen] = useState(false)
    const [selectedPengadaan, setSelectedPengadaan] = useState<PengadaanMedis | null>(null)
    const [poSupplier, setPoSupplier] = useState("")
    const [poCatatan, setPoCatatan] = useState("")
    const [poItems, setPoItems] = useState<{ id_obat: string; jumlah: number; harga_satuan: number }[]>([
        { id_obat: "", jumlah: 1, harga_satuan: 0 }
    ])

    // 4. Stok Opname States
    const [isAddOpnameOpen, setIsAddOpnameOpen] = useState(false)
    const [isDetailOpnameOpen, setIsDetailOpnameOpen] = useState(false)
    const [selectedOpname, setSelectedOpname] = useState<OpnameMedis | null>(null)
    const [opPetugas, setOpPetugas] = useState("")
    const [opCatatan, setOpCatatan] = useState("")
    const [opItems, setOpItems] = useState<{ id_obat: string; stok_fisik: number; keterangan: string }[]>([])

    // 5. Sirkulasi States
    const [sirkulasiSelectedObat, setSirkulasiSelectedObat] = useState("")
    const [sirkulasiLogs, setSirkulasiLogs] = useState<LogInventori[]>([])
    const [loadingSirkulasi, setLoadingSirkulasi] = useState(false)

    // Helper functions
    const formatDate = (dateInput: Date | string | null) => {
        if (!dateInput) return "-"
        return new Date(dateInput).toLocaleDateString("id-ID", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        })
    }

    const formatDateTime = (dateInput: Date | string) => {
        return new Date(dateInput).toLocaleString("id-ID", {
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

    // CRUD Handlers
    const handleOpenAddMedis = () => {
        setInputKode("")
        setInputNama("")
        setInputHarga(0)
        setInputStok(0)
        setInputMin(10)
        setInputJenis("OBAT")
        setInputBatch("")
        setInputKadaluarsa("")
        setIsAddMedisOpen(true)
    }

    const handleOpenEditMedis = (item: MedisItem) => {
        setSelectedEditMedis(item)
        setInputKode(item.kode_obat)
        setInputNama(item.nama_obat)
        setInputHarga(item.harga)
        setInputMin(item.stok_minimal)
        setInputJenis(item.jenis)
        setInputBatch(item.no_batch || "")
        setInputKadaluarsa(item.tgl_kadaluarsa ? new Date(item.tgl_kadaluarsa).toISOString().substring(0, 10) : "")
        setIsEditMedisOpen(true)
    }

    const onAddMedis = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!inputKode || !inputNama || inputHarga <= 0) {
            alert("Harap lengkapi kode, nama, dan harga barang medis.")
            return
        }
        const res = await createMedisItem({
            kode_obat: inputKode,
            nama_obat: inputNama,
            harga: Number(inputHarga),
            stok: Number(inputStok),
            stok_minimal: Number(inputMin),
            jenis: inputJenis,
            no_batch: inputBatch || undefined,
            tgl_kadaluarsa: inputKadaluarsa || null
        })
        if (res.error) {
            alert(res.error)
        } else {
            setIsAddMedisOpen(false)
            router.refresh()
        }
    }

    const onEditMedis = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!selectedEditMedis) return
        if (!inputKode || !inputNama || inputHarga <= 0) {
            alert("Harap lengkapi kode, nama, dan harga barang medis.")
            return
        }
        const res = await updateMedisItem(selectedEditMedis.id, {
            kode_obat: inputKode,
            nama_obat: inputNama,
            harga: Number(inputHarga),
            stok_minimal: Number(inputMin),
            jenis: inputJenis,
            no_batch: inputBatch || undefined,
            tgl_kadaluarsa: inputKadaluarsa || null
        })
        if (res.error) {
            alert(res.error)
        } else {
            setIsEditMedisOpen(false)
            router.refresh()
        }
    }

    // Permintaan Handlers
    const handleOpenAddPermintaan = () => {
        setReqUnit("")
        setReqPoli("NONE")
        setReqPeminta("")
        setReqCatatan("")
        setReqItems([{ id_obat: "", jumlah: 1 }])
        setIsAddPermintaanOpen(true)
    }

    const onSubmitPermintaan = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!reqUnit || !reqPeminta) {
            alert("Unit peminta dan nama peminta wajib diisi.")
            return
        }
        const validItems = reqItems.filter((it) => it.id_obat !== "")
        if (validItems.length === 0) {
            alert("Pilih setidaknya 1 item barang medis.")
            return
        }

        const res = await createPermintaanMedis({
            id_poli: reqPoli === "NONE" ? null : reqPoli,
            unit_peminta: reqUnit,
            peminta_nama: reqPeminta,
            catatan: reqCatatan,
            items: validItems.map((it) => ({ id_obat: it.id_obat, jumlah: Number(it.jumlah) }))
        })

        if (res.error) {
            alert(res.error)
        } else {
            setIsAddPermintaanOpen(false)
            router.refresh()
        }
    }

    const handleOpenDetailPermintaan = (req: PermintaanMedis) => {
        setSelectedPermintaan(req)
        const initialApproved: { [itemId: string]: number } = {}
        req.items.forEach((it) => {
            initialApproved[it.id] = it.jumlah
        })
        setApprovedQuantities(initialApproved)
        setIsDetailPermintaanOpen(true)
    }

    const handleApprovePermintaan = async () => {
        if (!selectedPermintaan) return
        const confirm = window.confirm("Apakah Anda yakin menyetujui pengajuan barang medis ini?")
        if (!confirm) return

        const approvalPayload = Object.keys(approvedQuantities).map((itemId) => ({
            id_item: itemId,
            jumlah_disetujui: Number(approvedQuantities[itemId] || 0)
        }))

        const res = await approvePermintaanMedis(selectedPermintaan.id, approvalPayload)
        if (res.error) {
            alert(res.error)
        } else {
            setIsDetailPermintaanOpen(false)
            router.refresh()
        }
    }

    const handleRejectPermintaan = async () => {
        if (!selectedPermintaan) return
        const confirm = window.confirm("Apakah Anda yakin menolak pengajuan barang medis ini?")
        if (!confirm) return

        const res = await rejectPermintaanMedis(selectedPermintaan.id)
        if (res.error) {
            alert(res.error)
        } else {
            setIsDetailPermintaanOpen(false)
            router.refresh()
        }
    }

    // Pengadaan PO Handlers
    const handleOpenAddPengadaan = () => {
        setPoSupplier("")
        setPoCatatan("")
        setPoItems([{ id_obat: "", jumlah: 1, harga_satuan: 0 }])
        setIsAddPengadaanOpen(true)
    }

    const onSubmitPengadaan = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!poSupplier) {
            alert("Nama supplier wajib diisi.")
            return
        }
        const validItems = poItems.filter((it) => it.id_obat !== "")
        if (validItems.length === 0) {
            alert("Pilih setidaknya 1 item barang medis.")
            return
        }

        const res = await createPengadaanMedis({
            supplier: poSupplier,
            catatan: poCatatan,
            items: validItems.map((it) => ({
                id_obat: it.id_obat,
                jumlah: Number(it.jumlah),
                harga_satuan: Number(it.harga_satuan)
            }))
        })

        if (res.error) {
            alert(res.error)
        } else {
            setIsAddPengadaanOpen(false)
            router.refresh()
        }
    }

    const handleOpenDetailPengadaan = (po: PengadaanMedis) => {
        setSelectedPengadaan(po)
        setIsDetailPengadaanOpen(true)
    }

    const handleCompletePengadaan = async () => {
        if (!selectedPengadaan) return
        const confirm = window.confirm("Apakah barang PO medis ini sudah diterima lengkap di gudang farmasi?")
        if (!confirm) return

        const res = await completePengadaanMedis(selectedPengadaan.id)
        if (res.error) {
            alert(res.error)
        } else {
            setIsDetailPengadaanOpen(false)
            router.refresh()
        }
    }

    // Stok Opname Handlers
    const handleOpenAddOpname = () => {
        setOpPetugas("")
        setOpCatatan("")
        const listItems = initialMedis.map((m) => ({
            id_obat: m.id,
            stok_fisik: m.stok,
            keterangan: ""
        }))
        setOpItems(listItems)
        setIsAddOpnameOpen(true)
    }

    const onSubmitOpname = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!opPetugas) {
            alert("Nama petugas opname wajib diisi.")
            return
        }
        const confirm = window.confirm("Opname ini akan merekonsiliasi stok fisik obat/alkes secara riil. Lanjutkan?")
        if (!confirm) return

        const res = await createOpnameMedis({
            petugas_nama: opPetugas,
            catatan: opCatatan,
            items: opItems
        })

        if (res.error) {
            alert(res.error)
        } else {
            setIsAddOpnameOpen(false)
            router.refresh()
        }
    }

    const handleOpenDetailOpname = (op: OpnameMedis) => {
        setSelectedOpname(op)
        setIsDetailOpnameOpen(true)
    }

    // Sirkulasi Select Loader
    const handleSelectSirkulasi = async (idObat: string) => {
        setSirkulasiSelectedObat(idObat)
        if (!idObat) {
            setSirkulasiLogs([])
            return
        }
        setLoadingSirkulasi(true)
        const res = await getSirkulasiMedis(idObat)
        setLoadingSirkulasi(false)
        if (res.data) {
            setSirkulasiLogs(res.data)
        } else {
            setSirkulasiLogs([])
        }
    }

    // Filtered lists
    const filteredMedis = initialMedis.filter((m) => {
        const matchesSearch =
            m.nama_obat.toLowerCase().includes(searchMedis.toLowerCase()) ||
            m.kode_obat.toLowerCase().includes(searchMedis.toLowerCase())
        const matchesJenis = filterJenis === "ALL" || m.jenis === filterJenis
        return matchesSearch && matchesJenis
    })

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-3xl font-extrabold tracking-tight text-slate-900">
                        Inventori Medis & Alkes
                    </h2>
                    <p className="text-slate-500 mt-1">
                        Manajemen Obat, Bahan Habis Pakai (BHP), Alat Kesehatan, dan logistik farmasi rumah sakit
                    </p>
                </div>
            </div>

            <Tabs defaultValue="katalog" className="w-full">
                <TabsList className="grid grid-cols-6 w-full bg-slate-100 p-1 rounded-xl h-12 shadow-sm border border-slate-200/50">
                    <TabsTrigger value="katalog" className="rounded-lg font-semibold py-2">
                        <Layers className="w-4 h-4 mr-2" /> Stok & Katalog
                    </TabsTrigger>
                    <TabsTrigger value="permintaan" className="rounded-lg font-semibold py-2">
                        <ClipboardList className="w-4 h-4 mr-2" /> Permintaan Depo
                    </TabsTrigger>
                    <TabsTrigger value="pengadaan" className="rounded-lg font-semibold py-2">
                        <ShoppingCart className="w-4 h-4 mr-2" /> Pengadaan (PO)
                    </TabsTrigger>
                    <TabsTrigger value="opname" className="rounded-lg font-semibold py-2">
                        <UserCheck className="w-4 h-4 mr-2" /> Stok Opname
                    </TabsTrigger>
                    <TabsTrigger value="sirkulasi" className="rounded-lg font-semibold py-2">
                        <RefreshCw className="w-4 h-4 mr-2" /> Sirkulasi & Rekap
                    </TabsTrigger>
                    <TabsTrigger value="darurat" className="rounded-lg font-semibold py-2 relative">
                        <AlertTriangle className="w-4 h-4 mr-2" /> Darurat Stok
                        {(initialDarurat.menipis.length > 0 || initialDarurat.hampirExpired.length > 0) && (
                            <span className="absolute -top-1 -right-1 flex h-3 w-3">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-500"></span>
                            </span>
                        )}
                    </TabsTrigger>
                </TabsList>

                {/* TAB 1: STOK & KATALOG */}
                <TabsContent value="katalog" className="space-y-4 mt-4">
                    <div className="flex flex-col md:flex-row gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                        <div className="flex-1 relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <Input
                                placeholder="Cari obat, BHP, atau alkes..."
                                className="pl-10 border-slate-200"
                                value={searchMedis}
                                onChange={(e) => setSearchMedis(e.target.value)}
                            />
                        </div>
                        <div className="flex gap-2">
                            <Select value={filterJenis} onValueChange={setFilterJenis}>
                                <SelectTrigger className="w-[180px] border-slate-200">
                                    <SelectValue placeholder="Jenis Item" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="ALL">Semua Jenis</SelectItem>
                                    <SelectItem value="OBAT">Obat-obatan</SelectItem>
                                    <SelectItem value="BHP">BHP Medis</SelectItem>
                                    <SelectItem value="ALKES">Alat Kesehatan</SelectItem>
                                </SelectContent>
                            </Select>

                            {canApprove && (
                                <>
                                    <Button onClick={downloadTemplate} variant="outline" className="border-slate-200">
                                        <Download className="w-4 h-4 mr-2" /> Template
                                    </Button>
                                    <Label htmlFor="import-excel-medis" className="cursor-pointer">
                                        <div className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none ring-offset-background border border-slate-200 hover:bg-slate-50 h-10 py-2 px-4 text-slate-700">
                                            <FileUp className="w-4 h-4 mr-2" /> Impor Bulk
                                        </div>
                                        <input
                                            id="import-excel-medis"
                                            type="file"
                                            accept=".xlsx, .xls"
                                            className="hidden"
                                            onChange={handleImportExcel}
                                        />
                                    </Label>
                                    <Button onClick={handleOpenAddMedis} className="bg-blue-600 hover:bg-blue-700 text-white">
                                        <Plus className="w-4 h-4 mr-2" /> Tambah Item
                                    </Button>
                                </>
                            )}
                        </div>
                    </div>

                    <Card>
                        <CardHeader>
                            <CardTitle>Katalog Inventori Farmasi</CardTitle>
                            <CardDescription>
                                Seluruh persediaan obat, alkes, dan barang habis pakai medis di rumah sakit.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Kode</TableHead>
                                        <TableHead>Nama Item</TableHead>
                                        <TableHead>Jenis</TableHead>
                                        <TableHead>Harga</TableHead>
                                        <TableHead>Stok Aktif</TableHead>
                                        <TableHead>Batch / Kedaluwarsa</TableHead>
                                        {canApprove && <TableHead className="text-right">Aksi</TableHead>}
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredMedis.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={canApprove ? 7 : 6} className="text-center py-10 text-slate-400 italic">
                                                Belum ada barang medis terdaftar.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        filteredMedis.map((m) => {
                                            const isLow = m.stok <= m.stok_minimal
                                            const isExpired = m.tgl_kadaluarsa && new Date(m.tgl_kadaluarsa) <= new Date()
                                            return (
                                                <TableRow key={m.id} className="hover:bg-slate-50/50">
                                                    <TableCell className="font-mono text-xs font-bold text-slate-600">{m.kode_obat}</TableCell>
                                                    <TableCell className="font-semibold text-slate-900">{m.nama_obat}</TableCell>
                                                    <TableCell>
                                                        <Badge variant="outline" className={
                                                            m.jenis === "OBAT" ? "border-blue-300 text-blue-800" :
                                                            (m.jenis === "BHP" ? "border-emerald-300 text-emerald-800" : "border-purple-300 text-purple-800")
                                                        }>
                                                            {m.jenis}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="font-medium text-slate-700">{formatRp(m.harga)}</TableCell>
                                                    <TableCell>
                                                        <span className={`font-bold ${isLow ? "text-rose-600 text-base" : "text-slate-800"}`}>
                                                            {m.stok}
                                                        </span>
                                                        {isLow && (
                                                            <span className="ml-2 inline-flex items-center text-[10px] font-bold text-rose-800 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded">
                                                                Limit
                                                            </span>
                                                        )}
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="text-xs space-y-0.5">
                                                            <span className="text-slate-500 font-mono block">Batch: {m.no_batch || "-"}</span>
                                                            {m.tgl_kadaluarsa ? (
                                                                <span className={`font-medium block ${isExpired ? "text-rose-600 font-bold" : "text-slate-600"}`}>
                                                                    Exp: {formatDate(m.tgl_kadaluarsa)}
                                                                </span>
                                                            ) : (
                                                                <span className="text-slate-400 italic block">No ExpDate</span>
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                    {canApprove && (
                                                        <TableCell className="text-right">
                                                            <Button variant="ghost" size="sm" onClick={() => handleOpenEditMedis(m)}>
                                                                <Edit3 className="w-3.5 h-3.5 mr-1 text-slate-500" /> Edit
                                                            </Button>
                                                        </TableCell>
                                                    )}
                                                </TableRow>
                                            )
                                        })
                                    )}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* TAB 2: PERMINTAAN DEPO / RUANGAN */}
                <TabsContent value="permintaan" className="space-y-4 mt-4">
                    <div className="flex justify-between items-center">
                        <p className="text-sm text-slate-500">
                            Pencatatan permintaan obat/BHP dari depo ruangan, UGD, atau poliklinik ke gudang farmasi.
                        </p>
                        <Button onClick={handleOpenAddPermintaan} className="bg-blue-600 hover:bg-blue-700 text-white">
                            <Plus className="w-4 h-4 mr-2" /> Buat Permintaan Medis
                        </Button>
                    </div>

                    <Card>
                        <CardHeader>
                            <CardTitle>Daftar Pengajuan Permintaan Ruangan</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Nomor Pengajuan</TableHead>
                                        <TableHead>Tanggal</TableHead>
                                        <TableHead>Unit Ruangan</TableHead>
                                        <TableHead>Peminta</TableHead>
                                        <TableHead>Catatan</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="text-right">Aksi</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {initialPermintaan.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={7} className="text-center py-10 text-slate-400 italic">
                                                Belum ada permintaan ruangan medis tercatat.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        initialPermintaan.map((req) => (
                                            <TableRow key={req.id}>
                                                <TableCell className="font-mono text-xs font-bold text-blue-600">{req.nomor_permintaan}</TableCell>
                                                <TableCell className="text-xs text-slate-500">{formatDateTime(req.createdAt)}</TableCell>
                                                <TableCell className="font-semibold">
                                                    {req.unit_peminta}
                                                    {req.poli && <span className="text-[10px] text-slate-400 block font-normal">{req.poli.nama_poli}</span>}
                                                </TableCell>
                                                <TableCell className="text-sm font-medium text-slate-700">{req.peminta_nama}</TableCell>
                                                <TableCell className="text-xs text-slate-500 max-w-[200px] truncate">{req.catatan || "-"}</TableCell>
                                                <TableCell>
                                                    {req.status === "PENDING" ? (
                                                        <Badge className="bg-amber-100 text-amber-800 border-amber-200">Pending Approval</Badge>
                                                    ) : req.status === "DISETUJUI" ? (
                                                        <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200">Disetujui</Badge>
                                                    ) : (
                                                        <Badge className="bg-rose-100 text-rose-800 border-rose-200">Ditolak</Badge>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <Button variant="outline" size="sm" onClick={() => handleOpenDetailPermintaan(req)}>
                                                        {canApprove && req.status === "PENDING" ? "Proses Approval" : "Detail"}
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* TAB 3: PENGADAAN PO */}
                <TabsContent value="pengadaan" className="space-y-4 mt-4">
                    <div className="flex justify-between items-center">
                        <p className="text-sm text-slate-500">
                            Pemesanan pengadaan obat dan BHP medis ke Pedagang Besar Farmasi (PBF) / Supplier.
                        </p>
                        {canApprove && (
                            <Button onClick={handleOpenAddPengadaan} className="bg-blue-600 hover:bg-blue-700 text-white">
                                <Plus className="w-4 h-4 mr-2" /> Buat PO Pengadaan
                            </Button>
                        )}
                    </div>

                    <Card>
                        <CardHeader>
                            <CardTitle>Riwayat PO Pengadaan Medis</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Nomor PO</TableHead>
                                        <TableHead>Tanggal PO</TableHead>
                                        <TableHead>Supplier</TableHead>
                                        <TableHead>Catatan</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="text-right">Aksi</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {initialPengadaan.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={6} className="text-center py-10 text-slate-400 italic">
                                                Belum ada pengadaan PO medis tercatat.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        initialPengadaan.map((po) => (
                                            <TableRow key={po.id}>
                                                <TableCell className="font-mono text-xs font-bold text-indigo-600">{po.nomor_pengadaan}</TableCell>
                                                <TableCell className="text-xs text-slate-500">{formatDateTime(po.createdAt)}</TableCell>
                                                <TableCell className="font-semibold text-slate-700">{po.supplier}</TableCell>
                                                <TableCell className="text-xs text-slate-500 max-w-[200px] truncate">{po.catatan || "-"}</TableCell>
                                                <TableCell>
                                                    {po.status === "DRAFT" ? (
                                                        <Badge className="bg-slate-100 text-slate-800 border-slate-200">Draf Pemesanan</Badge>
                                                    ) : (
                                                        <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200">Barang Diterima</Badge>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <Button variant="outline" size="sm" onClick={() => handleOpenDetailPengadaan(po)}>
                                                        {canApprove && po.status === "DRAFT" ? "Selesaikan PO" : "Detail"}
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* TAB 4: STOK OPNAME */}
                <TabsContent value="opname" className="space-y-4 mt-4">
                    <div className="flex justify-between items-center">
                        <p className="text-sm text-slate-500">
                            Pelaksanaan audit fisik berkala (stok opname) obat dan alkes guna mencocokkan stok fisik gudang dengan sistem.
                        </p>
                        {canApprove && (
                            <Button onClick={handleOpenAddOpname} className="bg-blue-600 hover:bg-blue-700 text-white">
                                <UserCheck className="w-4 h-4 mr-2" /> Mulai Stok Opname
                            </Button>
                        )}
                    </div>

                    <Card>
                        <CardHeader>
                            <CardTitle>Riwayat Stok Opname Medis</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Nomor Opname</TableHead>
                                        <TableHead>Tanggal Audit</TableHead>
                                        <TableHead>Petugas Pelaksana</TableHead>
                                        <TableHead>Catatan</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="text-right">Aksi</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {initialOpname.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={6} className="text-center py-10 text-slate-400 italic">
                                                Belum ada riwayat stok opname medis tercatat.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        initialOpname.map((op) => (
                                            <TableRow key={op.id}>
                                                <TableCell className="font-mono text-xs font-bold text-teal-600">{op.nomor_opname}</TableCell>
                                                <TableCell className="text-xs text-slate-500">{formatDateTime(op.createdAt)}</TableCell>
                                                <TableCell className="font-semibold text-slate-700">{op.petugas_nama}</TableCell>
                                                <TableCell className="text-xs text-slate-500 max-w-[200px] truncate">{op.catatan || "-"}</TableCell>
                                                <TableCell>
                                                    <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200">Selesai & Sinkron</Badge>
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <Button variant="outline" size="sm" onClick={() => handleOpenDetailOpname(op)}>
                                                        Detail Penyesuaian
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* TAB 5: SIRKULASI & REKAP STOK */}
                <TabsContent value="sirkulasi" className="space-y-6 mt-4">
                    {/* Part A: Sirkulasi Kartu Stok */}
                    <Card>
                        <CardHeader>
                            <CardTitle>Kartu Sirkulasi Stok Item Medis</CardTitle>
                            <CardDescription>
                                Pilih salah satu item medis untuk menelusuri riwayat mutasi masuk dan keluarnya secara kronologis.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="w-[300px]">
                                <Select value={sirkulasiSelectedObat} onValueChange={handleSelectSirkulasi}>
                                    <SelectTrigger className="border-slate-200">
                                        <SelectValue placeholder="Pilih Obat / BHP / Alkes..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {initialMedis.map((m) => (
                                            <SelectItem key={m.id} value={m.id}>
                                                [{m.kode_obat}] {m.nama_obat}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            {loadingSirkulasi ? (
                                <div className="text-center py-10 text-slate-500 italic">Memuat logs mutasi...</div>
                            ) : sirkulasiSelectedObat ? (
                                sirkulasiLogs.length === 0 ? (
                                    <div className="text-center py-10 text-slate-400 italic">
                                        Tidak ada catatan sirkulasi stok untuk item ini.
                                    </div>
                                ) : (
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Tanggal Mutasi</TableHead>
                                                <TableHead>Mutasi (Stok)</TableHead>
                                                <TableHead>Jenis Transaksi</TableHead>
                                                <TableHead>Keterangan</TableHead>
                                                <TableHead>Petugas</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {sirkulasiLogs.map((log) => (
                                                <TableRow key={log.id}>
                                                    <TableCell className="text-xs text-slate-500">{formatDateTime(log.createdAt)}</TableCell>
                                                    <TableCell>
                                                        <span className={`font-bold ${log.perubahan > 0 ? "text-emerald-600" : "text-rose-600"}`}>
                                                            {log.perubahan > 0 ? `+${log.perubahan}` : log.perubahan}
                                                        </span>
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge variant="outline" className="border-slate-300">
                                                            {log.jenis_mutasi || "RESEP"}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-xs text-slate-700">{log.keterangan || "-"}</TableCell>
                                                    <TableCell className="text-xs text-slate-600 font-medium">{log.petugas_nama || "-"}</TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                )
                            ) : (
                                <div className="text-center py-10 text-slate-400 italic">
                                    Silakan pilih item medis terlebih dahulu untuk memunculkan riwayat kartu sirkulasi.
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Part B: Rekap Mutasi Stok Gabungan */}
                    <Card>
                        <CardHeader>
                            <CardTitle>Laporan Rekapitulasi Stok Medis & Alkes</CardTitle>
                            <CardDescription>
                                Ringkasan pergerakan stok awal, total masuk, total keluar, dan stok akhir dari setiap item.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Kode</TableHead>
                                        <TableHead>Nama Item</TableHead>
                                        <TableHead>Jenis</TableHead>
                                        <TableHead>Satuan</TableHead>
                                        <TableHead className="text-right">Stok Awal</TableHead>
                                        <TableHead className="text-right text-emerald-600">Total Masuk</TableHead>
                                        <TableHead className="text-right text-rose-600">Total Keluar</TableHead>
                                        <TableHead className="text-right font-bold text-blue-600">Stok Akhir</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {initialRekap.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={8} className="text-center py-10 text-slate-400 italic">
                                                Tidak ada data rekap stok tersedia.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        initialRekap.map((row) => (
                                            <TableRow key={row.id}>
                                                <TableCell className="font-mono text-xs font-semibold text-slate-600">{row.kode_obat}</TableCell>
                                                <TableCell className="font-medium text-slate-900">{row.nama_obat}</TableCell>
                                                <TableCell>
                                                    <Badge variant="outline" className="text-xs">{row.jenis}</Badge>
                                                </TableCell>
                                                <TableCell className="text-xs text-slate-500 font-medium">{row.satuan}</TableCell>
                                                <TableCell className="text-right font-mono font-medium">{row.stok_awal}</TableCell>
                                                <TableCell className="text-right font-mono font-medium text-emerald-600">+{row.total_masuk}</TableCell>
                                                <TableCell className="text-right font-mono font-medium text-rose-600">-{row.total_keluar}</TableCell>
                                                <TableCell className="text-right font-mono font-bold text-blue-600">{row.stok_akhir}</TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* TAB 6: DARURAT STOK */}
                <TabsContent value="darurat" className="space-y-6 mt-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Part A: Stok Habis / Kritis */}
                        <Card className="border-rose-200">
                            <CardHeader className="bg-rose-50/50 border-b border-rose-100">
                                <CardTitle className="text-rose-800 flex items-center gap-2">
                                    <AlertTriangle className="w-5 h-5 text-rose-500" />
                                    Barang Kritis / Stok Menipis
                                </CardTitle>
                                <CardDescription className="text-rose-700/80">
                                    Daftar obat, BHP, atau alkes dengan persediaan kurang dari atau sama dengan batas stok minimal.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="pt-4">
                                {initialDarurat.menipis.length === 0 ? (
                                    <div className="text-center py-10 text-slate-400 italic">
                                        Stok seluruh item medis terpantau aman dan cukup.
                                    </div>
                                ) : (
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Nama Item</TableHead>
                                                <TableHead>Jenis</TableHead>
                                                <TableHead>Stok</TableHead>
                                                <TableHead>Batas</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {initialDarurat.menipis.map((item) => (
                                                <TableRow key={item.id} className="hover:bg-rose-50/10">
                                                    <TableCell className="font-semibold text-rose-950">{item.nama_obat}</TableCell>
                                                    <TableCell>
                                                        <Badge variant="outline" className="border-rose-200 text-rose-800 bg-rose-50/30">
                                                            {item.jenis}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="font-mono font-bold text-rose-600 text-lg">{item.stok}</TableCell>
                                                    <TableCell className="font-mono text-slate-500">{item.stok_minimal}</TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                )}
                            </CardContent>
                        </Card>

                        {/* Part B: Hampir Kadaluarsa */}
                        <Card className="border-amber-200">
                            <CardHeader className="bg-amber-50/50 border-b border-amber-100">
                                <CardTitle className="text-amber-800 flex items-center gap-2">
                                    <Clock className="w-5 h-5 text-amber-500" />
                                    Hampir Kadaluarsa (&lt; 3 Bulan)
                                </CardTitle>
                                <CardDescription className="text-amber-700/80">
                                    Pemberitahuan obat medis yang akan kedaluwarsa dalam jangka waktu kurang dari 90 hari mendatang.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="pt-4">
                                {initialDarurat.hampirExpired.length === 0 ? (
                                    <div className="text-center py-10 text-slate-400 italic">
                                        Tidak ada obat medis yang mendekati tanggal kedaluwarsa.
                                    </div>
                                ) : (
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Nama Item</TableHead>
                                                <TableHead>Batch</TableHead>
                                                <TableHead>Tgl Kedaluwarsa</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {initialDarurat.hampirExpired.map((item) => {
                                                const daysRemaining = Math.ceil(
                                                    (new Date(item.tgl_kadaluarsa!).getTime() - Date.now()) / (1000 * 3600 * 24)
                                                )
                                                return (
                                                    <TableRow key={item.id} className="hover:bg-amber-50/10">
                                                        <TableCell className="font-semibold text-slate-900">{item.nama_obat}</TableCell>
                                                        <TableCell className="font-mono text-xs text-slate-600">{item.no_batch || "-"}</TableCell>
                                                        <TableCell>
                                                            <span className="font-bold text-amber-600 block">{formatDate(item.tgl_kadaluarsa)}</span>
                                                            <span className="text-[10px] text-amber-500 block">
                                                                {daysRemaining < 0 ? "Sudah Kadaluarsa" : `${daysRemaining} hari lagi`}
                                                            </span>
                                                        </TableCell>
                                                    </TableRow>
                                                )
                                            })}
                                        </TableBody>
                                    </Table>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </TabsContent>
            </Tabs>

            {/* DIALOG 1: TAMBAH BARANG MEDIS */}
            <Dialog open={isAddMedisOpen} onOpenChange={setIsAddMedisOpen}>
                <DialogContent className="sm:max-w-[500px]">
                    <DialogHeader>
                        <DialogTitle>Tambah Item Medis Baru</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={onAddMedis} className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="kode">Kode Item</Label>
                                <Input id="kode" value={inputKode} onChange={(e) => setInputKode(e.target.value)} placeholder="AKS-01" required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="jenis">Jenis Persediaan</Label>
                                <Select value={inputJenis} onValueChange={setInputJenis}>
                                    <SelectTrigger id="jenis">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="OBAT">Obat-obatan</SelectItem>
                                        <SelectItem value="BHP">BHP Medis</SelectItem>
                                        <SelectItem value="ALKES">Alat Kesehatan</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="nama">Nama Item Medis</Label>
                            <Input id="nama" value={inputNama} onChange={(e) => setInputNama(e.target.value)} placeholder="Paracetamol 500mg" required />
                        </div>

                        <div className="grid grid-cols-3 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="harga">Harga (Rp)</Label>
                                <Input id="harga" type="number" value={inputHarga} onChange={(e) => setInputHarga(Number(e.target.value))} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="stok">Stok Awal</Label>
                                <Input id="stok" type="number" value={inputStok} onChange={(e) => setInputStok(Number(e.target.value))} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="min">Batas Minimal</Label>
                                <Input id="min" type="number" value={inputMin} onChange={(e) => setInputMin(Number(e.target.value))} required />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="batch">Nomor Batch</Label>
                                <Input id="batch" value={inputBatch} onChange={(e) => setInputBatch(e.target.value)} placeholder="BCH-PCT-01" />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="exp">Tanggal Kedaluwarsa</Label>
                                <Input id="exp" type="date" value={inputKadaluarsa} onChange={(e) => setInputKadaluarsa(e.target.value)} />
                            </div>
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsAddMedisOpen(false)}>Batal</Button>
                            <Button type="submit" className="bg-blue-600 text-white hover:bg-blue-700">Simpan Item</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* DIALOG 2: EDIT BARANG MEDIS */}
            <Dialog open={isEditMedisOpen} onOpenChange={setIsEditMedisOpen}>
                <DialogContent className="sm:max-w-[500px]">
                    <DialogHeader>
                        <DialogTitle>Edit Item Medis</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={onEditMedis} className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-kode">Kode Item</Label>
                                <Input id="edit-kode" value={inputKode} onChange={(e) => setInputKode(e.target.value)} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-jenis">Jenis Persediaan</Label>
                                <Select value={inputJenis} onValueChange={setInputJenis}>
                                    <SelectTrigger id="edit-jenis">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="OBAT">Obat-obatan</SelectItem>
                                        <SelectItem value="BHP">BHP Medis</SelectItem>
                                        <SelectItem value="ALKES">Alat Kesehatan</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="edit-nama">Nama Item Medis</Label>
                            <Input id="edit-nama" value={inputNama} onChange={(e) => setInputNama(e.target.value)} required />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-harga">Harga (Rp)</Label>
                                <Input id="edit-harga" type="number" value={inputHarga} onChange={(e) => setInputHarga(Number(e.target.value))} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-min">Batas Minimal</Label>
                                <Input id="edit-min" type="number" value={inputMin} onChange={(e) => setInputMin(Number(e.target.value))} required />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-batch">Nomor Batch</Label>
                                <Input id="edit-batch" value={inputBatch} onChange={(e) => setInputBatch(e.target.value)} placeholder="BCH-PCT-01" />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-exp">Tanggal Kedaluwarsa</Label>
                                <Input id="edit-exp" type="date" value={inputKadaluarsa} onChange={(e) => setInputKadaluarsa(e.target.value)} />
                            </div>
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsEditMedisOpen(false)}>Batal</Button>
                            <Button type="submit" className="bg-blue-600 text-white hover:bg-blue-700">Perbarui Item</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* DIALOG 3: BUAT PERMINTAAN RUANGAN */}
            <Dialog open={isAddPermintaanOpen} onOpenChange={setIsAddPermintaanOpen}>
                <DialogContent className="sm:max-w-[650px] max-h-[85vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Buat Permintaan Barang Medis / Ruangan</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={onSubmitPermintaan} className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="req-unit">Unit Peminta (Bebas / Ruangan)</Label>
                                <Input id="req-unit" value={reqUnit} onChange={(e) => setReqUnit(e.target.value)} placeholder="UGD / ICU / Rawat Inap A" required />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="req-poli">Rujukan Poliklinik (Opsional)</Label>
                                <Select value={reqPoli} onValueChange={setReqPoli}>
                                    <SelectTrigger id="req-poli">
                                        <SelectValue placeholder="Pilih Poli..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="NONE">Bukan Poliklinik (Non-Klinis)</SelectItem>
                                        {listPoli.map((p) => (
                                            <SelectItem key={p.id} value={p.id}>{p.nama_poli}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="req-peminta">Nama Peminta (Petugas / Dokter)</Label>
                            <Input id="req-peminta" value={reqPeminta} onChange={(e) => setReqPeminta(e.target.value)} placeholder="Suster Ana" required />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="req-catatan">Catatan / Alasan Permintaan</Label>
                            <Textarea id="req-catatan" value={reqCatatan} onChange={(e) => setReqCatatan(e.target.value)} placeholder="Kebutuhan spuit dan masker menipis untuk shift malam" />
                        </div>

                        <div className="space-y-2">
                            <div className="flex justify-between items-center">
                                <Label className="font-bold">Daftar Barang Medis & Kuantitas</Label>
                                <Button type="button" variant="outline" size="sm" onClick={() => setReqItems([...reqItems, { id_obat: "", jumlah: 1 }])}>
                                    + Baris Baru
                                </Button>
                            </div>

                            {reqItems.map((item, idx) => (
                                <div key={idx} className="flex gap-3 items-end">
                                    <div className="flex-1 space-y-1">
                                        <Label className="text-xs">Barang Medis</Label>
                                        <Select value={item.id_obat} onValueChange={(val) => {
                                            const updated = [...reqItems]
                                            updated[idx].id_obat = val
                                            setReqItems(updated)
                                        }}>
                                            <SelectTrigger className="border-slate-200">
                                                <SelectValue placeholder="Pilih item..." />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {initialMedis.map((m) => (
                                                    <SelectItem key={m.id} value={m.id}>
                                                        [{m.kode_obat}] {m.nama_obat} (Stok: {m.stok})
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="w-[100px] space-y-1">
                                        <Label className="text-xs">Jumlah</Label>
                                        <Input type="number" min="1" value={item.jumlah} onChange={(e) => {
                                            const updated = [...reqItems]
                                            updated[idx].jumlah = Number(e.target.value)
                                            setReqItems(updated)
                                        }} required />
                                    </div>
                                    {reqItems.length > 1 && (
                                        <Button type="button" variant="ghost" size="sm" className="text-rose-500 hover:text-rose-700" onClick={() => {
                                            setReqItems(reqItems.filter((_, i) => i !== idx))
                                        }}>
                                            Hapus
                                        </Button>
                                    )}
                                </div>
                            ))}
                        </div>

                        <DialogFooter className="pt-4">
                            <Button type="button" variant="outline" onClick={() => setIsAddPermintaanOpen(false)}>Batal</Button>
                            <Button type="submit" className="bg-blue-600 text-white hover:bg-blue-700">Kirim Permintaan</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* DIALOG 4: DETAIL PERMINTAAN & APPROVAL */}
            <Dialog open={isDetailPermintaanOpen} onOpenChange={setIsDetailPermintaanOpen}>
                <DialogContent className="sm:max-w-[600px] max-h-[85vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Detail Permintaan Medis</DialogTitle>
                    </DialogHeader>
                    {selectedPermintaan && (
                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-4 text-sm bg-slate-50 p-3 rounded-lg border border-slate-100">
                                <div>
                                    <span className="text-slate-400 block text-xs">Nomor Permintaan</span>
                                    <span className="font-mono font-bold text-slate-800">{selectedPermintaan.nomor_permintaan}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block text-xs">Tanggal Pengajuan</span>
                                    <span className="font-semibold text-slate-700">{formatDateTime(selectedPermintaan.createdAt)}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block text-xs">Unit Peminta</span>
                                    <span className="font-semibold text-slate-800">
                                        {selectedPermintaan.unit_peminta}
                                        {selectedPermintaan.poli && ` (${selectedPermintaan.poli.nama_poli})`}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block text-xs">Nama Peminta</span>
                                    <span className="font-semibold text-slate-700">{selectedPermintaan.peminta_nama}</span>
                                </div>
                            </div>

                            {selectedPermintaan.catatan && (
                                <div className="text-xs p-2.5 bg-slate-50 rounded border border-slate-100">
                                    <span className="text-slate-400 font-semibold block mb-0.5">Catatan Peminta:</span>
                                    <span className="text-slate-600">{selectedPermintaan.catatan}</span>
                                </div>
                            )}

                            <div className="space-y-2">
                                <Label className="font-bold block">Item Yang Diajukan</Label>
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Nama Barang</TableHead>
                                            <TableHead className="text-center">Kuantitas</TableHead>
                                            <TableHead className="text-center">Stok Gudang</TableHead>
                                            <TableHead className="text-right">Kuantitas Disetujui</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {selectedPermintaan.items.map((it) => (
                                            <TableRow key={it.id}>
                                                <TableCell className="font-medium">{it.obat.nama_obat}</TableCell>
                                                <TableCell className="text-center font-mono">{it.jumlah}</TableCell>
                                                <TableCell className="text-center font-mono text-slate-500">{it.obat.stok}</TableCell>
                                                <TableCell className="text-right">
                                                    {selectedPermintaan.status === "PENDING" && canApprove ? (
                                                        <Input type="number" min="0" max={it.obat.stok} value={approvedQuantities[it.id] ?? it.jumlah} onChange={(e) => {
                                                            setApprovedQuantities({
                                                                ...approvedQuantities,
                                                                [it.id]: Number(e.target.value)
                                                            })
                                                        }} className="w-[80px] ml-auto text-right font-mono" />
                                                    ) : (
                                                        <span className="font-bold text-slate-800 font-mono">
                                                            {selectedPermintaan.status === "PENDING" ? "-" : it.jumlah_disetujui}
                                                        </span>
                                                    )}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>

                            <DialogFooter className="pt-4 border-t border-slate-100 gap-2">
                                {selectedPermintaan.status === "PENDING" && canApprove ? (
                                    <>
                                        <Button variant="ghost" onClick={handleRejectPermintaan} className="text-rose-600 hover:bg-rose-50">
                                            Tolak Pengajuan
                                        </Button>
                                        <Button onClick={handleApprovePermintaan} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                                            Setujui & Distribusi
                                        </Button>
                                    </>
                                ) : (
                                    <Button type="button" variant="outline" onClick={() => setIsDetailPermintaanOpen(false)}>Tutup</Button>
                                )}
                            </DialogFooter>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* DIALOG 5: BUAT PENGADAAN PO MEDIS */}
            <Dialog open={isAddPengadaanOpen} onOpenChange={setIsAddPengadaanOpen}>
                <DialogContent className="sm:max-w-[700px] max-h-[85vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Buat PO Pengadaan Medis</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={onSubmitPengadaan} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="po-supplier">Nama Pedagang Besar Farmasi (PBF) / Supplier</Label>
                            <Input id="po-supplier" value={poSupplier} onChange={(e) => setPoSupplier(e.target.value)} placeholder="PBF Kimia Farma / CV Jaya Medika" required />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="po-catatan">Catatan Pemesanan</Label>
                            <Textarea id="po-catatan" value={poCatatan} onChange={(e) => setPoCatatan(e.target.value)} placeholder="Kebutuhan restock bulanan unit farmasi utama" />
                        </div>

                        <div className="space-y-2">
                            <div className="flex justify-between items-center">
                                <Label className="font-bold">Daftar Barang & Harga Estimasi</Label>
                                <Button type="button" variant="outline" size="sm" onClick={() => setPoItems([...poItems, { id_obat: "", jumlah: 1, harga_satuan: 0 }])}>
                                    + Baris Baru
                                </Button>
                            </div>

                            {poItems.map((item, idx) => (
                                <div key={idx} className="flex gap-3 items-end">
                                    <div className="flex-1 space-y-1">
                                        <Label className="text-xs">Barang Medis</Label>
                                        <Select value={item.id_obat} onValueChange={(val) => {
                                            const dbObat = initialMedis.find((m) => m.id === val)
                                            const updated = [...poItems]
                                            updated[idx].id_obat = val
                                            updated[idx].harga_satuan = dbObat ? dbObat.harga : 0
                                            setPoItems(updated)
                                        }}>
                                            <SelectTrigger className="border-slate-200">
                                                <SelectValue placeholder="Pilih item..." />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {initialMedis.map((m) => (
                                                    <SelectItem key={m.id} value={m.id}>[{m.kode_obat}] {m.nama_obat}</SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="w-[90px] space-y-1">
                                        <Label className="text-xs">Jumlah</Label>
                                        <Input type="number" min="1" value={item.jumlah} onChange={(e) => {
                                            const updated = [...poItems]
                                            updated[idx].jumlah = Number(e.target.value)
                                            setPoItems(updated)
                                        }} required />
                                    </div>
                                    <div className="w-[130px] space-y-1">
                                        <Label className="text-xs">Harga Satuan (Rp)</Label>
                                        <Input type="number" value={item.harga_satuan} onChange={(e) => {
                                            const updated = [...poItems]
                                            updated[idx].harga_satuan = Number(e.target.value)
                                            setPoItems(updated)
                                        }} required />
                                    </div>
                                    {poItems.length > 1 && (
                                        <Button type="button" variant="ghost" size="sm" className="text-rose-500 hover:text-rose-700" onClick={() => {
                                            setPoItems(poItems.filter((_, i) => i !== idx))
                                        }}>
                                            Hapus
                                        </Button>
                                    )}
                                </div>
                            ))}
                        </div>

                        <DialogFooter className="pt-4">
                            <Button type="button" variant="outline" onClick={() => setIsAddPengadaanOpen(false)}>Batal</Button>
                            <Button type="submit" className="bg-blue-600 text-white hover:bg-blue-700">Simpan PO Draf</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* DIALOG 6: DETAIL PO PENGADAAN */}
            <Dialog open={isDetailPengadaanOpen} onOpenChange={setIsDetailPengadaanOpen}>
                <DialogContent className="sm:max-w-[600px] max-h-[85vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Detail Purchase Order (PO)</DialogTitle>
                    </DialogHeader>
                    {selectedPengadaan && (
                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-4 text-sm bg-slate-50 p-3 rounded-lg border border-slate-100">
                                <div>
                                    <span className="text-slate-400 block text-xs">Nomor PO</span>
                                    <span className="font-mono font-bold text-slate-800">{selectedPengadaan.nomor_pengadaan}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block text-xs">Tanggal Pemesanan</span>
                                    <span className="font-semibold text-slate-700">{formatDateTime(selectedPengadaan.createdAt)}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block text-xs">Supplier / PBF</span>
                                    <span className="font-semibold text-slate-800">{selectedPengadaan.supplier}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block text-xs">Status Penerimaan</span>
                                    <span className="font-semibold">
                                        {selectedPengadaan.status === "DRAFT" ? "Draf (Belum Dikirim)" : "Selesai & Masuk Stok"}
                                    </span>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <Label className="font-bold block">Rincian Barang Medis PO</Label>
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Nama Barang</TableHead>
                                            <TableHead className="text-center">Jumlah</TableHead>
                                            <TableHead className="text-right">Harga Satuan</TableHead>
                                            <TableHead className="text-right">Subtotal</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {selectedPengadaan.items.map((it) => (
                                            <TableRow key={it.id}>
                                                <TableCell className="font-medium">{it.obat.nama_obat}</TableCell>
                                                <TableCell className="text-center font-mono">{it.jumlah}</TableCell>
                                                <TableCell className="text-right font-mono">{formatRp(it.harga_satuan)}</TableCell>
                                                <TableCell className="text-right font-mono font-bold">{formatRp(it.jumlah * it.harga_satuan)}</TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>

                            <DialogFooter className="pt-4 border-t border-slate-100 gap-2">
                                {selectedPengadaan.status === "DRAFT" && canApprove ? (
                                    <Button onClick={handleCompletePengadaan} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                                        Selesaikan & Terima Barang
                                    </Button>
                                ) : (
                                    <Button type="button" variant="outline" onClick={() => setIsDetailPengadaanOpen(false)}>Tutup</Button>
                                )}
                            </DialogFooter>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* DIALOG 7: MULAI STOK OPNAME MEDIS */}
            <Dialog open={isAddOpnameOpen} onOpenChange={setIsAddOpnameOpen}>
                <DialogContent className="sm:max-w-[700px] max-h-[85vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Form Stok Opname Fisik Medis</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={onSubmitOpname} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="op-petugas">Nama Petugas Pemeriksa</Label>
                            <Input id="op-petugas" value={opPetugas} onChange={(e) => setOpPetugas(e.target.value)} placeholder="Apoteker Budi / Tim Audit" required />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="op-catatan">Catatan / Alasan Stok Opname</Label>
                            <Textarea id="op-catatan" value={opCatatan} onChange={(e) => setOpCatatan(e.target.value)} placeholder="Audit berkas dan stok fisik farmasi bulanan" />
                        </div>

                        <div className="space-y-2">
                            <Label className="font-bold block mb-1">Daftar Penyesuaian Fisik</Label>
                            <div className="border border-slate-200 rounded-lg overflow-hidden">
                                <Table>
                                    <TableHeader className="bg-slate-50">
                                        <TableRow>
                                            <TableHead>Nama Barang</TableHead>
                                            <TableHead className="text-center w-[100px]">Stok Sistem</TableHead>
                                            <TableHead className="text-center w-[120px]">Stok Fisik Riil</TableHead>
                                            <TableHead className="text-center w-[100px]">Selisih</TableHead>
                                            <TableHead className="w-[180px]">Keterangan</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {opItems.map((item, idx) => {
                                            const dbObat = initialMedis.find((m) => m.id === item.id_obat)
                                            if (!dbObat) return null
                                            const systemQty = dbObat.stok
                                            const diff = item.stok_fisik - systemQty

                                            return (
                                                <TableRow key={item.id_obat}>
                                                    <TableCell className="text-sm font-semibold">{dbObat.nama_obat}</TableCell>
                                                    <TableCell className="text-center font-mono font-medium text-slate-500">{systemQty}</TableCell>
                                                    <TableCell className="text-center">
                                                        <Input type="number" min="0" value={item.stok_fisik} onChange={(e) => {
                                                            const updated = [...opItems]
                                                            updated[idx].stok_fisik = Number(e.target.value)
                                                            setOpItems(updated)
                                                        }} className="w-[90px] mx-auto text-center font-mono" required />
                                                    </TableCell>
                                                    <TableCell className="text-center font-mono">
                                                        <span className={`font-bold ${diff === 0 ? "text-slate-400" : (diff > 0 ? "text-emerald-600" : "text-rose-600")}`}>
                                                            {diff === 0 ? "0" : (diff > 0 ? `+${diff}` : diff)}
                                                        </span>
                                                    </TableCell>
                                                    <TableCell>
                                                        <Input value={item.keterangan} onChange={(e) => {
                                                            const updated = [...opItems]
                                                            updated[idx].keterangan = e.target.value
                                                            setOpItems(updated)
                                                        }} placeholder="Contoh: Hilang / Rusak" className="text-xs" />
                                                    </TableCell>
                                                </TableRow>
                                            )
                                        })}
                                    </TableBody>
                                </Table>
                            </div>
                        </div>

                        <DialogFooter className="pt-4">
                            <Button type="button" variant="outline" onClick={() => setIsAddOpnameOpen(false)}>Batal</Button>
                            <Button type="submit" className="bg-blue-600 text-white hover:bg-blue-700">Simpan Opname</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* DIALOG 8: DETAIL STOK OPNAME */}
            <Dialog open={isDetailOpnameOpen} onOpenChange={setIsDetailOpnameOpen}>
                <DialogContent className="sm:max-w-[650px] max-h-[85vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Detail Audit Stok Opname</DialogTitle>
                    </DialogHeader>
                    {selectedOpname && (
                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-4 text-sm bg-slate-50 p-3 rounded-lg border border-slate-100">
                                <div>
                                    <span className="text-slate-400 block text-xs">Nomor Opname</span>
                                    <span className="font-mono font-bold text-slate-800">{selectedOpname.nomor_opname}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block text-xs">Tanggal Pelaksanaan</span>
                                    <span className="font-semibold text-slate-700">{formatDateTime(selectedOpname.createdAt)}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block text-xs">Petugas Pelaksana</span>
                                    <span className="font-semibold text-slate-800">{selectedOpname.petugas_nama}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block text-xs">Catatan</span>
                                    <span className="font-semibold text-slate-700">{selectedOpname.catatan || "-"}</span>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <Label className="font-bold block">Detail Selisih Penyesuaian</Label>
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Nama Barang</TableHead>
                                            <TableHead className="text-center font-mono">Sistem</TableHead>
                                            <TableHead className="text-center font-mono">Fisik</TableHead>
                                            <TableHead className="text-center font-mono">Selisih</TableHead>
                                            <TableHead>Keterangan</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {selectedOpname.items.map((it) => (
                                            <TableRow key={it.id}>
                                                <TableCell className="font-medium">{it.obat.nama_obat}</TableCell>
                                                <TableCell className="text-center font-mono">{it.stok_sistem}</TableCell>
                                                <TableCell className="text-center font-mono">{it.stok_fisik}</TableCell>
                                                <TableCell className="text-center font-mono">
                                                    <span className={`font-bold ${it.selisih === 0 ? "text-slate-400" : (it.selisih > 0 ? "text-emerald-600" : "text-rose-600")}`}>
                                                        {it.selisih > 0 ? `+${it.selisih}` : it.selisih}
                                                    </span>
                                                </TableCell>
                                                <TableCell className="text-xs text-slate-600 italic">{it.keterangan || "-"}</TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>

                            <DialogFooter className="pt-2">
                                <Button type="button" variant="outline" onClick={() => setIsDetailOpnameOpen(false)}>Tutup</Button>
                            </DialogFooter>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* Custom Toast Alert */}
            {toast && (
                <div className={`fixed top-4 right-4 z-50 p-4 rounded-xl shadow-xl flex items-center gap-3 border transition-all duration-300 animate-in fade-in slide-in-from-top-4 ${
                    toast.type === "success" 
                        ? "bg-emerald-50 text-emerald-800 border-emerald-200" 
                        : "bg-rose-50 text-rose-800 border-rose-200"
                }`}>
                    <div className={`w-2 h-2 rounded-full ${toast.type === "success" ? "bg-emerald-500" : "bg-rose-500"} animate-pulse`} />
                    <span className="font-semibold text-sm">{toast.message}</span>
                    <button onClick={() => setToast(null)} className="ml-4 text-xs font-bold hover:opacity-75">✕</button>
                </div>
            )}

            {/* Custom Import Confirmation Modal */}
            {confirmImport && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl border border-slate-100 max-w-md w-full shadow-2xl p-6 animate-in scale-in">
                        <h3 className="text-lg font-bold text-slate-800">Konfirmasi Impor Data Excel</h3>
                        <p className="text-slate-600 text-sm mt-2">
                            Sistem mendeteksi <strong>{confirmImport.count} baris data</strong> siap diimpor dari file <strong>{confirmImport.fileName}</strong>. Apakah Anda yakin ingin memproses impor ini?
                        </p>
                        {confirmImport.notes && (
                            <div className="mt-3 p-3 bg-amber-50 rounded-lg border border-amber-200 text-amber-800 text-xs flex flex-col gap-1">
                                <span className="font-bold">⚠️ Catatan Penting:</span>
                                <span>{confirmImport.notes}</span>
                            </div>
                        )}
                        <div className="flex gap-3 mt-6 justify-end">
                            <Button variant="outline" onClick={() => setConfirmImport(null)} disabled={loading}>
                                Batal
                            </Button>
                            <Button onClick={confirmImport.onConfirm} disabled={loading} className="bg-blue-600 hover:bg-blue-700 text-white">
                                {loading ? "Memproses..." : "Ya, Impor Sekarang"}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
