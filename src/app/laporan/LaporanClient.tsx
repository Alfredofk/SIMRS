"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { 
    BarChart3, TrendingUp, Search, Printer, HeartPulse, 
    Activity, BedDouble, Calendar, ShieldAlert, Award 
} from "lucide-react"
import { getReportSummary } from "@/actions/laporan"

interface LaporanClientProps {
    listIcd10: { kode: string; deskripsi: string }[]
    listIcd9: { kode: string; deskripsi: string }[]
}

export default function LaporanClient({ listIcd10, listIcd9 }: LaporanClientProps) {
    // Dates range
    const [startDate, setStartDate] = useState(
        new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString().substring(0, 10)
    )
    const [endDate, setEndDate] = useState(
        new Date().toISOString().substring(0, 10)
    )

    // Data state
    const [reportData, setReportData] = useState<any>(null)
    const [loading, setLoading] = useState(true)
    const [errorMsg, setErrorMsg] = useState("")

    // ICD search state
    const [icdSearchType, setIcdSearchType] = useState<"icd10" | "icd9">("icd10")
    const [icdSearchQuery, setIcdSearchQuery] = useState("")

    const fetchReport = async () => {
        setLoading(true)
        setErrorMsg("")
        try {
            const res = await getReportSummary(startDate, endDate)
            if (res.error) {
                setErrorMsg(res.error)
            } else {
                setReportData(res.data)
            }
        } catch {
            setErrorMsg("Terjadi kesalahan saat memuat data laporan.")
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchReport()
    }, [])

    const handleProcess = (e: React.FormEvent) => {
        e.preventDefault()
        fetchReport()
    }

    const formatRp = (val: number) => {
        return "Rp" + Math.round(val).toLocaleString("id-ID")
    }

    // ICD filter list
    const filteredIcd10 = listIcd10.filter(
        (i) =>
            i.kode.toLowerCase().includes(icdSearchQuery.toLowerCase()) ||
            i.deskripsi.toLowerCase().includes(icdSearchQuery.toLowerCase())
    ).slice(0, 50)

    const filteredIcd9 = listIcd9.filter(
        (i) =>
            i.kode.toLowerCase().includes(icdSearchQuery.toLowerCase()) ||
            i.deskripsi.toLowerCase().includes(icdSearchQuery.toLowerCase())
    ).slice(0, 50)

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
                    .print\:hidden {
                        display: none !important;
                    }
                }
            `}</style>

            {/* Header & Date Picker */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 print:hidden">
                <div>
                    <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2">
                        <BarChart3 className="w-8 h-8 text-indigo-600" /> Laporan & Statistik
                    </h2>
                    <p className="text-slate-500 mt-1">
                        Analisis data penyakit, BOR/ALOS rawat inap, sensus harian, surveilans, dan infeksi HAIs.
                    </p>
                </div>
                <form onSubmit={handleProcess} className="flex flex-wrap items-end gap-3 bg-white p-3 border rounded-xl shadow-xs">
                    <div className="space-y-1">
                        <Label htmlFor="start-d" className="text-xs">Mulai</Label>
                        <Input id="start-d" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="h-9 w-40" />
                    </div>
                    <div className="space-y-1">
                        <Label htmlFor="end-d" className="text-xs">Selesai</Label>
                        <Input id="end-d" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="h-9 w-40" />
                    </div>
                    <Button type="submit" disabled={loading} className="h-9 bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-4">
                        {loading ? "Loading..." : "Proses"}
                    </Button>
                    <Button type="button" onClick={() => window.print()} variant="outline" className="h-9 font-bold px-3">
                        <Printer className="w-4 h-4 mr-1.5" /> Cetak
                    </Button>
                </form>
            </div>

            {errorMsg && (
                <div className="bg-rose-50 border border-rose-100 rounded-xl p-4 text-center text-sm font-semibold text-rose-600">
                    {errorMsg}
                </div>
            )}

            {loading && (
                <div className="py-20 text-center text-slate-400 font-semibold italic">
                    Memproses & mengagregasi data dari database...
                </div>
            )}

            <div className="print-section">
                {/* Print Header */}
                <div className="hidden print:block text-center border-b pb-4 mb-6">
                    <h1 className="text-2xl font-black uppercase tracking-wide">Laporan Pelayanan & Statistik RS</h1>
                    <p className="text-sm text-slate-500">Periode: {new Date(startDate).toLocaleDateString("id-ID")} s/d {new Date(endDate).toLocaleDateString("id-ID")}</p>
                </div>

                {!loading && reportData && (
                <Tabs defaultValue="indicators" className="w-full">
                    <TabsList className="flex overflow-x-auto w-full bg-slate-100 p-1 rounded-xl mb-6 print:hidden h-auto gap-1 scrollbar-thin whitespace-nowrap">
                        <TabsTrigger value="indicators" className="font-bold py-2 text-xs shrink-0">Indikator BOR/RL</TabsTrigger>
                        <TabsTrigger value="sensus" className="font-bold py-2 text-xs shrink-0">Sensus Harian</TabsTrigger>
                        <TabsTrigger value="surveilans" className="font-bold py-2 text-xs shrink-0">Surveilans STP</TabsTrigger>
                        <TabsTrigger value="penyakit" className="font-bold py-2 text-xs shrink-0">Frekuensi Penyakit</TabsTrigger>
                        <TabsTrigger value="hais" className="font-bold py-2 text-xs shrink-0">Infeksi HAIs</TabsTrigger>
                        <TabsTrigger value="triage" className="font-bold py-2 text-xs shrink-0">Skrining & Triage</TabsTrigger>
                        <TabsTrigger value="icd" className="font-bold py-2 text-xs shrink-0">Browser ICD</TabsTrigger>
                    </TabsList>

                    {/* TAB 1: Indikator BOR & RL */}
                    <TabsContent value="indicators" className="space-y-6">
                        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
                            {/* BOR */}
                            <Card className="shadow-xs border border-slate-200">
                                <CardHeader className="py-3 bg-slate-50 border-b">
                                    <CardTitle className="text-xs text-slate-500 font-bold uppercase">BOR (%)</CardTitle>
                                </CardHeader>
                                <CardContent className="pt-4 pb-3">
                                    <div className="text-2xl font-black text-slate-900">{reportData.bor.toFixed(1)}%</div>
                                    <div className="text-[10px] mt-1">
                                        <Badge className={reportData.bor >= 60 && reportData.bor <= 85 ? "bg-emerald-500" : "bg-amber-500"}>
                                            {reportData.bor >= 60 && reportData.bor <= 85 ? "Ideal (WHO)" : "Kurang Ideal"}
                                        </Badge>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* ALOS */}
                            <Card className="shadow-xs border border-slate-200">
                                <CardHeader className="py-3 bg-slate-50 border-b">
                                    <CardTitle className="text-xs text-slate-500 font-bold uppercase">ALOS (Hari)</CardTitle>
                                </CardHeader>
                                <CardContent className="pt-4 pb-3">
                                    <div className="text-2xl font-black text-slate-900">{reportData.alos.toFixed(1)}</div>
                                    <div className="text-[10px] mt-1">
                                        <Badge className="bg-blue-500">Rata-rata rawat</Badge>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* TOI */}
                            <Card className="shadow-xs border border-slate-200">
                                <CardHeader className="py-3 bg-slate-50 border-b">
                                    <CardTitle className="text-xs text-slate-500 font-bold uppercase">TOI (Hari)</CardTitle>
                                </CardHeader>
                                <CardContent className="pt-4 pb-3">
                                    <div className="text-2xl font-black text-slate-900">{reportData.toi.toFixed(1)}</div>
                                    <div className="text-[10px] mt-1">
                                        <Badge className="bg-slate-600">Interval kosong bed</Badge>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* BTO */}
                            <Card className="shadow-xs border border-slate-200">
                                <CardHeader className="py-3 bg-slate-50 border-b">
                                    <CardTitle className="text-xs text-slate-500 font-bold uppercase">BTO (Kali)</CardTitle>
                                </CardHeader>
                                <CardContent className="pt-4 pb-3">
                                    <div className="text-2xl font-black text-slate-900">{reportData.bto.toFixed(1)}</div>
                                    <div className="text-[10px] mt-1">
                                        <Badge className="bg-indigo-500">Perputaran tempat tidur</Badge>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* NDR */}
                            <Card className="shadow-xs border border-slate-200">
                                <CardHeader className="py-3 bg-slate-50 border-b">
                                    <CardTitle className="text-xs text-slate-500 font-bold uppercase">NDR (&permil;)</CardTitle>
                                </CardHeader>
                                <CardContent className="pt-4 pb-3">
                                    <div className="text-2xl font-black text-slate-900">{reportData.ndr.toFixed(1)}&permil;</div>
                                    <div className="text-[10px] mt-1">
                                        <Badge className={reportData.ndr <= 25 ? "bg-emerald-500" : "bg-rose-500"}>
                                            {reportData.ndr <= 25 ? "Bagus (<25\u2030)" : "Tinggi"}
                                        </Badge>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* GDR */}
                            <Card className="shadow-xs border border-slate-200">
                                <CardHeader className="py-3 bg-slate-50 border-b">
                                    <CardTitle className="text-xs text-slate-500 font-bold uppercase">GDR (&permil;)</CardTitle>
                                </CardHeader>
                                <CardContent className="pt-4 pb-3">
                                    <div className="text-2xl font-black text-slate-900">{reportData.gdr.toFixed(1)}&permil;</div>
                                    <div className="text-[10px] mt-1">
                                        <Badge className={reportData.gdr <= 45 ? "bg-emerald-500" : "bg-rose-500"}>
                                            {reportData.gdr <= 45 ? "Bagus (<45\u2030)" : "Tinggi"}
                                        </Badge>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>

                        {/* Bed occupation variables */}
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            <Card className="lg:col-span-1 border shadow-sm">
                                <CardHeader className="bg-slate-900 text-white rounded-t-xl py-3">
                                    <CardTitle className="text-sm flex items-center gap-2">
                                        <Award className="w-5 h-5 text-indigo-400" /> Ringkasan Total
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="p-4 space-y-4">
                                    <div className="flex justify-between border-b pb-2">
                                        <span className="text-slate-500 text-sm">Jumlah Tempat Tidur (TT):</span>
                                        <span className="font-bold text-slate-800">{reportData.totalBeds} Bed</span>
                                    </div>
                                    <div className="flex justify-between border-b pb-2">
                                        <span className="text-slate-500 text-sm">Hari Perawatan (HP):</span>
                                        <span className="font-bold text-slate-800">{reportData.totalHariPerawatan} Hari</span>
                                    </div>
                                    <div className="flex justify-between border-b pb-2">
                                        <span className="text-slate-500 text-sm">Pasien Keluar (Hidup + Mati):</span>
                                        <span className="font-bold text-slate-800">{reportData.totalDischarges} Orang</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-slate-500 text-sm">Durasi Hari Periode:</span>
                                        <span className="font-bold text-slate-800">{reportData.daysInPeriod} Hari</span>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card className="lg:col-span-2 border shadow-sm">
                                <CardHeader className="py-3 bg-slate-50 border-b">
                                    <CardTitle className="text-sm font-bold text-slate-800">Breakdown Parameter per Kelas Kamar Inap</CardTitle>
                                </CardHeader>
                                <CardContent className="p-0">
                                    <div className="overflow-x-auto w-full">
                                        <Table className="min-w-[650px]">
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead className="font-bold">Kelas Kamar</TableHead>
                                                <TableHead className="text-center font-bold">Kapasitas Bed</TableHead>
                                                <TableHead className="text-center font-bold">Hari Perawatan (HP)</TableHead>
                                                <TableHead className="text-center font-bold">Pasien Keluar</TableHead>
                                                <TableHead className="text-center font-bold">BOR (%)</TableHead>
                                                <TableHead className="text-center font-bold">ALOS (Hari)</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {reportData.kelasBreakdown.map((row: any) => (
                                                <TableRow key={row.kelas}>
                                                    <TableCell className="font-semibold text-slate-800">{row.kelas.replace("_", " ")}</TableCell>
                                                    <TableCell className="text-center font-semibold">{row.beds} Bed</TableCell>
                                                    <TableCell className="text-center font-semibold">{row.hp} Hari</TableCell>
                                                    <TableCell className="text-center font-semibold">{row.discharges} Pasien</TableCell>
                                                    <TableCell className="text-center font-bold text-indigo-700 font-mono">{row.bor.toFixed(1)}%</TableCell>
                                                    <TableCell className="text-center font-bold text-slate-900 font-mono">{row.alos.toFixed(1)} Hari</TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                        </Table>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </TabsContent>

                    {/* TAB 2: Sensus Harian Rawat Inap */}
                    <TabsContent value="sensus" className="space-y-4">
                        <Card className="border shadow-sm">
                            <CardHeader className="py-4 bg-slate-50 border-b">
                                <CardTitle className="text-base font-bold text-slate-800">Sensus Harian Pasien Rawat Inap (7 Hari Terakhir Periode)</CardTitle>
                                <CardDescription className="text-xs text-slate-500">Mencatat mutasi pasien keluar-masuk ranap, sisa pasien, dan hari perawatan.</CardDescription>
                            </CardHeader>
                            <CardContent className="p-0">
                                <div className="overflow-x-auto w-full">
                                    <Table className="min-w-[650px]">
                                    <TableHeader>
                                        <TableRow className="bg-slate-100">
                                            <TableHead className="font-bold">Tanggal</TableHead>
                                            <TableHead className="text-center font-bold">Sisa Awal</TableHead>
                                            <TableHead className="text-center font-bold text-blue-600">Masuk (+)</TableHead>
                                            <TableHead className="text-center font-bold text-emerald-600">Keluar Hidup (-)</TableHead>
                                            <TableHead className="text-center font-bold text-rose-600">Keluar Mati (-)</TableHead>
                                            <TableHead className="text-center font-bold text-indigo-900">Sisa Akhir</TableHead>
                                            <TableHead className="text-center font-bold text-slate-900">Hari Perawatan (HP)</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {reportData.sensusHarian.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={7} className="text-center italic text-slate-400 py-8">
                                                    Tidak ada data sensus pada rentang tanggal terpilih.
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            reportData.sensusHarian.map((row: any, idx: number) => (
                                                <TableRow key={idx} className="hover:bg-slate-50">
                                                    <TableCell className="font-semibold text-slate-800">{row.tanggal}</TableCell>
                                                    <TableCell className="text-center font-mono font-semibold">{row.sisaAwal}</TableCell>
                                                    <TableCell className="text-center font-mono font-bold text-blue-600">+{row.masuk}</TableCell>
                                                    <TableCell className="text-center font-mono font-bold text-emerald-600">-{row.keluarHidup}</TableCell>
                                                    <TableCell className="text-center font-mono font-bold text-rose-600">-{row.keluarMati}</TableCell>
                                                    <TableCell className="text-center font-mono font-bold text-indigo-950">{row.sisaAkhir}</TableCell>
                                                    <TableCell className="text-center font-mono font-bold text-slate-900 bg-slate-50/50">{row.hariPerawatan} HP</TableCell>
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                    </Table>
                                </div>
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* TAB 3: Surveilans Terpadu Penyakit (STP) */}
                    <TabsContent value="surveilans" className="space-y-6">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            <Card className="border shadow-sm">
                                <CardHeader className="py-4 bg-slate-50 border-b">
                                    <CardTitle className="text-base font-bold text-slate-800">Laporan Kasus Surveilans Penyakit</CardTitle>
                                    <CardDescription className="text-xs text-slate-500">Pemantauan insiden kasus ralan vs ranap berdasarkan diagnosis ICD-10 terpilih.</CardDescription>
                                </CardHeader>
                                <CardContent className="p-0">
                                    <div className="overflow-x-auto w-full">
                                        <Table className="min-w-[650px]">
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead className="font-bold">Nama Penyakit</TableHead>
                                                <TableHead className="font-bold">Pola ICD-10</TableHead>
                                                <TableHead className="text-center font-bold">Rawat Jalan (Ralan)</TableHead>
                                                <TableHead className="text-center font-bold">Rawat Inap (Ranap)</TableHead>
                                                <TableHead className="text-center font-bold">Total Insiden</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {reportData.stpReports.map((row: any, idx: number) => (
                                                <TableRow key={idx}>
                                                    <TableCell className="font-semibold text-slate-800">{row.penyakit}</TableCell>
                                                    <TableCell className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded w-max">
                                                        {row.icd10Pattern}
                                                    </TableCell>
                                                    <TableCell className="text-center">{row.ralan} kasus</TableCell>
                                                    <TableCell className="text-center">{row.ranap} kasus</TableCell>
                                                    <TableCell className="text-center font-bold text-indigo-700">{row.total} kasus</TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                        </Table>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* SVG weekly trend line chart */}
                            <Card className="border shadow-sm">
                                <CardHeader className="py-4 bg-slate-50 border-b">
                                    <CardTitle className="text-base font-bold text-slate-800">Weekly Trend Line Chart (Surveilans STP)</CardTitle>
                                    <CardDescription className="text-xs text-slate-500">Grafik perbandingan tren kumulatif mingguan kasus penyakit.</CardDescription>
                                </CardHeader>
                                <CardContent className="pt-6">
                                    {/* Line Chart rendering */}
                                    <div className="w-full flex justify-center">
                                        <svg viewBox="0 0 450 200" className="w-full max-w-lg h-auto overflow-visible">
                                            {/* Grid lines */}
                                            <line x1="30" y1="20" x2="430" y2="20" stroke="#f1f5f9" strokeWidth="1" />
                                            <line x1="30" y1="60" x2="430" y2="60" stroke="#f1f5f9" strokeWidth="1" />
                                            <line x1="30" y1="100" x2="430" y2="100" stroke="#f1f5f9" strokeWidth="1" />
                                            <line x1="30" y1="140" x2="430" y2="140" stroke="#f1f5f9" strokeWidth="1" />
                                            <line x1="30" y1="170" x2="430" y2="170" stroke="#cbd5e1" strokeWidth="1" />

                                            {/* X-axis labels */}
                                            {reportData.weeklyTrends.map((t: any, idx: number) => {
                                                const x = 30 + idx * 133
                                                return (
                                                    <text key={idx} x={x} y="185" className="text-[10px] font-semibold fill-slate-500 text-center" textAnchor="middle">
                                                        {t.week}
                                                    </text>
                                                )
                                            })}

                                            {/* Draw lines for Typhoid (red) and Gastroenteritis (blue) */}
                                            {(() => {
                                                const maxVal = Math.max(
                                                    ...reportData.weeklyTrends.map((t: any) =>
                                                        Math.max(t["Typhoid Fever"] || 0, t["Gastroenteritis (Diare)"] || 0, 1)
                                                    )
                                                )
                                                
                                                const getPoints = (key: string) => {
                                                    return reportData.weeklyTrends.map((t: any, idx: number) => {
                                                        const x = 30 + idx * 133
                                                        const val = t[key] || 0
                                                        const y = 170 - (val / maxVal) * 140
                                                        return `${x},${y}`
                                                    }).join(" ")
                                                }

                                                const pointsTyphoid = getPoints("Typhoid Fever")
                                                const pointsGastro = getPoints("Gastroenteritis (Diare)")

                                                return (
                                                    <>
                                                        {/* Typhoid Line */}
                                                        <polyline fill="none" stroke="#f43f5e" strokeWidth="3" points={pointsTyphoid} strokeLinecap="round" />
                                                        {/* Gastroenteritis Line */}
                                                        <polyline fill="none" stroke="#3b82f6" strokeWidth="3" points={pointsGastro} strokeLinecap="round" />

                                                        {/* Dots for Typhoid */}
                                                        {reportData.weeklyTrends.map((t: any, idx: number) => {
                                                            const x = 30 + idx * 133
                                                            const val = t["Typhoid Fever"] || 0
                                                            const y = 170 - (val / maxVal) * 140
                                                            return <circle key={idx} cx={x} cy={y} r="4" fill="#f43f5e" />
                                                        })}

                                                        {/* Dots for Gastroenteritis */}
                                                        {reportData.weeklyTrends.map((t: any, idx: number) => {
                                                            const x = 30 + idx * 133
                                                            const val = t["Gastroenteritis (Diare)"] || 0
                                                            const y = 170 - (val / maxVal) * 140
                                                            return <circle key={idx} cx={x} cy={y} r="4" fill="#3b82f6" />
                                                        })}
                                                    </>
                                                )
                                            })()}
                                        </svg>
                                    </div>
                                    {/* Legend */}
                                    <div className="flex justify-center gap-6 mt-4 text-xs font-semibold">
                                        <div className="flex items-center gap-1.5 text-rose-500">
                                            <span className="w-3 h-3 bg-rose-500 rounded-full inline-block"></span> Typhoid Fever
                                        </div>
                                        <div className="flex items-center gap-1.5 text-blue-500">
                                            <span className="w-3 h-3 bg-blue-500 rounded-full inline-block"></span> Diare / Gastroenteritis
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </TabsContent>

                    {/* TAB 4: Frekuensi Penyakit (Top 10) */}
                    <TabsContent value="penyakit" className="space-y-6">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            {/* Outpatient Diagnoses */}
                            <Card className="border shadow-sm">
                                <CardHeader className="py-4 bg-slate-50 border-b">
                                    <CardTitle className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                                        <HeartPulse className="w-5 h-5 text-indigo-500" /> Top 10 Diagnosa Rawat Jalan
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="p-4 space-y-4">
                                    {reportData.outpatientTop10.length === 0 ? (
                                        <div className="text-center italic text-slate-400 py-8">Belum ada rekam medis rawat jalan.</div>
                                    ) : (
                                        <div className="space-y-3">
                                            {reportData.outpatientTop10.map((d: any, idx: number) => {
                                                const maxC = reportData.outpatientTop10[0].jumlah || 1
                                                const pct = (d.jumlah / maxC) * 100
                                                return (
                                                    <div key={idx} className="space-y-1">
                                                        <div className="flex justify-between text-xs font-semibold">
                                                            <span className="text-slate-800">{d.kode} - {d.deskripsi}</span>
                                                            <span className="text-indigo-600">{d.jumlah} Kasus</span>
                                                        </div>
                                                        <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                                                            <div className="bg-indigo-600 h-full rounded-full" style={{ width: `${pct}%` }}></div>
                                                        </div>
                                                    </div>
                                                )
                                            })}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            {/* Inpatient Diagnoses */}
                            <Card className="border shadow-sm">
                                <CardHeader className="py-4 bg-slate-50 border-b">
                                    <CardTitle className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                                        <BedDouble className="w-5 h-5 text-purple-500" /> Top 10 Diagnosa Rawat Inap
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="p-4 space-y-4">
                                    {reportData.inpatientTop10.length === 0 ? (
                                        <div className="text-center italic text-slate-400 py-8">Belum ada checkout rawat inap.</div>
                                    ) : (
                                        <div className="space-y-3">
                                            {reportData.inpatientTop10.map((d: any, idx: number) => {
                                                const maxC = reportData.inpatientTop10[0].jumlah || 1
                                                const pct = (d.jumlah / maxC) * 100
                                                return (
                                                    <div key={idx} className="space-y-1">
                                                        <div className="flex justify-between text-xs font-semibold">
                                                            <span className="text-slate-800">{d.kode} - {d.deskripsi}</span>
                                                            <span className="text-purple-600">{d.jumlah} Kasus</span>
                                                        </div>
                                                        <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                                                            <div className="bg-purple-600 h-full rounded-full" style={{ width: `${pct}%` }}></div>
                                                        </div>
                                                    </div>
                                                )
                                            })}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </div>
                    </TabsContent>

                    {/* TAB 5: Laporan Infeksi HAIs */}
                    <TabsContent value="hais" className="space-y-6">
                        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
                            {/* VAP */}
                            <Card className="border shadow-sm">
                                <CardHeader className="py-3 bg-slate-50 border-b text-center">
                                    <CardTitle className="text-xs text-slate-500 font-bold uppercase">VAP (Ventilator-Associated Pneumonia)</CardTitle>
                                </CardHeader>
                                <CardContent className="pt-4 text-center">
                                    <div className="text-2xl font-black text-slate-900">{reportData.haisRates.vap.count} Infeksi</div>
                                    <div className="text-xs text-slate-500 font-semibold mt-1">Rasio: {reportData.haisRates.vap.rate.toFixed(2)} / 1000 HP</div>
                                </CardContent>
                            </Card>

                            {/* IAD */}
                            <Card className="border shadow-sm">
                                <CardHeader className="py-3 bg-slate-50 border-b text-center">
                                    <CardTitle className="text-xs text-slate-500 font-bold uppercase">IAD (Infusion-Associated Device)</CardTitle>
                                </CardHeader>
                                <CardContent className="pt-4 text-center">
                                    <div className="text-2xl font-black text-slate-900">{reportData.haisRates.iad.count} Infeksi</div>
                                    <div className="text-xs text-slate-500 font-semibold mt-1">Rasio: {reportData.haisRates.iad.rate.toFixed(2)} / 1000 HP</div>
                                </CardContent>
                            </Card>

                            {/* ILO */}
                            <Card className="border shadow-sm">
                                <CardHeader className="py-3 bg-slate-50 border-b text-center">
                                    <CardTitle className="text-xs text-slate-500 font-bold uppercase">ILO (Infeksi Luka Operasi)</CardTitle>
                                </CardHeader>
                                <CardContent className="pt-4 text-center">
                                    <div className="text-2xl font-black text-slate-900">{reportData.haisRates.ilo.count} Infeksi</div>
                                    <div className="text-xs text-slate-500 font-semibold mt-1">Rasio: {reportData.haisRates.ilo.rate.toFixed(2)} / 1000 HP</div>
                                </CardContent>
                            </Card>

                            {/* ISK */}
                            <Card className="border shadow-sm">
                                <CardHeader className="py-3 bg-slate-50 border-b text-center">
                                    <CardTitle className="text-xs text-slate-500 font-bold uppercase">ISK (Infeksi Saluran Kemih)</CardTitle>
                                </CardHeader>
                                <CardContent className="pt-4 text-center">
                                    <div className="text-2xl font-black text-slate-900">{reportData.haisRates.isk.count} Infeksi</div>
                                    <div className="text-xs text-slate-500 font-semibold mt-1">Rasio: {reportData.haisRates.isk.rate.toFixed(2)} / 1000 HP</div>
                                </CardContent>
                            </Card>
                        </div>

                        <Card className="border shadow-sm">
                            <CardHeader className="py-4 bg-slate-50 border-b">
                                <CardTitle className="text-sm font-bold text-slate-800">Panduan Menghitung HAIs (Kementerian Kesehatan)</CardTitle>
                            </CardHeader>
                            <CardContent className="p-4 text-xs text-slate-600 space-y-2 leading-relaxed">
                                <p><strong>Formula Perhitungan:</strong></p>
                                <div className="p-3 bg-slate-100 rounded-lg font-mono overflow-x-auto whitespace-nowrap text-slate-800 border">
                                    (Jumlah Kasus Infeksi Nosokomial / Total Hari Perawatan Pasien Rawat Inap) &times; 1000
                                </div>
                                <p>Standar rasio ideal Kementerian Kesehatan RI untuk nosokomial infection adalah di bawah <strong>1.5&permil;</strong>. Evaluasi berkala harus dilakukan oleh komite Pencegahan & Pengendalian Infeksi (PPI) RS.</p>
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* TAB 6: Skrining & Triage */}
                    <TabsContent value="triage" className="space-y-6">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            {/* Triage summary */}
                            <Card className="border shadow-sm">
                                <CardHeader className="py-4 bg-slate-50 border-b">
                                    <CardTitle className="text-base font-bold text-slate-800">Rekapitulasi Triage Pasien (IGD/Pendaftaran)</CardTitle>
                                </CardHeader>
                                <CardContent className="pt-6">
                                    {/* SVG Pie Chart representing triage distribution */}
                                    <div className="flex justify-center items-center flex-col sm:flex-row gap-6">
                                        <svg viewBox="0 0 150 150" className="w-36 h-36 overflow-visible">
                                            {(() => {
                                                const values = [
                                                    reportData.triage.merah,
                                                    reportData.triage.kuning,
                                                    reportData.triage.hijau,
                                                    reportData.triage.hitam
                                                ]
                                                const total = values.reduce((sum, v) => sum + v, 0) || 1
                                                const colors = ["#ef4444", "#eab308", "#22c55e", "#1e293b"]

                                                let accumulatedAngle = 0
                                                return values.map((val, idx) => {
                                                    const angle = (val / total) * 360
                                                    const startAngle = accumulatedAngle
                                                    accumulatedAngle += angle

                                                    // Calculate coordinates
                                                    const radStart = (startAngle - 90) * (Math.PI / 180)
                                                    const radEnd = (accumulatedAngle - 90) * (Math.PI / 180)

                                                    const x1 = 75 + 70 * Math.cos(radStart)
                                                    const y1 = 75 + 70 * Math.sin(radStart)
                                                    const x2 = 75 + 70 * Math.cos(radEnd)
                                                    const y2 = 75 + 70 * Math.sin(radEnd)

                                                    const largeArc = angle > 180 ? 1 : 0
                                                    if (val === 0) return null

                                                    if (val === total) {
                                                        return <circle key={idx} cx="75" cy="75" r="70" fill={colors[idx]} />
                                                    }

                                                    return (
                                                        <path
                                                            key={idx}
                                                            d={`M 75 75 L ${x1} ${y1} A 70 70 0 ${largeArc} 1 ${x2} ${y2} Z`}
                                                            fill={colors[idx]}
                                                            stroke="#ffffff"
                                                            strokeWidth="1.5"
                                                        />
                                                    )
                                                })
                                            })()}
                                        </svg>
                                        <div className="space-y-2 text-xs font-semibold w-full sm:w-auto">
                                            <div className="flex items-center gap-1.5 text-rose-600">
                                                <span className="w-3.5 h-3.5 bg-red-500 rounded-sm"></span>
                                                <span>Triage Merah (Emergency): {reportData.triage.merah} Pasien</span>
                                            </div>
                                            <div className="flex items-center gap-1.5 text-amber-500">
                                                <span className="w-3.5 h-3.5 bg-yellow-500 rounded-sm"></span>
                                                <span>Triage Kuning (Urgent): {reportData.triage.kuning} Pasien</span>
                                            </div>
                                            <div className="flex items-center gap-1.5 text-emerald-600">
                                                <span className="w-3.5 h-3.5 bg-green-500 rounded-sm"></span>
                                                <span>Triage Hijau (Non-Urgent): {reportData.triage.hijau} Pasien</span>
                                            </div>
                                            <div className="flex items-center gap-1.5 text-slate-800">
                                                <span className="w-3.5 h-3.5 bg-slate-800 rounded-sm"></span>
                                                <span>Triage Hitam (Death): {reportData.triage.hitam} Pasien</span>
                                            </div>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* BPJS vs Umum counts */}
                            <Card className="border shadow-sm flex flex-col justify-between">
                                <CardHeader className="py-4 bg-slate-50 border-b">
                                    <CardTitle className="text-base font-bold text-slate-800">Rekap Pembiayaan Pasien (Ralan/IGD)</CardTitle>
                                </CardHeader>
                                <CardContent className="pt-6 pb-8 space-y-6">
                                    <div className="grid grid-cols-2 gap-4 text-center">
                                        <div className="bg-slate-50 border rounded-xl p-4">
                                            <div className="text-3xl font-black text-emerald-600">{reportData.payment.bpjs}</div>
                                            <div className="text-xs font-bold text-slate-500 uppercase mt-1">Jaminan BPJS</div>
                                        </div>
                                        <div className="bg-slate-50 border rounded-xl p-4">
                                            <div className="text-3xl font-black text-slate-900">{reportData.payment.umum}</div>
                                            <div className="text-xs font-bold text-slate-500 uppercase mt-1">Pasien Umum / Tunai</div>
                                        </div>
                                    </div>
                                    <div className="space-y-2 text-xs text-slate-600">
                                        <div><strong>Rasio Pembiayaan:</strong></div>
                                        {(() => {
                                            const tot = reportData.payment.bpjs + reportData.payment.umum || 1
                                            const pctBpjs = (reportData.payment.bpjs / tot) * 100
                                            return (
                                                <div className="w-full bg-slate-100 h-4 rounded-full overflow-hidden flex font-bold text-[10px] text-white">
                                                    {reportData.payment.bpjs > 0 && (
                                                        <div className="bg-emerald-600 h-full flex items-center justify-center" style={{ width: `${pctBpjs}%` }}>
                                                            {Math.round(pctBpjs)}% BPJS
                                                        </div>
                                                    )}
                                                    {reportData.payment.umum > 0 && (
                                                        <div className="bg-slate-700 h-full flex-1 flex items-center justify-center">
                                                            {Math.round(100 - pctBpjs)}% Umum
                                                        </div>
                                                    )}
                                                </div>
                                            )
                                        })()}
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </TabsContent>

                    {/* TAB 7: Browser ICD 9 & 10 */}
                    <TabsContent value="icd" className="space-y-4">
                        <Card className="border shadow-sm">
                            <CardHeader className="py-4 bg-slate-50 border-b">
                                <CardTitle className="text-sm font-bold text-slate-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                                    <span>Browse Kamus ICD-9-CM & ICD-10 Penyakit</span>
                                    <div className="flex gap-2">
                                        <Button
                                            size="sm"
                                            variant={icdSearchType === "icd10" ? "default" : "outline"}
                                            onClick={() => setIcdSearchType("icd10")}
                                            className="font-bold text-xs"
                                        >
                                            ICD-10 (Diagnosa)
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant={icdSearchType === "icd9" ? "default" : "outline"}
                                            onClick={() => setIcdSearchType("icd9")}
                                            className="font-bold text-xs"
                                        >
                                            ICD-9-CM (Prosedur)
                                        </Button>
                                    </div>
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-4 space-y-4">
                                <div className="relative">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                    <Input
                                        type="text"
                                        placeholder="Cari kode atau deskripsi penyakit/prosedur..."
                                        className="pl-9 h-10 border-slate-200"
                                        value={icdSearchQuery}
                                        onChange={(e) => setIcdSearchQuery(e.target.value)}
                                    />
                                </div>

                                <div className="border rounded-xl max-h-96 overflow-y-auto divide-y divide-slate-100">
                                    {icdSearchType === "icd10" ? (
                                        filteredIcd10.length === 0 ? (
                                            <div className="p-8 text-center italic text-slate-400 text-sm">Tidak ada hasil cocok.</div>
                                        ) : (
                                            filteredIcd10.map((item) => (
                                                <div key={item.kode} className="p-3 text-sm flex gap-3 hover:bg-slate-50/50">
                                                    <span className="font-mono font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded h-fit">{item.kode}</span>
                                                    <span className="font-semibold text-slate-700">{item.deskripsi}</span>
                                                </div>
                                            ))
                                        )
                                    ) : (
                                        filteredIcd9.length === 0 ? (
                                            <div className="p-8 text-center italic text-slate-400 text-sm">Tidak ada hasil cocok.</div>
                                        ) : (
                                            filteredIcd9.map((item) => (
                                                <div key={item.kode} className="p-3 text-sm flex gap-3 hover:bg-slate-50/50">
                                                    <span className="font-mono font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded h-fit">{item.kode}</span>
                                                    <span className="font-semibold text-slate-700">{item.deskripsi}</span>
                                                </div>
                                            ))
                                        )
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    </TabsContent>
                </Tabs>
            )}
            </div>
        </div>
    )
}
