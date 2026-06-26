"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Search, X, Printer, Eye, Calendar, User, HeartPulse, Pill, Stethoscope, ChevronRight } from "lucide-react"
import { useHospitalSettings } from "@/components/providers/HospitalSettingsProvider"

type RekamMedisRecord = {
    id: string
    keluhan: string
    tensi_darah: string | null
    suhu_tubuh: number | null
    berat_badan: number | null
    diagnosa: string
    tindakan: string | null
    catatan: string | null
    kode_icd10: string | null
    kode_icd9: string | null
    createdAt: string | Date
    pasien: {
        nama: string
        no_rekam_medis: string
        nik: string
        no_kartu_bpjs?: string | null
        status_bpjs?: string | null
        tgl_lahir: string | Date
        alamat?: string | null
    }
    dokter: {
        nama: string
        poli: {
            id: string
            nama_poli: string
        }
    }
    icd10?: { kode: string; deskripsi: string } | null
    icd9?: { kode: string; deskripsi: string } | null
    resepItems: {
        id: string
        jumlah: number
        aturan_pakai: string | null
        is_racikan: boolean
        nama_racikan: string | null
        obat?: { nama_obat: string; harga: number; no_batch?: string | null; tgl_kadaluarsa?: string | Date | null } | null
        racikanItems: {
            obat: { nama_obat: string; harga: number; no_batch?: string | null; tgl_kadaluarsa?: string | Date | null }
            jumlah: number
        }[]
    }[]
}

interface RekamMedisArchiveProps {
    initialArchive: RekamMedisRecord[]
    listPoli: { id: string; nama_poli: string }[]
}

