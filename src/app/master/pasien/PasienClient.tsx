"use client"

import { useState } from "react"
import { createPasien, deletePasien, updatePasien, bulkCreatePasien } from "@/actions/pasien"
import { checkPesertaBPJS } from "@/actions/bpjs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Edit2, Trash2, FileUp, Download, ShieldCheck, ShieldAlert } from "lucide-react"
import * as XLSX from 'xlsx'
import { downloadExcelTemplate } from "@/lib/bulk-utils"

type Pasien = {
    id: string
    no_rekam_medis: string
    nik: string
    nama: string
    tgl_lahir: Date
    alamat: string | null
    no_telp: string | null
    no_kartu_bpjs: string | null
    status_bpjs: string | null
}

export default function MasterPasienPage({ initialData }: { initialData: Pasien[] }) {
    const [isOpen, setIsOpen] = useState(false)
    const [isEditOpen, setIsEditOpen] = useState(false)
    const [selectedPasien, setSelectedPasien] = useState<Pasien | null>(null)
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

    // Form inputs state for auto-filling and controlled verification
    const [nikInput, setNikInput] = useState("")
    const [noKartuInput, setNoKartuInput] = useState("")
    const [formNama, setFormNama] = useState("")
    const [formTglLahir, setFormTglLahir] = useState("")
    const [formAlamat, setFormAlamat] = useState("")
    const [formNoTelp, setFormNoTelp] = useState("")

    // BPJS Verification states
    const [checkingBPJS, setCheckingBPJS] = useState(false)
    const [bpjsStatus, setBpjsStatus] = useState<{ success: boolean; message: string } | null>(null)

    async function handleVerifyBPJS(jenis: "nik" | "kartu") {
        const queryVal = jenis === "nik" ? nikInput : noKartuInput
        if (!queryVal) {
            showToast("error", `Silakan masukkan ${jenis === "nik" ? "NIK" : "Nomor Kartu BPJS"} untuk melakukan verifikasi.`)
            return
        }

        setCheckingBPJS(true)
        setBpjsStatus(null)
        const res = await checkPesertaBPJS(queryVal, jenis)
        setCheckingBPJS(false)

        if (res.error) {
            setBpjsStatus({ success: false, message: res.error })
        } else if (res.data && res.data.peserta) {
            const p = res.data.peserta
            setFormNama(p.nama)
            setFormTglLahir(p.tglLahir)
            setNikInput(p.nik)
            setNoKartuInput(p.noKartu)
            setBpjsStatus({ 
                success: true, 
                message: `Kartu Aktif! Nama: ${p.nama} (${p.jenisPeserta.keterangan})` 
            })
        }
    }

    const handleOpenChange = (open: boolean) => {
        setIsOpen(open)
        if (open) {
            setNikInput("")
            setNoKartuInput("")
            setFormNama("")
            setFormTglLahir("")
            setFormAlamat("")
            setFormNoTelp("")
            setBpjsStatus(null)
            setErrorMsg("")
        }
    }

    async function onSubmit(formData: FormData) {
        setLoading(true)
        setErrorMsg("")
        
        formData.set("nik", nikInput)
        formData.set("nama", formNama)
        formData.set("tgl_lahir", formTglLahir)
        formData.set("alamat", formAlamat)
        formData.set("no_telp", formNoTelp)
        if (noKartuInput) {
            formData.set("no_kartu_bpjs", noKartuInput)
        }
        if (bpjsStatus && bpjsStatus.success) {
            formData.set("status_bpjs", "AKTIF")
        }

        const res = await createPasien(formData)
        setLoading(false)
        if (res.error) {
            setErrorMsg(res.error)
        } else {
            setIsOpen(false)
            showToast("success", "Pasien berhasil didaftarkan")
        }
    }

    async function onEditSubmit(formData: FormData) {
        if (!selectedPasien) return
        setLoading(true)
        setErrorMsg("")
        const res = await updatePasien(selectedPasien.id, formData)
        setLoading(false)
        if (res.error) {
            setErrorMsg(res.error)
        } else {
            setIsEditOpen(false)
            setSelectedPasien(null)
            showToast("success", "Data pasien berhasil diperbarui")
        }
    }

    const handleDelete = (id: string) => {
        setConfirmDeleteId(id)
    }

    const downloadTemplate = () => {
        downloadExcelTemplate(
            "Template_Pasien.xlsx",
            "Template Pasien",
            [
                { 
                    nik: "3171012345678901", 
                    nama: "Budi Santoso", 
                    tgl_lahir: "1990-01-01", 
                    alamat: "Jl. Sudirman No. 1", 
                    no_telp: "08123456789", 
                    no_kartu_bpjs: "0001648293021",
                    afiliasi: "UMUM"
                }
            ],
            [
                { nama_kolom: "nik", tipe: "Angka (16 digit)", wajib: "Ya", keterangan: "Nomor Induk Kependudukan (Wajib 16 digit angka, tidak boleh ada huruf, harus unik)" },
                { nama_kolom: "nama", tipe: "Huruf", wajib: "Ya", keterangan: "Nama lengkap pasien tanpa singkatan berlebihan" },
                { nama_kolom: "tgl_lahir", tipe: "Tanggal (YYYY-MM-DD)", wajib: "Ya", keterangan: "Tanggal lahir dengan format YYYY-MM-DD (contoh: 1995-12-31)" },
                { nama_kolom: "alamat", tipe: "Bebas", wajib: "Tidak", keterangan: "Alamat tempat tinggal saat ini" },
                { nama_kolom: "no_telp", tipe: "Angka", wajib: "Tidak", keterangan: "Nomor HP/Telepon aktif" },
                { nama_kolom: "no_kartu_bpjs", tipe: "Angka (13 digit)", wajib: "Tidak", keterangan: "Nomor kepesertaan BPJS Kesehatan (Wajib 13 digit)" },
                { nama_kolom: "afiliasi", tipe: "Pilihan", wajib: "Tidak", keterangan: "Kategori pasien: UMUM, TNI_AD, TNI_AL, TNI_AU, POLRI, PNS_MILITER" }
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
                notes: "Pastikan format NIK tepat 16 digit dan BPJS 13 digit. Data yang sama (NIK ganda) akan dilewati secara otomatis.",
                onConfirm: async () => {
                    setConfirmImport(null)
                    setLoading(true)
                    const res = await bulkCreatePasien(parsedData)
                    setLoading(false)

                    if (res.error) {
                        showToast("error", res.error)
                    } else {
                        showToast("success", `Berhasil mengimport ${res.count} data pasien`)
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
                    <h2 className="text-2xl font-bold tracking-tight text-slate-900">Master Data Pasien</h2>
                    <p className="text-slate-500">Kelola dan daftarkan rekam medis pasien</p>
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
                            id="import-excel-pasien" 
                            onChange={handleImportExcel}
                            disabled={loading}
                        />
                        <Button variant="outline" asChild>
                            <label htmlFor="import-excel-pasien" className="cursor-pointer">
                                <FileUp className="w-4 h-4 mr-2" />
                                {loading ? "Mengimport..." : "Import Excel"}
                            </label>
                        </Button>
                    </div>

                    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
                        <DialogTrigger asChild>
                            <Button>Pasien Baru</Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-md">
                            <DialogHeader>
                                <DialogTitle>Registrasi Pasien Baru</DialogTitle>
                            </DialogHeader>
                            <form action={onSubmit} className="space-y-4 pt-4">
                                {errorMsg && <p className="text-red-500 text-sm">{errorMsg}</p>}

                                <div className="space-y-2">
                                    <Label htmlFor="nik">NIK (Nomor Induk Kependudukan)</Label>
                                    <div className="flex gap-2">
                                        <Input 
                                            id="nik" 
                                            name="nik" 
                                            placeholder="Mis. 317XXXXXXXXXXXXX" 
                                            value={nikInput}
                                            onChange={(e) => setNikInput(e.target.value)}
                                            required 
                                        />
                                        <Button 
                                            type="button" 
                                            variant="secondary" 
                                            onClick={() => handleVerifyBPJS("nik")}
                                            disabled={checkingBPJS}
                                        >
                                            {checkingBPJS ? "Mengecek..." : "Cek NIK"}
                                        </Button>
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="no_kartu_bpjs">No. Kartu BPJS (Opsional)</Label>
                                    <div className="flex gap-2">
                                        <Input 
                                            id="no_kartu_bpjs" 
                                            name="no_kartu_bpjs" 
                                            placeholder="Mis. 0001XXXXXXXXX" 
                                            value={noKartuInput}
                                            onChange={(e) => setNoKartuInput(e.target.value)}
                                        />
                                        <Button 
                                            type="button" 
                                            variant="secondary" 
                                            onClick={() => handleVerifyBPJS("kartu")}
                                            disabled={checkingBPJS}
                                        >
                                            {checkingBPJS ? "Mengecek..." : "Cek Kartu"}
                                        </Button>
                                    </div>
                                </div>

                                {bpjsStatus && (
                                    <div className={`p-3 rounded-lg flex items-start gap-2 text-sm ${
                                        bpjsStatus.success 
                                            ? "bg-green-50 text-green-800 border border-green-150" 
                                            : "bg-red-50 text-red-800 border border-red-150"
                                    }`}>
                                        {bpjsStatus.success ? (
                                            <ShieldCheck className="w-4 h-4 text-green-600 mt-0.5 shrink-0" />
                                        ) : (
                                            <ShieldAlert className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
                                        )}
                                        <span>{bpjsStatus.message}</span>
                                    </div>
                                )}

                                <div className="space-y-2">
                                    <Label htmlFor="nama">Nama Lengkap Pasien</Label>
                                    <Input 
                                        id="nama" 
                                        name="nama" 
                                        placeholder="Sesuai KTP/Identitas" 
                                        value={formNama}
                                        onChange={(e) => setFormNama(e.target.value)}
                                        required 
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label htmlFor="tgl_lahir">Tanggal Lahir</Label>
                                        <Input 
                                            id="tgl_lahir" 
                                            name="tgl_lahir" 
                                            type="date" 
                                            value={formTglLahir}
                                            onChange={(e) => setFormTglLahir(e.target.value)}
                                            required 
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="no_telp">No. Telepon / WhatsApp</Label>
                                        <Input 
                                            id="no_telp" 
                                            name="no_telp" 
                                            placeholder="Opsional" 
                                            value={formNoTelp}
                                            onChange={(e) => setFormNoTelp(e.target.value)}
                                        />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="alamat">Alamat Lengkap</Label>
                                    <Input 
                                        id="alamat" 
                                        name="alamat" 
                                        placeholder="Alamat Domisili saat ini" 
                                        value={formAlamat}
                                        onChange={(e) => setFormAlamat(e.target.value)}
                                    />
                                </div>

                                <Button type="submit" className="w-full" disabled={loading}>
                                    {loading ? "Menyimpan..." : "Simpan Pasien & Buat RM"}
                                </Button>
                            </form>
                        </DialogContent>
                    </Dialog>
                </div>
            </div>

            <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Edit Data Pasien</DialogTitle>
                    </DialogHeader>
                    {selectedPasien && (
                        <form action={onEditSubmit} className="space-y-4 pt-4">
                            {errorMsg && <p className="text-red-500 text-sm">{errorMsg}</p>}
                            <div className="space-y-2">
                                <Label htmlFor="edit_nik">NIK</Label>
                                <Input id="edit_nik" name="nik" defaultValue={selectedPasien.nik} required />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="edit_no_kartu_bpjs">No. Kartu BPJS (Opsional)</Label>
                                <Input id="edit_no_kartu_bpjs" name="no_kartu_bpjs" defaultValue={selectedPasien.no_kartu_bpjs || ""} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="edit_nama">Nama Lengkap</Label>
                                <Input id="edit_nama" name="nama" defaultValue={selectedPasien.nama} required />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="edit_tgl_lahir">Tanggal Lahir</Label>
                                    <Input 
                                        id="edit_tgl_lahir" 
                                        name="tgl_lahir" 
                                        type="date" 
                                        defaultValue={new Date(selectedPasien.tgl_lahir).toISOString().split('T')[0]} 
                                        required 
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="edit_no_telp">No. Telepon</Label>
                                    <Input id="edit_no_telp" name="no_telp" defaultValue={selectedPasien.no_telp || ""} />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="edit_alamat">Alamat Lengkap</Label>
                                <Input id="edit_alamat" name="alamat" defaultValue={selectedPasien.alamat || ""} />
                            </div>
                            <Button type="submit" className="w-full" disabled={loading}>
                                {loading ? "Memperbarui..." : "Update Pasien"}
                            </Button>
                        </form>
                    )}
                </DialogContent>
            </Dialog>

            <Card>
                <CardHeader>
                    <CardTitle>Daftar Pasien Terdaftar</CardTitle>
                    <CardDescription>Semua pasien yang telah memiliki No Rekam Medis.</CardDescription>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>No. RM</TableHead>
                                <TableHead>Nama Pasien</TableHead>
                                <TableHead>NIK</TableHead>
                                <TableHead>Tgl Lahir</TableHead>
                                <TableHead>No WhatsApp</TableHead>
                                <TableHead className="text-right">Aksi</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {initialData.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={6} className="text-center text-slate-500 py-6">Belum ada data pasien</TableCell>
                                </TableRow>
                            ) : (
                                initialData.map((pasien) => (
                                    <TableRow key={pasien.id}>
                                        <TableCell className="font-semibold text-blue-600">{pasien.no_rekam_medis}</TableCell>
                                        <TableCell className="font-medium text-slate-900">
                                            <div>{pasien.nama}</div>
                                            {pasien.no_kartu_bpjs && (
                                                <div className="text-xs text-emerald-600 flex items-center gap-1 mt-1 font-normal">
                                                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                                    BPJS: {pasien.no_kartu_bpjs}
                                                    {pasien.status_bpjs === "AKTIF" && (
                                                        <span className="text-[10px] bg-emerald-50 text-emerald-700 px-1 rounded border border-emerald-200 ml-1">
                                                            Aktif
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                        </TableCell>
                                        <TableCell>{pasien.nik}</TableCell>
                                        <TableCell>{new Date(pasien.tgl_lahir).toLocaleDateString('id-ID')}</TableCell>
                                        <TableCell>{pasien.no_telp || "-"}</TableCell>
                                        <TableCell className="text-right space-x-2">
                                            <Button 
                                                variant="outline" 
                                                size="sm" 
                                                onClick={() => {
                                                    setSelectedPasien(pasien)
                                                    setIsEditOpen(true)
                                                }}
                                            >
                                                <Edit2 className="w-3 h-3" />
                                            </Button>
                                            <Button variant="destructive" size="sm" onClick={() => handleDelete(pasien.id)}>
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
                            Apakah Anda yakin ingin menghapus data pasien ini? Tindakan ini tidak dapat dibatalkan.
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
                                    await deletePasien(id)
                                    setLoading(false)
                                    showToast("success", "Data pasien berhasil dihapus")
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

