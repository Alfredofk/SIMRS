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
    Search, Plus, Edit3, Trash2, ClipboardList, ShoppingCart, 
    Layers, FileText, ArrowUpRight, ArrowDownLeft, AlertTriangle, UserCheck,
    Download, FileUp
} from "lucide-react"
import * as XLSX from "xlsx"
import { downloadExcelTemplate } from "@/lib/bulk-utils"

import {
    createBarangNonMedis,
    updateBarangNonMedis,
    createPermintaan,
    approvePermintaan,
    rejectPermintaan,
    createPengadaan,
    completePengadaan,
    createOpname,
    bulkCreateBarangNonMedis
} from "@/actions/inventory-non-medis"

// Type Definitions
type BarangNonMedis = {
    id: string
    kode_barang: string
    nama_barang: string
    kategori: string
    stok: number
    stok_minimal: number
    satuan: string
    createdAt: Date | string
}

type PermintaanItem = {
    id: string

    id_barang: string
    jumlah: number
    jumlah_disetujui: number
    barang: BarangNonMedis
}

type PermintaanBarang = {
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
    id_barang: string
    jumlah: number
    harga_satuan: number
    barang: BarangNonMedis
}

type PengadaanBarang = {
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
    barang: BarangNonMedis
}

type OpnameBarang = {
    id: string
    nomor_opname: string
    status: string
    petugas_nama: string
    catatan: string | null
    createdAt: Date | string
    items: OpnameItem[]
}

type LogNonMedis = {
    id: string
    id_barang: string
    perubahan: number
    keterangan: string | null
    createdAt: Date | string
    barang: BarangNonMedis
}

interface NonMedisClientProps {
    initialBarang: BarangNonMedis[]
    initialPermintaan: PermintaanBarang[]
    initialPengadaan: PengadaanBarang[]
    initialOpname: OpnameBarang[]
    initialLogs: LogNonMedis[]
    listPoli: { id: string; nama_poli: string }[]
}

