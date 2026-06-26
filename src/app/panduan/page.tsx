"use client"

import React, { useState } from "react"
import { 
    BookOpen, HelpCircle, Search, ChevronRight, UserCheck, 
    ClipboardList, FileText, Database, ShieldAlert, HeartPulse, 
    ActivitySquare, Pill, Banknote, Shield, CheckCircle2
} from "lucide-react"

export default function PanduanPage() {
    const [searchQuery, setSearchQuery] = useState("")
    const [activeSection, setActiveSection] = useState<string | null>("pendahuluan")

    const sections = [
        {
            id: "pendahuluan",
            title: "1. Pendahuluan & Peran Pengguna (RBAC)",
            icon: Shield,
            content: (
                <div className="space-y-4 text-sm leading-relaxed">
                    <p className="text-slate-600">
                        SIMRS V1 adalah Sistem Informasi Manajemen Rumah Sakit terintegrasi yang menerapkan 
                        <strong> Role-Based Access Control (RBAC)</strong> ketat untuk menjaga keamanan rekam medis 
                        dan alur kerja pelayanan. Berikut adalah 5 peranan utama di dalam sistem:
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                            <span className="font-bold text-slate-800 flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-red-500" /> Admin SIMRS
                            </span>
                            <p className="text-xs text-slate-500 mt-1">
                                Akses penuh tanpa batas. Mengelola master data, user login, pengaturan format rekam medis, 
                                tarif jasa pelayanan, bridging BPJS (VEDIKA), dan memantau Audit Trail Tracker.
                            </p>
                        </div>
                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                            <span className="font-bold text-slate-800 flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-sky-500" /> Staf Pendaftaran
                            </span>
                            <p className="text-xs text-slate-500 mt-1">
                                Fokus pada pelayanan loket. Mendaftarkan pasien baru, membuat nomor antrean poli/UGD, 
                                melakukan bridging status kepesertaan BPJS (SEP), administrasi surat masuk/keluar, dan perpustakaan RS.
                            </p>
                        </div>
                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                            <span className="font-bold text-slate-800 flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-rose-500" /> Praktisi Dokter
                            </span>
                            <p className="text-xs text-slate-500 mt-1">
                                Fokus klinis. Mengisi rekam medis elektronik (EMR), diagnosa ICD-10, tindakan ICD-9, 
                                membuat e-resep apotek, rujukan laboratorium/radiologi, dan mengelola visite rawat inap (ranap).
                            </p>
                        </div>
                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                            <span className="font-bold text-slate-800 flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-emerald-500" /> Staf Farmasi / Apoteker
                            </span>
                            <p className="text-xs text-slate-500 mt-1">
                                Logistik obat. Memproses (dispensing) e-resep dokter, mengelola inventori medis/alkes, 
                                riwayat mutasi stok gudang obat, crossmatch kantong donor Unit Transfusi Darah (UTD).
                            </p>
                        </div>
                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 md:col-span-2">
                            <span className="font-bold text-slate-800 flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-amber-500" /> Staf Kasir / Keuangan
                            </span>
                            <p className="text-xs text-slate-500 mt-1">
                                Billing rumah sakit. Menerima pembayaran tagihan pasien rawat jalan/inap, mengelola deposit kamar rawat inap, 
                                mencatat jurnal transaksi keuangan otomatis, buku besar, dan neraca pendapatan RS.
                            </p>
                        </div>
                    </div>
                </div>
            )
        },
        {
            id: "excel_impor",
            title: "2. Panduan Impor Bulk Data Excel (.xlsx)",
            icon: Database,
            content: (
                <div className="space-y-4 text-sm leading-relaxed">
                    <p className="text-slate-600">
                        Untuk mempermudah pemindahan data massal, SIMRS V1 mendukung fitur impor Excel pada modul 
                        <strong> Pasien, Dokter, Obat, Poli, Inventori Medis,</strong> dan <strong>Inventori Non-Medis</strong>.
                    </p>
                    <div className="bg-amber-50 border border-amber-200 text-amber-800 p-4 rounded-xl text-xs space-y-2">
                        <span className="font-bold block text-sm">⚠️ Aturan Utama Pengisian Berkas Template:</span>
                        <ul className="list-disc pl-5 space-y-1">
                            <li><strong>Jangan Merubah Baris Pertama:</strong> Baris pertama berisi header kolom yang digunakan sistem untuk membaca database. Jika diubah atau dihapus, impor akan gagal.</li>
                            <li><strong>Digit Wajib:</strong> NIK Pasien wajib tepat 16 digit. No. BPJS wajib tepat 13 digit. Jika jumlah digit kurang atau lebih, data baris tersebut akan ditolak.</li>
                            <li><strong>ID Poli Valid:</strong> Impor dokter mengharuskan kolom <code className="bg-amber-100 px-1 rounded font-bold">id_poli</code> diisi dengan ID Poli yang terdaftar di database. Anda dapat menyalin ID Poli yang valid dari sheet tab <strong className="underline">DAFTAR_POLI</strong> pada template Excel Dokter yang Anda unduh.</li>
                            <li><strong>Duplikasi Dilewati (Skip):</strong> Jika ada baris dengan kunci unik yang sudah terdaftar (seperti NIK atau nomor Surat Izin Praktik/SIP dokter), sistem akan melewatinya secara otomatis untuk menghindari penimpaan data.</li>
                        </ul>
                    </div>
                </div>
            )
        },
        {
            id: "pelayanan_medis",
            title: "3. Alur Pelayanan Pasien (End-to-End)",
            icon: ActivitySquare,
            content: (
                <div className="space-y-4 text-sm leading-relaxed">
                    <p className="text-slate-600">
                        Sistem dirancang mengalir mulus dari loket pendaftaran hingga loket kasir tanpa kertas fisik:
                    </p>
                    <ol className="relative border-l border-blue-200 ml-3 space-y-6 text-slate-600">
                        <li className="pl-6">
                            <span className="absolute -left-[11px] top-1 bg-blue-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px] font-bold">1</span>
                            <strong className="text-slate-800">Loket Pendaftaran & Bridging BPJS</strong>
                            <p className="text-xs text-slate-500 mt-1">
                                Pasien didaftarkan di modul pendaftaran. Jika menggunakan BPJS, staf mengklik "Cek Peserta" 
                                untuk melakukan verifikasi digital ke BPJS mock service (VEDIKA) untuk menerbitkan nomor SEP secara otomatis.
                            </p>
                        </li>
                        <li className="pl-6">
                            <span className="absolute -left-[11px] top-1 bg-blue-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px] font-bold">2</span>
                            <strong className="text-slate-800">Triage UGD & Skrining Kedaruratan</strong>
                            <p className="text-xs text-slate-500 mt-1">
                                Kasus gawat darurat masuk UGD akan dievaluasi parameternya (airway, breathing, circulation) di modul 
                                Olah Data Pasien. Sistem akan mengklasifikasikan status pasien secara visual: Merah (Gawat Darurat), 
                                Kuning (Mendesak), Hijau (Biasa), atau Hitam (Meninggal).
                            </p>
                        </li>
                        <li className="pl-6">
                            <span className="absolute -left-[11px] top-1 bg-blue-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px] font-bold">3</span>
                            <strong className="text-slate-800">Pemeriksaan Dokter (EMR & E-Resep)</strong>
                            <p className="text-xs text-slate-500 mt-1">
                                Dokter membuka antrean poli, mendiagnosa dengan ICD-10, menginput prosedur tindakan ICD-9, serta 
                                meresepkan e-resep digital. Resep yang disimpan otomatis langsung masuk antrean dispensing apotek.
                            </p>
                        </li>
                        <li className="pl-6">
                            <span className="absolute -left-[11px] top-1 bg-blue-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px] font-bold">4</span>
                            <strong className="text-slate-800">Apotek & Penyerahan Obat</strong>
                            <p className="text-xs text-slate-500 mt-1">
                                Apoteker memproses resep masuk, memvalidasi sediaan fisik, dan menyelesaikannya. Stok gudang terpotong secara real-time.
                            </p>
                        </li>
                        <li className="pl-6">
                            <span className="absolute -left-[11px] top-1 bg-blue-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px] font-bold">5</span>
                            <strong className="text-slate-800">Kasir Pembayaran Tagihan</strong>
                            <p className="text-xs text-slate-500 mt-1">
                                Kasir memanggil tagihan pasien ralan/ranap, mengkalkulasi jasa pelayanan + biaya obat, memasukkan 
                                nominal uang diterima, dan mencetak kuitansi pembayaran resmi SIMRS.
                            </p>
                        </li>
                    </ol>
                </div>
            )
        },
        {
            id: "rawat_inap",
            title: "4. Unit Rawat Inap & Bedah Sentral",
            icon: HeartPulse,
            content: (
                <div className="space-y-4 text-sm leading-relaxed">
                    <p className="text-slate-600">
                        Mengelola perawatan pasien ranap secara terintegrasi dengan modul operasional bedah:
                    </p>
                    <ul className="list-disc pl-5 space-y-2 text-slate-600 text-xs">
                        <li><strong>Admisi Ranap:</strong> Pasien yang dirujuk rawat inap ditempatkan di kamar yang tersedia (VIP/Kelas 1/Kelas 2/Kelas 3).</li>
                        <li><strong>Visite & Billing Kamar Harian:</strong> Dokter memasukkan visite tindakan harian. Saat checkout, sistem menghitung durasi menginap dikali tarif harian kamar secara otomatis, dikurangi deposit yang sudah disetor oleh keluarga pasien.</li>
                        <li><strong>Modul Bedah & VK:</strong> Tim medis dapat mencatat detail jalannya tindakan operasi (bedah minor/medial/mayor), operator utama, asisten anestesi, dan catatan laporan bedah.</li>
                    </ul>
                </div>
            )
        },
        {
            id: "administrasi",
            title: "5. Administrasi Surat, Perpustakaan, & UTD",
            icon: FileText,
            content: (
                <div className="space-y-4 text-sm leading-relaxed">
                    <p className="text-slate-600">
                        Modul pendukung non-medis untuk efisiensi tata usaha rumah sakit:
                    </p>
                    <ul className="list-disc pl-5 space-y-2 text-slate-600 text-xs">
                        <li><strong>Manajemen Surat:</strong> Mengarsip secara digital surat dinas masuk dan keluar faskes, lengkap dengan pencatatan kode rak fisik serta kolom disposisi pimpinan.</li>
                        <li><strong>Perpustakaan Digital RS:</strong> Wadah sirkulasi buku fisik kedokteran, pengunggahan e-book digital PDF, cetak kartu anggota perpustakaan, dan log sanksi keterlambatan pengembalian buku.</li>
                        <li><strong>Unit Transfusi Darah (UTD):</strong> Pendataan kantong donor darah (rhesus, golongan darah, tanggal donor) dan validasi silang (crossmatch) sebelum diserahkan ke pasien penerima untuk menghindari masa kadaluarsa (maksimal 35 hari).</li>
                    </ul>
                </div>
            )
        },
        {
            id: "troubleshooting",
            title: "6. Pemeliharaan Sistem (Troubleshooting)",
            icon: HelpCircle,
            content: (
                <div className="space-y-4 text-sm leading-relaxed">
                    <div className="p-4 bg-slate-900 text-slate-100 rounded-xl font-mono text-xs space-y-3">
                        <div>
                            <span className="text-teal-400 font-bold"># Masalah 1: Database Error / Port 3000 In Use</span>
                            <p className="text-slate-300 mt-1">
                                Jika server macet atau port terkunci saat menjalankan 'npm run dev', jalankan perintah berikut di PowerShell untuk membunuh proses Next.js yang menggantung:
                            </p>
                            <code className="block bg-slate-800 p-2 rounded border border-slate-700 mt-2 text-yellow-400">
                                netstat -ano | findstr :3000<br />
                                taskkill /F /PID [NOMOR_PID_YANG_TERDETEKSI]
                            </code>
                        </div>
                        <div>
                            <span className="text-teal-400 font-bold"># Masalah 2: Reset & Seeding Awal Database</span>
                            <p className="text-slate-300 mt-1">
                                Untuk menginisialisasi skema database PostgreSQL dan menyuntikkan data seeder awal (Poli, Dokter, Settings):
                            </p>
                            <code className="block bg-slate-800 p-2 rounded border border-slate-700 mt-2 text-yellow-400">
                                npx prisma db push<br />
                                npx prisma db seed
                            </code>
                        </div>
                    </div>
                </div>
            )
        }
    ]

    const filteredSections = sections.filter(sec => 
        sec.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        sec.id.toLowerCase().includes(searchQuery.toLowerCase())
    )

    return (
        <div className="flex-1 p-6 bg-slate-50 min-h-screen">
            <div className="max-w-4xl mx-auto space-y-6">
                
                {/* Header */}
                <div className="flex justify-between items-center">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
                            <BookOpen className="w-7 h-7 text-blue-600" /> Panduan Penggunaan SIMRS V1
                        </h2>
                        <p className="text-slate-500 text-sm">Dokumentasi operasional, format pengisian data, dan penanganan kendala teknis.</p>
                    </div>
                </div>

                {/* Search Bar */}
                <div className="relative bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex items-center gap-2">
                    <Search className="w-4 h-4 text-slate-400 ml-2" />
                    <input 
                        type="text"
                        placeholder="Cari topik panduan (misal: 'impor', 'RBAC', 'port')..."
                        className="w-full text-sm outline-none border-none bg-transparent"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    {searchQuery && (
                        <button onClick={() => setSearchQuery("")} className="text-xs text-slate-400 hover:text-slate-600 font-semibold px-2">✕</button>
                    )}
                </div>

                {/* Accordion Layout */}
                <div className="space-y-4">
                    {filteredSections.length === 0 ? (
                        <div className="text-center py-10 bg-white border border-dashed border-slate-200 rounded-xl text-slate-400 italic text-sm">
                            Topik panduan tidak ditemukan. Coba kata kunci lainnya.
                        </div>
                    ) : (
                        filteredSections.map(sec => {
                            const IconComponent = sec.icon
                            const isOpen = activeSection === sec.id
                            return (
                                <div key={sec.id} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden transition-all duration-300">
                                    <button 
                                        onClick={() => setActiveSection(isOpen ? null : sec.id)}
                                        className="w-full flex items-center justify-between p-4 font-bold text-slate-800 hover:bg-slate-50 transition-colors text-left"
                                    >
                                        <span className="flex items-center gap-3">
                                            <IconComponent className={`w-5 h-5 ${isOpen ? "text-blue-600" : "text-slate-400"}`} />
                                            {sec.title}
                                        </span>
                                        <ChevronRight className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${isOpen ? "rotate-90 text-blue-600" : ""}`} />
                                    </button>
                                    {isOpen && (
                                        <div className="p-5 border-t border-slate-100 bg-white animate-in slide-in-from-top-2 duration-200">
                                            {sec.content}
                                        </div>
                                    )}
                                </div>
                            )
                        })
                    )}
                </div>

                {/* Quick Help Toast Reference */}
                <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl flex items-center gap-3 text-blue-900 text-xs">
                    <CheckCircle2 className="w-5 h-5 text-blue-600 shrink-0" />
                    <span>
                        <strong>Tips Operasional:</strong> Dokumen panduan ini dirangkum dari file 
                        <code className="bg-blue-100/60 px-1 py-0.5 rounded font-mono font-bold mx-1">walkthrough.md</code> untuk melayani panduan terintegrasi langsung di layar monitor Anda.
                    </span>
                </div>
            </div>
        </div>
    )
}
