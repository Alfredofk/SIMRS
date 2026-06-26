"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Users, Stethoscope, ClipboardList, Activity, Wallet, Download } from "lucide-react"
import { useSession } from "next-auth/react"
import { Button } from "@/components/ui/button"
import * as XLSX from 'xlsx'
import { getLaporanPendapatanHariIni } from "@/actions/dashboard"
import { useState } from "react"

interface DashboardClientProps {
    metrics: {
        totalPasien: number
        totalDokter: number
        totalPoli: number
        antreanHariIni: any[]
        pendapatanHariIni: number
        pendapatanKemarin: number
        pendapatanBulanIni: number
        lowStockObats: any[]
        kunjungan7Hari: { tanggal: string, jumlah: number }[]
        topDiagnosa: { kode: string, deskripsi: string, jumlah: number }[]
    }
    polis: any[]
}

export default function DashboardClient({ metrics, polis }: DashboardClientProps) {
    const { data: session } = useSession()
    const [isExporting, setIsExporting] = useState(false)
    const role = session?.user?.role || "GUEST"
    const canViewPendapatan = role === "ADMIN" || role === "KASIR"
    const canViewInventory = role === "ADMIN" || role === "FARMASI"

    const totalAntreanHariIni = metrics.antreanHariIni.length
    const antreanMenunggu = metrics.antreanHariIni.filter(a => a.status === 'MENUNGGU').length
    const antreanSelesai = metrics.antreanHariIni.filter(a => a.status === 'SELESAI').length

    const handleExportExcel = async () => {
        setIsExporting(true)
        try {
            const result = await getLaporanPendapatanHariIni()
            if (result.error || !result.data) {
                alert(result.error || "Gagal mengambil data laporan")
                return
            }

            const exportData = result.data.map(t => ({
                "ID Transaksi": t.id,
                "Tanggal Pembayaran": new Date(t.updatedAt).toLocaleString('id-ID'),
                "Nama Pasien": t.rekamMedis.pasien.nama,
                "No Rekam Medis": t.rekamMedis.pasien.no_rekam_medis,
                "Poliklinik": t.rekamMedis.antrean.poli.nama_poli,
                "Dokter Pemeriksa": t.rekamMedis.dokter.nama,
                "Biaya Periksa (Rp)": t.biaya_periksa,
                "Biaya Obat (Rp)": t.biaya_obat,
                "Total Pendapatan (Rp)": t.total_biaya,
                "Status": t.status
            }))

            const worksheet = XLSX.utils.json_to_sheet(exportData)
            const workbook = XLSX.utils.book_new()
            XLSX.utils.book_append_sheet(workbook, worksheet, "Pendapatan Hari Ini")

            // Adjust column widths
            const maxWidths = [25, 20, 25, 15, 20, 25, 15, 15, 20, 10];
            worksheet['!cols'] = maxWidths.map(w => ({ wch: w }));

            const today = new Date().toISOString().split('T')[0]
            XLSX.writeFile(workbook, `Laporan_Pendapatan_${today}.xlsx`)
        } catch (error) {
            console.error("Export error:", error)
            alert("Terjadi kesalahan saat mengekspor data.")
        } finally {
            setIsExporting(false)
        }
    }

    const formatRp = (value: number) => {
        return new Intl.NumberFormat("id-ID", {
            style: "currency",
            currency: "IDR",
            minimumFractionDigits: 0
        }).format(value)
    }

    return (
        <div className="space-y-8">
            <div className="flex justify-between items-end">
                <div>
                    <h2 className="text-3xl font-bold tracking-tight text-slate-900">Dashboard Utama</h2>
                    <p className="text-slate-500 mt-1">Ringkasan aktivitas dan operasional SIMRS hari ini</p>
                </div>
                {canViewPendapatan && (
                    <Button
                        onClick={handleExportExcel}
                        disabled={isExporting}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                        <Download className="w-4 h-4 mr-2" />
                        {isExporting ? "Memproses..." : "Unduh Laporan (Excel)"}
                    </Button>
                )}
            </div>

            {/* Top Stats Cards */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Antrean Menunggu</CardTitle>
                        <Activity className="h-4 w-4 text-amber-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{antreanMenunggu}</div>
                        <p className="text-xs text-slate-500">Pasien di ruang tunggu poli</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Antrean Selesai</CardTitle>
                        <ClipboardList className="h-4 w-4 text-green-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{antreanSelesai}</div>
                        <p className="text-xs text-slate-500">Dari total {totalAntreanHariIni} kunjungan hari ini</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Total Pasien Terdaftar</CardTitle>
                        <Users className="h-4 w-4 text-blue-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{metrics.totalPasien}</div>
                        <p className="text-xs text-slate-500">Rekam Medis aktif dalam sistem</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Total Dokter & Poli</CardTitle>
                        <Stethoscope className="h-4 w-4 text-purple-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{metrics.totalDokter} Dokter</div>
                        <p className="text-xs text-slate-500">Tersebar di {metrics.totalPoli} Poliklinik</p>
                    </CardContent>
                </Card>
            </div>

            {/* Financial Performance Section */}
            {canViewPendapatan && (
                <div className="grid gap-4 md:grid-cols-2">
                    <Card className="bg-gradient-to-br from-emerald-50 to-emerald-100/50 border-emerald-200">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-bold text-emerald-800">Pendapatan Hari Ini</CardTitle>
                            <Wallet className="h-4 w-4 text-emerald-700" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-black text-emerald-700">{formatRp(metrics.pendapatanHariIni)}</div>
                            <div className="flex items-center gap-1 mt-1">
                                {metrics.pendapatanHariIni >= metrics.pendapatanKemarin ? (
                                    <span className="text-xs font-semibold text-emerald-700">
                                        ↑ Lebih tinggi dari kemarin ({formatRp(metrics.pendapatanKemarin)})
                                    </span>
                                ) : (
                                    <span className="text-xs font-semibold text-amber-700">
                                        ↓ Lebih rendah dari kemarin ({formatRp(metrics.pendapatanKemarin)})
                                    </span>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="bg-gradient-to-br from-blue-50 to-blue-100/50 border-blue-200">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-bold text-blue-800">Pendapatan Bulan Ini</CardTitle>
                            <Wallet className="h-4 w-4 text-blue-700" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-black text-blue-700">{formatRp(metrics.pendapatanBulanIni)}</div>
                            <p className="text-xs text-blue-600/80 mt-1 font-medium">Akumulasi pendapatan bulan berjalan</p>
                        </CardContent>
                    </Card>
                </div>
            )}

            {/* Charts Section */}
            <div className="grid gap-6 md:grid-cols-1 lg:grid-cols-2">
                {/* Line Chart: Tren Kunjungan */}
                <Card className="flex flex-col shadow-sm">
                    <CardHeader className="flex flex-row items-center justify-between pb-4">
                        <div>
                            <CardTitle className="text-lg font-bold text-slate-900">Tren Kunjungan Pasien</CardTitle>
                            <p className="text-xs text-slate-500">Jumlah kunjungan antrean selama 7 hari terakhir</p>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
                            <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
                            <span>Pasien</span>
                        </div>
                    </CardHeader>
                    <CardContent className="flex-1 flex flex-col justify-end pt-2">
                        {/* Custom SVG Line Chart */}
                        <div className="relative h-64 w-full flex items-center justify-center">
                            {(!metrics.kunjungan7Hari || metrics.kunjungan7Hari.length === 0) ? (
                                <div className="text-slate-400 text-sm italic">Belum ada data kunjungan.</div>
                            ) : (
                                (() => {
                                    const data = metrics.kunjungan7Hari
                                    const maxVal = Math.max(...data.map(d => d.jumlah), 5) // set at least 5 for height scaling
                                    
                                    const width = 500
                                    const height = 200
                                    const paddingLeft = 30
                                    const paddingRight = 15
                                    const paddingTop = 20
                                    const paddingBottom = 25
                                    
                                    const chartWidth = width - paddingLeft - paddingRight
                                    const chartHeight = height - paddingTop - paddingBottom
                                    
                                    // Generate coordinates
                                    const points = data.map((d, index) => {
                                        const x = paddingLeft + (index * (chartWidth / (data.length - 1 || 1)))
                                        const y = paddingTop + chartHeight - ((d.jumlah / maxVal) * chartHeight)
                                        return { x, y, val: d.jumlah, label: d.tanggal }
                                    })
                                    
                                    // SVG line path
                                    const pathD = points.reduce((acc, curr, index) => {
                                        return acc + `${index === 0 ? "M" : "L"} ${curr.x} ${curr.y} `
                                    }, "")
                                    
                                    // Area fill path below the line
                                    const areaD = points.length > 0 
                                        ? `${pathD} L ${points[points.length - 1].x} ${paddingTop + chartHeight} L ${points[0].x} ${paddingTop + chartHeight} Z`
                                        : ""
                                    
                                    return (
                                        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full overflow-visible">
                                            <defs>
                                                <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.25" />
                                                    <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
                                                </linearGradient>
                                            </defs>
                                            
                                            {/* Y-Axis Gridlines & Labels */}
                                            {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                                                const yVal = paddingTop + chartHeight - (ratio * chartHeight)
                                                const labelVal = Math.round(ratio * maxVal)
                                                return (
                                                    <g key={idx} className="opacity-60">
                                                        <line 
                                                            x1={paddingLeft} 
                                                            y1={yVal} 
                                                            x2={width - paddingRight} 
                                                            y2={yVal} 
                                                            stroke="#e2e8f0" 
                                                            strokeWidth="1" 
                                                            strokeDasharray="3 3" 
                                                        />
                                                        <text 
                                                            x={paddingLeft - 8} 
                                                            y={yVal + 3} 
                                                            textAnchor="end" 
                                                            className="text-[9px] fill-slate-400 font-semibold"
                                                        >
                                                            {labelVal}
                                                        </text>
                                                    </g>
                                                )
                                            })}
                                            
                                            {/* Area Gradient Fill */}
                                            {areaD && (
                                                <path d={areaD} fill="url(#chartGradient)" />
                                            )}
                                            
                                            {/* Blue Line Path */}
                                            {pathD && (
                                                <path 
                                                    d={pathD} 
                                                    fill="none" 
                                                    stroke="#3b82f6" 
                                                    strokeWidth="3" 
                                                    strokeLinecap="round" 
                                                    strokeLinejoin="round" 
                                                />
                                            )}
                                            
                                            {/* Interactive Dots */}
                                            {points.map((pt, idx) => (
                                                <g key={idx} className="group cursor-pointer">
                                                    <circle 
                                                        cx={pt.x} 
                                                        cy={pt.y} 
                                                        r="4.5" 
                                                        fill="#ffffff" 
                                                        stroke="#3b82f6" 
                                                        strokeWidth="2.5" 
                                                        className="transition-all duration-150 hover:r-6 hover:fill-blue-600"
                                                    />
                                                    <text
                                                        x={pt.x}
                                                        y={pt.y - 12}
                                                        textAnchor="middle"
                                                        className="text-[9px] font-black fill-blue-700 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900 px-1 py-0.5 rounded text-white"
                                                    >
                                                        {pt.val}
                                                    </text>
                                                </g>
                                            ))}
                                            
                                            {/* X-Axis Labels */}
                                            {points.map((pt, idx) => (
                                                <text
                                                    key={idx}
                                                    x={pt.x}
                                                    y={paddingTop + chartHeight + 15}
                                                    textAnchor="middle"
                                                    className="text-[9px] fill-slate-400 font-bold"
                                                >
                                                    {pt.label}
                                                </text>
                                            ))}
                                        </svg>
                                    )
                                })()
                            )}
                        </div>
                    </CardContent>
                </Card>

                {/* Horizontal Bar Chart: Top 5 Diagnosa */}
                <Card className="flex flex-col shadow-sm">
                    <CardHeader>
                        <CardTitle className="text-lg font-bold text-slate-900">Top 5 Diagnosa Terbanyak (ICD-10)</CardTitle>
                        <p className="text-xs text-slate-500">Diagnosis kasus penyakit paling sering didaftarkan</p>
                    </CardHeader>
                    <CardContent className="flex-1 flex flex-col justify-center space-y-4">
                        {(!metrics.topDiagnosa || metrics.topDiagnosa.length === 0) ? (
                            <div className="flex items-center justify-center py-12 text-slate-400 text-sm italic">
                                Belum ada data diagnosis rekam medis tercatat hari ini.
                            </div>
                        ) : (
                            (() => {
                                const colors = [
                                    "bg-gradient-to-r from-violet-500 to-indigo-600",
                                    "bg-gradient-to-r from-blue-500 to-cyan-600",
                                    "bg-gradient-to-r from-emerald-500 to-teal-600",
                                    "bg-gradient-to-r from-amber-500 to-orange-600",
                                    "bg-gradient-to-r from-rose-500 to-pink-600"
                                ]
                                const totalCases = metrics.topDiagnosa.reduce((acc, curr) => acc + curr.jumlah, 0)
                                const maxCaseCount = Math.max(...metrics.topDiagnosa.map(d => d.jumlah), 1)

                                return metrics.topDiagnosa.map((diag, index) => {
                                    const percentOfMax = (diag.jumlah / maxCaseCount) * 100
                                    return (
                                        <div key={diag.kode} className="space-y-1.5">
                                            <div className="flex justify-between text-xs font-semibold text-slate-800">
                                                <span className="truncate max-w-[80%]" title={diag.deskripsi}>
                                                    <span className="text-blue-600 font-mono mr-1.5 font-bold">[{diag.kode}]</span>
                                                    {diag.deskripsi}
                                                </span>
                                                <span className="text-slate-500 font-bold font-mono">{diag.jumlah} kasus</span>
                                            </div>
                                            <div className="w-full bg-slate-100 rounded-full h-3.5 overflow-hidden shadow-inner relative flex">
                                                <div 
                                                    className={`${colors[index % colors.length]} h-full rounded-full transition-all duration-700 ease-out`}
                                                    style={{ width: `${percentOfMax}%` }}
                                                ></div>
                                            </div>
                                        </div>
                                    )
                                })
                            })()
                        )}
                    </CardContent>
                </Card>
            </div>

            {/* Low Stock Alerts */}
            {canViewInventory && metrics.lowStockObats.length > 0 && (
                <div className="bg-rose-50 border border-rose-200 rounded-xl p-6">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2 bg-rose-500 rounded-lg text-white">
                            <Activity className="w-5 h-5 animate-pulse" />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-rose-900">Peringatan: Stok Obat Menipis!</h3>
                            <p className="text-sm text-rose-700">Ada {metrics.lowStockObats.length} jenis obat yang hampir habis.</p>
                        </div>
                    </div>
                    <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
                        {metrics.lowStockObats.map((obat) => (
                            <div key={obat.id} className="bg-white p-4 rounded-lg border border-rose-100 flex justify-between items-center shadow-sm">
                                <div>
                                    <div className="font-semibold text-slate-800">{obat.nama_obat}</div>
                                    <div className="text-xs text-slate-500">Batas min: {obat.stok_minimal}</div>
                                </div>
                                <div className="text-xl font-black text-rose-600">
                                    {obat.stok}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Detail Antrean Berjalan */}
            <Card className="col-span-4">
                <CardHeader>
                    <CardTitle>Display Antrean Hari Ini (Live)</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                        {polis.map(poli => {
                            const antreanPoliIni = metrics.antreanHariIni.filter(a => a.id_poli === poli.id)
                            const dipanggil = antreanPoliIni.find(a => a.status === 'DIPANGGIL')

                            return (
                                <div key={poli.id} className="rounded-xl border bg-slate-50 p-6 flex flex-col items-center justify-center text-center space-y-4">
                                    <h3 className="font-semibold text-lg text-slate-700">{poli.nama_poli}</h3>
                                    {dipanggil ? (
                                        <>
                                            <p className="text-sm text-slate-500 mb-2">NOMOR ANTRIAN DIPANGGIL</p>
                                            <div className="text-6xl font-black text-blue-600 tracking-tighter shadow-sm bg-white px-8 py-4 rounded-2xl border-2 border-blue-100">
                                                {dipanggil.no_antrean}
                                            </div>
                                            <p className="font-medium text-slate-800 mt-3">{dipanggil.pasien.nama}</p>
                                            <p className="text-xs text-slate-500">Dr. {dipanggil.dokter.nama}</p>
                                        </>
                                    ) : (
                                        <div className="py-8 text-slate-400 text-sm">Belum ada pasien dipanggil</div>
                                    )}

                                    <div className="pt-4 mt-2 w-full border-t border-slate-200 text-sm flex justify-between text-slate-500">
                                        <span>Menunggu: <strong className="text-slate-700">{antreanPoliIni.filter(a => a.status === 'MENUNGGU').length}</strong></span>
                                        <span>Selesai: <strong className="text-slate-700">{antreanPoliIni.filter(a => a.status === 'SELESAI').length}</strong></span>
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                </CardContent>
            </Card>

        </div>
    )
}
