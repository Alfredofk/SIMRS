"use client"

import { useState } from "react"
import { updateStatusAntrean } from "@/actions/antrean"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import FormRekamMedis from "./FormRekamMedis"
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Search, X } from "lucide-react"

// Tipe data berdasarkan model Prisma yang di-include
type AntreanExpanded = {
    id: string
    no_antrean: number
    tanggal: Date
    status: string
    pasien: {
        id: string
        no_rekam_medis: string
        nama: string
        tgl_lahir: Date
    }
    dokter: {
        id: string
        nama: string
    }
    poli: {
        id: string
        nama_poli: string
    }
}

type Obat = { id: string; nama_obat: string; harga: number; stok: number }

export default function PemeriksaanClient({
    initialData,
    listObat
}: {
    initialData: AntreanExpanded[],
    listObat: Obat[]
}) {
    const [selectedAntrean, setSelectedAntrean] = useState<AntreanExpanded | null>(null)
    const [isFormOpen, setIsFormOpen] = useState(false)

    // Filter states
    const [searchQuery, setSearchQuery] = useState("")
    const [filterStatus, setFilterStatus] = useState("ALL")

    const filteredData = initialData.filter(antrean => {
        const matchesSearch = antrean.pasien.nama.toLowerCase().includes(searchQuery.toLowerCase()) || 
                              antrean.pasien.no_rekam_medis.toLowerCase().includes(searchQuery.toLowerCase())
        const matchesStatus = filterStatus === "ALL" || antrean.status === filterStatus
        
        return matchesSearch && matchesStatus
    })

    const resetFilters = () => {
        setSearchQuery("")
        setFilterStatus("ALL")
    }

    async function handlePanggil(id: string) {
        // Ubah status jadi DIPANGGIL
        await updateStatusAntrean(id, "DIPANGGIL")
    }

    function openFormPemeriksaan(antrean: AntreanExpanded) {
        setSelectedAntrean(antrean)
        setIsFormOpen(true)
    }

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight text-slate-900">Modul Pemeriksaan (EMR)</h2>
                    <p className="text-slate-500">Daftar antrean pasien hari ini untuk diperiksa</p>
                </div>
            </div>

            <div className="flex flex-col md:flex-row gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <Input 
                        placeholder="Cari Nama Pasien atau No. RM..." 
                        className="pl-10"
                        value={searchQuery}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
                    />
                </div>
                <div className="flex gap-2">
                    <Select value={filterStatus} onValueChange={setFilterStatus}>
                        <SelectTrigger className="w-[180px]">
                            <SelectValue placeholder="Semua Status" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="ALL">Semua Status</SelectItem>
                            <SelectItem value="MENUNGGU">Menunggu</SelectItem>
                            <SelectItem value="DIPANGGIL">Dipanggil</SelectItem>
                            <SelectItem value="SELESAI">Selesai</SelectItem>
                        </SelectContent>
                    </Select>

                    {(searchQuery || filterStatus !== "ALL") && (
                        <Button variant="ghost" size="icon" onClick={resetFilters}>
                            <X className="w-4 h-4" />
                        </Button>
                    )}
                </div>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Antrean Pasien</CardTitle>
                    <CardDescription>Menampilkan pasien status MENUNGGU dan DIPANGGIL.</CardDescription>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>No Antrean</TableHead>
                                <TableHead>Poli & Dokter</TableHead>
                                <TableHead>No RM</TableHead>
                                <TableHead>Nama Pasien</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead className="text-right">Aksi</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredData.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={6} className="text-center text-slate-500 py-6">
                                        {initialData.length === 0 ? "Tidak ada antrean pasien saat ini" : "Tidak ada data yang cocok dengan filter"}
                                    </TableCell>
                                </TableRow>
                            ) : (
                                filteredData.map((antrean) => (
                                    <TableRow key={antrean.id}>
                                        <TableCell>
                                            <span className="font-bold text-lg">{antrean.no_antrean}</span>
                                        </TableCell>
                                        <TableCell>
                                            <div className="font-medium">{antrean.poli.nama_poli}</div>
                                            <div className="text-xs text-slate-500">Dr. {antrean.dokter.nama}</div>
                                        </TableCell>
                                        <TableCell className="font-medium text-blue-600">{antrean.pasien.no_rekam_medis}</TableCell>
                                        <TableCell>{antrean.pasien.nama}</TableCell>
                                        <TableCell>
                                            <Badge variant={antrean.status === 'MENUNGGU' ? 'secondary' : 'default'}
                                                className={antrean.status === 'DIPANGGIL' ? 'bg-amber-500' : ''}>
                                                {antrean.status}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-right space-x-2">
                                            {antrean.status === 'MENUNGGU' && (
                                                <Button size="sm" variant="outline" onClick={() => handlePanggil(antrean.id)}>
                                                    Panggil Pasien
                                                </Button>
                                            )}
                                            {(antrean.status === 'DIPANGGIL' || antrean.status === 'MENUNGGU') && (
                                                <Button size="sm" onClick={() => openFormPemeriksaan(antrean)}>
                                                    Periksa Form
                                                </Button>
                                            )}
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

            <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
                {selectedAntrean && (
                    <FormRekamMedis
                        antrean={selectedAntrean}
                        listObat={listObat}
                        onClose={() => setIsFormOpen(false)}
                    />
                )}
            </Dialog>
        </div>
    )
}