export default function RekamMedisArchiveClient({ initialArchive, listPoli }: RekamMedisArchiveProps) {
    const { hospitalName, hospitalAddress, hospitalPhone } = useHospitalSettings()
    const [selectedRecord, setSelectedRecord] = useState<RekamMedisRecord | null>(null)
    const [isDetailOpen, setIsDetailOpen] = useState(false)
    const [searchQuery, setSearchQuery] = useState("")
    const [poliFilter, setPoliFilter] = useState("ALL")

    // State for grouped patient riwayat
    const [selectedPatientGroup, setSelectedPatientGroup] = useState<{
        pasien: RekamMedisRecord['pasien']
        records: RekamMedisRecord[]
    } | null>(null)

    const filteredRecords = initialArchive.filter(rec => {
        const matchesSearch = 
            rec.pasien.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
            rec.pasien.no_rekam_medis.toLowerCase().includes(searchQuery.toLowerCase()) ||
            rec.pasien.nik.toLowerCase().includes(searchQuery.toLowerCase())
        
        const matchesPoli = poliFilter === "ALL" || rec.dokter.poli.id === poliFilter

        return matchesSearch && matchesPoli
    })

    const handlePrint = () => {
        if (!selectedRecord) return
        window.print()
    }

    const formatDate = (dateInput: string | Date) => {
        return new Date(dateInput).toLocaleDateString('id-ID', {
            day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
        })
    }

    const formatBirthDate = (dateInput: string | Date) => {
        const date = new Date(dateInput)
        const age = new Date().getFullYear() - date.getFullYear()
        return `${date.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })} (${age} Tahun)`
    }

    const formatRp = (angka: number) => {
        return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(angka)
    }

    // Grouping logic: Group visits by no_rekam_medis
    const groupedPatients = filteredRecords.reduce((acc, record) => {
        const key = record.pasien.no_rekam_medis
        if (!acc[key]) {
            acc[key] = {
                pasien: record.pasien,
                records: []
            }
        }
        acc[key].records.push(record)
        return acc
    }, {} as Record<string, { pasien: RekamMedisRecord['pasien']; records: RekamMedisRecord[] }>)

    const groupedList = Object.values(groupedPatients)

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
                    <h2 className="text-2xl font-bold tracking-tight text-slate-900">Arsip Rekam Medis (EMR)</h2>
                    <p className="text-slate-500">Penelusuran sejarah klinis, diagnosis, tindakan, dan resep pasien</p>
                </div>
            </div>

            {/* Filter Bar */}
            <div className="flex flex-col md:flex-row gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm print:hidden">
                <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <Input 
                        placeholder="Cari Nama Pasien, No. RM, atau NIK..." 
                        className="pl-10"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>
                <div className="flex gap-2">
                    <Select value={poliFilter} onValueChange={setPoliFilter}>
                        <SelectTrigger className="w-[200px]">
                            <SelectValue placeholder="Semua Poliklinik" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="ALL">Semua Poliklinik</SelectItem>
                            {listPoli.map(poli => (
                                <SelectItem key={poli.id} value={poli.id}>{poli.nama_poli}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    {(searchQuery || poliFilter !== "ALL") && (
                        <Button variant="ghost" onClick={() => { setSearchQuery(""); setPoliFilter("ALL"); }} className="text-slate-500">
                            <X className="w-4 h-4 mr-2" /> Reset
                        </Button>
                    )}
                </div>
            </div>

            {/* List Table: Grouped by Patient */}
            <Card className="print:hidden w-full overflow-hidden">
                <CardHeader>
                    <CardTitle>Arsip Kunjungan per Pasien</CardTitle>
                    <CardDescription>Menampilkan daftar pasien terdaftar beserta jumlah kunjungan klinis mereka.</CardDescription>
                </CardHeader>
                <CardContent className="p-0 sm:p-6">
                    <div className="overflow-x-auto w-full">
                        <Table className="min-w-[700px]">
                        <TableHeader>
                            <TableRow>
                                <TableHead>No. RM</TableHead>
                                <TableHead>Nama Pasien</TableHead>
                                <TableHead>NIK</TableHead>
                                <TableHead>Tanggal Lahir</TableHead>
                                <TableHead className="text-center">Kunjungan</TableHead>
                                <TableHead>Kunjungan Terakhir</TableHead>
                                <TableHead className="text-right">Aksi</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {groupedList.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={7} className="text-center text-slate-500 py-8">Tidak ada arsip rekam medis yang sesuai</TableCell>
                                </TableRow>
                            ) : (
                                groupedList.map((group) => {
                                    const sortedRecords = [...group.records].sort(
                                        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
                                    )
                                    const latestVisit = sortedRecords[0]
                                    
                                    return (
                                        <TableRow key={group.pasien.no_rekam_medis} className="hover:bg-slate-50/50 transition-colors">
                                            <TableCell className="font-semibold text-blue-600 font-mono">{group.pasien.no_rekam_medis}</TableCell>
                                            <TableCell className="font-bold text-slate-900">{group.pasien.nama}</TableCell>
                                            <TableCell className="text-xs text-slate-600 font-mono">{group.pasien.nik}</TableCell>
                                            <TableCell className="text-xs">{new Date(group.pasien.tgl_lahir).toLocaleDateString('id-ID')}</TableCell>
                                            <TableCell className="text-center">
                                                <Badge variant="secondary" className="font-bold">
                                                    {group.records.length} Kunjungan
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-xs text-slate-500">
                                                {latestVisit ? formatDate(latestVisit.createdAt) : "-"}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <Button 
                                                    variant="outline" 
                                                    size="sm"
                                                    onClick={() => {
                                                        setSelectedPatientGroup(group)
                                                    }}
                                                    className="border-slate-200 hover:border-slate-300"
                                                >
                                                    Riwayat <ChevronRight className="w-3.5 h-3.5 ml-1 text-slate-500" />
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    )
                                })
                            )}
                        </TableBody>
                    </Table>
                    </div>
                </CardContent>
            </Card>

            {/* Dialog: Chronological Visit History */}
            <Dialog open={selectedPatientGroup !== null && !isDetailOpen} onOpenChange={(open) => !open && setSelectedPatientGroup(null)}>
                {selectedPatientGroup && (
                    <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
                        <DialogHeader className="border-b pb-2">
                            <DialogTitle className="text-xl font-bold flex items-center gap-2">
                                <Calendar className="w-5 h-5 text-blue-600" />
                                Riwayat Kunjungan Pasien
                            </DialogTitle>
                            <CardDescription>
                                Pasien: <span className="font-semibold text-slate-800">{selectedPatientGroup.pasien.nama}</span> ({selectedPatientGroup.pasien.no_rekam_medis})
                            </CardDescription>
                        </DialogHeader>
                        <div className="space-y-4 mt-2">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Tanggal Kunjungan</TableHead>
                                        <TableHead>Poliklinik / Dokter</TableHead>
                                        <TableHead>Diagnosa</TableHead>
                                        <TableHead className="text-right">Aksi</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {selectedPatientGroup.records.map((record) => (
                                        <TableRow key={record.id} className="hover:bg-slate-50">
                                            <TableCell className="text-xs">{formatDate(record.createdAt)}</TableCell>
                                            <TableCell>
                                                <div className="font-medium text-slate-800">{record.dokter.poli.nama_poli}</div>
                                                <div className="text-xs text-slate-400">Dr. {record.dokter.nama}</div>
                                            </TableCell>
                                            <TableCell className="max-w-[220px] truncate" title={record.icd10 ? `(${record.icd10.kode}) ${record.icd10.deskripsi}` : record.diagnosa}>
                                                {record.icd10 ? (
                                                    <span className="font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded mr-1 text-[10px] font-mono">{record.icd10.kode}</span>
                                                ) : null}
                                                {record.icd10?.deskripsi || record.diagnosa}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => {
                                                        setSelectedRecord(record)
                                                        setIsDetailOpen(true)
                                                    }}
                                                >
                                                    <Eye className="w-3.5 h-3.5 mr-1 text-slate-500" /> Detail EMR
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    </DialogContent>
                )}
            </Dialog>

            {/* EMR Detail Modal */}
            <Dialog open={isDetailOpen} onOpenChange={(open) => !open && setIsDetailOpen(false)}>
                {selectedRecord && (
                    <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
                        <DialogHeader className="border-b pb-3 print:hidden">
                            <div className="flex items-center justify-between">
                                <DialogTitle className="text-xl font-bold flex items-center gap-2">
                                    <HeartPulse className="w-5 h-5 text-blue-600" />
                                    Lembar Arsip Rekam Medis (EMR)
                                </DialogTitle>
                                <div className="flex items-center gap-2 mr-6">
                                    {selectedPatientGroup && (
                                        <Button size="sm" variant="outline" onClick={() => setIsDetailOpen(false)}>
                                            Kembali ke Riwayat
                                        </Button>
                                    )}
                                    <Button size="sm" onClick={handlePrint} className="bg-slate-800 hover:bg-slate-900 text-white">
                                        <Printer className="w-4 h-4 mr-2" /> Cetak Berkas
                                    </Button>
                                </div>
                            </div>
                        </DialogHeader>

                        {/* Print friendly document sheet */}
                        <div className="print-section p-6 space-y-6 bg-white text-slate-800">
                            {/* Hospital Letterhead */}
                            <div className="flex justify-between items-start border-b-2 border-slate-900 pb-4">
                                <div>
                                    <h1 className="text-2xl font-black uppercase tracking-tight text-slate-950">{hospitalName}</h1>
                                    <p className="text-xs text-slate-500">{hospitalAddress}</p>
                                    <p className="text-xs text-slate-500">Telp: {hospitalPhone}</p>
                                </div>
                                <div className="text-right pl-6 border-l border-slate-300">
                                    <h2 className="text-md font-bold text-slate-800 uppercase tracking-wider">Lembar Rekam Medis Elektronik (EMR)</h2>
                                    <p className="text-xs text-slate-400 mt-1 font-mono">RM-ID: {selectedRecord.id.toUpperCase()}</p>
                                    <p className="text-xs text-slate-500">Kunjungan: {formatDate(selectedRecord.createdAt)}</p>
                                </div>
                            </div>

                            {/* Patient Demographics */}
                            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                                <div className="space-y-1.5">
                                    <p className="flex items-center gap-2">
                                        <User className="w-3.5 h-3.5 text-slate-400" />
                                        <strong>Nama Pasien:</strong> <span className="text-slate-900 font-medium">{selectedRecord.pasien.nama}</span>
                                    </p>
                                    <p><strong>Nomor RM:</strong> <span className="font-mono text-blue-700 font-bold">{selectedRecord.pasien.no_rekam_medis}</span></p>
                                    <p><strong>NIK:</strong> {selectedRecord.pasien.nik}</p>
                                    <p><strong>Tanggal Lahir (Umur):</strong> {formatBirthDate(selectedRecord.pasien.tgl_lahir)}</p>
                                </div>
                                <div className="space-y-1.5">
                                    <p className="flex items-center gap-2">
                                        <Stethoscope className="w-3.5 h-3.5 text-slate-400" />
                                        <strong>Poliklinik Kunjungan:</strong> <span className="text-slate-900 font-medium">{selectedRecord.dokter.poli.nama_poli}</span>
                                    </p>
                                    <p><strong>Dokter Pemeriksa:</strong> Dr. {selectedRecord.dokter.nama}</p>
                                    <p><strong>Alamat Pasien:</strong> {selectedRecord.pasien.alamat || "-"}</p>
                                    <p className="flex items-center gap-1">
                                        <strong>Penjamin Biaya:</strong> 
                                        {selectedRecord.pasien.no_kartu_bpjs ? (
                                            <span className="text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded text-[10px] font-bold">
                                                BPJS Kesehatan ({selectedRecord.pasien.status_bpjs || "AKTIF"})
                                            </span>
                                        ) : (
                                            <span className="text-blue-800 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded text-[10px] font-bold">
                                                Mandiri / UMUM
                                            </span>
                                        )}
                                    </p>
                                </div>
                            </div>

                            {/* Section 1: Anamnesa & Tanda Vital */}
                            <div className="space-y-2">
                                <h3 className="font-bold text-sm text-slate-900 uppercase tracking-wider border-b pb-1">1. Anamnesa & Pemeriksaan Fisik</h3>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-slate-700 bg-slate-50/50 p-3 rounded-lg border border-dashed">
                                    <div><strong>Tensi Darah:</strong> {selectedRecord.tensi_darah || "-"} mmHg</div>
                                    <div><strong>Suhu Tubuh:</strong> {selectedRecord.suhu_tubuh !== null ? `${selectedRecord.suhu_tubuh} °C` : "-"}</div>
                                    <div><strong>Berat Badan:</strong> {selectedRecord.berat_badan !== null ? `${selectedRecord.berat_badan} Kg` : "-"}</div>
                                </div>
                                <div className="text-xs text-slate-700 bg-white p-3 rounded-lg border">
                                    <strong>Keluhan Pasien (Anamnesa Utama):</strong>
                                    <p className="mt-1 bg-slate-50 p-2.5 rounded font-serif italic text-slate-800">{selectedRecord.keluhan}</p>
                                </div>
                            </div>

                            {/* Section 2: Diagnosa & Tindakan (Standardized) */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <h3 className="font-bold text-sm text-slate-900 uppercase tracking-wider border-b pb-1">2. Diagnosa Utama (ICD-10)</h3>
                                    {selectedRecord.icd10 ? (
                                        <div className="p-3 bg-blue-50/40 border border-blue-100 rounded-lg text-xs">
                                            <div className="font-bold text-blue-700 font-mono text-sm mb-1">{selectedRecord.icd10.kode}</div>
                                            <div className="font-semibold text-slate-800">{selectedRecord.icd10.deskripsi}</div>
                                            {selectedRecord.diagnosa && selectedRecord.diagnosa !== selectedRecord.icd10.deskripsi && (
                                                <p className="text-[10px] text-slate-400 mt-2 italic">Catatan dokter: {selectedRecord.diagnosa}</p>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="p-3 bg-slate-50 border rounded-lg text-xs">
                                            <p className="text-slate-800">{selectedRecord.diagnosa}</p>
                                        </div>
                                    )}
                                </div>
                                <div className="space-y-2">
                                    <h3 className="font-bold text-sm text-slate-900 uppercase tracking-wider border-b pb-1">3. Tindakan & Prosedur (ICD-9-CM)</h3>
                                    {selectedRecord.icd9 ? (
                                        <div className="p-3 bg-amber-50/40 border border-amber-100 rounded-lg text-xs">
                                            <div className="font-bold text-amber-700 font-mono text-sm mb-1">{selectedRecord.icd9.kode}</div>
                                            <div className="font-semibold text-slate-800">{selectedRecord.icd9.deskripsi}</div>
                                            {selectedRecord.tindakan && selectedRecord.tindakan !== selectedRecord.icd9.deskripsi && (
                                                <p className="text-[10px] text-slate-400 mt-2 italic">Catatan dokter: {selectedRecord.tindakan}</p>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="p-3 bg-slate-50 border rounded-lg text-xs">
                                            <p className="text-slate-800">{selectedRecord.tindakan || "Tidak ada tindakan khusus"}</p>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Section 3: Terapi Obat / Resep */}
                            <div className="space-y-2">
                                <h3 className="font-bold text-sm text-slate-900 uppercase tracking-wider border-b pb-1">4. Terapi & Resep Obat (E-Prescription)</h3>
                                {selectedRecord.resepItems.length === 0 ? (
                                    <p className="text-xs text-slate-400 italic">Tidak ada resep obat pada kunjungan ini.</p>
                                ) : (
                                    <div className="border rounded-lg overflow-hidden text-xs bg-white overflow-x-auto">
                                        <div className="min-w-[500px] divide-y">
                                            <div className="grid grid-cols-4 bg-slate-100 p-2.5 font-bold border-b text-slate-700">
                                                <div className="col-span-2">Nama Obat / Komponen</div>
                                                <div className="text-center">Jumlah</div>
                                                <div className="text-right">Aturan Pakai</div>
                                            </div>
                                            {selectedRecord.resepItems.map((item, idx) => {
                                                if (item.is_racikan) {
                                                    return (
                                                        <div key={item.id || idx} className="p-2.5 space-y-1">
                                                            <div className="grid grid-cols-4 font-bold text-slate-900">
                                                                <div className="col-span-2 flex items-center gap-1.5">
                                                                    <Badge className="bg-blue-100 text-blue-700 text-[9px] hover:bg-blue-100">Racikan</Badge>
                                                                    {item.nama_racikan}
                                                                </div>
                                                                <div className="text-center">{item.jumlah}</div>
                                                                <div className="text-right">{item.aturan_pakai}</div>
                                                            </div>
                                                            <div className="pl-4 border-l-2 border-blue-200 text-[10px] text-slate-500 space-y-0.5">
                                                                {item.racikanItems.map((r, rIdx) => (
                                                                    <div key={rIdx} className="flex justify-between">
                                                                        <span>• {r.obat.nama_obat}</span>
                                                                        <span>(Batch: {r.obat.no_batch || "-"}, Exp: {r.obat.tgl_kadaluarsa ? new Date(r.obat.tgl_kadaluarsa).toLocaleDateString('id-ID', { year: 'numeric', month: '2-digit' }) : "-"})</span>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )
                                                } else {
                                                    return (
                                                        <div key={item.id || idx} className="grid grid-cols-4 p-2.5 text-slate-800 align-middle">
                                                            <div className="col-span-2">
                                                                <div className="font-semibold">{item.obat?.nama_obat}</div>
                                                                <div className="text-[10px] text-slate-400">
                                                                    Batch: {item.obat?.no_batch || "-"} • Exp: {item.obat?.tgl_kadaluarsa ? new Date(item.obat.tgl_kadaluarsa).toLocaleDateString('id-ID', { year: 'numeric', month: '2-digit' }) : "-"}
                                                                </div>
                                                            </div>
                                                            <div className="text-center font-medium self-center">{item.jumlah}</div>
                                                            <div className="text-right self-center font-medium">{item.aturan_pakai}</div>
                                                        </div>
                                                    )
                                                }
                                            })}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Section 4: Catatan / Tindak Lanjut */}
                            {selectedRecord.catatan && (
                                <div className="space-y-1.5 pt-2">
                                    <h3 className="font-bold text-xs text-slate-900 uppercase tracking-wider">5. Catatan / Rencana Tindak Lanjut</h3>
                                    <p className="text-xs text-slate-700 bg-slate-50 p-2.5 rounded border border-dashed font-sans">{selectedRecord.catatan}</p>
                                </div>
                            )}

                            {/* Signatures */}
                            <div className="flex justify-between items-end pt-12 text-xs">
                                <div>
                                    <p className="text-[10px] text-slate-400 italic">Dokumen EMR ini dihasilkan secara elektronik dan sah hukum.</p>
                                </div>
                                <div className="text-center w-48 border-t border-slate-900 pt-1 font-semibold">
                                    Dr. {selectedRecord.dokter.nama}
                                    <p className="text-[9px] font-normal text-slate-400">Tanda Tangan Dokter</p>
                                </div>
                            </div>
                        </div>

                        {/* Modal Footer / print hide buttons */}
                        <div className="flex justify-end gap-2 pt-4 border-t print:hidden">
                            <Button variant="outline" onClick={() => setIsDetailOpen(false)}>Tutup</Button>
                        </div>
                    </DialogContent>
                )}
            </Dialog>
        </div>
    )
}
