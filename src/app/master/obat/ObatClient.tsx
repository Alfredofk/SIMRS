"use client"

import { useState } from "react"
import { createObat, deleteObat, updateObat, bulkCreateObat } from "@/actions/obat"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Edit2, Trash2, FileUp, Download, Search, Filter, X } from "lucide-react"
import * as XLSX from 'xlsx'
import { downloadExcelTemplate } from "@/lib/bulk-utils"

type Obat = {
    id: string
    kode_obat: string
    nama_obat: string
    harga: number
    stok: number
    stok_minimal: number
    no_batch?: string | null
    tgl_kadaluarsa?: string | Date | null
}

export default function MasterObatPage({ initialData }: { initialData: Obat[] }) {
    const [isOpen, setIsOpen] = useState(false)
    const [isEditOpen, setIsEditOpen] = useState(false)
    const [selectedObat, setSelectedObat] = useState<Obat | null>(null)
    const [loading, setLoading] = useState(false)
    const [errorMsg, setErrorMsg] = useState("")

    // Custom alerts & toasts
    const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null)
    const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
    const [confirmImport, setConfirmImport] = useState<{
        count: number
        fileName: string
        notes?: string
        onConfirm: () => void
    } | null>(null)

    const showToast = (type: "success" | "error", message: string) => {
        setToast({ type, message })
        setTimeout(() => setToast(null), 5000)
    }

    // Filter states
    const [searchQuery, setSearchQuery] = useState("")
    const [stockFilter, setStockFilter] = useState("ALL")

    const filteredObats = initialData.filter((obat) => {
        const matchesSearch = 
            obat.nama_obat.toLowerCase().includes(searchQuery.toLowerCase()) ||
            obat.kode_obat.toLowerCase().includes(searchQuery.toLowerCase())
        
        const isLow = obat.stok <= obat.stok_minimal
        const matchesStock = 
            stockFilter === "ALL" ||
            (stockFilter === "LOW" && isLow) ||
            (stockFilter === "NORMAL" && !isLow)

        return matchesSearch && matchesStock
    })

    const resetFilters = () => {
        setSearchQuery("")
        setStockFilter("ALL")
    }

    async function onSubmit(formData: FormData) {
        setLoading(true)
        setErrorMsg("")
        const res = await createObat(formData)
        setLoading(false)
        if (res.error) {
            setErrorMsg(res.error)
        } else {
            setIsOpen(false)
            showToast("success", "Obat berhasil didaftarkan")
        }
    }

    async function onEditSubmit(formData: FormData) {
        if (!selectedObat) return
        setLoading(true)
        setErrorMsg("")
        const res = await updateObat(selectedObat.id, formData)
        setLoading(false)
        if (res.error) {
            setErrorMsg(res.error)
        } else {
            setIsEditOpen(false)
            setSelectedObat(null)
            showToast("success", "Data obat berhasil diperbarui")
        }
    }

    const handleDelete = (id: string) => {
        setConfirmDeleteId(id)
    }

    const downloadTemplate = () => {
        downloadExcelTemplate(
            "Template_Obat.xlsx",
            "Template Obat",
            [
                { kode_obat: "OBT-001", nama_obat: "Paracetamol 500mg", harga: 5000, stok: 100, stok_minimal: 10 }
            ],
            [
                { nama_kolom: "kode_obat", tipe: "Bebas", wajib: "Ya", keterangan: "Kode obat unik untuk diinput cepat (contoh: OBT-001)" },
                { nama_kolom: "nama_obat", tipe: "Huruf & Angka", wajib: "Ya", keterangan: "Nama obat lengkap beserta ukurannya" },
                { nama_kolom: "harga", tipe: "Angka", wajib: "Ya", keterangan: "Harga jual obat per satuan dalam rupiah" },
                { nama_kolom: "stok", tipe: "Angka", wajib: "Ya", keterangan: "Stok awal barang fisik yang tersedia" },
                { nama_kolom: "stok_minimal", tipe: "Angka", wajib: "Ya", keterangan: "Batas stok minimal untuk peringatan darurat stok" }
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
                notes: "Pastikan kode obat unik dan belum terdaftar. Data yang memiliki kode obat ganda akan dilewati.",
                onConfirm: async () => {
                    setConfirmImport(null)
                    setLoading(true)
                    const res = await bulkCreateObat(parsedData)
                    setLoading(false)

                    if (res.error) {
                        showToast("error", res.error)
                    } else {
                        showToast("success", `Berhasil mengimport ${res.count} data obat`)
                    }
                }
            })
        }
        reader.readAsBinaryString(file)
        e.target.value = ""
    }


    // Format mata uang Rupiah
    const formatRp = (angka: number) => {
        return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR' }).format(angka)
    }

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight text-slate-900">Master Data Obat</h2>
                    <p className="text-slate-500">Kelola daftar obat, harga, dan stok di Farmasi</p>
                </div>

                <div className="flex gap-2">
                    <Button variant="outline" onClick={downloadTemplate}>
                        <Download className="w-4 h-4 mr-2" />
                        Template
                    </Button>
                    <div className="relative">
                        <input 
                            type="file" 
                            accept=".xlsx, .xls" 
                            className="hidden" 
                            id="import-excel-obat" 
                            onChange={handleImportExcel}
                            disabled={loading}
                        />
                        <Button variant="outline" asChild>
                            <label htmlFor="import-excel-obat" className="cursor-pointer">
                                <FileUp className="w-4 h-4 mr-2" />
                                {loading ? "Mengimport..." : "Import Excel"}
                            </label>
                        </Button>
                    </div>

                    <Dialog open={isOpen} onOpenChange={setIsOpen}>
                        <DialogTrigger asChild>
                            <Button>Tambah Obat</Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>Tambah Data Obat Baru</DialogTitle>
                            </DialogHeader>
                            <form action={onSubmit} className="space-y-4 pt-4">
                                {errorMsg && <p className="text-red-500 text-sm">{errorMsg}</p>}
                                <div className="space-y-2">
                                    <Label htmlFor="kode_obat">Kode Obat</Label>
                                    <Input id="kode_obat" name="kode_obat" placeholder="Mis. OBT-001" required />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="nama_obat">Nama Obat</Label>
                                    <Input id="nama_obat" name="nama_obat" placeholder="Mis. Paracetamol 500mg" required />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label htmlFor="harga">Harga (Rp)</Label>
                                        <Input id="harga" name="harga" type="number" placeholder="Mis. 5000" required />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="stok">Stok Awal</Label>
                                        <Input id="stok" name="stok" type="number" placeholder="Mis. 100" required />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="stok_minimal">Stok Minimal (Warning)</Label>
                                    <Input id="stok_minimal" name="stok_minimal" type="number" placeholder="Mis. 10" defaultValue={10} />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label htmlFor="no_batch">No. Batch</Label>
                                        <Input id="no_batch" name="no_batch" placeholder="Mis. BCH-PCT-01" />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="tgl_kadaluarsa">Tanggal Kadaluarsa</Label>
                                        <Input id="tgl_kadaluarsa" name="tgl_kadaluarsa" type="date" />
                                    </div>
                                </div>
                                <Button type="submit" className="w-full" disabled={loading}>
                                    {loading ? "Menyimpan..." : "Simpan Data Obat"}
                                </Button>
                            </form>
                        </DialogContent>
                    </Dialog>
                </div>
            </div>

            <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Edit Data Obat</DialogTitle>
                    </DialogHeader>
                    {selectedObat && (
                        <form action={onEditSubmit} className="space-y-4 pt-4">
                            {errorMsg && <p className="text-red-500 text-sm">{errorMsg}</p>}
                            <div className="space-y-2">
                                <Label htmlFor="edit_kode_obat">Kode Obat</Label>
                                <Input id="edit_kode_obat" name="kode_obat" defaultValue={selectedObat.kode_obat} required />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="edit_nama_obat">Nama Obat</Label>
                                <Input id="edit_nama_obat" name="nama_obat" defaultValue={selectedObat.nama_obat} required />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="edit_harga">Harga (Rp)</Label>
                                    <Input id="edit_harga" name="harga" type="number" defaultValue={selectedObat.harga} required />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="edit_stok">Stok Current</Label>
                                    <Input id="edit_stok" name="stok" type="number" defaultValue={selectedObat.stok} required />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="edit_stok_minimal">Stok Minimal</Label>
                                <Input id="edit_stok_minimal" name="stok_minimal" type="number" defaultValue={selectedObat.stok_minimal} />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="edit_no_batch">No. Batch</Label>
                                    <Input id="edit_no_batch" name="no_batch" defaultValue={selectedObat.no_batch || ""} placeholder="Mis. BCH-PCT-01" />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="edit_tgl_kadaluarsa">Tanggal Kadaluarsa</Label>
                                    <Input 
                                        id="edit_tgl_kadaluarsa" 
                                        name="tgl_kadaluarsa" 
                                        type="date" 
                                        defaultValue={selectedObat.tgl_kadaluarsa ? new Date(selectedObat.tgl_kadaluarsa).toISOString().split('T')[0] : ""} 
                                    />
                                </div>
                            </div>
                            <Button type="submit" className="w-full" disabled={loading}>
                                {loading ? "Memperbarui..." : "Update Obat"}
                            </Button>
                        </form>
                    )}
                </DialogContent>
            </Dialog>

            <div className="flex flex-col md:flex-row gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <Input 
                        placeholder="Cari Nama Obat atau Kode..." 
                        className="pl-10"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>
                <div className="flex gap-2">
                    <Select value={stockFilter} onValueChange={setStockFilter}>
                        <SelectTrigger className="w-[180px]">
                            <SelectValue placeholder="Status Stok" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="ALL">Semua Obat</SelectItem>
                            <SelectItem value="LOW">Stok Menipis (≤ minimal)</SelectItem>
                            <SelectItem value="NORMAL">Stok Aman (＞ minimal)</SelectItem>
                        </SelectContent>
                    </Select>
                    {(searchQuery || stockFilter !== "ALL") && (
                        <Button variant="ghost" onClick={resetFilters} className="text-slate-500">
                            <X className="w-4 h-4 mr-2" />
                            Reset
                        </Button>
                    )}
                </div>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Daftar Obat</CardTitle>
                    <CardDescription>Semua obat yang tersedia di instalasi Farmasi.</CardDescription>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Kode</TableHead>
                                <TableHead>Nama Obat</TableHead>
                                <TableHead>No. Batch</TableHead>
                                <TableHead>Kadaluarsa</TableHead>
                                <TableHead>Harga</TableHead>
                                <TableHead>Stok</TableHead>
                                <TableHead className="text-right">Aksi</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredObats.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={5} className="text-center text-slate-500 py-6">Tidak ada data obat yang sesuai</TableCell>
                                </TableRow>
                            ) : (
                                filteredObats.map((obat) => (
                                    <TableRow key={obat.id}>
                                        <TableCell className="font-medium text-slate-900">{obat.kode_obat}</TableCell>
                                        <TableCell>{obat.nama_obat}</TableCell>
                                        <TableCell className="font-mono text-xs">{obat.no_batch || "-"}</TableCell>
                                        <TableCell className="text-xs">
                                            {obat.tgl_kadaluarsa ? (
                                                <span className={new Date(obat.tgl_kadaluarsa) < new Date() ? "text-red-500 font-semibold" : "text-slate-600"}>
                                                    {new Date(obat.tgl_kadaluarsa).toLocaleDateString('id-ID', { year: 'numeric', month: 'short', day: 'numeric' })}
                                                </span>
                                            ) : "-"}
                                        </TableCell>
                                        <TableCell>{formatRp(obat.harga)}</TableCell>
                                        <TableCell>
                                            <span className={`font-semibold ${obat.stok <= obat.stok_minimal ? 'text-red-500' : 'text-slate-700'}`}>
                                                {obat.stok}
                                            </span>
                                            <span className="text-xs text-slate-400 ml-1">(min: {obat.stok_minimal})</span>
                                        </TableCell>
                                        <TableCell className="text-right space-x-2">
                                            <Button 
                                                variant="outline" 
                                                size="sm" 
                                                onClick={() => {
                                                    setSelectedObat(obat)
                                                    setIsEditOpen(true)
                                                }}
                                            >
                                                <Edit2 className="w-3 h-3" />
                                            </Button>
                                            <Button variant="destructive" size="sm" onClick={() => handleDelete(obat.id)}>
                                                <Trash2 className="w-3 h-3" />
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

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

            {/* Custom Delete Confirmation Modal */}
            {confirmDeleteId && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl border border-slate-100 max-w-sm w-full shadow-2xl p-6 animate-in scale-in">
                        <h3 className="text-lg font-bold text-slate-800">Konfirmasi Hapus</h3>
                        <p className="text-slate-600 text-sm mt-2">
                            Apakah Anda yakin ingin menghapus data obat ini? Tindakan ini tidak dapat dibatalkan.
                        </p>
                        <div className="flex gap-3 mt-6 justify-end">
                            <Button variant="outline" onClick={() => setConfirmDeleteId(null)}>
                                Batal
                            </Button>
                            <Button 
                                onClick={async () => {
                                    const id = confirmDeleteId
                                    setConfirmDeleteId(null)
                                    setLoading(true)
                                    await deleteObat(id)
                                    setLoading(false)
                                    showToast("success", "Data obat berhasil dihapus")
                                }} 
                                className="bg-rose-600 hover:bg-rose-700 text-white"
                            >
                                Hapus
                            </Button>
                        </div>
                    </div>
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
