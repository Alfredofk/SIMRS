"use client"

import { useState, useEffect } from "react"
import { createRekamMedis } from "@/actions/rekam-medis"
import { getIcd10List } from "@/actions/icd10"
import { getIcd9List } from "@/actions/icd9"
import { DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Plus, Trash2, Pill } from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

type AntreanExpanded = {
    id: string
    pasien: { id: string, no_rekam_medis: string, nama: string, tgl_lahir: Date }
    dokter: { id: string, nama: string }
    poli: { id: string, nama_poli: string }
}

type Obat = { id: string, nama_obat: string, harga: number, stok: number }

type RacikanItemInput = {
    id_obat: string;
    jumlah: number;
}

type ResepRow = {
    id_obat: string;
    jumlah: number;
    aturan_pakai: string;
    is_racikan: boolean;
    nama_racikan: string;
    racikanItems: RacikanItemInput[];
}

const LAB_CATALOG = [
    { nama: "Darah Lengkap", tarif: 100000 },
    { nama: "Gula Darah Sewaktu", tarif: 50000 },
    { nama: "Kolesterol Total", tarif: 80000 },
    { nama: "Asam Urat", tarif: 60000 }
]

const RAD_CATALOG = [
    { nama: "Thorax AP/PA", tarif: 250000 },
    { nama: "USG Abdomen", tarif: 350000 },
    { nama: "Rontgen Ekstremitas", tarif: 200000 },
    { nama: "CT Scan Kepala", tarif: 1200000 }
]

