"use client"

import { useState } from "react"
import { lunasiTagihan } from "@/actions/kasir"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Printer, CheckCircle2, DollarSign, CreditCard, ShieldCheck } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useHospitalSettings } from "@/components/providers/HospitalSettingsProvider"

type TagihanExpanded = {
    id: string
    biaya_periksa: number
    biaya_obat: number
    biaya_penunjang: number
    biaya_operasi: number
    total_biaya: number
    status: string
    createdAt: Date
    updatedAt: Date
    rekamMedis: {
        id: string
        diagnosa: string
        tindakan?: string | null
        kode_icd10?: string | null
        kode_icd9?: string | null
        icd10?: { kode: string; deskripsi: string } | null
        icd9?: { kode: string; deskripsi: string } | null
        pasien: { 
            nama: string
            no_rekam_medis: string
            alamat?: string | null
            no_kartu_bpjs?: string | null
            status_bpjs?: string | null
        }
        dokter: { nama: string }
        resepItems?: {
            id: string
            jumlah: number
            aturan_pakai?: string | null
            is_racikan: boolean
            nama_racikan?: string | null
            obat?: {
                nama_obat: string
                harga: number
                kode_obat: string
            } | null
            racikanItems: {
                obat: {
                    nama_obat: string
                    harga: number
                    kode_obat: string
                }
                jumlah: number
            }[]
        }[]
        antrean: {
            pembiayaan: string
            no_sep?: string | null
            no_rujukan?: string | null
            poli: { nama_poli: string }
        }
    }
}

interface KasirClientProps {
    initialPending: TagihanExpanded[]
    initialSelesai: TagihanExpanded[]
}

