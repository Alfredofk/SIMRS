"use client"

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { ArrowUpRight, ArrowDownLeft, History, Search, X } from "lucide-react"
import { useState } from "react"

type LogEntry = {
    id: string
    id_obat: string
    perubahan: number
    keterangan: string | null
    createdAt: Date
    obat: { nama_obat: string; kode_obat: string }
}

export default function HistoryClient({ initialData }: { initialData: LogEntry[] }) {
    const [searchQuery, setSearchQuery] = useState("")
    const [filterType, setFilterType] = useState("ALL")

    const filteredData = initialData.filter(log => {
        const matchesSearch = log.obat.nama_obat.toLowerCase().includes(searchQuery.toLowerCase()) || 
                              log.obat.kode_obat.toLowerCase().includes(searchQuery.toLowerCase())
        const matchesType = filterType === "ALL" || 
                           (filterType === "IN" && log.perubahan > 0) || 
                           (filterType === "OUT" && log.perubahan < 0)
        
        return matchesSearch && matchesType
    })

    const formatDate = (date: Date) => {
        return new Date(date).toLocaleString('id-ID', {
            day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
        })
    }

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight text-slate-900">Riwayat Pergerakan Stok (Audit Trail)</h2>
                    <p className="text-slate-500">Seluruh catatan mutasi obat otomatis maupun manual</p>
                </div>
            </div>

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
                    <Select value={filterType} onValueChange={setFilterType}>
                        <SelectTrigger className="w-[180px]">
                            <SelectValue placeholder="Semua Tipe" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="ALL">Semua Tipe</SelectItem>
                            <SelectItem value="IN">Stok Masuk (+)</SelectItem>
                            <SelectItem value="OUT">Stok Keluar (-)</SelectItem>
                        </SelectContent>
                    </Select>

                    {(searchQuery || filterType !== "ALL") && (
                        <Button variant="ghost" size="icon" onClick={() => { setSearchQuery(""); setFilterType("ALL"); }}>
                            <X className="w-4 h-4" />
                        </Button>
                    )}
                </div>
            </div>

            <Card>
                <CardHeader>
                    <div className="flex items-center gap-2">
                        <History className="w-5 h-5 text-blue-600" />
                        <CardTitle>Log Aktivitas Inventori</CardTitle>
                    </div>
                    <CardDescription>Menampilkan kapan obat keluar (Resep) atau masuk ke sistem.</CardDescription>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Tanggal & Waktu</TableHead>
                                <TableHead>Obat</TableHead>
                                <TableHead>Tipe</TableHead>
                                <TableHead>Jumlah</TableHead>
                                <TableHead>Keterangan</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredData.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={5} className="text-center py-10 text-slate-400 italic">
                                        {initialData.length === 0 ? "Belum ada riwayat pergerakan stok." : "Tidak ada data yang cocok dengan filter."}
                                    </TableCell>
                                </TableRow>
                            ) : (
                                filteredData.map((log) => (
                                    <TableRow key={log.id}>
                                        <TableCell className="text-sm">{formatDate(log.createdAt)}</TableCell>
                                        <TableCell>
                                            <div className="font-semibold text-slate-900">{log.obat.nama_obat}</div>
                                            <div className="text-[10px] text-slate-500">{log.obat.kode_obat}</div>
                                        </TableCell>
                                        <TableCell>
                                            {log.perubahan > 0 ? (
                                                <Badge className="bg-green-100 text-green-700 hover:bg-green-100 border-green-200">
                                                    <ArrowUpRight className="w-3 h-3 mr-1" /> Stok Masuk
                                                </Badge>
                                            ) : (
                                                <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100 border-amber-200">
                                                    <ArrowDownLeft className="w-3 h-3 mr-1" /> Stok Keluar
                                                </Badge>
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            <span className={`font-bold ${log.perubahan > 0 ? 'text-green-600' : 'text-amber-600'}`}>
                                                {log.perubahan > 0 ? `+${log.perubahan}` : log.perubahan}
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
        </div>
    )
}