export default function FormRekamMedis({
    antrean,
    listObat,
    onClose
}: {
    antrean: AntreanExpanded,
    listObat: Obat[],
    onClose: () => void
}) {
    const [loading, setLoading] = useState(false)
    const [errorMsg, setErrorMsg] = useState("")

    // ICD-10 Search & Selection States
    const [icdSearch, setIcdSearch] = useState("")
    const [icdSuggestions, setIcdSuggestions] = useState<{ kode: string; deskripsi: string }[]>([])
    const [selectedIcd, setSelectedIcd] = useState<{ kode: string; deskripsi: string } | null>(null)
    const [showIcdSuggestions, setShowIcdSuggestions] = useState(false)
    const [diagnosaText, setDiagnosaText] = useState("")

    // ICD-9 Search & Selection States
    const [icd9Search, setIcd9Search] = useState("")
    const [icd9Suggestions, setIcd9Suggestions] = useState<{ kode: string; deskripsi: string }[]>([])
    const [selectedIcd9, setSelectedIcd9] = useState<{ kode: string; deskripsi: string } | null>(null)
    const [showIcd9Suggestions, setShowIcd9Suggestions] = useState(false)
    const [tindakanText, setTindakanText] = useState("")

    // State untuk resep yang dinamis
    const [resepItems, setResepItems] = useState<ResepRow[]>([
        { id_obat: "", jumlah: 1, aturan_pakai: "", is_racikan: false, nama_racikan: "", racikanItems: [{ id_obat: "", jumlah: 1 }] }
    ])

    // Vital signs feedback states
    const [inputSuhu, setInputSuhu] = useState("")
    const [inputTensi, setInputTensi] = useState("")
    const [inputBB, setInputBB] = useState("")

    // Penunjang states
    const [selectedLabTests, setSelectedLabTests] = useState<string[]>([])
    const [selectedRadTests, setSelectedRadTests] = useState<string[]>([])
    const [penunjangCatatan, setPenunjangCatatan] = useState("")

    // Body temperature indicator function
    const getSuhuStatus = (suhuStr: string) => {
        const suhu = parseFloat(suhuStr)
        if (isNaN(suhu) || suhu === 0) return { label: "N/A", color: "bg-slate-100 text-slate-500 border-slate-200", alertColor: "border-slate-200" }
        if (suhu > 37.5) {
            return { label: "Demam (Hipertermi)", color: "bg-rose-100 text-rose-800 border-rose-200", alertColor: "border-rose-400 bg-rose-50" }
        }
        if (suhu < 35.0) {
            return { label: "Hipotermi", color: "bg-blue-100 text-blue-800 border-blue-200", alertColor: "border-blue-400 bg-blue-50" }
        }
        return { label: "Normal", color: "bg-emerald-100 text-emerald-800 border-emerald-200", alertColor: "border-emerald-400 bg-emerald-50" }
    }

    // Blood pressure indicator function
    const getTensiStatus = (tensi: string) => {
        if (!tensi || !tensi.includes("/")) return { label: "N/A", color: "bg-slate-100 text-slate-500 border-slate-200", alertColor: "border-slate-200" }
        const parts = tensi.split("/")
        const sys = parseInt(parts[0])
        const dia = parseInt(parts[1])
        if (isNaN(sys) || isNaN(dia)) return { label: "N/A", color: "bg-slate-100 text-slate-500 border-slate-200", alertColor: "border-slate-200" }

        if (sys >= 140 || dia >= 90) {
            return { label: "Hipertensi (Tinggi)", color: "bg-rose-100 text-rose-800 border-rose-200", alertColor: "border-rose-400 bg-rose-50" }
        }
        if (sys >= 121 || dia >= 81) {
            return { label: "Pre-Hipertensi", color: "bg-amber-100 text-amber-800 border-amber-200", alertColor: "border-amber-400 bg-amber-50" }
        }
        if (sys < 90 || dia < 60) {
            return { label: "Hipotensi (Rendah)", color: "bg-sky-100 text-sky-800 border-sky-200", alertColor: "border-sky-400 bg-sky-50" }
        }
        return { label: "Normal", color: "bg-emerald-100 text-emerald-800 border-emerald-200", alertColor: "border-emerald-400 bg-emerald-50" }
    }

    const umur = new Date().getFullYear() - new Date(antrean.pasien.tgl_lahir).getFullYear()

    // ICD-10 dynamic search search with 300ms debounce
    useEffect(() => {
        const delayDebounceFn = setTimeout(async () => {
            if (icdSearch.trim().length >= 1 && (!selectedIcd || icdSearch !== `${selectedIcd.kode} - ${selectedIcd.deskripsi}`)) {
                const res = await getIcd10List(icdSearch)
                if (res.data) {
                    setIcdSuggestions(res.data)
                }
            } else if (icdSearch.trim().length === 0) {
                setIcdSuggestions([])
            }
        }, 300)

        return () => clearTimeout(delayDebounceFn)
    }, [icdSearch, selectedIcd])

    // ICD-9 dynamic search with 300ms debounce
    useEffect(() => {
        const delayDebounceFn = setTimeout(async () => {
            if (icd9Search.trim().length >= 1 && (!selectedIcd9 || icd9Search !== `${selectedIcd9.kode} - ${selectedIcd9.deskripsi}`)) {
                const res = await getIcd9List(icd9Search)
                if (res.data) {
                    setIcd9Suggestions(res.data)
                }
            } else if (icd9Search.trim().length === 0) {
                setIcd9Suggestions([])
            }
        }, 300)

        return () => clearTimeout(delayDebounceFn)
    }, [icd9Search, selectedIcd9])

    // Close suggestions dropdown when clicking outside
    useEffect(() => {
        const handleOutsideClick = () => {
            setShowIcdSuggestions(false)
            setShowIcd9Suggestions(false)
        }
        window.addEventListener("click", handleOutsideClick)
        return () => window.removeEventListener("click", handleOutsideClick)
    }, [])

    const addResepRow = () => {
        setResepItems([...resepItems, { id_obat: "", jumlah: 1, aturan_pakai: "", is_racikan: false, nama_racikan: "", racikanItems: [{ id_obat: "", jumlah: 1 }] }])
    }

    const removeResepRow = (index: number) => {
        setResepItems(resepItems.filter((_, i) => i !== index))
    }

    const updateResepItem = (index: number, field: keyof ResepRow, value: any) => {
        const newItems = [...resepItems]
        newItems[index] = { ...newItems[index], [field]: value }
        setResepItems(newItems)
    }

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault()
        setLoading(true)
        setErrorMsg("")

        const formData = new FormData(e.currentTarget)

        // Buat objek data terstruktur
        const payload = {
            id_antrean: antrean.id,
            id_pasien: antrean.pasien.id,
            id_dokter: antrean.dokter.id,
            keluhan: formData.get("keluhan") as string,
            tensi_darah: formData.get("tensi_darah") as string,
            suhu_tubuh: formData.get("suhu_tubuh") ? parseFloat(formData.get("suhu_tubuh") as string) : undefined,
            berat_badan: formData.get("berat_badan") ? parseFloat(formData.get("berat_badan") as string) : undefined,
            diagnosa: diagnosaText,
            tindakan: tindakanText,
            catatan: formData.get("catatan") as string,
            kode_icd10: selectedIcd?.kode || undefined,
            kode_icd9: selectedIcd9?.kode || undefined,
            resepItems: resepItems.filter(item => {
                if (item.is_racikan) {
                    return item.nama_racikan !== "" && item.racikanItems.some(r => r.id_obat !== "")
                } else {
                    return item.id_obat !== ""
                }
            }).map(item => ({
                id_obat: item.is_racikan ? undefined : item.id_obat,
                jumlah: item.jumlah,
                aturan_pakai: item.aturan_pakai,
                is_racikan: item.is_racikan,
                nama_racikan: item.is_racikan ? item.nama_racikan : undefined,
                racikanItems: item.is_racikan ? item.racikanItems.filter(r => r.id_obat !== "") : undefined
            })),
            penunjangOrders: [
                ...(selectedLabTests.length > 0 ? [{ jenis: "LABORATORIUM" as const, tests: selectedLabTests, catatan: penunjangCatatan || undefined }] : []),
                ...(selectedRadTests.length > 0 ? [{ jenis: "RADIOLOGI" as const, tests: selectedRadTests, catatan: penunjangCatatan || undefined }] : [])
            ]
        }

        const res = await createRekamMedis(payload)
        setLoading(false)

        if (res.error) {
            setErrorMsg(res.error)
        } else {
            onClose()
        }
    }

    return (
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <DialogHeader>
                <DialogTitle>Formulir Pemeriksaan (Rekam Medis) & Resep Digital</DialogTitle>
                <div className="text-sm text-slate-500 mt-2 grid grid-cols-2 gap-2 bg-slate-50 p-4 rounded-md">
                    <div><strong>Pasien:</strong> {antrean.pasien.nama} ({umur} th)</div>
                    <div><strong>No RM:</strong> {antrean.pasien.no_rekam_medis}</div>
                    <div><strong>Dokter:</strong> Dr. {antrean.dokter.nama}</div>
                    <div><strong>Poli:</strong> {antrean.poli.nama_poli}</div>
                </div>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-6 pt-4">
                {errorMsg && <p className="text-red-500 text-sm font-medium">{errorMsg}</p>}

                <div className="space-y-3 border-b pb-4">
                    <h3 className="font-semibold text-lg flex items-center gap-2">
                        <span className="bg-blue-100 text-blue-700 w-6 h-6 flex items-center justify-center rounded-full text-xs">1</span>
                        Anamnesa & Tanda Vital
                    </h3>
                    <div className="space-y-2">
                        <Label htmlFor="keluhan">Keluhan Utama <span className="text-red-500">*</span></Label>
                        <Textarea id="keluhan" name="keluhan" placeholder="Keluhan yang dirasakan pasien..." required />
                    </div>
                    <div className="grid grid-cols-3 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="tensi_darah">Tensi Darah (mmHg)</Label>
                            <Input 
                                id="tensi_darah" 
                                name="tensi_darah" 
                                placeholder="Mis. 120/80" 
                                value={inputTensi}
                                onChange={(e) => setInputTensi(e.target.value)}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="suhu_tubuh">Suhu Tubuh (°C)</Label>
                            <Input 
                                id="suhu_tubuh" 
                                name="suhu_tubuh" 
                                type="number" 
                                step="0.1" 
                                placeholder="Mis. 36.5" 
                                value={inputSuhu}
                                onChange={(e) => setInputSuhu(e.target.value)}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="berat_badan">Berat Badan (Kg)</Label>
                            <Input 
                                id="berat_badan" 
                                name="berat_badan" 
                                type="number" 
                                step="0.1" 
                                placeholder="Mis. 65" 
                                value={inputBB}
                                onChange={(e) => setInputBB(e.target.value)}
                            />
                        </div>
                    </div>

                    {/* Vital Signs Analysis Visual Cards */}
                    <div className="grid grid-cols-3 gap-4 mt-3">
                        {/* Tensi Card */}
                        {(() => {
                            const status = getTensiStatus(inputTensi)
                            return (
                                <div className={`p-3 rounded-xl border flex flex-col justify-between transition-all duration-300 ${status.alertColor} shadow-sm`}>
                                    <div className="flex justify-between items-start">
                                        <span className="text-[10px] uppercase font-bold text-slate-400">Tensi Darah</span>
                                        <span className="text-red-500 font-bold text-xs">♥</span>
                                    </div>
                                    <div className="my-2 text-center">
                                        <span className="text-xl font-black text-slate-800">{inputTensi || "-"}</span>
                                        <span className="text-xs text-slate-400 ml-1">mmHg</span>
                                    </div>
                                    <span className={`text-[10px] font-bold text-center px-2 py-0.5 rounded-full border border-current self-center ${status.color}`}>
                                        {status.label}
                                    </span>
                                </div>
                            )
                        })()}

                        {/* Suhu Card */}
                        {(() => {
                            const status = getSuhuStatus(inputSuhu)
                            return (
                                <div className={`p-3 rounded-xl border flex flex-col justify-between transition-all duration-300 ${status.alertColor} shadow-sm`}>
                                    <div className="flex justify-between items-start">
                                        <span className="text-[10px] uppercase font-bold text-slate-400">Suhu Tubuh</span>
                                        <span className="text-amber-500 font-bold text-xs">🌡</span>
                                    </div>
                                    <div className="my-2 text-center">
                                        <span className="text-xl font-black text-slate-800">{inputSuhu || "-"}</span>
                                        <span className="text-xs text-slate-400 ml-1">°C</span>
                                    </div>
                                    <span className={`text-[10px] font-bold text-center px-2 py-0.5 rounded-full border border-current self-center ${status.color}`}>
                                        {status.label}
                                    </span>
                                </div>
                            )
                        })()}

                        {/* BB Card */}
                        <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex flex-col justify-between shadow-sm">
                            <div className="flex justify-between items-start">
                                <span className="text-[10px] uppercase font-bold text-slate-400">Berat Badan</span>
                                <span className="text-blue-500 font-bold text-xs">⚖</span>
                            </div>
                            <div className="my-2 text-center">
                                <span className="text-xl font-black text-slate-800">{inputBB || "-"}</span>
                                <span className="text-xs text-slate-400 ml-1">Kg</span>
                            </div>
                            <span className="text-[10px] font-bold text-slate-500 text-center px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 self-center">
                                Ter-input
                            </span>
                        </div>
                    </div>
                </div>

                <div className="space-y-3 border-b pb-4">
                    <h3 className="font-semibold text-lg flex items-center gap-2">
                        <span className="bg-blue-100 text-blue-700 w-6 h-6 flex items-center justify-center rounded-full text-xs">2</span>
                        Pemeriksaan & Diagnosa
                    </h3>
                    
                    <div className="space-y-2 relative">
                        <Label htmlFor="icd10_search">Cari Diagnosa ICD-10 <span className="text-red-500">*</span></Label>
                        <div className="flex gap-2">
                            <Input 
                                id="icd10_search" 
                                placeholder="Ketik Kode Penyakit (mis. K21) atau Deskripsi (mis. GERD)..." 
                                value={icdSearch} 
                                onChange={(e) => {
                                    setIcdSearch(e.target.value)
                                    setShowIcdSuggestions(true)
                                }}
                                onFocus={(e) => {
                                    e.stopPropagation()
                                    setShowIcdSuggestions(true)
                                }}
                                required={!selectedIcd}
                            />
                            {selectedIcd && (
                                <Button 
                                    type="button" 
                                    variant="outline" 
                                    onClick={() => {
                                        setSelectedIcd(null)
                                        setIcdSearch("")
                                        setDiagnosaText("")
                                    }}
                                >
                                    Reset
                                </Button>
                            )}
                        </div>
                        
                        {showIcdSuggestions && icdSuggestions.length > 0 && (
                            <div className="absolute z-20 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-y-auto mt-1 divide-y divide-slate-100">
                                {icdSuggestions.map(item => (
                                    <div 
                                        key={item.kode} 
                                        className="p-2.5 hover:bg-blue-50/70 cursor-pointer text-xs flex items-center transition-colors duration-150"
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            setSelectedIcd(item)
                                            setIcdSearch(`${item.kode} - ${item.deskripsi}`)
                                            setDiagnosaText(item.deskripsi)
                                            setShowIcdSuggestions(false)
                                        }}
                                    >
                                        <span className="font-bold text-blue-700 mr-2.5 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded text-[10px] tracking-wide font-mono shrink-0">
                                            {item.kode}
                                        </span>
                                        <span className="text-slate-700 font-semibold truncate">{item.deskripsi}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                        {showIcdSuggestions && icdSearch.trim().length >= 1 && icdSuggestions.length === 0 && (
                            <div className="absolute z-20 w-full bg-slate-50 border border-slate-200 rounded-lg shadow-lg p-3 text-center text-xs text-slate-500 mt-1">
                                Tidak ada diagnosa ICD-10 yang cocok. Silakan input deskripsi secara manual.
                            </div>
                        )}
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="diagnosa">Deskripsi Diagnosa Detail <span className="text-red-500">*</span></Label>
                        <Textarea 
                            id="diagnosa" 
                            name="diagnosa" 
                            placeholder="Keterangan detail diagnosa..." 
                            value={diagnosaText}
                            onChange={(e) => setDiagnosaText(e.target.value)}
                            required 
                        />
                    </div>

                    <div className="space-y-2 relative">
                        <Label htmlFor="icd9_search">Cari Tindakan / Prosedur Medis (ICD-9-CM)</Label>
                        <div className="flex gap-2">
                            <Input 
                                id="icd9_search" 
                                placeholder="Ketik Kode Tindakan (mis. 86.59) atau Deskripsi (mis. Penjahitan)..." 
                                value={icd9Search} 
                                onChange={(e) => {
                                    setIcd9Search(e.target.value)
                                    setShowIcd9Suggestions(true)
                                }}
                                onFocus={(e) => {
                                    e.stopPropagation()
                                    setShowIcd9Suggestions(true)
                                }}
                            />
                            {selectedIcd9 && (
                                <Button 
                                    type="button" 
                                    variant="outline" 
                                    onClick={() => {
                                        setSelectedIcd9(null)
                                        setIcd9Search("")
                                        setTindakanText("")
                                    }}
                                >
                                    Reset
                                </Button>
                            )}
                        </div>
                        
                        {showIcd9Suggestions && icd9Suggestions.length > 0 && (
                            <div className="absolute z-20 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-y-auto mt-1 divide-y divide-slate-100">
                                {icd9Suggestions.map(item => (
                                    <div 
                                        key={item.kode} 
                                        className="p-2.5 hover:bg-blue-50/70 cursor-pointer text-xs flex items-center transition-colors duration-150"
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            setSelectedIcd9(item)
                                            setIcd9Search(`${item.kode} - ${item.deskripsi}`)
                                            setTindakanText(item.deskripsi)
                                            setShowIcd9Suggestions(false)
                                        }}
                                    >
                                        <span className="font-bold text-blue-700 mr-2.5 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded text-[10px] tracking-wide font-mono shrink-0">
                                            {item.kode}
                                        </span>
                                        <span className="text-slate-700 font-semibold truncate">{item.deskripsi}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                        {showIcd9Suggestions && icd9Search.trim().length >= 1 && icd9Suggestions.length === 0 && (
                            <div className="absolute z-20 w-full bg-slate-50 border border-slate-200 rounded-lg shadow-lg p-3 text-center text-xs text-slate-500 mt-1">
                                Tidak ada tindakan ICD-9-CM yang cocok. Silakan input deskripsi secara manual.
                            </div>
                        )}
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="tindakan">Deskripsi Tindakan Detail</Label>
                        <Textarea 
                            id="tindakan" 
                            name="tindakan" 
                            placeholder="Keterangan detail tindakan medis..." 
                            value={tindakanText}
                            onChange={(e) => setTindakanText(e.target.value)}
                        />
                    </div>
                </div>

                {/* Section 2.5: Order Penunjang Medis */}
                <div className="space-y-4 border-b pb-6">
                    <h3 className="font-semibold text-lg flex items-center gap-2">
                        <span className="bg-blue-100 text-blue-700 w-6 h-6 flex items-center justify-center rounded-full text-xs">2.5</span>
                        Permintaan Penunjang Medis (Opsional)
                    </h3>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50 p-4 rounded-lg border border-slate-200">
                        {/* Laboratorium Checklist */}
                        <div className="space-y-2">
                            <h4 className="text-sm font-bold text-slate-700 border-b pb-1">Laboratorium Patologi Klinik</h4>
                            <div className="space-y-2 pt-1">
                                {LAB_CATALOG.map(test => (
                                    <label key={test.nama} className="flex items-center gap-2.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={selectedLabTests.includes(test.nama)}
                                            onChange={(e) => {
                                                if (e.target.checked) {
                                                    setSelectedLabTests([...selectedLabTests, test.nama])
                                                } else {
                                                    setSelectedLabTests(selectedLabTests.filter(t => t !== test.nama))
                                                }
                                            }}
                                            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                        />
                                        <span className="flex-1 font-medium">{test.nama}</span>
                                        <span className="text-slate-400 font-mono">Rp {test.tarif.toLocaleString("id-ID")}</span>
                                    </label>
                                ))}
                            </div>
                        </div>

                        {/* Radiologi Checklist */}
                        <div className="space-y-2">
                            <h4 className="text-sm font-bold text-slate-700 border-b pb-1">Radiologi & Imaging</h4>
                            <div className="space-y-2 pt-1">
                                {RAD_CATALOG.map(test => (
                                    <label key={test.nama} className="flex items-center gap-2.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={selectedRadTests.includes(test.nama)}
                                            onChange={(e) => {
                                                if (e.target.checked) {
                                                    setSelectedRadTests([...selectedRadTests, test.nama])
                                                } else {
                                                    setSelectedRadTests(selectedRadTests.filter(t => t !== test.nama))
                                                }
                                            }}
                                            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                        />
                                        <span className="flex-1 font-medium">{test.nama}</span>
                                        <span className="text-slate-400 font-mono">Rp {test.tarif.toLocaleString("id-ID")}</span>
                                    </label>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Estimasi Biaya Penunjang & Catatan Pengirim */}
                    <div className="space-y-3 bg-white p-3 rounded-lg border border-slate-200">
                        <div className="flex justify-between items-center text-sm">
                            <span className="font-semibold text-slate-600">Estimasi Tambahan Biaya Penunjang:</span>
                            <span className="font-bold text-blue-600 font-mono text-base">
                                Rp {(selectedLabTests.reduce((sum, name) => sum + (LAB_CATALOG.find(t => t.nama === name)?.tarif || 0), 0) +
                                     selectedRadTests.reduce((sum, name) => sum + (RAD_CATALOG.find(t => t.nama === name)?.tarif || 0), 0)).toLocaleString("id-ID")}
                            </span>
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="penunjang-catatan" className="text-xs text-slate-500">Catatan Klinis / Indikasi Pemeriksaan</Label>
                            <Input
                                id="penunjang-catatan"
                                placeholder="Mis: Demam 5 hari, curiga DHF / Rontgen dada batuk kronis"
                                value={penunjangCatatan}
                                onChange={(e) => setPenunjangCatatan(e.target.value)}
                                className="h-9 text-xs"
                            />
                        </div>
                    </div>
                </div>

                <div className="space-y-4">
                    <div className="flex justify-between items-center">
                        <h3 className="font-semibold text-lg flex items-center gap-2">
                            <span className="bg-blue-100 text-blue-700 w-6 h-6 flex items-center justify-center rounded-full text-xs">3</span>
                            Resep Obat (E-Prescription)
                        </h3>
                        <Button type="button" variant="outline" size="sm" onClick={addResepRow} className="text-blue-600 border-blue-200">
                            <Plus className="w-4 h-4 mr-1" /> Tambah Obat
                        </Button>
                    </div>

                    <div className="space-y-3">
                        {resepItems.map((item, index) => (
                            <div key={index} className="space-y-3 bg-slate-50 p-4 rounded-lg border border-slate-200 shadow-sm relative group">
                                <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                                    <span className="text-sm font-semibold text-slate-700">Resep #{index + 1}</span>
                                    <div className="flex items-center gap-3">
                                        <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={item.is_racikan}
                                                onChange={(e) => updateResepItem(index, 'is_racikan', e.target.checked)}
                                                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                            />
                                            Obat Racikan (Compounding)
                                        </label>
                                        {resepItems.length > 1 && (
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                onClick={() => removeResepRow(index)}
                                                className="text-red-400 hover:text-red-600 hover:bg-red-50 h-7 w-7"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </Button>
                                        )}
                                    </div>
                                </div>

                                {!item.is_racikan ? (
                                    <div className="flex gap-3 items-end">
                                        <div className="flex-1 space-y-1.5">
                                            <Label className="text-[10px] uppercase text-slate-500">Pilih Obat</Label>
                                            <Select
                                                value={item.id_obat}
                                                onValueChange={(val) => updateResepItem(index, 'id_obat', val)}
                                            >
                                                <SelectTrigger className="bg-white">
                                                    <SelectValue placeholder="Pilih Obat..." />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {listObat.map(o => (
                                                        <SelectItem key={o.id} value={o.id} disabled={o.stok <= 0}>
                                                            {o.nama_obat} (Stok: {o.stok})
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="w-20 space-y-1.5">
                                            <Label className="text-[10px] uppercase text-slate-500">Jumlah</Label>
                                            <Input
                                                type="number"
                                                min="1"
                                                value={item.jumlah}
                                                onChange={(e) => updateResepItem(index, 'jumlah', parseInt(e.target.value) || 1)}
                                                className="bg-white"
                                            />
                                        </div>
                                        <div className="flex-[0.8] space-y-1.5">
                                            <Label className="text-[10px] uppercase text-slate-500">Aturan Pakai</Label>
                                            <Input
                                                placeholder="Mis: 3x1 setelah makan"
                                                value={item.aturan_pakai}
                                                onChange={(e) => updateResepItem(index, 'aturan_pakai', e.target.value)}
                                                className="bg-white"
                                            />
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        <div className="grid grid-cols-3 gap-3">
                                            <div className="col-span-2 space-y-1.5">
                                                <Label className="text-[10px] uppercase text-slate-500">Nama Racikan</Label>
                                                <Input
                                                    placeholder="Mis: Kapsul Demam Anak / Salep Kulit"
                                                    value={item.nama_racikan}
                                                    onChange={(e) => updateResepItem(index, 'nama_racikan', e.target.value)}
                                                    className="bg-white"
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label className="text-[10px] uppercase text-slate-500">Jumlah Racikan</Label>
                                                <Input
                                                    type="number"
                                                    min="1"
                                                    placeholder="Mis: 10"
                                                    value={item.jumlah}
                                                    onChange={(e) => updateResepItem(index, 'jumlah', parseInt(e.target.value) || 1)}
                                                    className="bg-white"
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-2 border border-dashed border-slate-200 p-3 rounded-lg bg-white">
                                            <div className="flex justify-between items-center mb-1">
                                                <span className="text-xs font-semibold text-slate-500">Bahan / Komponen Obat</span>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => {
                                                        const newItems = [...resepItems]
                                                        newItems[index].racikanItems.push({ id_obat: "", jumlah: 1 })
                                                        setResepItems(newItems)
                                                    }}
                                                    className="h-7 text-xs text-blue-600 border-blue-100 hover:bg-blue-50"
                                                >
                                                    <Plus className="w-3 h-3 mr-1" /> Tambah Bahan
                                                </Button>
                                            </div>

                                            {item.racikanItems.map((rItem, rIndex) => (
                                                <div key={rIndex} className="flex gap-2 items-center">
                                                    <div className="flex-1">
                                                        <Select
                                                            value={rItem.id_obat}
                                                            onValueChange={(val) => {
                                                                const newItems = [...resepItems]
                                                                newItems[index].racikanItems[rIndex].id_obat = val
                                                                setResepItems(newItems)
                                                            }}
                                                        >
                                                            <SelectTrigger className="h-9 bg-white">
                                                                <SelectValue placeholder="Pilih Bahan..." />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                {listObat.map(o => (
                                                                    <SelectItem key={o.id} value={o.id} disabled={o.stok <= 0}>
                                                                        {o.nama_obat} (Stok: {o.stok})
                                                                    </SelectItem>
                                                                ))}
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                    <div className="w-24">
                                                        <Input
                                                            type="number"
                                                            min="1"
                                                            placeholder="Jumlah"
                                                            value={rItem.jumlah}
                                                            onChange={(e) => {
                                                                const newItems = [...resepItems]
                                                                newItems[index].racikanItems[rIndex].jumlah = parseInt(e.target.value) || 1
                                                                setResepItems(newItems)
                                                            }}
                                                            className="h-9 bg-white"
                                                        />
                                                    </div>
                                                    {item.racikanItems.length > 1 && (
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => {
                                                                const newItems = [...resepItems]
                                                                newItems[index].racikanItems = newItems[index].racikanItems.filter((_, ri) => ri !== rIndex)
                                                                setResepItems(newItems)
                                                            }}
                                                            className="text-red-400 hover:text-red-600 hover:bg-red-50 h-9 w-9"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </Button>
                                                    )}
                                                </div>
                                            ))}
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label className="text-[10px] uppercase text-slate-500">Aturan Pakai</Label>
                                            <Input
                                                placeholder="Mis: 3x1 kapsul setelah makan"
                                                value={item.aturan_pakai}
                                                onChange={(e) => updateResepItem(index, 'aturan_pakai', e.target.value)}
                                                className="bg-white"
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>

                    <div className="space-y-2 mt-4">
                        <Label htmlFor="catatan">Catatan / Rencana Lanjut</Label>
                        <Input id="catatan" name="catatan" placeholder="Catatan kontrol ulang, rujukan, dll..." />
                    </div>
                </div>

                <div className="flex justify-end gap-3 pt-6 border-t">
                    <Button type="button" variant="outline" onClick={onClose} disabled={loading}>Batal</Button>
                    <Button type="submit" disabled={loading} className="bg-blue-600 hover:bg-blue-700">
                        {loading ? "Menyimpan..." : "Simpan & Kirim ke Farmasi/Kasir"}
                    </Button>
                </div>
            </form>
        </DialogContent>
    )
}
