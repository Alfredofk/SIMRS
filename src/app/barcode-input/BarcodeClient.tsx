"use client"

import { useState, useRef, useEffect } from "react"
import { useSession } from "next-auth/react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { 
    Barcode, 
    Trash2, Save, User, Plus 
} from "lucide-react"
import { findPatientByBarcode, submitBarcodeInput } from "@/actions/barcode"

type Obat = {
    id: string
    kode_obat: string
    nama_obat: string
    harga: number
    stok: number
    stok_minimal: number
    jenis: string
}

type QueuedItem = {
    id_obat?: string
    nama: string
    jenis: "TINDAKAN" | "OBAT" | "BHP"
    harga: number
    jumlah: number
    aturan_pakai?: string
    stokMax?: number
}

interface BarcodeClientProps {
    listObat: Obat[]
}

interface PatientData {
    type: "RANAP" | "RALAN"
    id: string
    no_rawat: string
    pasien_nama: string
    no_rekam_medis: string
    nik: string
    info_layanan: string
    dokter_nama: string
    id_pasien: string
    id_dokter: string
}

export default function BarcodeClient({ listObat }: BarcodeClientProps) {
    const { data: session } = useSession()
    
    // Scanner states
    const [searchCode, setSearchCode] = useState("")
    const [patient, setPatient] = useState<PatientData | null>(null)
    const [loading, setLoading] = useState(false)
    const [errorMsg, setErrorMsg] = useState("")
    
    // Form input states
    const [queuedItems, setQueuedItems] = useState<QueuedItem[]>([])
    
    // Input fields state
    const [tindakanNama, setTindakanNama] = useState("")
    const [tindakanHarga, setTindakanHarga] = useState(0)
    
    const [selectedObatId, setSelectedObatId] = useState("")
    const [obatQty, setObatQty] = useState(1)
    const [obatAturan, setObatAturan] = useState("3x1 Sehari (Sesudah Makan)")
    
    const [selectedBhpId, setSelectedBhpId] = useState("")
    const [bhpQty, setBhpQty] = useState(1)
    
    const [submitting, setSubmitting] = useState(false)
    const scanInputRef = useRef<HTMLInputElement>(null)

    // Focus input on load
    useEffect(() => {
        scanInputRef.current?.focus()
    }, [])

    const handleSearch = async (e: React.FormEvent) => {
        e.preventDefault()
        const code = searchCode.trim()
        if (!code) return

        setLoading(true)
        setErrorMsg("")
        setPatient(null)
        setQueuedItems([])
        
        try {
            const res = await findPatientByBarcode(code)
            if (res.error) {
                setErrorMsg(res.error)
            } else {
                setPatient(res.data as PatientData)
                setSearchCode("") // Clear search for next potential input, or keep it
            }
        } catch {
            setErrorMsg("Gagal melakukan pencarian")
        } finally {
            setLoading(false)
            scanInputRef.current?.focus()
        }
    }

    const addTindakan = (e: React.FormEvent) => {
        e.preventDefault()
        if (!tindakanNama.trim()) return
        
        const newItem: QueuedItem = {
            nama: tindakanNama,
            jenis: "TINDAKAN",
            harga: tindakanHarga,
            jumlah: 1
        }
        
        setQueuedItems([...queuedItems, newItem])
        setTindakanNama("")
        setTindakanHarga(0)
    }

    const addObat = (e: React.FormEvent) => {
        e.preventDefault()
        const obat = listObat.find(o => o.id === selectedObatId)
        if (!obat) return
        
        if (obat.stok < obatQty) {
            alert(`Stok obat ${obat.nama_obat} tidak mencukupi (sisa: ${obat.stok})`)
            return
        }

        const newItem: QueuedItem = {
            id_obat: obat.id,
            nama: obat.nama_obat,
            jenis: "OBAT",
            harga: obat.harga,
            jumlah: obatQty,
            aturan_pakai: obatAturan,
            stokMax: obat.stok
        }

        setQueuedItems([...queuedItems, newItem])
        setSelectedObatId("")
        setObatQty(1)
        setObatAturan("3x1 Sehari (Sesudah Makan)")
    }

    const addBhp = (e: React.FormEvent) => {
        e.preventDefault()
        const bhp = listObat.find(o => o.id === selectedBhpId)
        if (!bhp) return

        if (bhp.stok < bhpQty) {
            alert(`Stok BHP ${bhp.nama_obat} tidak mencukupi (sisa: ${bhp.stok})`)
            return
        }

        const newItem: QueuedItem = {
            id_obat: bhp.id,
            nama: bhp.nama_obat,
            jenis: "BHP",
            harga: bhp.harga,
            jumlah: bhpQty,
            stokMax: bhp.stok
        }

        setQueuedItems([...queuedItems, newItem])
        setSelectedBhpId("")
        setBhpQty(1)
    }

    const removeItem = (index: number) => {
        setQueuedItems(queuedItems.filter((_, idx) => idx !== index))
    }

    const handleSave = async () => {
        if (!patient || queuedItems.length === 0) return
        
        setSubmitting(true)
        try {
            const res = await submitBarcodeInput(
                patient.type,
                patient.id,
                queuedItems,
                session?.user?.name || "Sistem Barcode"
            )

            if (res.error) {
                alert(res.error)
            } else {
                alert("Data berhasil disimpan ke Rekam Medis / Admisi!")
                setPatient(null)
                setQueuedItems([])
                setSearchCode("")
                scanInputRef.current?.focus()
            }
        } catch {
            alert("Terjadi kesalahan saat menyimpan data.")
        } finally {
            setSubmitting(false)
        }
    }

    const totalBiaya = queuedItems.reduce((sum, item) => {
        return sum + (item.jenis === "TINDAKAN" ? item.harga : (item.harga * item.jumlah))
    }, 0)

    const filteredObat = listObat.filter(o => o.jenis === "OBAT")
    const filteredBhp = listObat.filter(o => o.jenis === "BHP" || o.jenis === "ALKES")

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2">
                    <Barcode className="w-8 h-8 text-indigo-600" /> Input Cepat Barcode No. Rawat
                </h2>
                <p className="text-slate-500 mt-1">
                    Scan barcode gelang pasien, slip registrasi, atau masukkan nomor rekam medis untuk input cepat tindakan, obat, dan BHP.
                </p>
            </div>

            {/* Scan Box */}
            <Card className="border-2 border-dashed border-indigo-200 bg-slate-50/50 shadow-sm">
                <CardContent className="pt-6">
                    <form onSubmit={handleSearch} className="flex gap-3 max-w-2xl mx-auto items-center">
                        <div className="relative flex-1">
                            <Barcode className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-indigo-400" />
                            <Input
                                ref={scanInputRef}
                                type="text"
                                placeholder="Arahkan scanner ke sini, scan Gelang Pasien/SEP/Admisi..."
                                className="pl-11 h-12 text-base font-semibold border-indigo-200 focus-visible:ring-indigo-500 bg-white"
                                value={searchCode}
                                onChange={(e) => setSearchCode(e.target.value)}
                                disabled={loading}
                            />
                        </div>
                        <Button type="submit" disabled={loading} className="h-12 px-6 bg-indigo-600 hover:bg-indigo-700 text-white font-bold">
                            {loading ? "Mencari..." : "Cari Pasien"}
                        </Button>
                    </form>
                    {errorMsg && (
                        <div className="mt-4 text-center text-sm font-semibold text-rose-600 bg-rose-50 p-2.5 rounded-lg border border-rose-100 max-w-2xl mx-auto">
                            {errorMsg}
                        </div>
                    )}
                </CardContent>
            </Card>

            {patient && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Patient Info Card */}
                    <Card className="shadow-md border border-slate-200 lg:col-span-1 h-fit">
                        <CardHeader className="bg-slate-900 text-white rounded-t-xl py-4">
                            <CardTitle className="text-lg flex items-center gap-2">
                                <User className="w-5 h-5 text-indigo-300" /> Informasi Pasien
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-4 space-y-4">
                            <div>
                                <Label className="text-xs text-slate-500">Nama Pasien</Label>
                                <div className="text-base font-bold text-slate-900">{patient.pasien_nama}</div>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <Label className="text-xs text-slate-500">No. RM</Label>
                                    <div className="font-semibold text-slate-800 font-mono">{patient.no_rekam_medis}</div>
                                </div>
                                <div>
                                    <Label className="text-xs text-slate-500">NIK</Label>
                                    <div className="font-semibold text-slate-800 font-mono">{patient.nik}</div>
                                </div>
                            </div>
                            <div>
                                <Label className="text-xs text-slate-500">Layanan</Label>
                                <div>
                                    <Badge className={`${patient.type === "RANAP" ? "bg-purple-600" : "bg-emerald-600"} text-white font-semibold`}>
                                        {patient.type === "RANAP" ? "RAWAT INAP" : "RAWAT JALAN"}
                                    </Badge>
                                    <div className="text-xs text-slate-600 font-medium mt-1">{patient.info_layanan}</div>
                                </div>
                            </div>
                            <div>
                                <Label className="text-xs text-slate-500">Dokter DPJP / Pemeriksa</Label>
                                <div className="text-sm font-semibold text-slate-800">{patient.dokter_nama}</div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Entry Form & Queue */}
                    <div className="lg:col-span-2 space-y-6">
                        {/* Tab Entry */}
                        <Card className="shadow-md border border-slate-200">
                            <CardContent className="p-4">
                                <Tabs defaultValue="tindakan" className="w-full">
                                    <TabsList className="grid grid-cols-3 w-full bg-slate-100 p-1 rounded-lg mb-4">
                                        <TabsTrigger value="tindakan" className="font-bold">Tindakan Medis</TabsTrigger>
                                        <TabsTrigger value="obat" className="font-bold">Obat</TabsTrigger>
                                        <TabsTrigger value="bhp" className="font-bold">BHP / Alkes</TabsTrigger>
                                    </TabsList>

                                    {/* Tab 1: Tindakan */}
                                    <TabsContent value="tindakan">
                                        <form onSubmit={addTindakan} className="space-y-4">
                                            <div className="space-y-1.5">
                                                <Label htmlFor="t-nama">Nama Tindakan</Label>
                                                <Input 
                                                    id="t-nama" 
                                                    placeholder="Contoh: Visite Dokter Spesialis, Pasang Kateter, Ganti Perban" 
                                                    value={tindakanNama}
                                                    onChange={(e) => setTindakanNama(e.target.value)}
                                                    required
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="t-biaya">Biaya / Tarif (Rp)</Label>
                                                <Input 
                                                    id="t-biaya" 
                                                    type="number" 
                                                    value={tindakanHarga} 
                                                    onChange={(e) => setTindakanHarga(Number(e.target.value))}
                                                    required
                                                />
                                            </div>
                                            <Button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold">
                                                <Plus className="w-4 h-4 mr-2" /> Tambah Tindakan
                                            </Button>
                                        </form>
                                    </TabsContent>

                                    {/* Tab 2: Obat */}
                                    <TabsContent value="obat">
                                        <form onSubmit={addObat} className="space-y-4">
                                            <div className="space-y-1.5">
                                                <Label htmlFor="o-select">Pilih Obat</Label>
                                                <select 
                                                    id="o-select"
                                                    className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950 disabled:cursor-not-allowed disabled:opacity-50"
                                                    value={selectedObatId}
                                                    onChange={(e) => setSelectedObatId(e.target.value)}
                                                    required
                                                >
                                                    <option value="">Pilih obat...</option>
                                                    {filteredObat.map((o) => (
                                                        <option key={o.id} value={o.id}>
                                                            {o.nama_obat} (Stok: {o.stok} | Rp{o.harga.toLocaleString()})
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div className="grid grid-cols-2 gap-4">
                                                <div className="space-y-1.5">
                                                    <Label htmlFor="o-qty">Jumlah</Label>
                                                    <Input 
                                                        id="o-qty" 
                                                        type="number" 
                                                        min={1} 
                                                        value={obatQty} 
                                                        onChange={(e) => setObatQty(Number(e.target.value))}
                                                        required
                                                    />
                                                </div>
                                                <div className="space-y-1.5">
                                                    <Label htmlFor="o-aturan">Aturan Pakai</Label>
                                                    <Input 
                                                        id="o-aturan" 
                                                        value={obatAturan} 
                                                        onChange={(e) => setObatAturan(e.target.value)}
                                                        required
                                                    />
                                                </div>
                                            </div>
                                            <Button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
                                                <Plus className="w-4 h-4 mr-2" /> Tambah Obat
                                            </Button>
                                        </form>
                                    </TabsContent>

                                    {/* Tab 3: BHP */}
                                    <TabsContent value="bhp">
                                        <form onSubmit={addBhp} className="space-y-4">
                                            <div className="space-y-1.5">
                                                <Label htmlFor="b-select">Pilih Bahan Habis Pakai / Alkes</Label>
                                                <select 
                                                    id="b-select"
                                                    className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950 disabled:cursor-not-allowed disabled:opacity-50"
                                                    value={selectedBhpId}
                                                    onChange={(e) => setSelectedBhpId(e.target.value)}
                                                    required
                                                >
                                                    <option value="">Pilih BHP/Alkes...</option>
                                                    {filteredBhp.map((b) => (
                                                        <option key={b.id} value={b.id}>
                                                            {b.nama_obat} (Stok: {b.stok} | Rp{b.harga.toLocaleString()})
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="b-qty">Jumlah</Label>
                                                <Input 
                                                    id="b-qty" 
                                                    type="number" 
                                                    min={1} 
                                                    value={bhpQty} 
                                                    onChange={(e) => setBhpQty(Number(e.target.value))}
                                                    required
                                                />
                                            </div>
                                            <Button type="submit" className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold">
                                                <Plus className="w-4 h-4 mr-2" /> Tambah BHP
                                            </Button>
                                        </form>
                                    </TabsContent>
                                </Tabs>
                            </CardContent>
                        </Card>

                        {/* Queued Items List */}
                        <Card className="shadow-md border border-slate-200">
                            <CardHeader className="py-4">
                                <CardTitle className="text-base flex justify-between items-center">
                                    <span>Item untuk Dimasukkan</span>
                                    <Badge variant="outline" className="text-slate-700 font-bold border-slate-300">
                                        {queuedItems.length} Item
                                    </Badge>
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-0">
                                {queuedItems.length === 0 ? (
                                    <div className="p-8 text-center text-slate-400 italic text-sm border-t">
                                        Belum ada tindakan, obat, atau BHP ditambahkan ke antrean.
                                    </div>
                                ) : (
                                    <>
                                        <Table>
                                            <TableHeader>
                                                <TableRow className="bg-slate-50/50">
                                                    <TableHead className="font-bold">Item</TableHead>
                                                    <TableHead className="font-bold">Kategori</TableHead>
                                                    <TableHead className="text-right font-bold">Harga</TableHead>
                                                    <TableHead className="text-center font-bold">Qty</TableHead>
                                                    <TableHead className="text-right font-bold">Subtotal</TableHead>
                                                    <TableHead className="w-[50px]"></TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {queuedItems.map((item, idx) => {
                                                    const subtotal = item.jenis === "TINDAKAN" ? item.harga : (item.harga * item.jumlah)
                                                    return (
                                                        <TableRow key={idx}>
                                                            <TableCell>
                                                                <div className="font-semibold text-slate-800">{item.nama}</div>
                                                                {item.aturan_pakai && (
                                                                    <div className="text-xs text-slate-500 italic mt-0.5">Aturan: {item.aturan_pakai}</div>
                                                                )}
                                                            </TableCell>
                                                            <TableCell>
                                                                <Badge variant="secondary" className="font-semibold text-[10px] uppercase">
                                                                    {item.jenis}
                                                                </Badge>
                                                            </TableCell>
                                                            <TableCell className="text-right font-mono text-sm">
                                                                Rp{item.harga.toLocaleString()}
                                                            </TableCell>
                                                            <TableCell className="text-center font-semibold text-sm">
                                                                {item.jumlah}
                                                            </TableCell>
                                                            <TableCell className="text-right font-mono font-bold text-sm text-slate-900">
                                                                Rp{subtotal.toLocaleString()}
                                                            </TableCell>
                                                            <TableCell>
                                                                <Button 
                                                                    variant="ghost" 
                                                                    size="icon" 
                                                                    onClick={() => removeItem(idx)}
                                                                    className="text-rose-500 hover:text-rose-700 hover:bg-rose-50 h-8 w-8"
                                                                >
                                                                    <Trash2 className="w-4 h-4" />
                                                                </Button>
                                                            </TableCell>
                                                        </TableRow>
                                                    )
                                                })}
                                            </TableBody>
                                        </Table>
                                        <div className="p-4 border-t bg-slate-50/50 flex flex-col sm:flex-row justify-between items-center gap-4">
                                            <div className="text-lg font-extrabold text-slate-900">
                                                Estimasi Total: <span className="font-mono text-indigo-700">Rp{totalBiaya.toLocaleString()}</span>
                                            </div>
                                            <Button 
                                                onClick={handleSave} 
                                                disabled={submitting} 
                                                className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold w-full sm:w-auto"
                                            >
                                                <Save className="w-4 h-4 mr-2" />
                                                {submitting ? "Menyimpan..." : "Simpan data ke Pasien"}
                                            </Button>
                                        </div>
                                    </>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </div>
            )}
        </div>
    )
}
