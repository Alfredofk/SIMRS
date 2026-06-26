"use client"

import { useState, useTransition, useMemo } from "react"
import { updatePasienAffiliation, createKelahiran, createMeninggal, createTriage } from "@/actions/olah-pasien"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Baby, Users, HeartPulse, ShieldAlert, FileText, Printer, Plus, Search, Check, Info } from "lucide-react"
import { useHospitalSettings } from "@/components/providers/HospitalSettingsProvider"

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
    afiliasi: string | null
    pangkat: string | null
    satuan: string | null
    nrp_nip: string | null
    hubungan_afiliasi: string | null
    meninggalRecord?: {
        tgl_meninggal: Date
        penyebab_kematian: string
        dokter_pemeriksa: string
        no_surat_kematian: string | null
        catatan: string | null
    } | null
}

type Kelahiran = {
    id: string
    no_rekam_medis_bayi: string | null
    nama_bayi: string
    tgl_lahir: Date
    jenis_kelamin: string
    berat_badan_gram: number
    tinggi_badan_cm: number
    apgar_score: string | null
    id_pasien_ibu: string
    nama_ayah: string | null
    penolong_persalinan: string
    cara_persalinan: string
    catatan: string | null
    ibu: Pasien
}

type Meninggal = {
    id: string
    id_pasien: string
    tgl_meninggal: Date
    penyebab_kematian: string
    dokter_pemeriksa: string
    no_surat_kematian: string | null
    catatan: string | null
    pasien: Pasien
}

type Triage = {
    id: string
    id_pasien: string
    id_antrean: string | null
    triage_level: string
    tgl_triage: Date
    keluhan_utama: string
    tensi_darah: string | null
    suhu_tubuh: number | null
    nadi_rate: number | null
    respirasi_rate: number | null
    saturasi_oksigen: number | null
    kesadaran: string | null
    skrining_kriteria: string | null
    petugas_nama: string
    pasien: Pasien
}

type Stats = {
    UMUM: number
    TNI_AD: number
    TNI_AL: number
    TNI_AU: number
    POLRI: number
    PNS_MILITER: number
}

interface ClientProps {
    initialPasiens: Pasien[]
    initialKelahirans: Kelahiran[]
    initialMeninggals: Meninggal[]
    initialTriages: Triage[]
    initialStats: Stats
}

