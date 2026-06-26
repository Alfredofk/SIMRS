"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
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
    Search, Plus, Calendar, Landmark, 
    Printer, ShieldAlert, ArrowDownLeft, ArrowUpRight, User, X 
} from "lucide-react"
import { useHospitalSettings } from "@/components/providers/HospitalSettingsProvider"
import { createRujukan } from "@/actions/rujukan"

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
    tgl_lahir: Date | string
    alamat: string | null
}

type RujukanItem = {
    id: string
    jenis: string
    id_pasien: string
    id_dokter: string
    no_rujukan: string
    faskes_asal_tujuan: string
    diagnosa: string
    tgl_rujukan: Date | string
    catatan: string | null
    id_antrean: string | null
    id_admisi: string | null
    pasien: Patient
    dokter: Doctor
}

interface Props {
    initialData: RujukanItem[]
    listDokter: Doctor[]
    listPasien: Patient[]
    activeAdmisi: any[]
    activeAntrean: any[]
}

export default function RujukanClient({ initialData, listDokter, listPasien, activeAdmisi, activeAntrean }: Props) {
    const { hospitalName, hospitalAddress, hospitalPhone } = useHospitalSettings()
    const router = useRouter()

    // Filter states
    const [searchQuery, setSearchQuery] = useState("")
    const [activeTab, setActiveTab] = useState<"MASUK" | "KELUAR">("MASUK")

    // Modals state
    const [isCreateOpen, setIsCreateOpen] = useState(false)
    const [activePrint, setActivePrint] = useState<RujukanItem | null>(null)

    // Form: Create Referral state
    const [formJenis, setFormJenis] = useState<"MASUK" | "KELUAR">("MASUK")
    const [formPatientId, setFormPatientId] = useState("")
    const [formDokterId, setFormDokterId] = useState("")
    const [formNoRujukan, setFormNoRujukan] = useState("")
    const [formFaskes, setFormFaskes] = useState("")
    const [formDiagnosa, setFormDiagnosa] = useState("")
    const [formTgl, setFormTgl] = useState("")
    const [formCatatan, setFormCatatan] = useState("")
    const [formContext, setFormContext] = useState("NONE") // NONE, RANAP, RALAN
    const [formContextId, setFormContextId] = useState("") // admisiId or antreanId
    const [submitting, setSubmitting] = useState(false)

    // Filtered data
    const filteredData = initialData.filter(item => {
        if (item.jenis !== activeTab) return false
        const matchesSearch = item.pasien.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
                              item.pasien.no_rekam_medis.toLowerCase().includes(searchQuery.toLowerCase()) ||
                              item.no_rujukan.toLowerCase().includes(searchQuery.toLowerCase()) ||
                              item.faskes_asal_tujuan.toLowerCase().includes(searchQuery.toLowerCase())
        return matchesSearch
    })

    const handleOpenCreate = () => {
        setFormJenis(activeTab)
        setFormPatientId("")
        setFormDokterId("")
        setFormNoRujukan(`RJK-${activeTab}-${new Date().getFullYear()}-${String(initialData.length + 1).padStart(4, "0")}`)
        setFormFaskes("")
        setFormDiagnosa("")
        setFormTgl(new Date().toISOString().substring(0, 10))
        setFormCatatan("")
        setFormContext("NONE")
        setFormContextId("")
        setIsCreateOpen(true)
    }

    const onSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!formPatientId || !formDokterId || !formNoRujukan || !formFaskes || !formDiagnosa || !formTgl) {
            alert("Harap lengkapi seluruh kolom utama.")
            return
        }

        setSubmitting(true)
        const res = await createRujukan({
            jenis: formJenis,
            id_pasien: formPatientId,
            id_dokter: formDokterId,
            no_rujukan: formNoRujukan,
            faskes_asal_tujuan: formFaskes,
            diagnosa: formDiagnosa,
            tgl_rujukan: formTgl,
            catatan: formCatatan,
            id_antrean: formContext === "RALAN" ? formContextId : null,
            id_admisi: formContext === "RANAP" ? formContextId : null
        })
        setSubmitting(false)

        if (res.error) {
            alert(res.error)
        } else {
            setIsCreateOpen(false)
            router.refresh()
        }
    }

    const handlePrint = (item: RujukanItem) => {
        setActivePrint(item)
        setTimeout(() => {
            window.print()
        }, 300)
    }

    const formatDate = (date: Date | string) => {
        return new Date(date).toLocaleDateString('id-ID', {
            day: '2-digit', month: 'long', year: 'numeric'
        })
    }

    const calculateAge = (tglLahir: Date | string) => {
        return new Date().getFullYear() - new Date(tglLahir).getFullYear()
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
                    <h2 className="text-3xl font-extrabold tracking-tight text-slate-900">Rujukan Pasien</h2>
                    <p className="text-slate-500 mt-1">Registrasi Surat Rujukan Masuk & Penerbitan Surat Rujukan Keluar Rumah Sakit</p>
                </div>
                <Button onClick={handleOpenCreate} className="bg-blue-600 hover:bg-blue-700 text-white font-semibold">
                    <Plus className="w-4 h-4 mr-2" /> Buat {activeTab === "MASUK" ? "Rujukan Masuk" : "Rujukan Keluar"}
                </Button>
            </div>

            <Tabs value={activeTab} onValueChange={(val: any) => {
                setActiveTab(val)
                setSearchQuery("")
            }} className="w-full print:hidden">
                <TabsList className="grid grid-cols-2 w-full max-w-[480px] bg-slate-100 p-1 rounded-xl h-12 shadow-sm border border-slate-200/50">
                    <TabsTrigger value="MASUK" className="rounded-lg font-semibold py-2">
                        <ArrowDownLeft className="w-4 h-4 mr-2 text-emerald-600" /> Rujukan Masuk (Faskes Asal)
                    </TabsTrigger>
                    <TabsTrigger value="KELUAR" className="rounded-lg font-semibold py-2">
                        <ArrowUpRight className="w-4 h-4 mr-2 text-blue-600" /> Rujukan Keluar (Faskes Tujuan)
                    </TabsTrigger>
                </TabsList>

                {/* Filters */}
                <div className="flex flex-col md:flex-row gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm mt-6">
                    <div className="flex-1 relative w-full">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <Input
                            placeholder={`Cari nama pasien, No. Rujukan, atau nama faskes...`}
                            className="pl-10 border-slate-200 w-full"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                    {searchQuery && (
                        <Button variant="ghost" size="icon" onClick={() => setSearchQuery("")}>
                            <X className="w-4 h-4" />
                        </Button>
                    )}
                </div>

                <TabsContent value={activeTab} className="mt-4 space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg">
                                Riwayat Log Surat {activeTab === "MASUK" ? "Rujukan Masuk dari FKTP/Faskes Lain" : "Rujukan Keluar/Rujukan Balik Faskes Lanjutan"}
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>No. Rujukan</TableHead>
                                        <TableHead>Tanggal Rujukan</TableHead>
                                        <TableHead>Pasien / No. RM</TableHead>
                                        <TableHead>{activeTab === "MASUK" ? "Faskes Asal (Sender)" : "Faskes Tujuan"}</TableHead>
                                        <TableHead>Diagnosis</TableHead>
                                        <TableHead>Dokter Pelaksana</TableHead>
                                        <TableHead className="text-right">Aksi</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredData.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={7} className="text-center py-10 text-slate-400 italic">
                                                Tidak ada riwayat log rujukan.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        filteredData.map((item) => (
                                            <TableRow key={item.id} className="hover:bg-slate-50/50">
                                                <TableCell className="font-mono text-xs font-bold text-slate-900">
                                                    {item.no_rujukan}
                                                </TableCell>
                                                <TableCell className="text-xs font-semibold text-slate-700">
                                                    {formatDate(item.tgl_rujukan)}
                                                </TableCell>
                                                <TableCell>
                                                    <div className="font-semibold text-slate-900">{item.pasien.nama}</div>
                                                    <div className="text-xs text-slate-500 font-mono">RM: {item.pasien.no_rekam_medis}</div>
                                                </TableCell>
                                                <TableCell className="font-semibold text-slate-700">
                                                    <Landmark className="w-3.5 h-3.5 inline mr-1 text-slate-400" />
                                                    {item.faskes_asal_tujuan}
                                                </TableCell>
                                                <TableCell className="max-w-xs truncate font-medium text-slate-700">
                                                    {item.diagnosa}
                                                </TableCell>
                                                <TableCell className="text-xs font-medium text-slate-600">
                                                    Dr. {item.dokter.nama}
                                                </TableCell>
                                                <TableCell className="text-right whitespace-nowrap">
                                                    <Button onClick={() => handlePrint(item)} variant="outline" className="border-slate-300 hover:bg-slate-50" size="sm">
                                                        <Printer className="w-4 h-4 mr-1 text-slate-600" /> Cetak Surat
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
            </Tabs>

            {/* MODAL BUAT RUJUKAN */}
            <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
                <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Buat Surat {formJenis === "MASUK" ? "Rujukan Masuk" : "Rujukan Keluar"}</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={onSubmit} className="space-y-4 pt-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="ru-pat">Pilih Pasien</Label>
                            <Select value={formPatientId} onValueChange={setFormPatientId}>
                                <SelectTrigger id="ru-pat">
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
                                <Label htmlFor="ru-ctx">Context Pelayanan (Opsional)</Label>
                                <Select value={formContext} onValueChange={(val: any) => { setFormContext(val); setFormContextId(""); }}>
                                    <SelectTrigger id="ru-ctx">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="NONE">Tidak Ada (Manual)</SelectItem>
                                        <SelectItem value="RALAN">Rawat Jalan (Poli)</SelectItem>
                                        <SelectItem value="RANAP">Rawat Inap</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            {formContext === "RALAN" && (
                                <div className="space-y-1.5">
                                    <Label htmlFor="ru-ctx-id">Pilih Antrean Ralan</Label>
                                    <Select value={formContextId} onValueChange={setFormContextId}>
                                        <SelectTrigger id="ru-ctx-id">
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

                            {formContext === "RANAP" && (
                                <div className="space-y-1.5">
                                    <Label htmlFor="ru-ctx-id">Pilih Kamar Ranap</Label>
                                    <Select value={formContextId} onValueChange={setFormContextId}>
                                        <SelectTrigger id="ru-ctx-id">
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
                            <Label htmlFor="ru-no">Nomor Rujukan</Label>
                            <Input id="ru-no" value={formNoRujukan} onChange={(e) => setFormNoRujukan(e.target.value)} required />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="ru-faskes">{formJenis === "MASUK" ? "Faskes Pengirim Asal" : "Faskes Tujuan Rujukan"}</Label>
                            <Input id="ru-faskes" value={formFaskes} onChange={(e) => setFormFaskes(e.target.value)} placeholder="Puskesmas Cilandak / RSUD Tarakan" required />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="ru-diag">Diagnosis Klinis</Label>
                            <Input id="ru-diag" value={formDiagnosa} onChange={(e) => setFormDiagnosa(e.target.value)} placeholder="Hipertensi / Gastroenteritis Akut / Suspect DHF" required />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="ru-tgl">Tanggal Rujukan</Label>
                            <Input id="ru-tgl" type="date" value={formTgl} onChange={(e) => setFormTgl(e.target.value)} required />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="ru-doc">Dokter Penanggung Jawab Pemeriksa</Label>
                            <Select value={formDokterId} onValueChange={setFormDokterId}>
                                <SelectTrigger id="ru-doc">
                                    <SelectValue placeholder="Pilih dokter..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {listDokter.map((d) => (
                                        <SelectItem key={d.id} value={d.id}>Dr. {d.nama}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="ru-cat">Alasan Rujukan / Catatan Klinis</Label>
                            <Textarea id="ru-cat" rows={3} value={formCatatan} onChange={(e) => setFormCatatan(e.target.value)} placeholder="Perlu pemeriksaan imaging CT-scan lebih lanjut / Tindakan bedah hemodinamik, etc." />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>Batal</Button>
                            <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white font-semibold" disabled={submitting}>
                                {submitting ? "Menyimpan..." : "Simpan & Rekam"}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* PRINT-FRIENDLY SURAT RUJUKAN */}
            {activePrint && (
                <div className="hidden print:block print-section p-8 bg-white max-w-3xl mx-auto space-y-8">
                    <div className="flex justify-between items-start border-b-2 border-slate-900 pb-4">
                        <div>
                            <h1 className="text-2xl font-black uppercase tracking-tight text-slate-900">{hospitalName}</h1>
                            <p className="text-xs text-slate-500">Instalasi Pelayanan Rekam Medis & Hubungan Faskes</p>
                            <p className="text-xs text-slate-500">{hospitalAddress} | Telp: {hospitalPhone}</p>
                        </div>
                        <div className="text-right pl-6 border-l border-slate-300">
                            <h2 className="text-lg font-bold text-slate-800">
                                SURAT RUJUKAN {activePrint.jenis}
                            </h2>
                            <p className="text-xs font-mono text-slate-500 mt-1">NO: {activePrint.no_rujukan}</p>
                            <p className="text-xs text-slate-500">Tanggal Surat: {formatDate(activePrint.tgl_rujukan)}</p>
                        </div>
                    </div>

                    <div className="space-y-4 text-xs text-slate-800 leading-relaxed">
                        <p>
                            Kepada Yth,<br />
                            <strong>
                                {activePrint.jenis === "MASUK" ? `Sejawat Dokter ${hospitalName}` : `Teman Sejawat / Bagian Rekam Medis di ${activePrint.faskes_asal_tujuan}`}
                            </strong><br />
                            Di tempat
                        </p>
                        <p>Dengan hormat,</p>
                        <p>
                            {activePrint.jenis === "MASUK" ? (
                                `Bersama surat ini kami informasikan rujukan masuk pasien dari ${activePrint.faskes_asal_tujuan} dengan rincian data demografi sebagai berikut:`
                            ) : (
                                `Mohon pemeriksaan dan penanganan medis lebih lanjut terhadap pasien di bawah ini yang kami rujuk ke ${activePrint.faskes_asal_tujuan}:`
                            )}
                        </p>

                        {/* Patient demographic details */}
                        <div className="bg-slate-50 border p-4 rounded-lg space-y-2 font-mono text-[11px] leading-tight">
                            <div><strong>NAMA PASIEN       :</strong> {activePrint.pasien.nama}</div>
                            <div><strong>NOMOR REKAM MEDIS :</strong> {activePrint.pasien.no_rekam_medis}</div>
                            <div><strong>NIK PASIEN        :</strong> {activePrint.pasien.nik}</div>
                            <div><strong>UMUR PASIEN       :</strong> {calculateAge(activePrint.pasien.tgl_lahir)} Tahun</div>
                            {activePrint.pasien.alamat && <div><strong>ALAMAT PASIEN     :</strong> {activePrint.pasien.alamat}</div>}
                        </div>

                        {/* Diagnosis and notes */}
                        <div className="space-y-3 pt-2">
                            <div>
                                <strong>Diagnosis Sementara / Diagnosa Klinis:</strong>
                                <p className="mt-1 font-bold text-slate-900 border-b pb-1 text-sm">"{activePrint.diagnosa}"</p>
                            </div>
                            {activePrint.catatan && (
                                <div className="space-y-1">
                                    <strong>Alasan Rujukan / Keterangan Klinis:</strong>
                                    <p className="p-3 bg-slate-50 border rounded-lg italic">"{activePrint.catatan}"</p>
                                </div>
                            )}
                        </div>

                        <p className="pt-4">
                            Demikian surat rujukan ini kami sampaikan, atas kerja samanya dalam penanganan medis pasien ini kami ucapkan banyak terima kasih.
                        </p>
                    </div>

                    {/* Sign-off section */}
                    <div className="flex justify-between items-end pt-16 border-t border-slate-200">
                        <div className="text-[10px] text-slate-400 italic">
                            * Surat rujukan ini diterbitkan secara elektronik oleh SIMRS V1 untuk keperluan administratif bridging dan penanganan pasien.
                        </div>
                        <div className="text-center w-52 text-xs">
                            <p className="text-slate-500 mb-12">Hormat kami,</p>
                            <p className="font-bold border-b border-slate-900 pb-1">Dr. {activePrint.dokter.nama}</p>
                            <p className="text-[10px] text-slate-400 uppercase font-semibold mt-0.5">{activePrint.dokter.spesialisasi || "Pemeriksa Utama"}</p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