export default function KasirClient({ initialPending, initialSelesai }: KasirClientProps) {
    const { hospitalName, hospitalAddress, hospitalPhone } = useHospitalSettings()
    const [loadingId, setLoadingId] = useState<string | null>(null)
    const [activePayTagihan, setActivePayTagihan] = useState<TagihanExpanded | null>(null)
    const [activePrintTagihan, setActivePrintTagihan] = useState<TagihanExpanded | null>(null)

    // Cash Calculator States
    const [uangBayarText, setUangBayarText] = useState<string>("")
    const uangBayar = parseFloat(uangBayarText.replace(/[^0-9]/g, "")) || 0

    async function handleLunasSubmit() {
        if (!activePayTagihan) return
        
        setLoadingId(activePayTagihan.id)
        const res = await lunasiTagihan(activePayTagihan.id)
        setLoadingId(null)
        
        if (res.error) {
            alert(res.error)
        } else {
            setActivePayTagihan(null)
            setUangBayarText("")
        }
    }

    const triggerPrint = (tagihan: TagihanExpanded) => {
        setActivePrintTagihan(tagihan)
        // Wait for rendering to complete before opening browser print dialog
        setTimeout(() => {
            window.print()
        }, 300)
    }

    const formatRp = (angka: number) => {
        return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(angka)
    }

    const formatDate = (date: Date) => {
        return new Date(date).toLocaleString('id-ID', {
            day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
        })
    }

    const actualPayAmount = activePayTagihan 
        ? (activePayTagihan.rekamMedis.antrean.pembiayaan === 'BPJS' ? 0 : activePayTagihan.total_biaya)
        : 0

    const uangKembali = uangBayar - actualPayAmount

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
                    <h2 className="text-2xl font-bold tracking-tight text-slate-900">Kasir / Billing</h2>
                    <p className="text-slate-500">Kelola pembayaran biaya pemeriksaan dan obat pasien</p>
                </div>
            </div>

            <Tabs defaultValue="pending" className="w-full print:hidden">
                <TabsList className="grid w-full grid-cols-2 max-w-[400px]">
                    <TabsTrigger value="pending">Menunggu Bayar</TabsTrigger>
                    <TabsTrigger value="selesai">Riwayat Lunas</TabsTrigger>
                </TabsList>

                <TabsContent value="pending" className="mt-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>Daftar Tagihan Belum Dibayar</CardTitle>
                            <CardDescription>Pasien yang telah selesai diperiksa dan siap melakukan pembayaran.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Waktu</TableHead>
                                        <TableHead>Pasien / RM</TableHead>
                                        <TableHead>Poli & Dokter</TableHead>
                                        <TableHead>Metode</TableHead>
                                        <TableHead className="text-right">Biaya Periksa</TableHead>
                                        <TableHead className="text-right">Biaya Obat</TableHead>
                                        <TableHead className="text-right">Biaya Penunjang</TableHead>
                                        <TableHead className="text-right">Biaya Operasi/VK</TableHead>
                                        <TableHead className="text-right">Total Tagihan</TableHead>
                                        <TableHead className="text-right">Aksi</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {initialPending.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={8} className="text-center text-slate-500 py-6">Tidak ada antrean pembayaran saat ini.</TableCell>
                                        </TableRow>
                                    ) : (
                                        initialPending.map((tagihan) => (
                                            <TableRow key={tagihan.id}>
                                                <TableCell className="text-xs">{formatDate(tagihan.createdAt)}</TableCell>
                                                <TableCell>
                                                    <div className="font-semibold">{tagihan.rekamMedis.pasien.nama}</div>
                                                    <div className="text-xs text-blue-600 font-mono">{tagihan.rekamMedis.pasien.no_rekam_medis}</div>
                                                </TableCell>
                                                <TableCell>
                                                    <div className="font-medium">{tagihan.rekamMedis.antrean.poli.nama_poli}</div>
                                                    <div className="text-xs text-slate-500">Dr. {tagihan.rekamMedis.dokter.nama}</div>
                                                </TableCell>
                                                <TableCell>
                                                    {tagihan.rekamMedis.antrean.pembiayaan === 'BPJS' ? (
                                                        <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                            BPJS
                                                        </Badge>
                                                    ) : (
                                                        <Badge className="bg-blue-50 text-blue-700 border border-blue-200" variant="outline">
                                                            UMUM
                                                        </Badge>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-right text-slate-600">{formatRp(tagihan.biaya_periksa)}</TableCell>
                                                <TableCell className="text-right text-slate-600">
                                                    {tagihan.biaya_obat > 0 ? (
                                                        formatRp(tagihan.biaya_obat)
                                                    ) : tagihan.rekamMedis.resepItems && tagihan.rekamMedis.resepItems.length > 0 ? (
                                                        formatRp(tagihan.biaya_obat)
                                                    ) : (
                                                        <span className="text-xs text-slate-400 italic">Tidak ada resep</span>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-right text-slate-600">
                                                    {tagihan.biaya_penunjang > 0 ? (
                                                        formatRp(tagihan.biaya_penunjang)
                                                    ) : (
                                                        <span className="text-xs text-slate-400 italic">Tidak ada order</span>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-right text-slate-600">
                                                    {tagihan.biaya_operasi > 0 ? (
                                                        formatRp(tagihan.biaya_operasi)
                                                    ) : (
                                                        <span className="text-xs text-slate-400 italic">Tidak ada</span>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <span className="font-bold text-base text-slate-900 bg-slate-100 px-2.5 py-1 rounded">
                                                        {formatRp(tagihan.rekamMedis.antrean.pembiayaan === 'BPJS' ? 0 : tagihan.total_biaya)}
                                                    </span>
                                                    {tagihan.rekamMedis.antrean.pembiayaan === 'BPJS' && (
                                                        <span className="block text-[10px] text-slate-400 mt-1 line-through">
                                                            {formatRp(tagihan.total_biaya)}
                                                        </span>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <Button
                                                        variant="default"
                                                        size="sm"
                                                        className="bg-emerald-600 hover:bg-emerald-700"
                                                        onClick={() => {
                                                            setActivePayTagihan(tagihan)
                                                            setUangBayarText("")
                                                        }}
                                                    >
                                                        Proses Bayar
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

                <TabsContent value="selesai" className="mt-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>Riwayat Pembayaran Selesai</CardTitle>
                            <CardDescription>Catatan tagihan yang telah dilunasi oleh pasien.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Waktu Lunas</TableHead>
                                        <TableHead>Pasien / RM</TableHead>
                                        <TableHead>Metode</TableHead>
                                        <TableHead className="text-right">Total Tagihan</TableHead>
                                        <TableHead className="text-right">Uang Pasien</TableHead>
                                        <TableHead className="text-right">Status</TableHead>
                                        <TableHead className="text-right">Aksi</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {initialSelesai.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={7} className="text-center text-slate-500 py-6">Belum ada riwayat pembayaran.</TableCell>
                                        </TableRow>
                                    ) : (
                                        initialSelesai.map((tagihan) => (
                                            <TableRow key={tagihan.id}>
                                                <TableCell className="text-xs">{formatDate(tagihan.updatedAt)}</TableCell>
                                                <TableCell>
                                                    <div className="font-semibold">{tagihan.rekamMedis.pasien.nama}</div>
                                                    <div className="text-xs text-slate-500 font-mono">{tagihan.rekamMedis.pasien.no_rekam_medis}</div>
                                                </TableCell>
                                                <TableCell>
                                                    {tagihan.rekamMedis.antrean.pembiayaan === 'BPJS' ? (
                                                        <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                            BPJS
                                                        </Badge>
                                                    ) : (
                                                        <Badge className="bg-blue-50 text-blue-700 border border-blue-200" variant="outline">
                                                            MANDIRI
                                                        </Badge>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-right font-semibold text-slate-900">
                                                    {formatRp(tagihan.rekamMedis.antrean.pembiayaan === 'BPJS' ? 0 : tagihan.total_biaya)}
                                                </TableCell>
                                                <TableCell className="text-right text-slate-600">
                                                    {tagihan.rekamMedis.antrean.pembiayaan === 'BPJS' ? (
                                                        <span>Rp 0</span>
                                                    ) : (
                                                        <span>{formatRp(tagihan.total_biaya)}</span>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">
                                                        <CheckCircle2 className="w-3 h-3 mr-1" /> Lunas
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => triggerPrint(tagihan)}
                                                    >
                                                        <Printer className="w-4 h-4 mr-2" /> Cetak Kwitansi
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

            {/* Modal Detail & Proses Pembayaran */}
            <Dialog open={!!activePayTagihan} onOpenChange={(open) => !open && setActivePayTagihan(null)}>
                {activePayTagihan && (
                    <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
                        <DialogHeader>
                            <DialogTitle className="text-xl font-bold flex items-center gap-2">
                                <DollarSign className="w-5 h-5 text-emerald-600 bg-emerald-50 p-0.5 rounded-full" />
                                Proses Pembayaran Pasien
                            </DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4 pt-2">
                            {/* Rincian Identitas Pasien */}
                            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-sm space-y-1">
                                <p><strong>Nama Pasien:</strong> {activePayTagihan.rekamMedis.pasien.nama}</p>
                                <p><strong>No. Rekam Medis:</strong> {activePayTagihan.rekamMedis.pasien.no_rekam_medis}</p>
                                <p><strong>Poliklinik / Dokter:</strong> {activePayTagihan.rekamMedis.antrean.poli.nama_poli} / Dr. {activePayTagihan.rekamMedis.dokter.nama}</p>
                                <p><strong>Diagnosa (ICD-10):</strong> {activePayTagihan.rekamMedis.icd10 ? `${activePayTagihan.rekamMedis.icd10.kode} - ${activePayTagihan.rekamMedis.icd10.deskripsi}` : activePayTagihan.rekamMedis.diagnosa}</p>
                                <p><strong>Tindakan (ICD-9-CM):</strong> {activePayTagihan.rekamMedis.icd9 ? `${activePayTagihan.rekamMedis.icd9.kode} - ${activePayTagihan.rekamMedis.icd9.deskripsi}` : (activePayTagihan.rekamMedis.tindakan || "-")}</p>
                                <p className="flex items-center gap-1.5 mt-1">
                                    <strong>Metode Pembiayaan:</strong> 
                                    {activePayTagihan.rekamMedis.antrean.pembiayaan === 'BPJS' ? (
                                        <span className="text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded text-[10px] font-semibold flex items-center gap-0.5">
                                            <ShieldCheck className="w-3 h-3 text-emerald-600" />
                                            BPJS KESEHATAN (SEP: {activePayTagihan.rekamMedis.antrean.no_sep || "N/A"})
                                        </span>
                                    ) : (
                                        <span className="text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded text-[10px] font-semibold">
                                            UMUM / MANDIRI
                                        </span>
                                    )}
                                </p>
                            </div>

                            {/* Rincian Item Tagihan */}
                            <div className="space-y-2">
                                <Label className="text-xs uppercase text-slate-500 font-bold tracking-wider">Rincian Item Tagihan</Label>
                                <div className="border border-slate-100 rounded-lg overflow-hidden text-sm bg-white shadow-sm">
                                    <div className="grid grid-cols-3 bg-slate-50 p-2.5 font-bold border-b text-slate-700">
                                        <div>Layanan</div>
                                        <div className="text-center">Qty</div>
                                        <div className="text-right">Biaya</div>
                                    </div>
                                    <div className="divide-y text-slate-600">
                                        <div className="grid grid-cols-3 p-2.5">
                                            <div>Konsultasi & Pemeriksaan</div>
                                            <div className="text-center">1</div>
                                            <div className="text-right">{formatRp(activePayTagihan.biaya_periksa)}</div>
                                        </div>
                                        {activePayTagihan.biaya_penunjang > 0 && (
                                            <div className="grid grid-cols-3 p-2.5">
                                                <div>Pemeriksaan Penunjang Medis</div>
                                                <div className="text-center">1</div>
                                                <div className="text-right">{formatRp(activePayTagihan.biaya_penunjang)}</div>
                                            </div>
                                        )}
                                        {activePayTagihan.biaya_operasi > 0 && (
                                            <div className="grid grid-cols-3 p-2.5">
                                                <div>Tindakan Bedah & VK (Operasi)</div>
                                                <div className="text-center">1</div>
                                                <div className="text-right">{formatRp(activePayTagihan.biaya_operasi)}</div>
                                            </div>
                                        )}
                                        {activePayTagihan.rekamMedis.resepItems && activePayTagihan.rekamMedis.resepItems.length > 0 && (
                                            activePayTagihan.rekamMedis.resepItems.map((item, index) => {
                                                if (item.is_racikan) {
                                                    const subTotalUnit = item.racikanItems.reduce((acc, curr) => acc + (curr.jumlah * curr.obat.harga), 0);
                                                    const totalItemCost = subTotalUnit * item.jumlah;
                                                    return (
                                                        <div key={item.id || index} className="p-2.5 text-xs border-b last:border-b-0 space-y-1">
                                                            <div className="grid grid-cols-3 font-semibold text-slate-800">
                                                                <div>[Racikan] {item.nama_racikan}</div>
                                                                <div className="text-center">{item.jumlah}</div>
                                                                <div className="text-right">{formatRp(totalItemCost)}</div>
                                                            </div>
                                                            <div className="pl-3 border-l-2 border-slate-200 text-[10px] text-slate-500 space-y-0.5">
                                                                {item.racikanItems.map((r, rIdx) => (
                                                                    <div key={rIdx} className="flex justify-between">
                                                                        <span>• {r.obat.nama_obat} (x{r.jumlah})</span>
                                                                        <span>{formatRp(r.obat.harga * r.jumlah)}</span>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    );
                                                } else {
                                                    const totalItemCost = (item.obat?.harga || 0) * item.jumlah;
                                                    return (
                                                        <div key={item.id || index} className="grid grid-cols-3 p-2.5 text-xs border-b last:border-b-0">
                                                            <div>{item.obat?.nama_obat}</div>
                                                            <div className="text-center">{item.jumlah}</div>
                                                            <div className="text-right">{formatRp(totalItemCost)}</div>
                                                        </div>
                                                    );
                                                }
                                            })
                                        )}
                                    </div>
                                    <div className="grid grid-cols-2 p-3 font-bold bg-slate-50 border-t border-slate-200 text-slate-800">
                                        <div>Total Biaya Riil</div>
                                        <div className="text-right">{formatRp(activePayTagihan.total_biaya)}</div>
                                    </div>
                                </div>
                            </div>

                            {/* Pembayaran BPJS vs Umum */}
                            {activePayTagihan.rekamMedis.antrean.pembiayaan === 'BPJS' ? (
                                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-sm text-emerald-800 space-y-1">
                                    <p className="font-bold flex items-center gap-1.5 text-emerald-950">
                                        <ShieldCheck className="w-5 h-5 text-emerald-600" />
                                        Tagihan Tercover Penuh!
                                    </p>
                                    <p className="text-xs">Pasien terdaftar sebagai peserta BPJS Kesehatan aktif. Layanan dan obat-obatan ditanggung sepenuhnya oleh jaminan BPJS.</p>
                                    <p className="text-lg font-bold mt-2">Uang yang harus dibayarkan: {formatRp(0)}</p>
                                </div>
                            ) : (
                                <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                                    <div className="flex justify-between items-center text-slate-800 font-bold border-b pb-2 mb-2">
                                        <span>Jumlah Tagihan:</span>
                                        <span className="text-xl text-emerald-600 font-black">{formatRp(activePayTagihan.total_biaya)}</span>
                                    </div>
                                    
                                    <div className="space-y-1.5">
                                        <Label htmlFor="uang_bayar">Uang Bayar Tunai</Label>
                                        <div className="relative">
                                            <Input
                                                id="uang_bayar"
                                                placeholder="Contoh: 100.000"
                                                value={uangBayarText}
                                                onChange={(e) => {
                                                    const rawVal = e.target.value.replace(/[^0-9]/g, "")
                                                    if (!rawVal) {
                                                        setUangBayarText("")
                                                    } else {
                                                        setUangBayarText(new Intl.NumberFormat('id-ID').format(parseFloat(rawVal)))
                                                    }
                                                }}
                                                className="bg-white pl-10 font-bold text-lg text-slate-900"
                                            />
                                            <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-sm">Rp</span>
                                        </div>
                                    </div>

                                    {uangBayar > 0 && (
                                        <div className={`p-2.5 rounded-lg text-sm font-semibold flex justify-between ${
                                            uangKembali >= 0 ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"
                                        }`}>
                                            <span>{uangKembali >= 0 ? "Uang Kembali:" : "Uang Kurang:"}</span>
                                            <span className="font-bold">{formatRp(Math.abs(uangKembali))}</span>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Tombol Aksi */}
                            <div className="flex justify-end gap-2 pt-4 border-t">
                                <Button variant="outline" onClick={() => setActivePayTagihan(null)} disabled={loadingId !== null}>
                                    Batal
                                </Button>
                                <Button 
                                    className="bg-emerald-600 hover:bg-emerald-700" 
                                    onClick={handleLunasSubmit}
                                    disabled={loadingId !== null || (activePayTagihan.rekamMedis.antrean.pembiayaan !== 'BPJS' && uangBayar < activePayTagihan.total_biaya)}
                                >
                                    {loadingId !== null ? "Menyimpan..." : "Konfirmasi Lunas"}
                                </Button>
                            </div>
                        </div>
                    </DialogContent>
                )}
            </Dialog>

            {/* Print Friendly Section (Hidden by default in screen view, triggered dynamically via window.print) */}
            {activePrintTagihan && (
                <div className="hidden print:block print-section p-8 bg-white max-w-2xl mx-auto space-y-6">
                    <div className="flex justify-between items-start border-b-2 border-slate-900 pb-4">
                        <div>
                            <h1 className="text-2xl font-black uppercase tracking-tight text-slate-900">{hospitalName}</h1>
                            <p className="text-xs text-slate-500">{hospitalAddress}</p>
                            <p className="text-xs text-slate-500">Telp: {hospitalPhone}</p>
                        </div>
                        <div className="text-right pl-6 border-l border-slate-300">
                            <h2 className="text-lg font-bold text-slate-800">KWITANSI PEMBAYARAN</h2>
                            <p className="text-xs font-mono text-slate-500 mt-1">ID: {activePrintTagihan.id.substring(0, 10).toUpperCase()}</p>
                            <p className="text-xs text-slate-500">{formatDate(activePrintTagihan.updatedAt)}</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-6 text-xs">
                        <div className="space-y-1">
                            <p className="font-bold text-slate-400 uppercase tracking-wider">PASIEN:</p>
                            <p className="text-sm font-bold text-slate-900">{activePrintTagihan.rekamMedis.pasien.nama}</p>
                            <p>No. RM: {activePrintTagihan.rekamMedis.pasien.no_rekam_medis}</p>
                            {activePrintTagihan.rekamMedis.pasien.alamat && <p>{activePrintTagihan.rekamMedis.pasien.alamat}</p>}
                        </div>
                        <div className="space-y-1 text-right">
                            <p className="font-bold text-slate-400 uppercase tracking-wider">LAYANAN:</p>
                            <p className="font-bold text-slate-900">{activePrintTagihan.rekamMedis.antrean.poli.nama_poli}</p>
                            <p>Dokter: Dr. {activePrintTagihan.rekamMedis.dokter.nama}</p>
                            <p className="flex items-center justify-end gap-1.5 mt-1">
                                <strong>Penjamin:</strong> 
                                {activePrintTagihan.rekamMedis.antrean.pembiayaan === 'BPJS' ? (
                                    <span className="text-emerald-800 font-bold border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 rounded text-[10px]">
                                        BPJS KESEHATAN (SEP: {activePrintTagihan.rekamMedis.antrean.no_sep || "N/A"})
                                    </span>
                                ) : (
                                    <span className="text-blue-800 font-bold border border-blue-300 bg-blue-50 px-1.5 py-0.5 rounded text-[10px]">
                                        MANDIRI
                                    </span>
                                )}
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-6 text-xs border-t pt-4">
                        <div>
                            <p className="font-bold text-slate-400 uppercase tracking-wider">DIAGNOSA (ICD-10):</p>
                            <p className="font-medium text-slate-900">
                                {activePrintTagihan.rekamMedis.icd10 
                                    ? `${activePrintTagihan.rekamMedis.icd10.kode} - ${activePrintTagihan.rekamMedis.icd10.deskripsi}` 
                                    : activePrintTagihan.rekamMedis.diagnosa}
                            </p>
                        </div>
                        <div className="text-right">
                            <p className="font-bold text-slate-400 uppercase tracking-wider">TINDAKAN (ICD-9-CM):</p>
                            <p className="font-medium text-slate-900">
                                {activePrintTagihan.rekamMedis.icd9 
                                    ? `${activePrintTagihan.rekamMedis.icd9.kode} - ${activePrintTagihan.rekamMedis.icd9.deskripsi}` 
                                    : (activePrintTagihan.rekamMedis.tindakan || "-")}
                            </p>
                        </div>
                    </div>

                    <div className="border-y border-slate-900 py-3">
                        <table className="w-full text-xs">
                            <thead>
                                <tr className="border-b border-slate-200 font-bold text-slate-700">
                                    <th className="text-left pb-1">Deskripsi Layanan / Item Obat</th>
                                    <th className="text-center pb-1">Qty</th>
                                    <th className="text-right pb-1">Subtotal</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-slate-600">
                                <tr>
                                    <td className="py-2">Biaya Konsultasi & Pemeriksaan Dokter</td>
                                    <td className="text-center py-2">1</td>
                                    <td className="text-right py-2">{formatRp(activePrintTagihan.biaya_periksa)}</td>
                                </tr>
                                {activePrintTagihan.biaya_penunjang > 0 && (
                                    <tr>
                                        <td className="py-2">Pemeriksaan Penunjang Medis (Lab/Rad)</td>
                                        <td className="text-center py-2">1</td>
                                        <td className="text-right py-2">{formatRp(activePrintTagihan.biaya_penunjang)}</td>
                                    </tr>
                                )}
                                {activePrintTagihan.biaya_operasi > 0 && (
                                    <tr>
                                        <td className="py-2">Tindakan Bedah & VK (Operasi)</td>
                                        <td className="text-center py-2">1</td>
                                        <td className="text-right py-2">{formatRp(activePrintTagihan.biaya_operasi)}</td>
                                    </tr>
                                )}
                                {activePrintTagihan.rekamMedis.resepItems && activePrintTagihan.rekamMedis.resepItems.length > 0 && (
                                    activePrintTagihan.rekamMedis.resepItems.map((item, index) => {
                                        if (item.is_racikan) {
                                            const subTotalUnit = item.racikanItems.reduce((acc, curr) => acc + (curr.jumlah * curr.obat.harga), 0);
                                            const totalItemCost = subTotalUnit * item.jumlah;
                                            return (
                                                <tr key={item.id || index} className="align-top">
                                                    <td className="py-2">
                                                        <div className="font-semibold text-slate-800">[Racikan] {item.nama_racikan}</div>
                                                        <div className="pl-3 border-l border-slate-300 text-[10px] text-slate-500 space-y-0.5 mt-0.5">
                                                            {item.racikanItems.map((r, rIdx) => (
                                                                <div key={rIdx}>
                                                                    • {r.obat.nama_obat} (x{r.jumlah}) @ {formatRp(r.obat.harga)}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </td>
                                                    <td className="text-center py-2">{item.jumlah}</td>
                                                    <td className="text-right py-2">{formatRp(totalItemCost)}</td>
                                                </tr>
                                            );
                                        } else {
                                            const totalItemCost = (item.obat?.harga || 0) * item.jumlah;
                                            return (
                                                <tr key={item.id || index}>
                                                    <td className="py-2">Obat: {item.obat?.nama_obat}</td>
                                                    <td className="text-center py-2">{item.jumlah}</td>
                                                    <td className="text-right py-2">{formatRp(totalItemCost)}</td>
                                                </tr>
                                            );
                                        }
                                    })
                                )}
                            </tbody>
                            <tfoot>
                                <tr className="border-t border-slate-950 font-bold text-slate-900">
                                    <td colSpan={2} className="pt-2.5 text-slate-500 uppercase tracking-wider">Total Biaya Riil</td>
                                    <td className="pt-2.5 text-right">{formatRp(activePrintTagihan.total_biaya)}</td>
                                </tr>
                                <tr className="font-bold text-slate-900">
                                    <td colSpan={2} className="pt-1 text-slate-500 uppercase tracking-wider">
                                        {activePrintTagihan.rekamMedis.antrean.pembiayaan === 'BPJS' ? 'Ditanggung BPJS Kesehatan' : 'Total Dibayar (Mandiri)'}
                                    </td>
                                    <td className="pt-1 text-right text-base text-emerald-700">
                                        {formatRp(activePrintTagihan.rekamMedis.antrean.pembiayaan === 'BPJS' ? 0 : activePrintTagihan.total_biaya)}
                                    </td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>

                    <div className="flex justify-between items-end pt-8">
                        <div className="text-[10px] italic text-slate-400">
                            * Kwitansi ini diterbitkan secara sah oleh SIMRS Professional. Simpan sebagai bukti transaksi.
                        </div>
                        <div className="text-center border-t border-slate-900 w-40 pt-1 text-xs">
                            <p className="font-bold uppercase">Kasir SIMRS</p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
