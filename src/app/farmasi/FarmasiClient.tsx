"use client"

import { useState } from "react"
import { prosesBiayaObat } from "@/actions/farmasi"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Search, X } from "lucide-react"

type RekamMedisPending = {
    id: string
    createdAt: Date
    pasien: { nama: string, no_rekam_medis: string }
    dokter: { nama: string }
    tagihan: { id: string } | null
    resepItems: {
        obat: { nama_obat: string; harga: number; no_batch?: string | null; tgl_kadaluarsa?: Date | null } | null;
        jumlah: number;
        aturan_pakai: string | null;
        is_racikan: boolean;
        nama_racikan: string | null;
        racikanItems: {
            obat: { nama_obat: string; harga: number; no_batch?: string | null; tgl_kadaluarsa?: Date | null };
            jumlah: number;
        }[]
    }[]
}

export default function FarmasiClient({ initialData }: { initialData: RekamMedisPending[] }) {
    const [selectedResep, setSelectedResep] = useState<RekamMedisPending | null>(null)
    const [isOpen, setIsOpen] = useState(false)
    const [loading, setLoading] = useState(false)
    const [errorMsg, setErrorMsg] = useState("")

    // Filter states
    const [searchQuery, setSearchQuery] = useState("")

    const filteredData = initialData.filter(resep => {
        return resep.pasien.nama.toLowerCase().includes(searchQuery.toLowerCase()) || 
               resep.pasien.no_rekam_medis.toLowerCase().includes(searchQuery.toLowerCase())
    })

    function openProsesDialog(resep: RekamMedisPending) {
        setSelectedResep(resep)
        setIsOpen(true)
    }

    async function onSubmit(formData: FormData) {
        setLoading(true)
        setErrorMsg("")

        if (selectedResep?.tagihan?.id) {
            formData.append("id_tagihan", selectedResep.tagihan.id)
            const res = await prosesBiayaObat(formData)
            if (res.error) {
                setErrorMsg(res.error)
            } else {
                setIsOpen(false)
            }
        } else {
            setErrorMsg("Data tagihan tidak valid.")
        }

        setLoading(false)
    }

    const formatDate = (date: Date) => {
        return new Date(date).toLocaleString('id-ID', {
            day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
        })
    }

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight text-slate-900">Farmasi & Obat</h2>
                    <p className="text-slate-500">Daftar resep dari dokter yang perlu diproses</p>
                </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm relative">
                <Search className="absolute left-7 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input 
                    placeholder="Cari Nama Pasien atau No. RM..." 
                    className="pl-10"
                    value={searchQuery}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                    <Button 
                        variant="ghost" 
                        size="icon" 
                        className="absolute right-6 top-1/2 -translate-y-1/2"
                        onClick={() => setSearchQuery("")}
                    >
                        <X className="w-4 h-4" />
                    </Button>
                )}
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Antrean Resep Obat</CardTitle>
                    <CardDescription>Pasien yang menunggu pengambilan obat pasca pemeriksaan.</CardDescription>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Tanggal & Jam</TableHead>
                                <TableHead>No RM</TableHead>
                                <TableHead>Nama Pasien</TableHead>
                                <TableHead>Dokter Pemeriksa</TableHead>
                                <TableHead>Resep</TableHead>
                                <TableHead className="text-right">Aksi</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredData.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={6} className="text-center text-slate-500 py-6">
                                        {initialData.length === 0 ? "Belum ada antrean resep obat hari ini" : "Tidak ada data yang cocok dengan pencarian"}
                                    </TableCell>
                                </TableRow>
                            ) : (
                                filteredData.map((resep) => (
                                    <TableRow key={resep.id}>
                                        <TableCell>{formatDate(resep.createdAt)}</TableCell>
                                        <TableCell className="font-semibold text-blue-600">{resep.pasien.no_rekam_medis}</TableCell>
                                        <TableCell className="font-medium text-slate-900">{resep.pasien.nama}</TableCell>
                                        <TableCell>Dr. {resep.dokter.nama}</TableCell>
                                        <TableCell>
                                            <div className="space-y-1">
                                                {resep.resepItems.map((item, idx) => (
                                                    <div key={idx} className="text-xs bg-slate-100 p-1.5 rounded space-y-0.5">
                                                        {item.is_racikan ? (
                                                            <div>
                                                                <span className="font-semibold text-blue-700">Racikan: {item.nama_racikan}</span>
                                                                <span className="text-slate-500 ml-1">x{item.jumlah}</span>
                                                                <div className="pl-2 border-l border-blue-200 text-[10px] text-slate-600 mt-0.5 space-y-0.5">
                                                                    {item.racikanItems.map((r, rIdx) => (
                                                                        <div key={rIdx}>
                                                                            • {r.obat.nama_obat} (x{r.jumlah})
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <div>
                                                                <span className="font-medium text-slate-800">{item.obat?.nama_obat}</span>
                                                                <span className="text-slate-500 ml-1">x{item.jumlah}</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <Button size="sm" onClick={() => openProsesDialog(resep)}>Detail & Proses</Button>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

            <Dialog open={isOpen} onOpenChange={setIsOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Kalkulasi Biaya Resep Obat</DialogTitle>
                    </DialogHeader>
                    {selectedResep && (
                        <form action={onSubmit} className="space-y-4 pt-2">
                            {errorMsg && <p className="text-red-500 text-sm">{errorMsg}</p>}

                            <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 text-sm space-y-3">
                                <p><strong>Pasien:</strong> {selectedResep.pasien.nama} ({selectedResep.pasien.no_rekam_medis})</p>
                                <div className="space-y-2">
                                    <strong className="text-blue-700">Daftar Obat (E-Resep):</strong>
                                    <div className="bg-white rounded border divide-y max-h-60 overflow-y-auto">
                                        {selectedResep.resepItems.map((item, idx) => {
                                            if (item.is_racikan) {
                                                const subTotalUnit = item.racikanItems.reduce((acc, curr) => acc + (curr.jumlah * curr.obat.harga), 0);
                                                const totalItemCost = subTotalUnit * item.jumlah;
                                                return (
                                                    <div key={idx} className="p-3 text-xs space-y-2 border-b last:border-b-0">
                                                        <div className="flex justify-between items-start">
                                                            <div>
                                                                <span className="font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded mr-1.5 text-[10px]">Racikan</span>
                                                                <span className="font-bold text-slate-800">{item.nama_racikan}</span>
                                                                <div className="text-slate-500 italic mt-0.5">{item.aturan_pakai}</div>
                                                            </div>
                                                            <div className="text-right">
                                                                <div>{item.jumlah} x Rp {subTotalUnit.toLocaleString()}</div>
                                                                <div className="font-semibold text-blue-600">Rp {totalItemCost.toLocaleString()}</div>
                                                            </div>
                                                        </div>
                                                        <div className="pl-3 border-l-2 border-blue-200 bg-slate-50/50 p-2 rounded space-y-1">
                                                            <div className="text-[9px] uppercase font-bold text-slate-400">Komponen Racikan:</div>
                                                            {item.racikanItems.map((r, rIdx) => (
                                                                <div key={rIdx} className="flex justify-between text-[11px] text-slate-700">
                                                                    <div>
                                                                        <span className="font-medium">{r.obat.nama_obat}</span>
                                                                        <span className="text-slate-400 ml-1">({r.jumlah} x Rp {r.obat.harga.toLocaleString()})</span>
                                                                        <div className="text-[10px] text-slate-400 flex gap-2">
                                                                            <span>Batch: {r.obat.no_batch || "-"}</span>
                                                                            <span>•</span>
                                                                            <span>Exp: {r.obat.tgl_kadaluarsa ? new Date(r.obat.tgl_kadaluarsa).toLocaleDateString('id-ID', { year: 'numeric', month: 'short' }) : "-"}</span>
                                                                        </div>
                                                                    </div>
                                                                    <div className="font-medium text-slate-900">
                                                                        Rp {(r.jumlah * r.obat.harga).toLocaleString()}
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                );
                                            } else {
                                                const totalItemCost = item.jumlah * (item.obat?.harga || 0);
                                                return (
                                                    <div key={idx} className="p-3 text-xs flex justify-between items-start border-b last:border-b-0">
                                                        <div>
                                                            <div className="font-bold text-slate-800">{item.obat?.nama_obat}</div>
                                                            <div className="text-slate-500 italic mt-0.5">{item.aturan_pakai}</div>
                                                            <div className="text-[10px] text-slate-400 flex gap-2 mt-0.5">
                                                                <span>Batch: {item.obat?.no_batch || "-"}</span>
                                                                <span>•</span>
                                                                <span>Exp: {item.obat?.tgl_kadaluarsa ? new Date(item.obat.tgl_kadaluarsa).toLocaleDateString('id-ID', { year: 'numeric', month: 'short' }) : "-"}</span>
                                                            </div>
                                                        </div>
                                                        <div className="text-right">
                                                            <div>{item.jumlah} x Rp {(item.obat?.harga || 0).toLocaleString()}</div>
                                                            <div className="font-semibold text-blue-600">Rp {totalItemCost.toLocaleString()}</div>
                                                        </div>
                                                    </div>
                                                );
                                            }
                                        })}
                                    </div>
                                    <div className="text-right pt-1 font-bold text-slate-900 border-t">
                                        Total Estimasi: Rp {selectedResep.resepItems.reduce((acc, curr) => {
                                            if (curr.is_racikan) {
                                                const subTotalUnit = curr.racikanItems.reduce((sum, sub) => sum + (sub.jumlah * sub.obat.harga), 0);
                                                return acc + (subTotalUnit * curr.jumlah);
                                            }
                                            return acc + (curr.jumlah * (curr.obat?.harga || 0));
                                        }, 0).toLocaleString()}
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="biaya_obat">Total Tagihan Obat (Rp)</Label>
                                <Input
                                    id="biaya_obat"
                                    name="biaya_obat"
                                    type="number"
                                    defaultValue={selectedResep.resepItems.reduce((acc, curr) => {
                                        if (curr.is_racikan) {
                                            const subTotalUnit = curr.racikanItems.reduce((sum, sub) => sum + (sub.jumlah * sub.obat.harga), 0);
                                            return acc + (subTotalUnit * curr.jumlah);
                                        }
                                        return acc + (curr.jumlah * (curr.obat?.harga || 0));
                                    }, 0)}
                                    placeholder="Total perhitungan harga obat (Mis: 150000)"
                                    required
                                />
                                <p className="text-xs text-slate-500">
                                    Total nominal uang obat ini akan ditambahkan ke Tagihan Kasir pasien.
                                </p>
                            </div>

                            <Button type="submit" className="w-full" disabled={loading}>
                                {loading ? "Menyimpan..." : "Kirim Tagihan ke Kasir"}
                            </Button>
                        </form>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    )
}