export default function NonMedisClient({
    initialBarang,
    initialPermintaan,
    initialPengadaan,
    initialOpname,
    initialLogs,
    listPoli
}: NonMedisClientProps) {
    const router = useRouter()
    const { data: session } = useSession()
    const userRole = session?.user?.role || "GUEST"
    const isAdmin = userRole === "ADMIN"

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
            "Template_Inventori_Non_Medis.xlsx",
            "Template Non Medis",
            [
                { kode_barang: "ATK-01", nama_barang: "Kertas A4 80gr", kategori: "ATK", stok: 20, stok_minimal: 2, satuan: "Rim" }
            ],
            [
                { nama_kolom: "kode_barang", tipe: "Bebas", wajib: "Ya", keterangan: "Kode unik barang non-medis (contoh: ATK-01)" },
                { nama_kolom: "nama_barang", tipe: "Huruf & Angka", wajib: "Ya", keterangan: "Nama lengkap barang" },
                { nama_kolom: "kategori", tipe: "Bebas", wajib: "Ya", keterangan: "Kategori barang, misal: ATK, Kebersihan, Dapur, IT, dll." },
                { nama_kolom: "stok", tipe: "Angka", wajib: "Ya", keterangan: "Jumlah stok fisik awal" },
                { nama_kolom: "stok_minimal", tipe: "Angka", wajib: "Ya", keterangan: "Batas minimum stok untuk alerts" },
                { nama_kolom: "satuan", tipe: "Bebas", wajib: "Ya", keterangan: "Satuan kemasan barang (contoh: Rim, Pcs, Box, Botol)" }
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
                notes: "Pastikan kode barang unik. Data dengan kode barang yang sudah terdaftar akan dilewati secara otomatis.",
                onConfirm: async () => {
                    setConfirmImport(null)
                    setLoading(true)
                    const res = await bulkCreateBarangNonMedis(parsedData)
                    setLoading(false)

                    if (res.error) {
                        showToast("error", res.error)
                    } else {
                        showToast("success", `Berhasil mengimport ${res.count} data barang non-medis`)
                        router.refresh()
                    }
                }
            })
        }
        reader.readAsBinaryString(file)
        e.target.value = ""
    }

    // 1. Catalog States
    const [searchBarang, setSearchBarang] = useState("")
    const [filterCategory, setFilterCategory] = useState("ALL")
    const [isAddBarangOpen, setIsAddBarangOpen] = useState(false)
    const [isEditBarangOpen, setIsEditBarangOpen] = useState(false)
    const [selectedEditBarang, setSelectedEditBarang] = useState<BarangNonMedis | null>(null)

    // Form inputs for Barang
    const [inputKode, setInputKode] = useState("")
    const [inputNama, setInputNama] = useState("")
    const [inputKategori, setInputKategori] = useState("ATK")
    const [inputStok, setInputStok] = useState(0)
    const [inputMin, setInputMin] = useState(5)
    const [inputSatuan, setInputSatuan] = useState("Pcs")

    // 2. Permintaan States
    const [isAddPermintaanOpen, setIsAddPermintaanOpen] = useState(false)
    const [isDetailPermintaanOpen, setIsDetailPermintaanOpen] = useState(false)
    const [selectedPermintaan, setSelectedPermintaan] = useState<PermintaanBarang | null>(null)
    const [reqUnit, setReqUnit] = useState("")
    const [reqPoli, setReqPoli] = useState("NONE")
    const [reqPeminta, setReqPeminta] = useState("")
    const [reqCatatan, setReqCatatan] = useState("")
    const [reqItems, setReqItems] = useState<{ id_barang: string; jumlah: number }[]>([
        { id_barang: "", jumlah: 1 }
    ])
    // Approval edit quantities
    const [approvedQuantities, setApprovedQuantities] = useState<{ [itemId: string]: number }>({})

    // 3. Pengadaan States
    const [isAddPengadaanOpen, setIsAddPengadaanOpen] = useState(false)
    const [isDetailPengadaanOpen, setIsDetailPengadaanOpen] = useState(false)
    const [selectedPengadaan, setSelectedPengadaan] = useState<PengadaanBarang | null>(null)
    const [poSupplier, setPoSupplier] = useState("")
    const [poCatatan, setPoCatatan] = useState("")
    const [poItems, setPoItems] = useState<{ id_barang: string; jumlah: number; harga_satuan: number }[]>([
        { id_barang: "", jumlah: 1, harga_satuan: 0 }
    ])

    // 4. Stok Opname States
    const [isAddOpnameOpen, setIsAddOpnameOpen] = useState(false)
    const [isDetailOpnameOpen, setIsDetailOpnameOpen] = useState(false)
    const [selectedOpname, setSelectedOpname] = useState<OpnameBarang | null>(null)
    const [opPetugas, setOpPetugas] = useState("")
    const [opCatatan, setOpCatatan] = useState("")
    const [opItems, setOpItems] = useState<{ id_barang: string; stok_fisik: number; keterangan: string }[]>([])

    // 5. Audit logs search
    const [searchLog, setSearchLog] = useState("")

    // Helper functions
    const formatDate = (dateInput: Date | string) => {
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

    // CRUD Handlers for Barang
    const handleOpenAddBarang = () => {
        setInputKode("")
        setInputNama("")
        setInputKategori("ATK")
        setInputStok(0)
        setInputMin(5)
        setInputSatuan("Pcs")
        setIsAddBarangOpen(true)
    }

    const handleOpenEditBarang = (barang: BarangNonMedis) => {
        setSelectedEditBarang(barang)
        setInputKode(barang.kode_barang)
        setInputNama(barang.nama_barang)
        setInputKategori(barang.kategori)
        setInputMin(barang.stok_minimal)
        setInputSatuan(barang.satuan)
        setIsEditBarangOpen(true)
    }

    const onAddBarang = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!inputKode || !inputNama || !inputSatuan) {
            alert("Harap lengkapi semua data.")
            return
        }
        const res = await createBarangNonMedis({
            kode_barang: inputKode,
            nama_barang: inputNama,
            kategori: inputKategori,
            stok: Number(inputStok),
            stok_minimal: Number(inputMin),
            satuan: inputSatuan
        })
        if (res.error) {
            alert(res.error)
        } else {
            setIsAddBarangOpen(false)
            router.refresh()
        }
    }

    const onEditBarang = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!selectedEditBarang) return
        if (!inputKode || !inputNama || !inputSatuan) {
            alert("Harap lengkapi semua data.")
            return
        }
        const res = await updateBarangNonMedis(selectedEditBarang.id, {
            kode_barang: inputKode,
            nama_barang: inputNama,
            kategori: inputKategori,
            stok_minimal: Number(inputMin),
            satuan: inputSatuan
        })
        if (res.error) {
            alert(res.error)
        } else {
            setIsEditBarangOpen(false)
            router.refresh()
        }
    }

    // Permintaan Handlers
    const handleOpenAddPermintaan = () => {
        setReqUnit("")
        setReqPoli("NONE")
        setReqPeminta("")
        setReqCatatan("")
        setReqItems([{ id_barang: "", jumlah: 1 }])
        setIsAddPermintaanOpen(true)
    }

    const addReqItemRow = () => {
        setReqItems([...reqItems, { id_barang: "", jumlah: 1 }])
    }

    const removeReqItemRow = (index: number) => {
        const updated = reqItems.filter((_, i) => i !== index)
        setReqItems(updated)
    }

    const updateReqItem = (index: number, field: string, val: string | number) => {
        const updated = [...reqItems]
        updated[index] = { ...updated[index], [field]: val }
        setReqItems(updated)
    }

    const onSubmitPermintaan = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!reqUnit || !reqPeminta) {
            alert("Unit peminta dan nama peminta wajib diisi.")
            return
        }
        // Filter out empty rows
        const validItems = reqItems.filter((it) => it.id_barang !== "")
        if (validItems.length === 0) {
            alert("Pilih setidaknya 1 jenis barang.")
            return
        }

        const idPoli = reqPoli === "NONE" ? null : reqPoli

        const res = await createPermintaan({
            id_poli: idPoli,
            unit_peminta: reqUnit,
            peminta_nama: reqPeminta,
            catatan: reqCatatan,
            items: validItems.map((it) => ({ id_barang: it.id_barang, jumlah: Number(it.jumlah) }))
        })

        if (res.error) {
            alert(res.error)
        } else {
            setIsAddPermintaanOpen(false)
            router.refresh()
        }
    }

    const handleOpenDetailPermintaan = (req: PermintaanBarang) => {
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
        const confirm = window.confirm("Apakah Anda yakin menyetujui pengajuan barang ini?")
        if (!confirm) return

        const approvalPayload = Object.keys(approvedQuantities).map((itemId) => ({
            id_item: itemId,
            shadowApproved: Number(approvedQuantities[itemId] || 0),
            jumlah_disetujui: Number(approvedQuantities[itemId] || 0)
        }))

        const res = await approvePermintaan(selectedPermintaan.id, approvalPayload)
        if (res.error) {
            alert(res.error)
        } else {
            setIsDetailPermintaanOpen(false)
            router.refresh()
        }
    }

    const handleRejectPermintaan = async () => {
        if (!selectedPermintaan) return
        const confirm = window.confirm("Apakah Anda yakin menolak pengajuan barang ini?")
        if (!confirm) return

        const res = await rejectPermintaan(selectedPermintaan.id)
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
        setPoItems([{ id_barang: "", jumlah: 1, harga_satuan: 0 }])
        setIsAddPengadaanOpen(true)
    }

    const addPoItemRow = () => {
        setPoItems([...poItems, { id_barang: "", jumlah: 1, harga_satuan: 0 }])
    }

    const removePoItemRow = (index: number) => {
        const updated = poItems.filter((_, i) => i !== index)
        setPoItems(updated)
    }

    const updatePoItem = (index: number, field: string, val: string | number) => {
        const updated = [...poItems]
        updated[index] = { ...updated[index], [field]: val }
        setPoItems(updated)
    }

    const onSubmitPengadaan = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!poSupplier) {
            alert("Nama supplier wajib diisi.")
            return
        }
        const validItems = poItems.filter((it) => it.id_barang !== "")
        if (validItems.length === 0) {
            alert("Pilih setidaknya 1 jenis barang.")
            return
        }

        const res = await createPengadaan({
            supplier: poSupplier,
            catatan: poCatatan,
            items: validItems.map((it) => ({
                id_barang: it.id_barang,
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

    const handleOpenDetailPengadaan = (po: PengadaanBarang) => {
        setSelectedPengadaan(po)
        setIsDetailPengadaanOpen(true)
    }

    const handleCompletePengadaan = async () => {
        if (!selectedPengadaan) return
        const confirm = window.confirm("Apakah barang PO ini sudah diterima dengan lengkap dan akan dimasukkan ke stok?")
        if (!confirm) return

        const res = await completePengadaan(selectedPengadaan.id)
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
        const listItems = initialBarang.map((b) => ({
            id_barang: b.id,
            stok_fisik: b.stok,
            keterangan: ""
        }))
        setOpItems(listItems)
        setIsAddOpnameOpen(true)
    }

    const updateOpnameItemQty = (barangId: string, qty: number) => {
        const updated = opItems.map((it) => {
            if (it.id_barang === barangId) {
                return { ...it, stok_fisik: qty }
            }
            return it
        })
        setOpItems(updated)
    }

    const updateOpnameItemNote = (barangId: string, note: string) => {
        const updated = opItems.map((it) => {
            if (it.id_barang === barangId) {
                return { ...it, keterangan: note }
            }
            return it
        })
        setOpItems(updated)
    }

    const onSubmitOpname = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!opPetugas) {
            alert("Nama petugas opname wajib diisi.")
            return
        }

        const confirm = window.confirm(
            "Penyimpanan opname akan merekonsiliasi stok fisik dan menyesuaikan mutasi. Lanjutkan?"
        )
        if (!confirm) return

        const res = await createOpname({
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

    const handleOpenDetailOpname = (op: OpnameBarang) => {
        setSelectedOpname(op)
        setIsDetailOpnameOpen(true)
    }

    // Filtered data calculations
    const filteredBarang = initialBarang.filter((b) => {
        const matchesSearch =
            b.nama_barang.toLowerCase().includes(searchBarang.toLowerCase()) ||
            b.kode_barang.toLowerCase().includes(searchBarang.toLowerCase())
        const matchesCat = filterCategory === "ALL" || b.kategori === filterCategory
        return matchesSearch && matchesCat
    })

    const filteredLogs = initialLogs.filter((log) => {
        return (
            log.barang.nama_barang.toLowerCase().includes(searchLog.toLowerCase()) ||
            log.barang.kode_barang.toLowerCase().includes(searchLog.toLowerCase()) ||
            (log.keterangan && log.keterangan.toLowerCase().includes(searchLog.toLowerCase()))
        )
    })

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-3xl font-extrabold tracking-tight text-slate-900">
                        Inventori Non-Medis & Penunjang
                    </h2>
                    <p className="text-slate-500 mt-1">
                        Manajemen ATK, Linen, Dapur, Sarpras, dan log penunjang operasional faskes
                    </p>
                </div>
            </div>

            <Tabs defaultValue="barang" className="w-full">
                <TabsList className="grid grid-cols-5 w-full bg-slate-100 p-1 rounded-xl h-12 shadow-sm border border-slate-200/50">
                    <TabsTrigger value="barang" className="rounded-lg font-semibold py-2">
                        <Layers className="w-4 h-4 mr-2" /> Stok Barang
                    </TabsTrigger>
                    <TabsTrigger value="permintaan" className="rounded-lg font-semibold py-2">
                        <ClipboardList className="w-4 h-4 mr-2" /> Permintaan (Unit)
                    </TabsTrigger>
                    <TabsTrigger value="pengadaan" className="rounded-lg font-semibold py-2">
                        <ShoppingCart className="w-4 h-4 mr-2" /> Pengadaan (PO)
                    </TabsTrigger>
                    <TabsTrigger value="opname" className="rounded-lg font-semibold py-2">
                        <UserCheck className="w-4 h-4 mr-2" /> Stok Opname
                    </TabsTrigger>
                    <TabsTrigger value="rekap" className="rounded-lg font-semibold py-2">
                        <FileText className="w-4 h-4 mr-2" /> Rekap Mutasi
                    </TabsTrigger>
                </TabsList>

                {/* 1. TABS CONTENT: BARANG */}
                <TabsContent value="barang" className="space-y-4 mt-4">
                    <div className="flex flex-col md:flex-row gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                        <div className="flex-1 relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <Input
                                placeholder="Cari Nama Barang Non-Medis atau Kode..."
                                className="pl-10 border-slate-200"
                                value={searchBarang}
                                onChange={(e) => setSearchBarang(e.target.value)}
                            />
                        </div>
                        <div className="flex gap-2">
                            <Select value={filterCategory} onValueChange={setFilterCategory}>
                                <SelectTrigger className="w-[180px] border-slate-200">
                                    <SelectValue placeholder="Kategori" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="ALL">Semua Kategori</SelectItem>
                                    <SelectItem value="ATK">ATK / Administrasi</SelectItem>
                                    <SelectItem value="LINEN">Linen / Perlengkapan</SelectItem>
                                    <SelectItem value="KEBERSIHAN">Alat Kebersihan</SelectItem>
                                    <SelectItem value="SARPRAS">Sarana Prasarana</SelectItem>
                                    <SelectItem value="DAPUR">Bahan Dapur / Gizi</SelectItem>
                                </SelectContent>
                            </Select>

                            {isAdmin && (
                                <>
                                    <Button onClick={downloadTemplate} variant="outline" className="border-slate-200">
                                        <Download className="w-4 h-4 mr-2" /> Template
                                    </Button>
                                    <Label htmlFor="import-excel-non-medis" className="cursor-pointer">
                                        <div className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none ring-offset-background border border-slate-200 hover:bg-slate-50 h-10 py-2 px-4 text-slate-700">
                                            <FileUp className="w-4 h-4 mr-2" /> Impor Bulk
                                        </div>
                                        <input
                                            id="import-excel-non-medis"
                                            type="file"
                                            accept=".xlsx, .xls"
                                            className="hidden"
                                            onChange={handleImportExcel}
                                        />
                                    </Label>
                                    <Button onClick={handleOpenAddBarang} className="bg-blue-600 hover:bg-blue-700 text-white">
                                        <Plus className="w-4 h-4 mr-2" /> Barang Baru
                                    </Button>
                                </>
                            )}
                        </div>
                    </div>

                    <Card>
                        <CardHeader>
                            <CardTitle>Daftar Barang Non-Medis</CardTitle>
                            <CardDescription>
                                Master data barang penunjang yang terdaftar dalam inventori rumah sakit.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Kode Barang</TableHead>
                                        <TableHead>Nama Barang</TableHead>
                                        <TableHead>Kategori</TableHead>
                                        <TableHead>Stok Aktif</TableHead>
                                        <TableHead>Stok Minimal</TableHead>
                                        <TableHead>Satuan</TableHead>
                                        {isAdmin && <TableHead className="text-right">Aksi</TableHead>}
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredBarang.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={isAdmin ? 7 : 6} className="text-center py-10 text-slate-400 italic">
                                                Belum ada barang non-medis yang terdaftar.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        filteredBarang.map((b) => {
                                            const isLow = b.stok <= b.stok_minimal
                                            return (
                                                <TableRow key={b.id} className="hover:bg-slate-50/50">
                                                    <TableCell className="font-mono text-xs font-bold text-slate-600">
                                                        {b.kode_barang}
                                                    </TableCell>
                                                    <TableCell className="font-semibold text-slate-900">
                                                        {b.nama_barang}
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge variant="outline" className="border-slate-300">
                                                            {b.kategori}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell>
                                                        <span className={`font-bold text-base ${isLow ? "text-rose-600" : "text-slate-800"}`}>
                                                            {b.stok}
                                                        </span>
                                                        {isLow && (
                                                            <span className="ml-2 inline-flex items-center text-[10px] font-bold text-rose-800 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded">
                                                                <AlertTriangle className="w-3 h-3 mr-0.5" /> Stok Menipis
                                                            </span>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="text-slate-500 font-mono">
                                                        {b.stok_minimal}
                                                    </TableCell>
                                                    <TableCell className="text-slate-600 font-medium">
                                                        {b.satuan}
                                                    </TableCell>
                                                    {isAdmin && (
                                                        <TableCell className="text-right">
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                onClick={() => handleOpenEditBarang(b)}
                                                            >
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

                {/* 2. TABS CONTENT: PERMINTAAN */}
                <TabsContent value="permintaan" className="space-y-4 mt-4">
                    <div className="flex justify-between items-center">
                        <p className="text-sm text-slate-500">
                            Daftar permintaan barang non-medis dari unit-unit ruangan internal ke Gudang Umum.
                        </p>
                        <Button onClick={handleOpenAddPermintaan} className="bg-blue-600 hover:bg-blue-700 text-white">
                            <Plus className="w-4 h-4 mr-2" /> Ajukan Permintaan
                        </Button>
                    </div>

                    <Card>
                        <CardHeader>
                            <CardTitle>Riwayat Pengajuan Permintaan Barang</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Nomor Pengajuan</TableHead>
                                        <TableHead>Tanggal Pengajuan</TableHead>
                                        <TableHead>Unit Peminta</TableHead>
                                        <TableHead>Peminta (Nama)</TableHead>
                                        <TableHead>Catatan</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="text-right">Aksi</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {initialPermintaan.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={7} className="text-center py-10 text-slate-400 italic">
                                                Belum ada pengajuan permintaan barang non-medis.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        initialPermintaan.map((req) => (
                                            <TableRow key={req.id}>
                                                <TableCell className="font-mono text-xs font-bold text-blue-600">
                                                    {req.nomor_permintaan}
                                                </TableCell>
                                                <TableCell className="text-xs text-slate-500">
                                                    {formatDate(req.createdAt)}
                                                </TableCell>
                                                <TableCell className="font-semibold">
                                                    {req.unit_peminta}
                                                    {req.poli && (
                                                        <span className="text-[10px] text-slate-400 block font-normal">
                                                            {req.poli.nama_poli}
                                                        </span>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-sm font-medium text-slate-700">
                                                    {req.peminta_nama}
                                                </TableCell>
                                                <TableCell className="text-xs text-slate-500 max-w-[200px] truncate">
                                                    {req.catatan || "-"}
                                                </TableCell>
                                                <TableCell>
                                                    {req.status === "PENDING" && (
                                                        <Badge className="bg-amber-100 text-amber-800 border-amber-200">
                                                            Pending Approval
                                                        </Badge>
                                                    )}
                                                    {req.status === "DISETUJUI" && (
                                                        <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200">
                                                            Disetujui
                                                        </Badge>
                                                    )}
                                                    {req.status === "DITOLAK" && (
                                                        <Badge className="bg-rose-100 text-rose-800 border-rose-200">
                                                            Ditolak
                                                        </Badge>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => handleOpenDetailPermintaan(req)}
                                                    >
                                                        {isAdmin && req.status === "PENDING" ? "Proses Approval" : "Detail"}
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

                {/* 3. TABS CONTENT: PENGADAAN */}
                <TabsContent value="pengadaan" className="space-y-4 mt-4">
                    <div className="flex justify-between items-center">
                        <p className="text-sm text-slate-500">
                            Pengadaan barang dari pihak ketiga/supplier untuk penambahan stok barang non-medis.
                        </p>
                        {isAdmin && (
                            <Button onClick={handleOpenAddPengadaan} className="bg-blue-600 hover:bg-blue-700 text-white">
                                <Plus className="w-4 h-4 mr-2" /> Pengadaan Baru (PO)
                            </Button>
                        )}
                    </div>

                    <Card>
                        <CardHeader>
                            <CardTitle>Riwayat Pengadaan Barang (Purchase Orders)</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Nomor PO</TableHead>
                                        <TableHead>Tanggal Pemesanan</TableHead>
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
                                                Belum ada riwayat pengadaan PO tercatat.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        initialPengadaan.map((po) => (
                                            <TableRow key={po.id}>
                                                <TableCell className="font-mono text-xs font-bold text-indigo-600">
                                                    {po.nomor_pengadaan}
                                                </TableCell>
                                                <TableCell className="text-xs text-slate-500">
                                                    {formatDate(po.tgl_pengadaan)}
                                                </TableCell>
                                                <TableCell className="font-semibold text-slate-900">
                                                    {po.supplier}
                                                </TableCell>
                                                <TableCell className="text-xs text-slate-500 max-w-[200px] truncate">
                                                    {po.catatan || "-"}
                                                </TableCell>
                                                <TableCell>
                                                    {po.status === "DRAFT" && (
                                                        <Badge className="bg-amber-100 text-amber-800 border-amber-200">
                                                            Draft / Dikirim
                                                        </Badge>
                                                    )}
                                                    {po.status === "SELESAI" && (
                                                        <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200">
                                                            Selesai Penerimaan
                                                        </Badge>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => handleOpenDetailPengadaan(po)}
                                                    >
                                                        {isAdmin && po.status === "DRAFT" ? "Selesaikan PO" : "Detail"}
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

                {/* 4. TABS CONTENT: STOK OPNAME */}
                <TabsContent value="opname" className="space-y-4 mt-4">
                    <div className="flex justify-between items-center">
                        <p className="text-sm text-slate-500">
                            Pencocokan stok fisik riil di gudang dengan catatan sistem (Audit Rekonsiliasi).
                        </p>
                        {isAdmin && (
                            <Button onClick={handleOpenAddOpname} className="bg-blue-600 hover:bg-blue-700 text-white">
                                <Plus className="w-4 h-4 mr-2" /> Mulai Stok Opname
                            </Button>
                        )}
                    </div>

                    <Card>
                        <CardHeader>
                            <CardTitle>Riwayat Stok Opname Non-Medis</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Nomor Opname</TableHead>
                                        <TableHead>Tanggal Pelaksanaan</TableHead>
                                        <TableHead>Petugas Pemeriksa</TableHead>
                                        <TableHead>Catatan</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="text-right">Aksi</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {initialOpname.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={6} className="text-center py-10 text-slate-400 italic">
                                                Belum ada riwayat pelaksanaan stok opname non-medis.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        initialOpname.map((op) => (
                                            <TableRow key={op.id}>
                                                <TableCell className="font-mono text-xs font-bold text-slate-700">
                                                    {op.nomor_opname}
                                                </TableCell>
                                                <TableCell className="text-xs text-slate-500">
                                                    {formatDate(op.createdAt)}
                                                </TableCell>
                                                <TableCell className="font-semibold text-slate-900">
                                                    {op.petugas_nama}
                                                </TableCell>
                                                <TableCell className="text-xs text-slate-500 max-w-[200px] truncate">
                                                    {op.catatan || "-"}
                                                </TableCell>
                                                <TableCell>
                                                    <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200">
                                                        Selesai Rekonsiliasi
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => handleOpenDetailOpname(op)}
                                                    >
                                                        Detail Opname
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

                {/* 5. TABS CONTENT: REKAP MUTASI */}
                <TabsContent value="rekap" className="space-y-4 mt-4">
                    <div className="flex flex-col md:flex-row gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                        <div className="flex-1 relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <Input
                                placeholder="Cari berdasarkan nama barang, kode, atau keterangan mutasi..."
                                className="pl-10 border-slate-200"
                                value={searchLog}
                                onChange={(e) => setSearchLog(e.target.value)}
                            />
                        </div>
                    </div>

                    <Card>
                        <CardHeader>
                            <CardTitle>Log Pergerakan Barang (Audit Trail)</CardTitle>
                            <CardDescription>
                                Seluruh mutasi masuk (+) dan keluar (-) dari persediaan barang non-medis.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Tanggal & Waktu</TableHead>
                                        <TableHead>Barang</TableHead>
                                        <TableHead>Mutasi</TableHead>
                                        <TableHead>Jumlah Perubahan</TableHead>
                                        <TableHead>Keterangan Transaksi</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredLogs.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={5} className="text-center py-10 text-slate-400 italic">
                                                Tidak ada mutasi yang tercatat dalam log audit.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        filteredLogs.map((log) => (
                                            <TableRow key={log.id}>
                                                <TableCell className="text-xs text-slate-500">
                                                    {formatDate(log.createdAt)}
                                                </TableCell>
                                                <TableCell>
                                                    <div className="font-semibold text-slate-900">
                                                        {log.barang.nama_barang}
                                                    </div>
                                                    <div className="text-[10px] font-mono text-slate-400">
                                                        {log.barang.kode_barang} ({log.barang.kategori})
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    {log.perubahan > 0 ? (
                                                        <Badge className="bg-green-50 text-green-700 border-green-200 hover:bg-green-50">
                                                            <ArrowUpRight className="w-3.5 h-3.5 mr-1" /> Stok Masuk
                                                        </Badge>
                                                    ) : (
                                                        <Badge className="bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-50">
                                                            <ArrowDownLeft className="w-3.5 h-3.5 mr-1" /> Stok Keluar
                                                        </Badge>
                                                    )}
                                                </TableCell>
                                                <TableCell>
                                                    <span className={`font-bold ${log.perubahan > 0 ? "text-green-600" : "text-amber-600"}`}>
                                                        {log.perubahan > 0 ? `+${log.perubahan}` : log.perubahan} {log.barang.satuan}
                                                    </span>
                                                </TableCell>
                                                <TableCell className="text-sm text-slate-600">
                                                    {log.keterangan || "-"}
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

            {/* Modal 1: Tambah Barang */}
            <Dialog open={isAddBarangOpen} onOpenChange={setIsAddBarangOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Tambah Master Barang Non-Medis</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={onAddBarang} className="space-y-4 pt-2">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <Label htmlFor="kode">Kode Barang</Label>
                                <Input
                                    id="kode"
                                    placeholder="Mis. NMD-007"
                                    value={inputKode}
                                    onChange={(e) => setInputKode(e.target.value)}
                                    required
                                />
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="kategori">Kategori</Label>
                                <Select value={inputKategori} onValueChange={setInputKategori}>
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="ATK">ATK / Administrasi</SelectItem>
                                        <SelectItem value="LINEN">Linen / Perlengkapan</SelectItem>
                                        <SelectItem value="KEBERSIHAN">Alat Kebersihan</SelectItem>
                                        <SelectItem value="SARPRAS">Sarana Prasarana</SelectItem>
                                        <SelectItem value="DAPUR">Bahan Dapur / Gizi</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="space-y-1">
                            <Label htmlFor="nama">Nama Barang</Label>
                            <Input
                                id="nama"
                                placeholder="Mis. Sabun Pel Lantai 1L"
                                value={inputNama}
                                onChange={(e) => setInputNama(e.target.value)}
                                required
                            />
                        </div>

                        <div className="grid grid-cols-3 gap-4">
                            <div className="space-y-1">
                                <Label htmlFor="stok">Stok Awal</Label>
                                <Input
                                    id="stok"
                                    type="number"
                                    min="0"
                                    value={inputStok}
                                    onChange={(e) => setInputStok(Number(e.target.value))}
                                />
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="min">Stok Minimal</Label>
                                <Input
                                    id="min"
                                    type="number"
                                    min="0"
                                    value={inputMin}
                                    onChange={(e) => setInputMin(Number(e.target.value))}
                                />
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="satuan">Satuan</Label>
                                <Input
                                    id="satuan"
                                    placeholder="Mis. Pcs, Rim"
                                    value={inputSatuan}
                                    onChange={(e) => setInputSatuan(e.target.value)}
                                    required
                                />
                            </div>
                        </div>

                        <DialogFooter className="pt-4">
                            <Button type="button" variant="outline" onClick={() => setIsAddBarangOpen(false)}>
                                Batal
                            </Button>
                            <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white">
                                Simpan Barang
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal 2: Edit Barang */}
            <Dialog open={isEditBarangOpen} onOpenChange={setIsEditBarangOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Edit Barang Non-Medis</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={onEditBarang} className="space-y-4 pt-2">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <Label htmlFor="edit-kode">Kode Barang</Label>
                                <Input
                                    id="edit-kode"
                                    value={inputKode}
                                    onChange={(e) => setInputKode(e.target.value)}
                                    required
                                />
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="edit-kategori">Kategori</Label>
                                <Select value={inputKategori} onValueChange={setInputKategori}>
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="ATK">ATK / Administrasi</SelectItem>
                                        <SelectItem value="LINEN">Linen / Perlengkapan</SelectItem>
                                        <SelectItem value="KEBERSIHAN">Alat Kebersihan</SelectItem>
                                        <SelectItem value="SARPRAS">Sarana Prasarana</SelectItem>
                                        <SelectItem value="DAPUR">Bahan Dapur / Gizi</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="space-y-1">
                            <Label htmlFor="edit-nama">Nama Barang</Label>
                            <Input
                                id="edit-nama"
                                value={inputNama}
                                onChange={(e) => setInputNama(e.target.value)}
                                required
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <Label htmlFor="edit-min">Stok Minimal</Label>
                                <Input
                                    id="edit-min"
                                    type="number"
                                    min="0"
                                    value={inputMin}
                                    onChange={(e) => setInputMin(Number(e.target.value))}
                                />
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="edit-satuan">Satuan</Label>
                                <Input
                                    id="edit-satuan"
                                    value={inputSatuan}
                                    onChange={(e) => setInputSatuan(e.target.value)}
                                    required
                                />
                            </div>
                        </div>

                        <DialogFooter className="pt-4">
                            <Button type="button" variant="outline" onClick={() => setIsEditBarangOpen(false)}>
                                Batal
                            </Button>
                            <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white">
                                Perbarui
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal 3: Pengajuan Permintaan Baru */}
            <Dialog open={isAddPermintaanOpen} onOpenChange={setIsAddPermintaanOpen}>
                <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Form Pengajuan Permintaan Barang</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={onSubmitPermintaan} className="space-y-4 pt-2">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <Label htmlFor="req-unit">Unit/Departemen Kerja Peminta</Label>
                                <Input
                                    id="req-unit"
                                    placeholder="Mis. UGD, Keuangan, Poli Umum"
                                    value={reqUnit}
                                    onChange={(e) => setReqUnit(e.target.value)}
                                    required
                                />
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="req-poli">Poliklinik Terkait (Opsional)</Label>
                                <Select value={reqPoli} onValueChange={setReqPoli}>
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="NONE">Tidak Ada (Non-Klinis)</SelectItem>
                                        {listPoli.map((p) => (
                                            <SelectItem key={p.id} value={p.id}>
                                                {p.nama_poli}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="space-y-1">
                            <Label htmlFor="req-peminta">Nama Petugas Peminta</Label>
                            <Input
                                id="req-peminta"
                                placeholder="Nama lengkap Anda..."
                                value={reqPeminta}
                                onChange={(e) => setReqPeminta(e.target.value)}
                                required
                            />
                        </div>

                        <div className="space-y-1">
                            <Label htmlFor="req-catatan">Catatan / Keterangan Kebutuhan</Label>
                            <Textarea
                                id="req-catatan"
                                placeholder="Kebutuhan untuk logistik bulanan ruangan..."
                                value={reqCatatan}
                                onChange={(e) => setReqCatatan(e.target.value)}
                            />
                        </div>

                        <div className="space-y-2 border-t pt-3">
                            <div className="flex justify-between items-center">
                                <Label className="font-bold text-slate-800">Daftar Barang yang Diminta</Label>
                                <Button type="button" variant="outline" size="sm" onClick={addReqItemRow}>
                                    <Plus className="w-3.5 h-3.5 mr-1" /> Tambah Baris
                                </Button>
                            </div>

                            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                                {reqItems.map((item, idx) => (
                                    <div key={idx} className="flex gap-3 items-end">
                                        <div className="flex-1 space-y-1">
                                            <Label className="text-[10px] text-slate-400">Pilih Barang</Label>
                                            <Select
                                                value={item.id_barang}
                                                onValueChange={(val) => updateReqItem(idx, "id_barang", val)}
                                            >
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Pilih..." />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {initialBarang.map((b) => (
                                                        <SelectItem key={b.id} value={b.id}>
                                                            {b.nama_barang} (Stok: {b.stok} {b.satuan})
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="w-24 space-y-1">
                                            <Label className="text-[10px] text-slate-400">Jumlah</Label>
                                            <Input
                                                type="number"
                                                min="1"
                                                value={item.jumlah}
                                                onChange={(e) => updateReqItem(idx, "jumlah", Number(e.target.value))}
                                                required
                                            />
                                        </div>
                                        {reqItems.length > 1 && (
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                onClick={() => removeReqItemRow(idx)}
                                                className="text-rose-600"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </Button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>

                        <DialogFooter className="pt-4 border-t">
                            <Button type="button" variant="outline" onClick={() => setIsAddPermintaanOpen(false)}>
                                Batal
                            </Button>
                            <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white">
                                Kirim Pengajuan
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal 4: Detail & Approval Permintaan */}
            <Dialog open={isDetailPermintaanOpen} onOpenChange={setIsDetailPermintaanOpen}>
                {selectedPermintaan && (
                    <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
                        <DialogHeader>
                            <DialogTitle>Detail Pengajuan Permintaan Barang</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4 pt-2">
                            <div className="grid grid-cols-2 gap-4 text-sm bg-slate-50 p-4 rounded-xl border border-slate-200">
                                <div>
                                    <p className="text-xs text-slate-400">NOMOR PENGAJUAN</p>
                                    <p className="font-mono font-bold text-slate-800">
                                        {selectedPermintaan.nomor_permintaan}
                                    </p>
                                    <p className="text-xs text-slate-400 mt-2">UNIT PEMINTA</p>
                                    <p className="font-semibold text-slate-800">
                                        {selectedPermintaan.unit_peminta}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-xs text-slate-400">PETUGAS / TANGGAL</p>
                                    <p className="font-semibold text-slate-800">
                                        {selectedPermintaan.peminta_nama}
                                    </p>
                                    <p className="text-xs text-slate-505 mt-1">
                                        {formatDate(selectedPermintaan.createdAt)}
                                    </p>
                                    <p className="text-xs text-slate-400 mt-2">STATUS</p>
                                    <div className="font-bold mt-1">
                                        {selectedPermintaan.status === "PENDING" && (
                                            <span className="text-amber-600 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full text-xs">
                                                Pending Approval
                                            </span>
                                        )}
                                        {selectedPermintaan.status === "DISETUJUI" && (
                                            <span className="text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full text-xs">
                                                Disetujui
                                            </span>
                                        )}
                                        {selectedPermintaan.status === "DITOLAK" && (
                                            <span className="text-rose-600 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full text-xs">
                                                Ditolak
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {selectedPermintaan.catatan && (
                                <div className="text-sm bg-slate-50/50 p-3 rounded-lg border">
                                    <p className="text-xs text-slate-400 font-bold">CATATAN PENGAJUAN</p>
                                    <p className="mt-1 font-serif italic text-slate-700">
                                        "{selectedPermintaan.catatan}"
                                    </p>
                                </div>
                            )}

                            <div className="space-y-2">
                                <Label className="font-bold text-slate-800">Daftar Item Permintaan</Label>
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Nama Barang</TableHead>
                                            <TableHead>Jumlah Diminta</TableHead>
                                            <TableHead>Stok Tersedia</TableHead>
                                            <TableHead>Jumlah Disetujui</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {selectedPermintaan.items.map((item) => (
                                            <TableRow key={item.id}>
                                                <TableCell>
                                                    <div className="font-semibold">{item.barang.nama_barang}</div>
                                                    <div className="text-[10px] text-slate-400 font-mono">
                                                        {item.barang.kode_barang}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="font-semibold text-slate-700">
                                                    {item.jumlah} {item.barang.satuan}
                                                </TableCell>
                                                <TableCell className="font-medium text-slate-500">
                                                    {item.barang.stok} {item.barang.satuan}
                                                </TableCell>
                                                <TableCell>
                                                    {selectedPermintaan.status === "PENDING" && isAdmin ? (
                                                        <Input
                                                            type="number"
                                                            min="0"
                                                            max={Math.min(item.jumlah, item.barang.stok)}
                                                            value={approvedQuantities[item.id] ?? item.jumlah}
                                                            onChange={(e) =>
                                                                setApprovedQuantities({
                                                                    ...approvedQuantities,
                                                                    [item.id]: Number(e.target.value)
                                                                })
                                                            }
                                                            className="w-24 border-amber-300 focus:border-amber-500 bg-amber-50/20"
                                                        />
                                                    ) : (
                                                        <span className="font-black text-slate-800">
                                                            {selectedPermintaan.status === "PENDING"
                                                                ? "-"
                                                                : `${item.jumlah_disetujui} ${item.barang.satuan}`}
                                                        </span>
                                                    )}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>

                            <DialogFooter className="pt-4 border-t">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setIsDetailPermintaanOpen(false)}
                                >
                                    Tutup
                                </Button>
                                {isAdmin && selectedPermintaan.status === "PENDING" && (
                                    <div className="flex gap-2">
                                        <Button
                                            type="button"
                                            variant="destructive"
                                            onClick={handleRejectPermintaan}
                                        >
                                            Tolak Pengajuan
                                        </Button>
                                        <Button
                                            type="button"
                                            onClick={handleApprovePermintaan}
                                            className="bg-emerald-600 hover:bg-emerald-700 text-white"
                                        >
                                            Setujui & Distribusikan
                                        </Button>
                                    </div>
                                )}
                            </DialogFooter>
                        </div>
                    </DialogContent>
                )}
            </Dialog>

            {/* Modal 5: Pengadaan PO Baru */}
            <Dialog open={isAddPengadaanOpen} onOpenChange={setIsAddPengadaanOpen}>
                <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Buat Form Pengadaan Baru (Purchase Order)</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={onSubmitPengadaan} className="space-y-4 pt-2">
                        <div className="space-y-1">
                            <Label htmlFor="po-supplier">Nama Pemasok / Supplier</Label>
                            <Input
                                id="po-supplier"
                                placeholder="Mis. CV. Stationary Jaya, PT. Textile Indo..."
                                value={poSupplier}
                                onChange={(e) => setPoSupplier(e.target.value)}
                                required
                            />
                        </div>

                        <div className="space-y-1">
                            <Label htmlFor="po-catatan">Catatan Pemesanan / PO</Label>
                            <Textarea
                                id="po-catatan"
                                placeholder="Pengadaan rutin triwulan barang penunjang..."
                                value={poCatatan}
                                onChange={(e) => setPoCatatan(e.target.value)}
                            />
                        </div>

                        <div className="space-y-2 border-t pt-3">
                            <div className="flex justify-between items-center">
                                <Label className="font-bold text-slate-800">Daftar Barang yang Dipesan</Label>
                                <Button type="button" variant="outline" size="sm" onClick={addPoItemRow}>
                                    <Plus className="w-3.5 h-3.5 mr-1" /> Tambah Baris
                                </Button>
                            </div>

                            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                                {poItems.map((item, idx) => (
                                    <div key={idx} className="flex gap-3 items-end">
                                        <div className="flex-1 space-y-1">
                                            <Label className="text-[10px] text-slate-400">Pilih Barang</Label>
                                            <Select
                                                value={item.id_barang}
                                                onValueChange={(val) => updatePoItem(idx, "id_barang", val)}
                                            >
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Pilih..." />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {initialBarang.map((b) => (
                                                        <SelectItem key={b.id} value={b.id}>
                                                            {b.nama_barang} (Satuan: {b.satuan})
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="w-24 space-y-1">
                                            <Label className="text-[10px] text-slate-400">Jumlah</Label>
                                            <Input
                                                type="number"
                                                min="1"
                                                value={item.jumlah}
                                                onChange={(e) => updatePoItem(idx, "jumlah", Number(e.target.value))}
                                                required
                                            />
                                        </div>
                                        <div className="w-36 space-y-1">
                                            <Label className="text-[10px] text-slate-400">Harga Satuan (Rp)</Label>
                                            <Input
                                                type="number"
                                                min="0"
                                                value={item.harga_satuan}
                                                onChange={(e) => updatePoItem(idx, "harga_satuan", Number(e.target.value))}
                                                required
                                            />
                                        </div>
                                        {poItems.length > 1 && (
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                onClick={() => removePoItemRow(idx)}
                                                className="text-rose-600"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </Button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>

                        <DialogFooter className="pt-4 border-t">
                            <Button type="button" variant="outline" onClick={() => setIsAddPengadaanOpen(false)}>
                                Batal
                            </Button>
                            <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white">
                                Simpan Draft PO
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal 6: Detail & Penerimaan Pengadaan */}
            <Dialog open={isDetailPengadaanOpen} onOpenChange={setIsDetailPengadaanOpen}>
                {selectedPengadaan && (
                    <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
                        <DialogHeader>
                            <DialogTitle>Detail Pengadaan Barang (Purchase Order)</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4 pt-2">
                            <div className="grid grid-cols-2 gap-4 text-sm bg-slate-50 p-4 rounded-xl border border-slate-200">
                                <div>
                                    <p className="text-xs text-slate-400">NOMOR PO</p>
                                    <p className="font-mono font-bold text-slate-800">
                                        {selectedPengadaan.nomor_pengadaan}
                                    </p>
                                    <p className="text-xs text-slate-400 mt-2">SUPPLIER</p>
                                    <p className="font-semibold text-slate-800">
                                        {selectedPengadaan.supplier}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-xs text-slate-400">TANGGAL PO</p>
                                    <p className="font-semibold text-slate-800">
                                        {formatDate(selectedPengadaan.tgl_pengadaan)}
                                    </p>
                                    <p className="text-xs text-slate-400 mt-2">STATUS</p>
                                    <div className="font-bold mt-1">
                                        {selectedPengadaan.status === "DRAFT" && (
                                            <span className="text-amber-600 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full text-xs">
                                                Dikirim / Menunggu Barang
                                            </span>
                                        )}
                                        {selectedPengadaan.status === "SELESAI" && (
                                            <span className="text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full text-xs">
                                                Tuntas Diterima
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {selectedPengadaan.catatan && (
                                <div className="text-sm bg-slate-50/50 p-3 rounded-lg border">
                                    <p className="text-xs text-slate-400 font-bold">CATATAN PO</p>
                                    <p className="mt-1 text-slate-700">
                                        {selectedPengadaan.catatan}
                                    </p>
                                </div>
                            )}

                            <div className="space-y-2">
                                <Label className="font-bold text-slate-800">Daftar Barang Pengadaan</Label>
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Nama Barang</TableHead>
                                            <TableHead>Kuantitas PO</TableHead>
                                            <TableHead>Harga Satuan</TableHead>
                                            <TableHead className="text-right">Subtotal</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {selectedPengadaan.items.map((item) => (
                                            <TableRow key={item.id}>
                                                <TableCell>
                                                    <div className="font-semibold">{item.barang.nama_barang}</div>
                                                    <div className="text-[10px] text-slate-400 font-mono">
                                                        {item.barang.kode_barang}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="font-bold text-slate-700">
                                                    {item.jumlah} {item.barang.satuan}
                                                </TableCell>
                                                <TableCell className="font-mono text-xs">
                                                    {formatRp(item.harga_satuan)}
                                                </TableCell>
                                                <TableCell className="text-right font-mono text-xs font-bold">
                                                    {formatRp(item.jumlah * item.harga_satuan)}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                        <TableRow className="bg-slate-50 font-bold">
                                            <TableCell colSpan={3} className="text-right text-slate-700">
                                                Total Nilai PO:
                                            </TableCell>
                                            <TableCell className="text-right font-mono text-base text-blue-700">
                                                {formatRp(
                                                    selectedPengadaan.items.reduce(
                                                        (acc, curr) => acc + curr.jumlah * curr.harga_satuan,
                                                        0
                                                    )
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    </TableBody>
                                </Table>
                            </div>

                            <DialogFooter className="pt-4 border-t">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setIsDetailPengadaanOpen(false)}
                                >
                                    Tutup
                                </Button>
                                {isAdmin && selectedPengadaan.status === "DRAFT" && (
                                    <Button
                                        type="button"
                                        onClick={handleCompletePengadaan}
                                        className="bg-emerald-600 hover:bg-emerald-700 text-white"
                                    >
                                        Konfirmasi Penerimaan Barang
                                    </Button>
                                )}
                            </DialogFooter>
                        </div>
                    </DialogContent>
                )}
            </Dialog>

            {/* Modal 7: Mulai Stok Opname */}
            <Dialog open={isAddOpnameOpen} onOpenChange={setIsAddOpnameOpen}>
                <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Form Rekonsiliasi Fisik - Stok Opname</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={onSubmitOpname} className="space-y-4 pt-2">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <Label htmlFor="op-petugas">Petugas Pelaksana Opname</Label>
                                <Input
                                    id="op-petugas"
                                    placeholder="Nama penanggung jawab opname..."
                                    value={opPetugas}
                                    onChange={(e) => setOpPetugas(e.target.value)}
                                    required
                                />
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="op-catatan">Catatan Rekonsiliasi</Label>
                                <Input
                                    id="op-catatan"
                                    placeholder="Opname akhir bulan Juni..."
                                    value={opCatatan}
                                    onChange={(e) => setOpCatatan(e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="space-y-2 border-t pt-3">
                            <Label className="font-bold text-slate-800">Tabel Pencocokan Stok Barang</Label>
                            <div className="border rounded-xl overflow-hidden">
                                <Table>
                                    <TableHeader>
                                        <TableRow className="bg-slate-50">
                                            <TableHead>Kode / Nama Barang</TableHead>
                                            <TableHead>Kategori</TableHead>
                                            <TableHead>Stok Sistem</TableHead>
                                            <TableHead>Stok Fisik Riil</TableHead>
                                            <TableHead>Selisih</TableHead>
                                            <TableHead>Keterangan Opname</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {initialBarang.map((b) => {
                                            const opItem = opItems.find((it) => it.id_barang === b.id)
                                            const stokFisik = opItem ? opItem.stok_fisik : b.stok
                                            const selisih = stokFisik - b.stok

                                            return (
                                                <TableRow key={b.id}>
                                                    <TableCell>
                                                        <div className="font-semibold">{b.nama_barang}</div>
                                                        <div className="text-[10px] text-slate-400 font-mono">
                                                            {b.kode_barang}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>{b.kategori}</TableCell>
                                                    <TableCell className="font-mono text-sm font-semibold text-slate-500">
                                                        {b.stok} {b.satuan}
                                                    </TableCell>
                                                    <TableCell>
                                                        <Input
                                                            type="number"
                                                            min="0"
                                                            value={stokFisik}
                                                            onChange={(e) =>
                                                                updateOpnameItemQty(b.id, Number(e.target.value))
                                                            }
                                                            className="w-24 font-bold border-blue-200"
                                                            required
                                                        />
                                                    </TableCell>
                                                    <TableCell className="font-mono text-xs font-bold">
                                                        {selisih === 0 && <span className="text-slate-400">0</span>}
                                                        {selisih > 0 && <span className="text-green-600">+{selisih}</span>}
                                                        {selisih < 0 && <span className="text-rose-600">{selisih}</span>}
                                                    </TableCell>
                                                    <TableCell>
                                                        <Input
                                                            placeholder="Kerusakan, kehilangan..."
                                                            value={opItem ? opItem.keterangan : ""}
                                                            onChange={(e) =>
                                                                updateOpnameItemNote(b.id, e.target.value)
                                                            }
                                                            className="border-slate-200 max-w-[200px]"
                                                        />
                                                    </TableCell>
                                                </TableRow>
                                            )
                                        })}
                                    </TableBody>
                                </Table>
                            </div>
                        </div>

                        <DialogFooter className="pt-4 border-t">
                            <Button type="button" variant="outline" onClick={() => setIsAddOpnameOpen(false)}>
                                Batal
                            </Button>
                            <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white">
                                Simpan & Rekonsiliasi
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal 8: Detail Opname */}
            <Dialog open={isDetailOpnameOpen} onOpenChange={setIsDetailOpnameOpen}>
                {selectedOpname && (
                    <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
                        <DialogHeader>
                            <DialogTitle>Detail Hasil Pelaksanaan Stok Opname</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4 pt-2">
                            <div className="grid grid-cols-2 gap-4 text-sm bg-slate-50 p-4 rounded-xl border border-slate-200">
                                <div>
                                    <p className="text-xs text-slate-400">NOMOR OPNAME</p>
                                    <p className="font-mono font-bold text-slate-800">
                                        {selectedOpname.nomor_opname}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-xs text-slate-400">PETUGAS / PELAKSANAAN</p>
                                    <p className="font-semibold text-slate-800">
                                        {selectedOpname.petugas_nama}
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        {formatDate(selectedOpname.createdAt)}
                                    </p>
                                </div>
                            </div>

                            {selectedOpname.catatan && (
                                <div className="text-sm bg-slate-50/50 p-3 rounded-lg border">
                                    <p className="text-xs text-slate-400 font-bold">CATATAN OPNAME</p>
                                    <p className="mt-1 text-slate-700">
                                        {selectedOpname.catatan}
                                    </p>
                                </div>
                            )}

                            <div className="space-y-2">
                                <Label className="font-bold text-slate-800">Rincian Perbedaan Stok</Label>
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Nama Barang</TableHead>
                                            <TableHead>Stok Sistem</TableHead>
                                            <TableHead>Stok Fisik</TableHead>
                                            <TableHead>Selisih</TableHead>
                                            <TableHead>Keterangan</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {selectedOpname.items.map((item) => (
                                            <TableRow key={item.id}>
                                                <TableCell>
                                                    <div className="font-semibold">{item.barang.nama_barang}</div>
                                                    <div className="text-[10px] text-slate-400 font-mono">
                                                        {item.barang.kode_barang}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="font-mono text-sm">
                                                    {item.stok_sistem} {item.barang.satuan}
                                                </TableCell>
                                                <TableCell className="font-mono text-sm font-bold text-slate-800">
                                                    {item.stok_fisik} {item.barang.satuan}
                                                </TableCell>
                                                <TableCell className="font-mono text-xs font-bold">
                                                    {item.selisih === 0 && <span className="text-slate-400">0</span>}
                                                    {item.selisih > 0 && (
                                                        <span className="text-green-600">+{item.selisih}</span>
                                                    )}
                                                    {item.selisih < 0 && (
                                                        <span className="text-rose-600">{item.selisih}</span>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-sm text-slate-500">
                                                    {item.keterangan || "-"}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>

                            <DialogFooter className="pt-4 border-t">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setIsDetailOpnameOpen(false)}
                                >
                                    Tutup
                                </Button>
                            </DialogFooter>
                        </div>
                    </DialogContent>
                )}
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
