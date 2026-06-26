"use client"

import { useState } from "react"
import { createDokter, deleteDokter, updateDokter, bulkCreateDokter } from "@/actions/dokter"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Edit2, Trash2, FileUp, Download } from "lucide-react"
import * as XLSX from 'xlsx'
import { downloadExcelTemplate } from "@/lib/bulk-utils"

type DokterRelasi = {
    id: string
    nama: string
    sip: string
    spesialisasi: string
    jadwal: string | null
    id_poli: string
    poli: {
        nama_poli: string
    }
}

type Poli = {
    id: string
    nama_poli: string
}

export default function MasterDokterPage({ initialData, listPoli }: { initialData: DokterRelasi[], listPoli: Poli[] }) {
    const [isOpen, setIsOpen] = useState(false)
    const [isEditOpen, setIsEditOpen] = useState(false)
    const [selectedDokter, setSelectedDokter] = useState<DokterRelasi | null>(null)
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
        const res = await createDokter(formData)
        setLoading(false)
        if (res.error) {
            setErrorMsg(res.error)
        } else {
            setIsOpen(false)
            showToast("success", "Dokter berhasil didaftarkan")
        }
    }

    async function onEditSubmit(formData: FormData) {
        if (!selectedDokter) return
        setLoading(true)
        setErrorMsg("")
        const res = await updateDokter(selectedDokter.id, formData)
        setLoading(false)
        if (res.error) {
            setErrorMsg(res.error)
        } else {
            setIsEditOpen(false)
            setSelectedDokter(null)
            showToast("success", "Data dokter berhasil diperbarui")
        }
    }

    const handleDelete = (id: string) => {
        setConfirmDeleteId(id)
    }

    const downloadTemplate = () => {
        const referencePoli = listPoli.map(p => ({
            "ID Poli (Salin Nilai Ini)": p.id,
            "Nama Poli": p.nama_poli
        }))

        downloadExcelTemplate(
            "Template_Dokter.xlsx",
            "Template Dokter",
            [
                { 
                    nama: "Dr. Handoko, Sp.PD", 
                    sip: "123/SIP/2024", 
                    spesialisasi: "Penyakit Dalam", 
                    id_poli: listPoli[0]?.id || "SALIN_ID_POLI_DARI_TAB_DAFTAR_POLI", 
                    jadwal: "Senin-Rabu (09:00 - 12:00)" 
                }
            ],
            [
                { nama_kolom: "nama", tipe: "Huruf", wajib: "Ya", keterangan: "Nama lengkap dokter beserta gelar akademik/spesialis" },
                { nama_kolom: "sip", tipe: "Bebas", wajib: "Ya", keterangan: "Nomor Surat Izin Praktik (SIP) dokter, harus unik/tidak boleh ganda" },
                { nama_kolom: "spesialisasi", tipe: "Huruf", wajib: "Ya", keterangan: "Spesialisasi keahlian medis dokter" },
                { nama_kolom: "id_poli", tipe: "UUID (String)", wajib: "Ya", keterangan: "ID Poliklinik tempat praktik. Silakan salin nilai UUID dari tab DAFTAR_POLI" },
                { nama_kolom: "jadwal", tipe: "Bebas", wajib: "Tidak", keterangan: "Keterangan hari dan jam operasional praktik dokter" }
            ],
            {
                name: "DAFTAR_POLI",
                headers: ["ID Poli (Salin Nilai Ini)", "Nama Poli"],
                rows: referencePoli
            }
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
                notes: "Pastikan ID Poli disalin dengan benar dari tab DAFTAR_POLI pada template excel. Baris data dengan SIP ganda akan dilewati.",
                onConfirm: async () => {
                    setConfirmImport(null)
                    setLoading(true)
                    const res = await bulkCreateDokter(parsedData)
                    setLoading(false)

                    if (res.error) {
                        showToast("error", res.error)
                    } else {
                        showToast("success", `Berhasil mengimport ${res.count} data dokter`)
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
                    <h2 className="text-2xl font-bold tracking-tight text-slate-900">Master Data Dokter</h2>
                    <p className="text-slate-500">Kelola daftar praktisi dokter di rumah sakit</p>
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
                            id="import-excel-dokter" 
                            onChange={handleImportExcel}
                            disabled={loading}
                        />
                        <Button variant="outline" asChild>
                            <label htmlFor="import-excel-dokter" className="cursor-pointer">
                                <FileUp className="w-4 h-4 mr-2" />
                                {loading ? "Mengimport..." : "Import Excel"}
                            </label>
                        </Button>
                    </div>

                    <Dialog open={isOpen} onOpenChange={setIsOpen}>
                        <DialogTrigger asChild>
                            <Button>Tambah Dokter</Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>Tambah Dokter Baru</DialogTitle>
                            </DialogHeader>
                            <form action={onSubmit} className="space-y-4 pt-4">
                                {errorMsg && <p className="text-red-500 text-sm">{errorMsg}</p>}
                                <div className="space-y-2">
                                    <Label htmlFor="nama">Nama Lengkap & Gelar</Label>
                                    <Input id="nama" name="nama" placeholder="Mis. Dr. Handoko, Sp.PD" required />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="sip">Nomor SIP</Label>
                                    <Input id="sip" name="sip" placeholder="Mis. 123/SIP/2024" required />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="spesialisasi">Spesialisasi</Label>
                                    <Input id="spesialisasi" name="spesialisasi" placeholder="Mis. Penyakit Dalam" required />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="id_poli">Pilih Poliklinik</Label>
                                    <Select name="id_poli" required>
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
                                    <Label htmlFor="jadwal">Jadwal Praktik (Mis. Senin-Rabu 09:00-12:00)</Label>
                                    <Input id="jadwal" name="jadwal" placeholder="Mis. Senin-Rabu (09:00 - 12:00)" />
                                </div>
                                <Button type="submit" className="w-full" disabled={loading}>
                                    {loading ? "Menyimpan..." : "Simpan Dokter"}
                                </Button>
                            </form>
                        </DialogContent>
                    </Dialog>
                </div>
            </div>

            <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Edit Data Dokter</DialogTitle>
                    </DialogHeader>
                    {selectedDokter && (
                        <form action={onEditSubmit} className="space-y-4 pt-4">
                            {errorMsg && <p className="text-red-500 text-sm">{errorMsg}</p>}
                            <div className="space-y-2">
                                <Label htmlFor="edit_nama">Nama Lengkap & Gelar</Label>
                                <Input id="edit_nama" name="nama" defaultValue={selectedDokter.nama} required />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="edit_sip">Nomor SIP</Label>
                                <Input id="edit_sip" name="sip" defaultValue={selectedDokter.sip} required />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="edit_spesialisasi">Spesialisasi</Label>
                                <Input id="edit_spesialisasi" name="spesialisasi" defaultValue={selectedDokter.spesialisasi} required />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="edit_id_poli">Pilih Poliklinik</Label>
                                <Select name="id_poli" defaultValue={selectedDokter.id_poli} required>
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
                                <Label htmlFor="edit_jadwal">Jadwal Praktik</Label>
                                <Input id="edit_jadwal" name="jadwal" defaultValue={selectedDokter.jadwal || ""} />
                            </div>
                            <Button type="submit" className="w-full" disabled={loading}>
                                {loading ? "Memperbarui..." : "Update Dokter"}
                            </Button>
                        </form>
                    )}
                </DialogContent>
            </Dialog>

            <Card>
                <CardHeader>
                    <CardTitle>Daftar Dokter</CardTitle>
                    <CardDescription>Semua dokter yang terdaftar di dalam sistem.</CardDescription>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>No</TableHead>
                                <TableHead>Dokter</TableHead>
                                <TableHead>SIP</TableHead>
                                <TableHead>Spesialisasi</TableHead>
                                <TableHead>Poli Bertugas</TableHead>
                                <TableHead>Jadwal</TableHead>
                                <TableHead className="text-right">Aksi</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {initialData.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={6} className="text-center text-slate-500 py-6">Belum ada data dokter</TableCell>
                                </TableRow>
                            ) : (
                                        initialData.map((dokter, idx) => (
                                            <TableRow key={dokter.id}>
                                                <TableCell>{idx + 1}</TableCell>
                                                <TableCell className="font-medium text-slate-900">{dokter.nama}</TableCell>
                                                <TableCell className="text-xs font-mono">{dokter.sip}</TableCell>
                                                <TableCell>{dokter.spesialisasi}</TableCell>
                                                <TableCell>
                                                    <span className="inline-flex items-center rounded-md bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700 ring-1 ring-inset ring-blue-700/10">
                                                        {dokter.poli.nama_poli}
                                                    </span>
                                                </TableCell>
                                                <TableCell className="max-w-[150px] truncate" title={dokter.jadwal || "-"}>
                                                    {dokter.jadwal || "-"}
                                                </TableCell>
                                                <TableCell className="text-right space-x-2">
                                                    <Button 
                                                        variant="outline" 
                                                        size="sm" 
                                                        onClick={() => {
                                                            setSelectedDokter(dokter)
                                                            setIsEditOpen(true)
                                                        }}
                                                    >
                                                        <Edit2 className="w-3 h-3" />
                                                    </Button>
                                                    <Button variant="destructive" size="sm" onClick={() => handleDelete(dokter.id)}>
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
                            Apakah Anda yakin ingin menghapus data dokter ini? Tindakan ini tidak dapat dibatalkan.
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
                                    await deleteDokter(id)
                                    setLoading(false)
                                    showToast("success", "Data dokter berhasil dihapus")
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
