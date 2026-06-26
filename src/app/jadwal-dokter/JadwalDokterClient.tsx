"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { 
    Search, Plus, Calendar, Clock, Trash2, 
    User, Stethoscope, ChevronRight, X, ShieldAlert 
} from "lucide-react"
import { createJadwalPraktek, deleteJadwalPraktek } from "@/actions/jadwal-dokter"

type Jadwal = {
    id: string
    id_dokter: string
    hari: string
    jam_mulai: string
    jam_selesai: string
    dokter: {
        nama: string
        spesialisasi: string
        poli: {
            nama_poli: string
        }
    }
}

type Doctor = {
    id: string
    nama: string
    spesialisasi: string
    poli: {
        nama_poli: string
    }
}

interface Props {
    initialData: Jadwal[]
    listDokter: Doctor[]
}

export default function JadwalDokterClient({ initialData, listDokter }: Props) {
    const router = useRouter()
    const { data: session } = useSession()
    const userRole = session?.user?.role || "GUEST"
    const isAdmin = userRole === "ADMIN"

    // Search and filters
    const [searchQuery, setSearchQuery] = useState("")
    const [filterDay, setFilterDay] = useState("ALL") // ALL, SENIN, etc.

    // Modal state
    const [isAddOpen, setIsAddOpen] = useState(false)
    const [selectedDocId, setSelectedDocId] = useState("")
    const [selectedDay, setSelectedDay] = useState("SENIN")
    const [jamMulai, setJamMulai] = useState("08:00")
    const [jamSelesai, setJamSelesai] = useState("14:00")
    const [submitting, setSubmitting] = useState(false)

    // Filtered schedules
    const filteredSchedules = initialData.filter(item => {
        const matchesSearch = item.dokter.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
                              item.dokter.poli.nama_poli.toLowerCase().includes(searchQuery.toLowerCase())
        const matchesDay = filterDay === "ALL" || item.hari === filterDay
        return matchesSearch && matchesDay
    })

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!selectedDocId || !selectedDay || !jamMulai || !jamSelesai) {
            alert("Harap lengkapi semua kolom.")
            return
        }

        setSubmitting(true)
        const res = await createJadwalPraktek({
            id_dokter: selectedDocId,
            hari: selectedDay,
            jam_mulai: jamMulai,
            jam_selesai: jamSelesai
        })
        setSubmitting(false)

        if (res.error) {
            alert(res.error)
        } else {
            setIsAddOpen(false)
            setSelectedDocId("")
            router.refresh()
        }
    }

    const handleDelete = async (id: string) => {
        if (!window.confirm("Apakah Anda yakin ingin menghapus jadwal praktek ini?")) return
        const res = await deleteJadwalPraktek(id)
        if (res.error) {
            alert(res.error)
        } else {
            router.refresh()
        }
    }

    const DAYS = ["SENIN", "SELASA", "RABU", "KAMIS", "JUMAT", "SABTU", "MINGGU"]

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-3xl font-extrabold tracking-tight text-slate-900">Jadwal Praktek Dokter</h2>
                    <p className="text-slate-500 mt-1">Jadwal operasional pelayanan Poliklinik Rawat Jalan SIMRS</p>
                </div>
                {isAdmin && (
                    <Button onClick={() => setIsAddOpen(true)} className="bg-blue-600 hover:bg-blue-700 text-white font-semibold">
                        <Plus className="w-4 h-4 mr-2" /> Tambah Jadwal
                    </Button>
                )}
            </div>

            {/* Filters */}
            <div className="flex flex-col md:flex-row gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="flex-1 relative w-full">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <Input
                        placeholder="Cari berdasarkan nama dokter atau poliklinik..."
                        className="pl-10 border-slate-200 w-full"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>
                <div className="flex gap-2">
                    <Select value={filterDay} onValueChange={setFilterDay}>
                        <SelectTrigger className="w-[180px]">
                            <SelectValue placeholder="Semua Hari" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="ALL">Semua Hari</SelectItem>
                            {DAYS.map(d => (
                                <SelectItem key={d} value={d}>{d}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    {(searchQuery || filterDay !== "ALL") && (
                        <Button variant="ghost" size="icon" onClick={() => { setSearchQuery(""); setFilterDay("ALL"); }}>
                            <X className="w-4 h-4" />
                        </Button>
                    )}
                </div>
            </div>

            {/* Schedule List Table */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-lg">Jadwal Dinas Aktif</CardTitle>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Hari Kerja</TableHead>
                                <TableHead>Nama Dokter</TableHead>
                                <TableHead>Spesialisasi</TableHead>
                                <TableHead>Unit Poliklinik</TableHead>
                                <TableHead>Jam Praktik</TableHead>
                                {isAdmin && <TableHead className="text-right">Aksi</TableHead>}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredSchedules.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={isAdmin ? 6 : 5} className="text-center py-10 text-slate-400 italic">
                                        Tidak ada jadwal praktik dokter yang cocok.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                filteredSchedules.map((item) => (
                                    <TableRow key={item.id} className="hover:bg-slate-50/50">
                                        <TableCell>
                                            <Badge className="bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase font-bold text-xs py-0.5">
                                                {item.hari}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="font-semibold text-slate-900">
                                            Dr. {item.dokter.nama}
                                        </TableCell>
                                        <TableCell className="text-slate-600 font-medium">
                                            {item.dokter.spesialisasi}
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant="secondary" className="font-semibold">
                                                {item.dokter.poli.nama_poli}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="font-mono text-sm font-semibold text-slate-700">
                                            <Clock className="w-3.5 h-3.5 inline mr-1 text-slate-400" />
                                            {item.jam_mulai} - {item.jam_selesai}
                                        </TableCell>
                                        {isAdmin && (
                                            <TableCell className="text-right">
                                                <Button 
                                                    onClick={() => handleDelete(item.id)} 
                                                    variant="ghost" 
                                                    className="text-red-500 hover:text-red-700 hover:bg-red-50"
                                                    size="sm"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </Button>
                                            </TableCell>
                                        )}
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

            {/* Modal: Tambah Jadwal */}
            <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
                <DialogContent className="sm:max-w-[420px]">
                    <DialogHeader>
                        <DialogTitle>Tambah Jadwal Praktik Dokter</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleCreate} className="space-y-4 pt-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="jp-dokter">Pilih Dokter</Label>
                            <Select value={selectedDocId} onValueChange={setSelectedDocId}>
                                <SelectTrigger id="jp-dokter">
                                    <SelectValue placeholder="Pilih dokter..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {listDokter.map((d) => (
                                        <SelectItem key={d.id} value={d.id}>
                                            Dr. {d.nama} ({d.poli.nama_poli})
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="jp-hari">Hari Kerja</Label>
                            <Select value={selectedDay} onValueChange={setSelectedDay}>
                                <SelectTrigger id="jp-hari">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {DAYS.map(d => (
                                        <SelectItem key={d} value={d}>{d}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="jp-mulai">Jam Mulai</Label>
                                <Input 
                                    id="jp-mulai" 
                                    value={jamMulai} 
                                    onChange={(e) => setJamMulai(e.target.value)} 
                                    placeholder="08:00" 
                                    required 
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="jp-selesai">Jam Selesai</Label>
                                <Input 
                                    id="jp-selesai" 
                                    value={jamSelesai} 
                                    onChange={(e) => setJamSelesai(e.target.value)} 
                                    placeholder="14:00" 
                                    required 
                                />
                            </div>
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>
                                Batal
                            </Button>
                            <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white font-semibold" disabled={submitting}>
                                {submitting ? "Menyimpan..." : "Simpan Jadwal"}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    )
}
