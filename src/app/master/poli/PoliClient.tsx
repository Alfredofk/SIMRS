"use client"

import { useState } from "react"
import { createPoli, deletePoli, updatePoli, bulkCreatePoli } from "@/actions/poli"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Edit2, Trash2, FileUp, Download } from "lucide-react"
import * as XLSX from 'xlsx'
import { downloadExcelTemplate } from "@/lib/bulk-utils"

type Poli = {
    id: string
    nama_poli: string
    kode_poli: string
    deskripsi: string | null
}

export default function MasterPoliPage({ initialData }: { initialData: Poli[] }) {
    const [isOpen, setIsOpen] = useState(false)
    const [isEditOpen, setIsEditOpen] = useState(false)
    const [selectedPoli, setSelectedPoli] = useState<Poli | null>(null)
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

    async function onSubmit(formData: FormData) {
        setLoading(true)
        setErrorMsg("")
        const res = await createPoli(formData)
        setLoading(false)
        if (res.error) {
            setErrorMsg(res.error)
        } else {
            setIsOpen(false)
            showToast("success", "Poliklinik berhasil didaftarkan")
        }
    }

    async function onEditSubmit(formData: FormData) {
        if (!selectedPoli) return
        setLoading(true)
        setErrorMsg("")
        const res = await updatePoli(selectedPoli.id, formData)
        setLoading(false)
        if (res.error) {
            setErrorMsg(res.error)
        } else {
            setIsEditOpen(false)
            setSelectedPoli(null)
            showToast("success", "Data poliklinik berhasil diperbarui")
        }
    }

    const handleDelete = (id: string) => {
        setConfirmDeleteId(id)
    }

    const downloadTemplate = () => {
        downloadExcelTemplate(
            "Template_Poli.xlsx",
            "Template Poli",
            [
                { nama_poli: "Poli Umum", kode_poli: "UMU", deskripsi: "Pelayanan kesehatan dasar" },
                { nama_poli: "Poli Gigi", kode_poli: "GIGI", deskripsi: "Kesehatan gigi dan mulut" }
            ],
            [
                { nama_kolom: "nama_poli", tipe: "Huruf", wajib: "Ya", keterangan: "Nama poliklinik baru" },
                { nama_kolom: "kode_poli", tipe: "Huruf (3-5 karakter)", wajib: "Ya", keterangan: "Kode singkatan unik untuk poliklinik, wajib 3-5 huruf (contoh: UMU, GIG)" },
                { nama_kolom: "deskripsi", tipe: "Bebas", wajib: "Tidak", keterangan: "Keterangan singkat fungsi layanan poliklinik" }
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
                notes: "Pastikan kode poli unik (3-5 huruf). Data dengan kode poli yang sudah terdaftar akan dilewati.",
                onConfirm: async () => {
                    setConfirmImport(null)
                    setLoading(true)
                    const res = await bulkCreatePoli(parsedData)
                    setLoading(false)

                    if (res.error) {
                        showToast("error", res.error)
                    } else {
                        showToast("success", `Berhasil mengimport ${res.count} data poli`)
                    }
                }
            })
        }
        reader.readAsBinaryString(file)
        e.target.value = ""
    }


    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight text-slate-900">Master Data Poli</h2>
                    <p className="text-slate-500">Kelola daftar poliklinik rumah sakit</p>
                </div>

                <div className="flex gap-2">
                    <Button variant="outline" onClick={downloadTemplate}>
                        <Download className="w-4 h-4 mr-2" />
                        Template
                    </Button>
                    <div className="relative">
                        <Input 
                            type="file" 
                            accept=".xlsx, .xls" 
                            className="hidden" 
                            id="import-excel" 
                            onChange={handleImportExcel}
                            disabled={loading}
                        />
                        <Button variant="outline" asChild>
                            <label htmlFor="import-excel" className="cursor-pointer">
                                <FileUp className="w-4 h-4 mr-2" />
                                {loading ? "Mengimport..." : "Import Excel"}
                            </label>
                        </Button>
                    </div>
                    <Dialog open={isOpen} onOpenChange={setIsOpen}>
                        <DialogTrigger asChild>
                            <Button>
                                Tambah Poli
                            </Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>Tambah Poliklinik Baru</DialogTitle>
                            </DialogHeader>
                            <form action={onSubmit} className="space-y-4 pt-4">
                                {errorMsg && <p className="text-red-500 text-sm">{errorMsg}</p>}
                                <div className="space-y-2">
                                    <Label htmlFor="nama_poli">Nama Poli</Label>
                                    <Input id="nama_poli" name="nama_poli" placeholder="Mis. Poli Umum" required />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="kode_poli">Kode Poli</Label>
                                    <Input id="kode_poli" name="kode_poli" placeholder="Mis. UMU" required />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="deskripsi">Deskripsi</Label>
                                    <Input id="deskripsi" name="deskripsi" placeholder="Opsional" />
                                </div>
                                <Button type="submit" className="w-full" disabled={loading}>
                                    {loading ? "Menyimpan..." : "Simpan Poli"}
                                </Button>
                            </form>
                        </DialogContent>
                    </Dialog>
                </div>
            </div>

            <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Edit Poliklinik</DialogTitle>
                    </DialogHeader>
                    {selectedPoli && (
                        <form action={onEditSubmit} className="space-y-4 pt-4">
                            {errorMsg && <p className="text-red-500 text-sm">{errorMsg}</p>}
                            <div className="space-y-2">
                                <Label htmlFor="edit_nama_poli">Nama Poli</Label>
                                <Input id="edit_nama_poli" name="nama_poli" defaultValue={selectedPoli.nama_poli} required />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="edit_kode_poli">Kode Poli</Label>
                                <Input id="edit_kode_poli" name="kode_poli" defaultValue={selectedPoli.kode_poli} required />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="edit_deskripsi">Deskripsi</Label>
                                <Input id="edit_deskripsi" name="deskripsi" defaultValue={selectedPoli.deskripsi || ""} placeholder="Opsional" />
                            </div>
                            <Button type="submit" className="w-full" disabled={loading}>
                                {loading ? "Memperbarui..." : "Update Poli"}
                            </Button>
                        </form>
                    )}
                </DialogContent>
            </Dialog>

            <Card>
                <CardHeader>
                    <CardTitle>Daftar Poli</CardTitle>
                    <CardDescription>Semua poli yang terdaftar di dalam sistem.</CardDescription>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>No</TableHead>
                                <TableHead>Kode</TableHead>
                                <TableHead>Nama Poli</TableHead>
                                <TableHead>Deskripsi</TableHead>
                                <TableHead className="text-right">Aksi</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {initialData.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={5} className="text-center text-slate-500 py-6">Belum ada data</TableCell>
                                </TableRow>
                            ) : (
                                        initialData.map((poli, idx) => (
                                            <TableRow key={poli.id}>
                                                <TableCell>{idx + 1}</TableCell>
                                                <TableCell className="font-medium text-slate-900">{poli.kode_poli}</TableCell>
                                                <TableCell>{poli.nama_poli}</TableCell>
                                                <TableCell>{poli.deskripsi || "-"}</TableCell>
                                                <TableCell className="text-right space-x-2">
                                                    <Button 
                                                        variant="outline" 
                                                        size="sm" 
                                                        onClick={() => {
                                                            setSelectedPoli(poli)
                                                            setIsEditOpen(true)
                                                        }}
                                                    >
                                                        <Edit2 className="w-3 h-3" />
                                                    </Button>
                                                    <Button variant="destructive" size="sm" onClick={() => handleDelete(poli.id)}>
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
                            Apakah Anda yakin ingin menghapus data poli ini? Tindakan ini tidak dapat dibatalkan.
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
                                    await deletePoli(id)
                                    setLoading(false)
                                    showToast("success", "Data poli berhasil dihapus")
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