export default function OlahPasienClient({
    initialPasiens,
    initialKelahirans,
    initialMeninggals,
    initialTriages,
    initialStats
}: ClientProps) {
    const { hospitalName, hospitalAddress, hospitalPhone } = useHospitalSettings()
    const [activeTab, setActiveTab] = useState<"tni_polri" | "kelahiran" | "kematian" | "triage" | "emr">("tni_polri")
    const [isPending, startTransition] = useTransition()
    const [errorMsg, setErrorMsg] = useState("")

    // List states
    const [pasiens, setPasiens] = useState<Pasien[]>(initialPasiens)
    const [kelahirans, setKelahirans] = useState<Kelahiran[]>(initialKelahirans)
    const [meninggals, setMeninggals] = useState<Meninggal[]>(initialMeninggals)
    const [triages, setTriages] = useState<Triage[]>(initialTriages)
    const [stats, setStats] = useState<Stats>(initialStats)

    // Search and filters
    const [searchQuery, setSearchQuery] = useState("")
    const [afiliasiFilter, setAfiliasiFilter] = useState("ALL")

    // Active Print Target
    const [printType, setPrintType] = useState<"LAHIR" | "MATI" | "TRIASE" | null>(null)
    const [printData, setPrintData] = useState<any>(null)

    // Selected Patient for Affiliation edit
    const [selectedPasien, setSelectedPasien] = useState<Pasien | null>(null)
    const [affiliasi, setAffiliasi] = useState("")
    const [pangkat, setPangkat] = useState("")
    const [satuan, setSatuan] = useState("")
    const [nrpNip, setNrpNip] = useState("")
    const [hubungan, setHubungan] = useState("")

    // Form inputs: Kelahiran Bayi
    const [birthIbuId, setBirthIbuId] = useState("")
    const [birthNamaBayi, setBirthNamaBayi] = useState("")
    const [birthTglLahir, setBirthTglLahir] = useState("")
    const [birthGender, setBirthGender] = useState("LAKI_LAKI")
    const [birthWeight, setBirthWeight] = useState(3000)
    const [birthHeight, setBirthHeight] = useState(50)
    const [birthApgar, setBirthApgar] = useState("")
    const [birthAyah, setBirthAyah] = useState("")
    const [birthPenolong, setBirthPenolong] = useState("")
    const [birthCara, setBirthCara] = useState("NORMAL")
    const [birthCatatan, setBirthCatatan] = useState("")
    const [isBirthOpen, setIsBirthOpen] = useState(false)

    // Form inputs: Kematian Pasien
    const [deathPasienId, setDeathPasienId] = useState("")
    const [deathTgl, setDeathTgl] = useState("")
    const [deathPenyebab, setDeathPenyebab] = useState("")
    const [deathDokter, setDeathDokter] = useState("")
    const [deathNoSurat, setDeathNoSurat] = useState("")
    const [deathCatatan, setDeathCatatan] = useState("")
    const [isDeathOpen, setIsDeathOpen] = useState(false)

    // Form inputs: Triase UGD
    const [triagePasienId, setTriagePasienId] = useState("")
    const [triageLevel, setTriageLevel] = useState("HIJAU")
    const [triageKeluhan, setTriageKeluhan] = useState("")
    const [triageTensi, setTriageTensi] = useState("")
    const [triageSuhu, setTriageSuhu] = useState(36.5)
    const [triageNadi, setTriageNadi] = useState(80)
    const [triageRespirasi, setTriageRespirasi] = useState(18)
    const [triageSpO2, setTriageSpO2] = useState(98)
    const [triageKesadaran, setTriageKesadaran] = useState("COMPOS_MENTIS")
    const [triageKriteria, setTriageKriteria] = useState("")
    const [isTriageOpen, setIsTriageOpen] = useState(false)

    // Filtering patients
    const filteredPasiens = useMemo(() => {
        return pasiens.filter(p => {
            const matchesSearch = p.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
                p.no_rekam_medis.toLowerCase().includes(searchQuery.toLowerCase()) ||
                p.nik.includes(searchQuery)

            const matchesAfiliasi = afiliasiFilter === "ALL" ||
                (afiliasiFilter === "UMUM" && (!p.afiliasi || p.afiliasi === "UMUM")) ||
                p.afiliasi === afiliasiFilter

            return matchesSearch && matchesAfiliasi
        })
    }, [pasiens, searchQuery, afiliasiFilter])

    // handle update affiliation
    function handleSaveAffiliation() {
        if (!selectedPasien) return
        setErrorMsg("")
        startTransition(async () => {
            const res = await updatePasienAffiliation(selectedPasien.id, {
                afiliasi: affiliasi || "UMUM",
                pangkat: pangkat || null,
                satuan: satuan || null,
                nrp_nip: nrpNip || null,
                hubungan_afiliasi: hubungan || "DIRI_SENDIRI"
            })
            if (res.success) {
                // Update local state
                setPasiens(prev => prev.map(p => p.id === selectedPasien.id ? {
                    ...p,
                    afiliasi: affiliasi || "UMUM",
                    pangkat: pangkat || null,
                    satuan: satuan || null,
                    nrp_nip: nrpNip || null,
                    hubungan_afiliasi: hubungan || "DIRI_SENDIRI"
                } : p))

                // Recalculate stats
                setStats(prev => {
                    const next = { ...prev }
                    const oldKey = (selectedPasien.afiliasi || "UMUM") as keyof Stats
                    const newKey = (affiliasi || "UMUM") as keyof Stats
                    if (next[oldKey] > 0) next[oldKey]--
                    next[newKey]++
                    return next
                })

                setSelectedPasien(null)
            } else {
                setErrorMsg(res.error || "Gagal menyimpan afiliasi")
            }
        })
    }

    // handle save kelahiran
    function handleSaveKelahiran(e: React.FormEvent) {
        e.preventDefault()
        setErrorMsg("")
        startTransition(async () => {
            const res = await createKelahiran({
                nama_bayi: birthNamaBayi,
                tgl_lahir: birthTglLahir,
                jenis_kelamin: birthGender,
                berat_badan_gram: birthWeight,
                tinggi_badan_cm: birthHeight,
                apgar_score: birthApgar,
                id_pasien_ibu: birthIbuId,
                nama_ayah: birthAyah,
                penolong_persalinan: birthPenolong,
                cara_persalinan: birthCara,
                catatan: birthCatatan
            })
            if (res.success) {
                // Re-fetch or add directly (for simplicity let's find the mother name for local state list push)
                const mother = pasiens.find(p => p.id === birthIbuId)
                const mockNew: Kelahiran = {
                    id: Math.random().toString(),
                    no_rekam_medis_bayi: null,
                    nama_bayi: birthNamaBayi,
                    tgl_lahir: new Date(birthTglLahir),
                    jenis_kelamin: birthGender,
                    berat_badan_gram: birthWeight,
                    tinggi_badan_cm: birthHeight,
                    apgar_score: birthApgar,
                    id_pasien_ibu: birthIbuId,
                    nama_ayah: birthAyah,
                    penolong_persalinan: birthPenolong,
                    cara_persalinan: birthCara,
                    catatan: birthCatatan,
                    ibu: mother || { nama: "Ibu Tidak Diketahui" } as any
                }
                setKelahirans(prev => [mockNew, ...prev])
                setIsBirthOpen(false)
            } else {
                setErrorMsg(res.error || "Gagal menyimpan data kelahiran")
            }
        })
    }

    // handle save kematian
    function handleSaveKematian(e: React.FormEvent) {
        e.preventDefault()
        setErrorMsg("")
        startTransition(async () => {
            const res = await createMeninggal({
                id_pasien: deathPasienId,
                tgl_meninggal: deathTgl,
                penyebab_kematian: deathPenyebab,
                dokter_pemeriksa: deathDokter,
                no_surat_kematian: deathNoSurat,
                catatan: deathCatatan
            })
            if (res.success) {
                const target = pasiens.find(p => p.id === deathPasienId)
                const mockNew: Meninggal = {
                    id: Math.random().toString(),
                    id_pasien: deathPasienId,
                    tgl_meninggal: new Date(deathTgl),
                    penyebab_kematian: deathPenyebab,
                    dokter_pemeriksa: deathDokter,
                    no_surat_kematian: deathNoSurat,
                    catatan: deathCatatan,
                    pasien: target || { nama: "Pasien Tidak Diketahui" } as any
                }
                setMeninggals(prev => [mockNew, ...prev])
                // Update local patient to include death info
                setPasiens(prev => prev.map(p => p.id === deathPasienId ? {
                    ...p,
                    meninggalRecord: {
                        tgl_meninggal: new Date(deathTgl),
                        penyebab_kematian: deathPenyebab,
                        dokter_pemeriksa: deathDokter,
                        no_surat_kematian: deathNoSurat,
                        catatan: deathCatatan
                    }
                } : p))
                setIsDeathOpen(false)
            } else {
                setErrorMsg(res.error || "Gagal menyimpan data kematian")
            }
        })
    }

    // handle save triage
    function handleSaveTriage(e: React.FormEvent) {
        e.preventDefault()
        setErrorMsg("")
        startTransition(async () => {
            const res = await createTriage({
                id_pasien: triagePasienId,
                triage_level: triageLevel,
                keluhan_utama: triageKeluhan,
                tensi_darah: triageTensi || null,
                suhu_tubuh: triageSuhu ? Number(triageSuhu) : null,
                nadi_rate: triageNadi ? Number(triageNadi) : null,
                respirasi_rate: triageRespirasi ? Number(triageRespirasi) : null,
                saturasi_oksigen: triageSpO2 ? Number(triageSpO2) : null,
                kesadaran: triageKesadaran,
                skrining_kriteria: triageKriteria || null
            })
            if (res.success) {
                const target = pasiens.find(p => p.id === triagePasienId)
                const mockNew: Triage = {
                    id: Math.random().toString(),
                    id_pasien: triagePasienId,
                    id_antrean: null,
                    triage_level: triageLevel,
                    tgl_triage: new Date(),
                    keluhan_utama: triageKeluhan,
                    tensi_darah: triageTensi || null,
                    suhu_tubuh: triageSuhu,
                    nadi_rate: triageNadi,
                    respirasi_rate: triageRespirasi,
                    saturasi_oksigen: triageSpO2,
                    kesadaran: triageKesadaran,
                    skrining_kriteria: triageKriteria || null,
                    petugas_nama: "Staf Medis",
                    pasien: target || { nama: "Pasien Tidak Diketahui" } as any
                }
                setTriages(prev => [mockNew, ...prev])
                setIsTriageOpen(false)
            } else {
                setErrorMsg(res.error || "Gagal menyimpan data triase UGD")
            }
        })
    }

    // Print certificate handler
    function triggerPrint(type: "LAHIR" | "MATI" | "TRIASE", item: any) {
        setPrintType(type)
        setPrintData(item)
        setTimeout(() => {
            window.print()
        }, 300)
    }

    return (
        <div className="space-y-6 print:p-0">
            {/* Header - Hidden when printing */}
            <div className="flex justify-between items-center print:hidden">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight text-slate-900">Olah Data Pasien & Triase</h2>
                    <p className="text-slate-500">Pusat tata kelola demografi, kelahiran, kematian, militer, dan triage klinis IGD</p>
                </div>
            </div>

            {/* Print Section (kop surat) */}
            {printType && printData && (
                <div className="hidden print:block print:p-8 bg-white text-black min-h-screen text-sm leading-relaxed border-2 border-double border-slate-900 rounded-md">
                    {/* Kop Surat */}
                    <div className="text-center border-b-4 border-double border-slate-900 pb-4 mb-6">
                        <h1 className="text-xl font-extrabold tracking-wider uppercase">{hospitalName}</h1>
                        <p className="text-xs">{hospitalAddress} | Telp: {hospitalPhone}</p>
                    </div>

                    {printType === "LAHIR" && (
                        <div className="space-y-6">
                            <h2 className="text-lg font-bold text-center underline uppercase tracking-widest">SURAT KETERANGAN KELAHIRAN</h2>
                            <p className="text-center text-xs -mt-4">Nomor: SKL/2026/{printData.id.slice(-4).toUpperCase()}</p>
                            <p className="text-justify">
                                Yang bertanda tangan di bawah ini menerangkan bahwa pada hari <strong>{new Date(printData.tgl_lahir).toLocaleDateString("id-ID", { weekday: 'long' })}</strong>,
                                tanggal <strong>{new Date(printData.tgl_lahir).toLocaleDateString("id-ID", { day: 'numeric', month: 'long', year: 'numeric' })}</strong>,
                                bertempat di {hospitalName} telah lahir seorang bayi dengan jenis kelamin <strong>{printData.jenis_kelamin === "LAKI_LAKI" ? "LAKI-LAKI" : "PEREMPUAN"}</strong>.
                            </p>

                            <table className="w-full border-none text-left space-y-2">
                                <tbody>
                                    <tr>
                                        <td className="w-48 font-semibold">Nama Bayi</td>
                                        <td>: {printData.nama_bayi}</td>
                                    </tr>
                                    <tr>
                                        <td className="font-semibold">Berat / Tinggi Badan</td>
                                        <td>: {printData.berat_badan_gram} Gram / {printData.tinggi_badan_cm} Cm</td>
                                    </tr>
                                    <tr>
                                        <td className="font-semibold">APGAR Score</td>
                                        <td>: {printData.apgar_score || "-"}</td>
                                    </tr>
                                    <tr>
                                        <td className="font-semibold">Nama Ibu Kandung</td>
                                        <td>: {printData.ibu.nama} (RM: {printData.ibu.no_rekam_medis})</td>
                                    </tr>
                                    <tr>
                                        <td className="font-semibold">Nama Ayah</td>
                                        <td>: {printData.nama_ayah || "-"}</td>
                                    </tr>
                                    <tr>
                                        <td className="font-semibold">Cara Persalinan</td>
                                        <td>: {printData.cara_persalinan}</td>
                                    </tr>
                                </tbody>
                            </table>

                            <p className="pt-4">
                                Surat keterangan ini dibuat dengan sebenar-benarnya untuk dapat dipergunakan sebagaimana mestinya.
                            </p>

                            <div className="flex justify-between pt-16">
                                <div>
                                    <p className="text-xs">Orang Tua / Saksi,</p>
                                    <div className="h-20"></div>
                                    <p className="font-semibold border-b border-black w-40 text-center">{printData.nama_ayah || "Suami Ibu"}</p>
                                </div>
                                <div className="text-right">
                                    <p className="text-xs">Jakarta, {new Date().toLocaleDateString("id-ID")}</p>
                                    <p className="text-xs">Penolong Persalinan,</p>
                                    <div className="h-20"></div>
                                    <p className="font-semibold border-b border-black w-48 text-center ml-auto">{printData.penolong_persalinan}</p>
                                </div>
                            </div>
                        </div>
                    )}

                    {printType === "MATI" && (
                        <div className="space-y-6">
                            <h2 className="text-lg font-bold text-center underline uppercase tracking-widest">SURAT KETERANGAN KEMATIAN</h2>
                            <p className="text-center text-xs -mt-4">Nomor: {printData.no_surat_kematian || `SKM/2026/${printData.id.slice(-4).toUpperCase()}`}</p>
                            <p className="text-justify">
                                Yang bertanda tangan di bawah ini, Dokter Pemeriksa pada {hospitalName}, dengan ini menerangkan bahwa:
                            </p>

                            <table className="w-full border-none text-left space-y-2">
                                <tbody>
                                    <tr>
                                        <td className="w-48 font-semibold">Nama Pasien</td>
                                        <td>: {printData.pasien.nama}</td>
                                    </tr>
                                    <tr>
                                        <td className="font-semibold">No. Rekam Medis / NIK</td>
                                        <td>: {printData.pasien.no_rekam_medis} / {printData.pasien.nik}</td>
                                    </tr>
                                    <tr>
                                        <td className="font-semibold">Tanggal Lahir / Umur</td>
                                        <td>: {new Date(printData.pasien.tgl_lahir).toLocaleDateString("id-ID")} (~ {new Date().getFullYear() - new Date(printData.pasien.tgl_lahir).getFullYear()} Tahun)</td>
                                    </tr>
                                    <tr>
                                        <td className="font-semibold">Tanggal / Jam Wafat</td>
                                        <td>: {new Date(printData.tgl_meninggal).toLocaleString("id-ID")}</td>
                                    </tr>
                                    <tr>
                                        <td className="font-semibold">Penyebab Kematian</td>
                                        <td>: {printData.penyebab_kematian}</td>
                                    </tr>
                                    <tr>
                                        <td className="font-semibold">Catatan Lain</td>
                                        <td>: {printData.catatan || "-"}</td>
                                    </tr>
                                </tbody>
                            </table>

                            <p className="pt-4">
                                Demikian surat keterangan ini diberikan agar dapat dipergunakan sebagaimana mestinya.
                            </p>

                            <div className="text-right pt-20">
                                <p className="text-xs">Jakarta, {new Date().toLocaleDateString("id-ID")}</p>
                                <p className="text-xs">Dokter Pemeriksa,</p>
                                <div className="h-20"></div>
                                <p className="font-semibold border-b border-black w-48 text-center ml-auto">{printData.dokter_pemeriksa}</p>
                            </div>
                        </div>
                    )}

                    {printType === "TRIASE" && (
                        <div className="space-y-6">
                            <h2 className="text-lg font-bold text-center underline uppercase tracking-widest">LEMBAR TRIASE GAWAT DARURAT (IGD)</h2>
                            <p className="text-center text-xs -mt-4">ID Triase: TRG-{printData.id.slice(-4).toUpperCase()}</p>

                            <div className="grid grid-cols-2 gap-4 border border-black p-4 rounded-md">
                                <div>
                                    <h3 className="font-bold border-b border-black pb-1 mb-2">IDENTITAS PASIEN</h3>
                                    <p><strong>Nama:</strong> {printData.pasien.nama}</p>
                                    <p><strong>RM / NIK:</strong> {printData.pasien.no_rekam_medis} / {printData.pasien.nik}</p>
                                    <p><strong>Tgl Lahir:</strong> {new Date(printData.pasien.tgl_lahir).toLocaleDateString("id-ID")}</p>
                                </div>
                                <div>
                                    <h3 className="font-bold border-b border-black pb-1 mb-2">KLASIFIKASI TRIASE</h3>
                                    <div className={`text-center py-2 rounded text-white font-extrabold ${
                                        printData.triage_level === "MERAH" ? "bg-red-600" :
                                        printData.triage_level === "KUNING" ? "bg-amber-500 text-black" :
                                        printData.triage_level === "HIJAU" ? "bg-emerald-600" : "bg-slate-900"
                                    }`}>
                                        LEVEL TRIASE: {printData.triage_level}
                                    </div>
                                    <p className="mt-2 text-xs"><strong>Tanggal/Waktu Skrining:</strong> {new Date(printData.tgl_triage).toLocaleString("id-ID")}</p>
                                </div>
                            </div>

                            <div className="space-y-4">
                                <div>
                                    <h4 className="font-bold border-b border-slate-300 pb-1">Keluhan Utama & Riwayat</h4>
                                    <p className="p-2 bg-slate-50 border border-slate-200 rounded min-h-16 mt-1">{printData.keluhan_utama}</p>
                                </div>
                                
                                <div>
                                    <h4 className="font-bold border-b border-slate-300 pb-1">Tanda-Tanda Vital & Kesadaran</h4>
                                    <div className="grid grid-cols-4 gap-2 mt-2 text-center text-xs">
                                        <div className="border border-slate-300 p-2 rounded">
                                            <p className="text-slate-500">Tensi Darah</p>
                                            <p className="font-bold text-sm">{printData.tensi_darah || "-"}</p>
                                        </div>
                                        <div className="border border-slate-300 p-2 rounded">
                                            <p className="text-slate-500">Suhu Tubuh</p>
                                            <p className="font-bold text-sm">{printData.suhu_tubuh ? `${printData.suhu_tubuh} °C` : "-"}</p>
                                        </div>
                                        <div className="border border-slate-300 p-2 rounded">
                                            <p className="text-slate-500">Nadi Rate</p>
                                            <p className="font-bold text-sm">{printData.nadi_rate ? `${printData.nadi_rate} bpm` : "-"}</p>
                                        </div>
                                        <div className="border border-slate-300 p-2 rounded">
                                            <p className="text-slate-500">SpO2 / Saturasi</p>
                                            <p className="font-bold text-sm">{printData.saturasi_oksigen ? `${printData.saturasi_oksigen} %` : "-"}</p>
                                        </div>
                                    </div>
                                    <p className="mt-3"><strong>Tingkat Kesadaran / GCS:</strong> {printData.kesadaran?.replace("_", " ")}</p>
                                </div>
                            </div>

                            <div className="text-right pt-16">
                                <p className="text-xs">Petugas Penilai Triase,</p>
                                <div className="h-16"></div>
                                <p className="font-semibold border-b border-black w-48 text-center ml-auto">{printData.petugas_nama}</p>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Client Tabs and panels - Hidden when printing */}
            <div className="print:hidden">
                <div className="flex border-b border-slate-200 bg-slate-50 p-1.5 rounded-lg mb-6 max-w-3xl">
                    <button
                        onClick={() => { setActiveTab("tni_polri"); setErrorMsg("") }}
                        className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-md text-sm font-semibold transition-all ${
                            activeTab === "tni_polri" ? "bg-white text-blue-600 shadow-sm" : "text-slate-600 hover:text-slate-900"
                        }`}
                    >
                        <Users className="w-4 h-4" />
                        TNI / POLRI Group
                    </button>
                    <button
                        onClick={() => { setActiveTab("kelahiran"); setErrorMsg("") }}
                        className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-md text-sm font-semibold transition-all ${
                            activeTab === "kelahiran" ? "bg-white text-blue-600 shadow-sm" : "text-slate-600 hover:text-slate-900"
                        }`}
                    >
                        <Baby className="w-4 h-4" />
                        Kelahiran Bayi
                    </button>
                    <button
                        onClick={() => { setActiveTab("kematian"); setErrorMsg("") }}
                        className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-md text-sm font-semibold transition-all ${
                            activeTab === "kematian" ? "bg-white text-blue-600 shadow-sm" : "text-slate-600 hover:text-slate-900"
                        }`}
                    >
                        <ShieldAlert className="w-4 h-4" />
                        Pasien Meninggal
                    </button>
                    <button
                        onClick={() => { setActiveTab("triage"); setErrorMsg("") }}
                        className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-md text-sm font-semibold transition-all ${
                            activeTab === "triage" ? "bg-white text-blue-600 shadow-sm" : "text-slate-600 hover:text-slate-900"
                        }`}
                    >
                        <HeartPulse className="w-4 h-4" />
                        Triase UGD
                    </button>
                </div>

                {/* ERROR ALERT */}
                {errorMsg && (
                    <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-6 rounded text-red-800 text-sm">
                        {errorMsg}
                    </div>
                )}

                {/* TAB 1: TNI & POLRI Grouping */}
                {activeTab === "tni_polri" && (
                    <div className="space-y-6">
                        {/* Stats Dashboard */}
                        <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
                            <Card className="bg-slate-50 border border-slate-200">
                                <CardContent className="pt-4 text-center">
                                    <p className="text-xs text-slate-500 font-semibold uppercase">Sipil / Umum</p>
                                    <p className="text-2xl font-bold text-slate-800 mt-1">{stats.UMUM}</p>
                                </CardContent>
                            </Card>
                            <Card className="bg-emerald-50 border border-emerald-200">
                                <CardContent className="pt-4 text-center">
                                    <p className="text-xs text-emerald-600 font-semibold uppercase">TNI AD</p>
                                    <p className="text-2xl font-bold text-emerald-800 mt-1">{stats.TNI_AD}</p>
                                </CardContent>
                            </Card>
                            <Card className="bg-sky-50 border border-sky-200">
                                <CardContent className="pt-4 text-center">
                                    <p className="text-xs text-sky-600 font-semibold uppercase">TNI AL</p>
                                    <p className="text-2xl font-bold text-sky-800 mt-1">{stats.TNI_AL}</p>
                                </CardContent>
                            </Card>
                            <Card className="bg-indigo-50 border border-indigo-200">
                                <CardContent className="pt-4 text-center">
                                    <p className="text-xs text-indigo-600 font-semibold uppercase">TNI AU</p>
                                    <p className="text-2xl font-bold text-indigo-800 mt-1">{stats.TNI_AU}</p>
                                </CardContent>
                            </Card>
                            <Card className="bg-amber-50 border border-amber-200">
                                <CardContent className="pt-4 text-center">
                                    <p className="text-xs text-amber-600 font-semibold uppercase">POLRI</p>
                                    <p className="text-2xl font-bold text-amber-800 mt-1">{stats.POLRI}</p>
                                </CardContent>
                            </Card>
                            <Card className="bg-purple-50 border border-purple-200">
                                <CardContent className="pt-4 text-center">
                                    <p className="text-xs text-purple-600 font-semibold uppercase">PNS Militer</p>
                                    <p className="text-2xl font-bold text-purple-800 mt-1">{stats.PNS_MILITER}</p>
                                </CardContent>
                            </Card>
                        </div>

                        {/* Search and Filters */}
                        <div className="flex gap-4 items-center bg-white p-4 rounded-lg shadow-sm border border-slate-200">
                            <div className="relative flex-1">
                                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                                <Input
                                    placeholder="Cari nama, NIK, atau No. Rekam Medis..."
                                    className="pl-9"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                />
                            </div>
                            <div className="w-48">
                                <select
                                    className="w-full p-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
                                    value={afiliasiFilter}
                                    onChange={(e) => setAfiliasiFilter(e.target.value)}
                                >
                                    <option value="ALL">Semua Afiliasi</option>
                                    <option value="UMUM">Sipil / Umum</option>
                                    <option value="TNI_AD">TNI AD</option>
                                    <option value="TNI_AL">TNI AL</option>
                                    <option value="TNI_AU">TNI AU</option>
                                    <option value="POLRI">POLRI</option>
                                    <option value="PNS_MILITER">PNS TNI/POLRI</option>
                                </select>
                            </div>
                        </div>

                        {/* Patient List */}
                        <Card>
                            <CardHeader>
                                <CardTitle>Daftar Pengelompokan Afiliasi Pasien</CardTitle>
                                <CardDescription>Kelola detail penugasan kedinasan TNI/POLRI pasien.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Pasien</TableHead>
                                            <TableHead>Afiliasi Dinas</TableHead>
                                            <TableHead>Pangkat / NRP</TableHead>
                                            <TableHead>Satuan</TableHead>
                                            <TableHead>Hub. Keluarga</TableHead>
                                            <TableHead className="text-right">Aksi</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {filteredPasiens.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={6} className="text-center text-slate-400 py-8">
                                                    Tidak ada data pasien yang cocok dengan filter
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            filteredPasiens.map(p => (
                                                <TableRow key={p.id}>
                                                    <TableCell>
                                                        <div>
                                                            <p className="font-semibold text-slate-800">{p.nama}</p>
                                                            <p className="text-xs text-slate-500">RM: {p.no_rekam_medis} | NIK: {p.nik}</p>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <span className={`inline-block px-2.5 py-1 rounded text-xs font-semibold ${
                                                            p.afiliasi === "TNI_AD" ? "bg-emerald-100 text-emerald-800" :
                                                            p.afiliasi === "TNI_AL" ? "bg-sky-100 text-sky-800" :
                                                            p.afiliasi === "TNI_AU" ? "bg-indigo-100 text-indigo-800" :
                                                            p.afiliasi === "POLRI" ? "bg-amber-100 text-amber-800" :
                                                            p.afiliasi === "PNS_MILITER" ? "bg-purple-100 text-purple-800" :
                                                            "bg-slate-100 text-slate-800"
                                                        }`}>
                                                            {p.afiliasi ? p.afiliasi.replace("_", " ") : "SIPIL (UMUM)"}
                                                        </span>
                                                    </TableCell>
                                                    <TableCell>{p.pangkat || "-"} {p.nrp_nip ? `(NRP: ${p.nrp_nip})` : ""}</TableCell>
                                                    <TableCell>{p.satuan || "-"}</TableCell>
                                                    <TableCell>{p.hubungan_afiliasi ? p.hubungan_afiliasi.replace("_", " ") : "-"}</TableCell>
                                                    <TableCell className="text-right">
                                                        <Dialog open={selectedPasien?.id === p.id} onOpenChange={(open) => {
                                                            if (open) {
                                                                setSelectedPasien(p)
                                                                setAffiliasi(p.afiliasi || "UMUM")
                                                                setPangkat(p.pangkat || "")
                                                                setSatuan(p.satuan || "")
                                                                setNrpNip(p.nrp_nip || "")
                                                                setHubungan(p.hubungan_afiliasi || "DIRI_SENDIRI")
                                                            } else {
                                                                setSelectedPasien(null)
                                                            }
                                                        }}>
                                                            <DialogTrigger asChild>
                                                                <Button variant="outline" size="sm">Update Dinas</Button>
                                                            </DialogTrigger>
                                                            <DialogContent>
                                                                <DialogHeader>
                                                                    <DialogTitle>Update Dinas Militer/Polisi</DialogTitle>
                                                                    <p className="text-slate-500 text-xs mt-1">Nama Pasien: <strong>{p.nama}</strong></p>
                                                                </DialogHeader>
                                                                <div className="space-y-4 pt-4">
                                                                    <div className="space-y-2">
                                                                        <Label>Afiliasi Cabang</Label>
                                                                        <select
                                                                            className="w-full p-2 border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
                                                                            value={affiliasi}
                                                                            onChange={(e) => setAffiliasi(e.target.value)}
                                                                        >
                                                                            <option value="UMUM">Sipil / Umum</option>
                                                                            <option value="TNI_AD">TNI Angkatan Darat (AD)</option>
                                                                            <option value="TNI_AL">TNI Angkatan Laut (AL)</option>
                                                                            <option value="TNI_AU">TNI Angkatan Udara (AU)</option>
                                                                            <option value="POLRI">Kepolisian RI (POLRI)</option>
                                                                            <option value="PNS_MILITER">PNS Instansi Militer</option>
                                                                        </select>
                                                                    </div>
                                                                    <div className="grid grid-cols-2 gap-4">
                                                                        <div className="space-y-2">
                                                                            <Label htmlFor="pangkat">Pangkat (mis. Kopda / Brigadir)</Label>
                                                                            <Input id="pangkat" value={pangkat} onChange={(e) => setPangkat(e.target.value)} />
                                                                        </div>
                                                                        <div className="space-y-2">
                                                                            <Label htmlFor="nrpNip">NRP / NIP</Label>
                                                                            <Input id="nrpNip" value={nrpNip} onChange={(e) => setNrpNip(e.target.value)} />
                                                                        </div>
                                                                    </div>
                                                                    <div className="space-y-2">
                                                                        <Label htmlFor="satuan">Kesatuan / Dinas (mis. Kodam / Polda / Korem)</Label>
                                                                        <Input id="satuan" value={satuan} onChange={(e) => setSatuan(e.target.value)} />
                                                                    </div>
                                                                    <div className="space-y-2">
                                                                        <Label>Hubungan Keluarga</Label>
                                                                        <select
                                                                            className="w-full p-2 border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
                                                                            value={hubungan}
                                                                            onChange={(e) => setHubungan(e.target.value)}
                                                                        >
                                                                            <option value="DIRI_SENDIRI">Anggota (Diri Sendiri)</option>
                                                                            <option value="ISTRI">Istri</option>
                                                                            <option value="SUAMI">Suami</option>
                                                                            <option value="ANAK">Anak</option>
                                                                            <option value="ORANG_TUA">Orang Tua</option>
                                                                            <option value="PENSIUNAN">Pensiunan</option>
                                                                        </select>
                                                                    </div>
                                                                    <DialogFooter>
                                                                        <Button variant="secondary" onClick={() => setSelectedPasien(null)}>Batal</Button>
                                                                        <Button onClick={handleSaveAffiliation} disabled={isPending}>
                                                                            {isPending ? "Menyimpan..." : "Simpan Perubahan"}
                                                                        </Button>
                                                                    </DialogFooter>
                                                                </div>
                                                            </DialogContent>
                                                        </Dialog>
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>
                    </div>
                )}

                {/* TAB 2: Kelahiran Bayi */}
                {activeTab === "kelahiran" && (
                    <div className="space-y-6">
                        <div className="flex justify-between items-center">
                            <div>
                                <h3 className="text-lg font-bold text-slate-800">Pencatatan Kelahiran Bayi</h3>
                                <p className="text-slate-500 text-sm">Registrasi data persalinan dan kelahiran baru lahir.</p>
                            </div>
                            <Dialog open={isBirthOpen} onOpenChange={setIsBirthOpen}>
                                <DialogTrigger asChild>
                                    <Button>
                                        <Plus className="w-4 h-4 mr-2" />
                                        Log Kelahiran Baru
                                    </Button>
                                </DialogTrigger>
                                <DialogContent className="max-w-md">
                                    <DialogHeader>
                                        <DialogTitle>Registrasi Kelahiran Bayi baru</DialogTitle>
                                    </DialogHeader>
                                    <form onSubmit={handleSaveKelahiran} className="space-y-4 pt-4">
                                        <div className="space-y-2">
                                            <Label>Pilih Ibu Kandung</Label>
                                            <select
                                                className="w-full p-2 border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
                                                value={birthIbuId}
                                                onChange={(e) => setBirthIbuId(e.target.value)}
                                                required
                                            >
                                                <option value="">-- Pilih Ibu Kandung --</option>
                                                {pasiens.filter(p => !p.meninggalRecord).map(p => (
                                                    <option key={p.id} value={p.id}>{p.nama} (RM: {p.no_rekam_medis})</option>
                                                ))}
                                            </select>
                                        </div>

                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-2">
                                                <Label htmlFor="birthNama">Nama Bayi</Label>
                                                <Input id="birthNama" placeholder="Nama Bayi/By Ny..." value={birthNamaBayi} onChange={(e) => setBirthNamaBayi(e.target.value)} required />
                                            </div>
                                            <div className="space-y-2">
                                                <Label htmlFor="birthTgl">Tanggal & Waktu Lahir</Label>
                                                <Input id="birthTgl" type="datetime-local" value={birthTglLahir} onChange={(e) => setBirthTglLahir(e.target.value)} required />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-3 gap-2">
                                            <div className="space-y-2">
                                                <Label>Jenis Kelamin</Label>
                                                <select
                                                    className="w-full p-2 border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
                                                    value={birthGender}
                                                    onChange={(e) => setBirthGender(e.target.value)}
                                                >
                                                    <option value="LAKI_LAKI">Laki-Laki</option>
                                                    <option value="PEREMPUAN">Perempuan</option>
                                                </select>
                                            </div>
                                            <div className="space-y-2">
                                                <Label htmlFor="weight">Berat (Gram)</Label>
                                                <Input id="weight" type="number" value={birthWeight} onChange={(e) => setBirthWeight(Number(e.target.value))} required />
                                            </div>
                                            <div className="space-y-2">
                                                <Label htmlFor="height">Tinggi (Cm)</Label>
                                                <Input id="height" type="number" step="0.1" value={birthHeight} onChange={(e) => setBirthHeight(Number(e.target.value))} required />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-2">
                                                <Label htmlFor="apgar">APGAR Score (mis. 8/9/10)</Label>
                                                <Input id="apgar" value={birthApgar} onChange={(e) => setBirthApgar(e.target.value)} />
                                            </div>
                                            <div className="space-y-2">
                                                <Label htmlFor="ayah">Nama Ayah</Label>
                                                <Input id="ayah" value={birthAyah} onChange={(e) => setBirthAyah(e.target.value)} />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-2">
                                                <Label htmlFor="penolong">Penolong Persalinan</Label>
                                                <Input id="penolong" placeholder="Nama Dr/Bidan" value={birthPenolong} onChange={(e) => setBirthPenolong(e.target.value)} required />
                                            </div>
                                            <div className="space-y-2">
                                                <Label>Metode Persalinan</Label>
                                                <select
                                                    className="w-full p-2 border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
                                                    value={birthCara}
                                                    onChange={(e) => setBirthCara(e.target.value)}
                                                >
                                                    <option value="NORMAL">Normal</option>
                                                    <option value="CAESAR">Caesar (Sesar)</option>
                                                    <option value="VACUUM">Vakum (Vacuum Ext.)</option>
                                                    <option value="LAINNYA">Lainnya</option>
                                                </select>
                                            </div>
                                        </div>

                                        <div className="space-y-2">
                                            <Label htmlFor="birthCatatan">Catatan Tambahan</Label>
                                            <Input id="birthCatatan" value={birthCatatan} onChange={(e) => setBirthCatatan(e.target.value)} />
                                        </div>

                                        <DialogFooter>
                                            <Button type="submit" disabled={isPending}>
                                                {isPending ? "Menyimpan..." : "Simpan Kelahiran"}
                                            </Button>
                                        </DialogFooter>
                                    </form>
                                </DialogContent>
                            </Dialog>
                        </div>

                        <Card>
                            <CardHeader>
                                <CardTitle>Data Kelahiran Bayi Terdaftar</CardTitle>
                                <CardDescription>Daftar persalinan lahir hidup di faskes.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Nama Bayi</TableHead>
                                            <TableHead>Jenis Kelamin</TableHead>
                                            <TableHead>Tgl Lahir</TableHead>
                                            <TableHead>Ibu Kandung</TableHead>
                                            <TableHead>BB / TB</TableHead>
                                            <TableHead>Penolong / Metode</TableHead>
                                            <TableHead className="text-right">Aksi</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {kelahirans.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={7} className="text-center text-slate-400 py-8">
                                                    Belum ada data kelahiran tercatat
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            kelahirans.map(k => (
                                                <TableRow key={k.id}>
                                                    <TableCell className="font-semibold text-slate-800">{k.nama_bayi}</TableCell>
                                                    <TableCell>{k.jenis_kelamin.replace("_", " ")}</TableCell>
                                                    <TableCell>{new Date(k.tgl_lahir).toLocaleString("id-ID")}</TableCell>
                                                    <TableCell>{k.ibu.nama} (RM: {k.ibu.no_rekam_medis})</TableCell>
                                                    <TableCell>{k.berat_badan_gram} Gr / {k.tinggi_badan_cm} Cm</TableCell>
                                                    <TableCell>
                                                        <p className="text-xs font-semibold">{k.penolong_persalinan}</p>
                                                        <p className="text-[10px] text-slate-500">{k.cara_persalinan}</p>
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        <Button variant="outline" size="sm" onClick={() => triggerPrint("LAHIR", k)}>
                                                            <Printer className="w-3.5 h-3.5 mr-1" />
                                                            Cetak SKL
                                                        </Button>
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>
                    </div>
                )}

                {/* TAB 3: Pasien Meninggal */}
                {activeTab === "kematian" && (
                    <div className="space-y-6">
                        <div className="flex justify-between items-center">
                            <div>
                                <h3 className="text-lg font-bold text-slate-800">Pencatatan Kematian Pasien</h3>
                                <p className="text-slate-500 text-sm">Registrasi data pasien meninggal dunia dan penerbitan berkas keterangan kematian.</p>
                            </div>
                            <Dialog open={isDeathOpen} onOpenChange={setIsDeathOpen}>
                                <DialogTrigger asChild>
                                    <Button variant="destructive">
                                        <Plus className="w-4 h-4 mr-2" />
                                        Log Kematian Pasien
                                    </Button>
                                </DialogTrigger>
                                <DialogContent className="max-w-md">
                                    <DialogHeader>
                                        <DialogTitle>Log Data Pasien Meninggal</DialogTitle>
                                    </DialogHeader>
                                    <form onSubmit={handleSaveKematian} className="space-y-4 pt-4">
                                        <div className="space-y-2">
                                            <Label>Pilih Pasien</Label>
                                            <select
                                                className="w-full p-2 border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
                                                value={deathPasienId}
                                                onChange={(e) => setDeathPasienId(e.target.value)}
                                                required
                                            >
                                                <option value="">-- Pilih Pasien --</option>
                                                {pasiens.filter(p => !p.meninggalRecord).map(p => (
                                                    <option key={p.id} value={p.id}>{p.nama} (RM: {p.no_rekam_medis})</option>
                                                ))}
                                            </select>
                                        </div>

                                        <div className="space-y-2">
                                            <Label htmlFor="deathTgl">Tanggal & Waktu Wafat</Label>
                                            <Input id="deathTgl" type="datetime-local" value={deathTgl} onChange={(e) => setDeathTgl(e.target.value)} required />
                                        </div>

                                        <div className="space-y-2">
                                            <Label htmlFor="causes">Penyebab Kematian (Klinis)</Label>
                                            <Input id="causes" placeholder="mis. Gagal Jantung Akut" value={deathPenyebab} onChange={(e) => setDeathPenyebab(e.target.value)} required />
                                        </div>

                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-2">
                                                <Label htmlFor="deathDoc">Dokter Pemeriksa / Saksi</Label>
                                                <Input id="deathDoc" placeholder="dr..." value={deathDokter} onChange={(e) => setDeathDokter(e.target.value)} required />
                                            </div>
                                            <div className="space-y-2">
                                                <Label htmlFor="noSurat">No. Surat Kematian</Label>
                                                <Input id="noSurat" placeholder="Opsional" value={deathNoSurat} onChange={(e) => setDeathNoSurat(e.target.value)} />
                                            </div>
                                        </div>

                                        <div className="space-y-2">
                                            <Label htmlFor="deathCatatan">Keterangan / Catatan Tambahan</Label>
                                            <Input id="deathCatatan" value={deathCatatan} onChange={(e) => setDeathCatatan(e.target.value)} />
                                        </div>

                                        <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded flex gap-2">
                                            <Info className="w-4 h-4 shrink-0 mt-0.5" />
                                            <span>
                                                <strong>INFO INTEGRASI:</strong> Jika pasien ini sedang menjalani rawat inap aktif, sistem akan otomatis melakukan *discharge checkout* ranap dengan status keluar **"MENINGGAL"** dan melepaskan kapasitas bed kamar yang bersangkutan.
                                            </span>
                                        </div>

                                        <DialogFooter>
                                            <Button type="submit" variant="destructive" disabled={isPending}>
                                                {isPending ? "Menyimpan..." : "Simpan Data Kematian"}
                                            </Button>
                                        </DialogFooter>
                                    </form>
                                </DialogContent>
                            </Dialog>
                        </div>

                        <Card>
                            <CardHeader>
                                <CardTitle>Data Pasien Meninggal Dunia</CardTitle>
                                <CardDescription>Daftar rekapitulasi kematian pasien rumah sakit.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Nama Pasien</TableHead>
                                            <TableHead>No. RM / NIK</TableHead>
                                            <TableHead>Tanggal Wafat</TableHead>
                                            <TableHead>Penyebab Kematian</TableHead>
                                            <TableHead>Dokter Saksi</TableHead>
                                            <TableHead>No. Surat</TableHead>
                                            <TableHead className="text-right">Aksi</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {meninggals.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={7} className="text-center text-slate-400 py-8">
                                                    Belum ada catatan kematian pasien
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            meninggals.map(m => (
                                                <TableRow key={m.id}>
                                                    <TableCell className="font-semibold text-slate-800">{m.pasien.nama}</TableCell>
                                                    <TableCell>{m.pasien.no_rekam_medis} / {m.pasien.nik}</TableCell>
                                                    <TableCell>{new Date(m.tgl_meninggal).toLocaleString("id-ID")}</TableCell>
                                                    <TableCell className="text-red-700 font-semibold">{m.penyebab_kematian}</TableCell>
                                                    <TableCell>{m.dokter_pemeriksa}</TableCell>
                                                    <TableCell>{m.no_surat_kematian || "-"}</TableCell>
                                                    <TableCell className="text-right">
                                                        <Button variant="outline" size="sm" onClick={() => triggerPrint("MATI", m)}>
                                                            <Printer className="w-3.5 h-3.5 mr-1" />
                                                            Cetak SKM
                                                        </Button>
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>
                    </div>
                )}

                {/* TAB 4: Triase UGD */}
                {activeTab === "triage" && (
                    <div className="space-y-6">
                        <div className="flex justify-between items-center">
                            <div>
                                <h3 className="text-lg font-bold text-slate-800">Skrining & Triase Klinis UGD</h3>
                                <p className="text-slate-500 text-sm">Pencatatan kegawatan medis IGD berdasarkan visual triage score.</p>
                            </div>
                            <Dialog open={isTriageOpen} onOpenChange={setIsTriageOpen}>
                                <DialogTrigger asChild>
                                    <Button className="bg-red-600 hover:bg-red-700 text-white">
                                        <Plus className="w-4 h-4 mr-2" />
                                        Log Triase UGD Baru
                                    </Button>
                                </DialogTrigger>
                                <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
                                    <DialogHeader>
                                        <DialogTitle>Formulir Triase Klinis IGD</DialogTitle>
                                    </DialogHeader>
                                    <form onSubmit={handleSaveTriage} className="space-y-4 pt-2">
                                        <div className="space-y-2">
                                            <Label>Pilih Pasien</Label>
                                            <select
                                                className="w-full p-2 border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
                                                value={triagePasienId}
                                                onChange={(e) => setTriagePasienId(e.target.value)}
                                                required
                                            >
                                                <option value="">-- Pilih Pasien --</option>
                                                {pasiens.filter(p => !p.meninggalRecord).map(p => (
                                                    <option key={p.id} value={p.id}>{p.nama} (RM: {p.no_rekam_medis})</option>
                                                ))}
                                            </select>
                                        </div>

                                        <div className="space-y-2">
                                            <Label>Kategori Triase (Visual Level)</Label>
                                            <div className="grid grid-cols-4 gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => setTriageLevel("MERAH")}
                                                    className={`py-2 text-xs font-bold rounded text-white transition-all border ${
                                                        triageLevel === "MERAH" ? "bg-red-600 border-red-700 scale-105 shadow-md ring-2 ring-red-400" : "bg-red-400 opacity-60 border-transparent"
                                                    }`}
                                                >
                                                    MERAH (Resusitasi)
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setTriageLevel("KUNING")}
                                                    className={`py-2 text-xs font-bold rounded text-black transition-all border ${
                                                        triageLevel === "KUNING" ? "bg-amber-400 border-amber-500 scale-105 shadow-md ring-2 ring-amber-300" : "bg-amber-200 opacity-60 border-transparent"
                                                    }`}
                                                >
                                                    KUNING (Emergency)
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setTriageLevel("HIJAU")}
                                                    className={`py-2 text-xs font-bold rounded text-white transition-all border ${
                                                        triageLevel === "HIJAU" ? "bg-emerald-600 border-emerald-700 scale-105 shadow-md ring-2 ring-emerald-400" : "bg-emerald-400 opacity-60 border-transparent"
                                                    }`}
                                                >
                                                    HIJAU (Urgent)
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setTriageLevel("HITAM")}
                                                    className={`py-2 text-xs font-bold rounded text-white transition-all border ${
                                                        triageLevel === "HITAM" ? "bg-slate-900 border-black scale-105 shadow-md ring-2 ring-slate-400" : "bg-slate-500 opacity-60 border-transparent"
                                                    }`}
                                                >
                                                    HITAM (Death)
                                                </button>
                                            </div>
                                        </div>

                                        <div className="space-y-2">
                                            <Label htmlFor="triageKeluhan">Keluhan Utama & Gejala</Label>
                                            <Input id="triageKeluhan" placeholder="Keluhan utama saat masuk UGD..." value={triageKeluhan} onChange={(e) => setTriageKeluhan(e.target.value)} required />
                                        </div>

                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-2">
                                                <Label htmlFor="triageTensi">Tensi Darah (mmHg)</Label>
                                                <Input id="triageTensi" placeholder="120/80" value={triageTensi} onChange={(e) => setTriageTensi(e.target.value)} />
                                            </div>
                                            <div className="space-y-2">
                                                <Label htmlFor="triageSuhu">Suhu Tubuh (°C)</Label>
                                                <Input id="triageSuhu" type="number" step="0.1" value={triageSuhu} onChange={(e) => setTriageSuhu(Number(e.target.value))} />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-3 gap-2">
                                            <div className="space-y-2">
                                                <Label htmlFor="triageNadi">Nadi (bpm)</Label>
                                                <Input id="triageNadi" type="number" value={triageNadi} onChange={(e) => setTriageNadi(Number(e.target.value))} />
                                            </div>
                                            <div className="space-y-2">
                                                <Label htmlFor="triageResp">Respirasi (x/mnt)</Label>
                                                <Input id="triageResp" type="number" value={triageRespirasi} onChange={(e) => setTriageRespirasi(Number(e.target.value))} />
                                            </div>
                                            <div className="space-y-2">
                                                <Label htmlFor="triageSp">SpO2 (%)</Label>
                                                <Input id="triageSp" type="number" value={triageSpO2} onChange={(e) => setTriageSpO2(Number(e.target.value))} />
                                            </div>
                                        </div>

                                        <div className="space-y-2">
                                            <Label>Tingkat Kesadaran</Label>
                                            <select
                                                className="w-full p-2 border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
                                                value={triageKesadaran}
                                                onChange={(e) => setTriageKesadaran(e.target.value)}
                                            >
                                                <option value="COMPOS_MENTIS">Compos Mentis (Sadar Penuh)</option>
                                                <option value="APATIS">Apatis (Acuh tak Acuh)</option>
                                                <option value="SOMNOLEN">Somnolen (Mengantuk Berat)</option>
                                                <option value="SOPOR">Sopor (Kesadaran Menurun)</option>
                                                <option value="COMA">Koma (Tidak Sadar)</option>
                                            </select>
                                        </div>

                                        <div className="space-y-2">
                                            <Label htmlFor="triageKriteria">Kriteria Penilaian Tambahan (JSON/Text)</Label>
                                            <Input id="triageKriteria" placeholder="mis. GCS E4V5M6" value={triageKriteria} onChange={(e) => setTriageKriteria(e.target.value)} />
                                        </div>

                                        <DialogFooter>
                                            <Button type="submit" className="bg-red-600 hover:bg-red-700 text-white w-full" disabled={isPending}>
                                                {isPending ? "Menyimpan..." : "Simpan Penilaian Triase"}
                                            </Button>
                                        </DialogFooter>
                                    </form>
                                </DialogContent>
                            </Dialog>
                        </div>

                        <Card>
                            <CardHeader>
                                <CardTitle>Data Triase UGD IGD Rumah Sakit</CardTitle>
                                <CardDescription>Daftar penilaian gawat darurat pasien masuk UGD.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Level Triase</TableHead>
                                            <TableHead>Nama Pasien</TableHead>
                                            <TableHead>Waktu Skrining</TableHead>
                                            <TableHead>Keluhan Utama</TableHead>
                                            <TableHead>Tanda Vital (T/S/N/SpO2)</TableHead>
                                            <TableHead>Kesadaran</TableHead>
                                            <TableHead className="text-right">Aksi</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {triages.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={7} className="text-center text-slate-400 py-8">
                                                    Belum ada riwayat triase UGD tercatat
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            triages.map(t => (
                                                <TableRow key={t.id}>
                                                    <TableCell>
                                                        <span className={`inline-block px-3 py-1 rounded text-xs font-extrabold text-white ${
                                                            t.triage_level === "MERAH" ? "bg-red-600 animate-pulse" :
                                                            t.triage_level === "KUNING" ? "bg-amber-500 text-black" :
                                                            t.triage_level === "HIJAU" ? "bg-emerald-600" : "bg-slate-900"
                                                        }`}>
                                                            {t.triage_level}
                                                        </span>
                                                    </TableCell>
                                                    <TableCell>
                                                        <p className="font-semibold text-slate-800">{t.pasien.nama}</p>
                                                        <p className="text-xs text-slate-500">RM: {t.pasien.no_rekam_medis}</p>
                                                    </TableCell>
                                                    <TableCell>{new Date(t.tgl_triage).toLocaleString("id-ID")}</TableCell>
                                                    <TableCell>{t.keluhan_utama}</TableCell>
                                                    <TableCell>
                                                        <p className="text-xs">TD: <strong>{t.tensi_darah || "-"}</strong> mmHg</p>
                                                        <p className="text-[10px] text-slate-500">
                                                            S: {t.suhu_tubuh || "-"}°C | N: {t.nadi_rate || "-"} | O2: {t.saturasi_oksigen || "-"}%
                                                        </p>
                                                    </TableCell>
                                                    <TableCell>{t.kesadaran ? t.kesadaran.replace("_", " ") : "-"}</TableCell>
                                                    <TableCell className="text-right">
                                                        <Button variant="outline" size="sm" onClick={() => triggerPrint("TRIASE", t)}>
                                                            <Printer className="w-3.5 h-3.5 mr-1" />
                                                            Cetak Triase
                                                        </Button>
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>
                    </div>
                )}
            </div>
        </div>
    )
}
