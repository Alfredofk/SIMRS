"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { 
    Book, 
    User, 
    FileText, 
    Archive, 
    Plus, 
    Search, 
    Printer, 
    Check, 
    Clock, 
    AlertCircle, 
    Download, 
    Bookmark,
    BookOpen,
    Trash
} from "lucide-react"
import { 
    createAnggota, 
    createKoleksi, 
    updateKoleksi, 
    pinjamKoleksi, 
    kembalikanKoleksi, 
    createInventarisLib 
} from "@/actions/perpustakaan"

type Props = {
    initialAnggota: any[]
    initialKoleksi: any[]
    initialPeminjaman: any[]
    initialInventaris: any[]
    pasiens: any[]
    pegawais: any[]
}

export default function PerpustakaanClient({
    initialAnggota,
    initialKoleksi,
    initialPeminjaman,
    initialInventaris,
    pasiens,
    pegawais
}: Props) {
    const router = useRouter()
    const [activeTab, setActiveTab] = useState<"katalog" | "anggota" | "sirkulasi" | "inventaris">("katalog")
    const [searchQuery, setSearchQuery] = useState("")
    
    // Status Feedbacks
    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const [successMsg, setSuccessMsg] = useState<string | null>(null)
    const [loading, setLoading] = useState(false)

    // Form states
    const [showAddKoleksi, setShowAddKoleksi] = useState(false)
    const [koleksiForm, setKoleksiForm] = useState({
        judul: "",
        pengarang: "",
        penerbit: "",
        tahun_terbit: "",
        kategori: "BUKU" as "BUKU" | "EBOOK" | "PENELITIAN",
        isbn_issn: "",
        stok_tersedia: "1",
        lokasi_rak: "",
        url_digital: "",
        deskripsi: ""
    })

    const [showAddAnggota, setShowAddAnggota] = useState(false)
    const [anggotaForm, setAnggotaForm] = useState({
        nama: "",
        tipe: "UMUM" as "PEGAWAI" | "PASIEN" | "UMUM",
        id_pegawai: "",
        id_pasien: "",
        no_telp: ""
    })

    const [showAddPeminjaman, setShowAddPeminjaman] = useState(false)
    const [peminjamanForm, setPeminjamanForm] = useState({
        id_anggota: "",
        id_koleksi: ""
    })

    const [showAddInventaris, setShowAddInventaris] = useState(false)
    const [inventarisForm, setInventarisForm] = useState({
        nama_barang: "",
        kondisi: "BAIK" as "BAIK" | "RUSAK",
        lokasi: "",
        jumlah: "1"
    })

    // Selected item for Card printing
    const [selectedCardMember, setSelectedCardMember] = useState<any | null>(null)

    // Helper handlers
    const triggerFeedback = (success: string | null, error: string | null) => {
        setSuccessMsg(success)
        setErrorMsg(error)
        setTimeout(() => {
            setSuccessMsg(null)
            setErrorMsg(null)
        }, 5000)
    }

    const handleAddKoleksi = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)
        try {
            const res = await createKoleksi({
                ...koleksiForm,
                tahun_terbit: koleksiForm.tahun_terbit ? Number(koleksiForm.tahun_terbit) : null,
                stok_tersedia: Number(koleksiForm.stok_tersedia)
            })
            if (res.success) {
                triggerFeedback("Koleksi berhasil didaftarkan ke katalog!", null)
                setShowAddKoleksi(false)
                setKoleksiForm({
                    judul: "",
                    pengarang: "",
                    penerbit: "",
                    tahun_terbit: "",
                    kategori: "BUKU",
                    isbn_issn: "",
                    stok_tersedia: "1",
                    lokasi_rak: "",
                    url_digital: "",
                    deskripsi: ""
                })
                router.refresh()
            } else {
                triggerFeedback(null, res.error || "Gagal mendaftarkan koleksi.")
            }
        } catch (err: any) {
            triggerFeedback(null, err.message)
        } finally {
            setLoading(false)
        }
    }

    const handleAddAnggota = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)
        try {
            // Pre-fill name from Patient/Employee if selected
            let targetNama = anggotaForm.nama
            if (anggotaForm.tipe === "PASIEN" && anggotaForm.id_pasien) {
                const pas = pasiens.find(p => p.id === anggotaForm.id_pasien)
                if (pas) targetNama = pas.nama
            } else if (anggotaForm.tipe === "PEGAWAI" && anggotaForm.id_pegawai) {
                const peg = pegawais.find(p => p.id === anggotaForm.id_pegawai)
                if (peg) targetNama = peg.nama
            }

            const res = await createAnggota({
                ...anggotaForm,
                nama: targetNama
            })
            if (res.success) {
                triggerFeedback("Anggota perpustakaan berhasil dibuat!", null)
                setShowAddAnggota(false)
                setAnggotaForm({
                    nama: "",
                    tipe: "UMUM",
                    id_pegawai: "",
                    id_pasien: "",
                    no_telp: ""
                })
                router.refresh()
            } else {
                triggerFeedback(null, res.error || "Gagal membuat anggota.")
            }
        } catch (err: any) {
            triggerFeedback(null, err.message)
        } finally {
            setLoading(false)
        }
    }

    const handleAddPeminjaman = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)
        try {
            const res = await pinjamKoleksi(peminjamanForm)
            if (res.success) {
                triggerFeedback("Transaksi peminjaman berhasil dicatat!", null)
                setShowAddPeminjaman(false)
                setPeminjamanForm({
                    id_anggota: "",
                    id_koleksi: ""
                })
                router.refresh()
            } else {
                triggerFeedback(null, res.error || "Gagal memproses peminjaman.")
            }
        } catch (err: any) {
            triggerFeedback(null, err.message)
        } finally {
            setLoading(false)
        }
    }

    const handleReturn = async (id: string) => {
        if (!confirm("Apakah Anda yakin memproses pengembalian buku ini?")) return
        setLoading(true)
        try {
            const res = await kembalikanKoleksi(id)
            if (res.success) {
                triggerFeedback("Pengembalian buku telah diterima & stok diperbarui!", null)
                router.refresh()
            } else {
                triggerFeedback(null, res.error || "Gagal memproses pengembalian.")
            }
        } catch (err: any) {
            triggerFeedback(null, err.message)
        } finally {
            setLoading(false)
        }
    }

    const handleAddInventaris = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)
        try {
            const res = await createInventarisLib({
                ...inventarisForm,
                jumlah: Number(inventarisForm.jumlah)
            })
            if (res.success) {
                triggerFeedback("Barang inventaris baru berhasil ditambahkan!", null)
                setShowAddInventaris(false)
                setInventarisForm({
                    nama_barang: "",
                    kondisi: "BAIK",
                    lokasi: "",
                    jumlah: "1"
                })
                router.refresh()
            } else {
                triggerFeedback(null, res.error || "Gagal menyimpan inventaris.")
            }
        } catch (err: any) {
            triggerFeedback(null, err.message)
        } finally {
            setLoading(false)
        }
    }

    const printMemberCard = (member: any) => {
        setSelectedCardMember(member)
        setTimeout(() => {
            window.print()
        }, 300)
    }

    // Filter logic
    const filteredKoleksi = initialKoleksi.filter(k => 
        k.judul.toLowerCase().includes(searchQuery.toLowerCase()) ||
        k.pengarang.toLowerCase().includes(searchQuery.toLowerCase()) ||
        k.kode_koleksi.toLowerCase().includes(searchQuery.toLowerCase())
    )

    const filteredAnggota = initialAnggota.filter(a =>
        a.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
        a.no_anggota.toLowerCase().includes(searchQuery.toLowerCase())
    )

    const filteredPeminjaman = initialPeminjaman.filter(p =>
        p.anggota.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.koleksi.judul.toLowerCase().includes(searchQuery.toLowerCase())
    )

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6 print:p-0">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 print:hidden">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Perpustakaan & Koleksi Pustaka Digital</h1>
                    <p className="text-sm text-slate-500">Kelola anggota, sirkulasi peminjaman, katalog buku fisik, e-book, dan jurnal penelitian medis.</p>
                </div>
                <div className="flex items-center gap-2">
                    <BookOpen className="w-10 h-10 text-indigo-600 animate-pulse" />
                </div>
            </div>

            {/* Notification messages */}
            {successMsg && (
                <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 p-4 rounded-lg flex items-center gap-3 animate-fade-in print:hidden">
                    <Check className="w-5 h-5 text-emerald-600 shrink-0" />
                    <span>{successMsg}</span>
                </div>
            )}
            {errorMsg && (
                <div className="bg-rose-50 border border-rose-300 text-rose-800 p-4 rounded-lg flex items-center gap-3 animate-fade-in print:hidden">
                    <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
                    <span>{errorMsg}</span>
                </div>
            )}

            {/* Navigation Tabs */}
            <div className="flex border-b border-slate-200 gap-1 print:hidden">
                <button
                    onClick={() => { setActiveTab("katalog"); setSearchQuery(""); }}
                    className={`px-5 py-3 font-semibold text-sm flex items-center gap-2 border-b-2 transition-all ${
                        activeTab === "katalog" 
                        ? "border-indigo-600 text-indigo-600 bg-indigo-50/50" 
                        : "border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50"
                    }`}
                >
                    <Book className="w-4 h-4" />
                    Katalog & Koleksi Pustaka
                </button>
                <button
                    onClick={() => { setActiveTab("anggota"); setSearchQuery(""); }}
                    className={`px-5 py-3 font-semibold text-sm flex items-center gap-2 border-b-2 transition-all ${
                        activeTab === "anggota" 
                        ? "border-indigo-600 text-indigo-600 bg-indigo-50/50" 
                        : "border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50"
                    }`}
                >
                    <User className="w-4 h-4" />
                    Anggota Perpustakaan
                </button>
                <button
                    onClick={() => { setActiveTab("sirkulasi"); setSearchQuery(""); }}
                    className={`px-5 py-3 font-semibold text-sm flex items-center gap-2 border-b-2 transition-all ${
                        activeTab === "sirkulasi" 
                        ? "border-indigo-600 text-indigo-600 bg-indigo-50/50" 
                        : "border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50"
                    }`}
                >
                    <Bookmark className="w-4 h-4" />
                    Sirkulasi Pinjam & Kembali
                </button>
                <button
                    onClick={() => { setActiveTab("inventaris"); setSearchQuery(""); }}
                    className={`px-5 py-3 font-semibold text-sm flex items-center gap-2 border-b-2 transition-all ${
                        activeTab === "inventaris" 
                        ? "border-indigo-600 text-indigo-600 bg-indigo-50/50" 
                        : "border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50"
                    }`}
                >
                    <Archive className="w-4 h-4" />
                    Inventaris Fisik
                </button>
            </div>

            {/* Print View Member Card */}
            {selectedCardMember && (
                <div className="hidden print:block max-w-sm mx-auto bg-slate-900 text-white rounded-xl border-2 border-slate-700 shadow-2xl p-6 relative overflow-hidden font-sans">
                    <div className="absolute right-0 top-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-xl"></div>
                    <div className="flex justify-between items-start mb-6 border-b border-slate-700 pb-3">
                        <div>
                            <h2 className="text-lg font-bold tracking-wide">KARTU ANGGOTA</h2>
                            <p className="text-[10px] text-slate-400">PERPUSTAKAAN SIMRS V1</p>
                        </div>
                        <BookOpen className="w-8 h-8 text-indigo-400" />
                    </div>
                    <div className="space-y-3">
                        <div>
                            <p className="text-[10px] text-slate-400 uppercase tracking-widest">No. Anggota</p>
                            <p className="text-xl font-mono font-bold text-indigo-300">{selectedCardMember.no_anggota}</p>
                        </div>
                        <div>
                            <p className="text-[10px] text-slate-400 uppercase tracking-widest">Nama Lengkap</p>
                            <p className="text-base font-bold">{selectedCardMember.nama}</p>
                        </div>
                        <div className="flex gap-4">
                            <div>
                                <p className="text-[10px] text-slate-400 uppercase tracking-widest">Tipe</p>
                                <span className="inline-block bg-indigo-900/60 text-indigo-300 text-[10px] px-2.5 py-0.5 rounded font-semibold mt-1">
                                    {selectedCardMember.tipe}
                                </span>
                            </div>
                            <div>
                                <p className="text-[10px] text-slate-400 uppercase tracking-widest">Tgl Gabung</p>
                                <p className="text-xs font-semibold text-slate-200 mt-1">
                                    {new Date(selectedCardMember.tgl_gabung).toLocaleDateString("id-ID")}
                                </p>
                            </div>
                        </div>
                    </div>
                    <div className="mt-6 pt-3 border-t border-slate-800 text-center">
                        <p className="text-[9px] text-slate-500">Kartu ini berlaku sebagai akses peminjaman koleksi & e-book</p>
                    </div>
                </div>
            )}

            {/* TAB CONTENT: KATALOG */}
            {activeTab === "katalog" && (
                <div className="space-y-6 print:hidden">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="relative flex-1 max-w-md">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                            <input
                                type="text"
                                placeholder="Cari judul, pengarang, kode pustaka..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm"
                            />
                        </div>
                        <button
                            onClick={() => setShowAddKoleksi(!showAddKoleksi)}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition-colors shrink-0 shadow-sm"
                        >
                            <Plus className="w-4 h-4" />
                            Daftarkan Koleksi Baru
                        </button>
                    </div>

                    {/* Add Koleksi Modal / Expandable Panel */}
                    {showAddKoleksi && (
                        <form onSubmit={handleAddKoleksi} className="bg-slate-50 border border-slate-200 p-6 rounded-xl space-y-4 animate-slide-down">
                            <h3 className="font-bold text-slate-800 text-base border-b pb-2">Form Registrasi Koleksi Pustaka Baru</h3>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-600">Judul Pustaka <span className="text-rose-500">*</span></label>
                                    <input
                                        type="text"
                                        required
                                        value={koleksiForm.judul}
                                        onChange={(e) => setKoleksiForm({...koleksiForm, judul: e.target.value})}
                                        className="w-full p-2 border border-slate-300 rounded bg-white text-sm"
                                        placeholder="cth. Keperawatan Klinis Dasar"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-600">Pengarang/Penulis <span className="text-rose-500">*</span></label>
                                    <input
                                        type="text"
                                        required
                                        value={koleksiForm.pengarang}
                                        onChange={(e) => setKoleksiForm({...koleksiForm, pengarang: e.target.value})}
                                        className="w-full p-2 border border-slate-300 rounded bg-white text-sm"
                                        placeholder="cth. Florence N."
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-600">Penerbit</label>
                                    <input
                                        type="text"
                                        value={koleksiForm.penerbit}
                                        onChange={(e) => setKoleksiForm({...koleksiForm, penerbit: e.target.value})}
                                        className="w-full p-2 border border-slate-300 rounded bg-white text-sm"
                                        placeholder="cth. EGC Jakarta"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-600">Tahun Terbit</label>
                                    <input
                                        type="number"
                                        value={koleksiForm.tahun_terbit}
                                        onChange={(e) => setKoleksiForm({...koleksiForm, tahun_terbit: e.target.value})}
                                        className="w-full p-2 border border-slate-300 rounded bg-white text-sm"
                                        placeholder="cth. 2023"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-600">Kategori Koleksi <span className="text-rose-500">*</span></label>
                                    <select
                                        value={koleksiForm.kategori}
                                        onChange={(e: any) => setKoleksiForm({...koleksiForm, kategori: e.target.value})}
                                        className="w-full p-2 border border-slate-300 rounded bg-white text-sm"
                                    >
                                        <option value="BUKU">Buku Fisik (Physical)</option>
                                        <option value="EBOOK">E-Book (Digital PDF)</option>
                                        <option value="PENELITIAN">Koleksi Penelitian & Jurnal</option>
                                    </select>
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-600">ISBN / ISSN</label>
                                    <input
                                        type="text"
                                        value={koleksiForm.isbn_issn}
                                        onChange={(e) => setKoleksiForm({...koleksiForm, isbn_issn: e.target.value})}
                                        className="w-full p-2 border border-slate-300 rounded bg-white text-sm"
                                        placeholder="cth. 978-602-..."
                                    />
                                </div>

                                {koleksiForm.kategori === "BUKU" ? (
                                    <>
                                        <div className="space-y-1">
                                            <label className="text-xs font-semibold text-slate-600">Stok Tersedia</label>
                                            <input
                                                type="number"
                                                min="0"
                                                value={koleksiForm.stok_tersedia}
                                                onChange={(e) => setKoleksiForm({...koleksiForm, stok_tersedia: e.target.value})}
                                                className="w-full p-2 border border-slate-300 rounded bg-white text-sm"
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <label className="text-xs font-semibold text-slate-600">Lokasi Rak Pustaka</label>
                                            <input
                                                type="text"
                                                value={koleksiForm.lokasi_rak}
                                                onChange={(e) => setKoleksiForm({...koleksiForm, lokasi_rak: e.target.value})}
                                                className="w-full p-2 border border-slate-300 rounded bg-white text-sm"
                                                placeholder="cth. Rak A2 (Lantai 1)"
                                            />
                                        </div>
                                    </>
                                ) : (
                                    <div className="space-y-1 md:col-span-2">
                                        <label className="text-xs font-semibold text-slate-600">Tautan File Digital (URL PDF / Download)</label>
                                        <input
                                            type="url"
                                            value={koleksiForm.url_digital}
                                            onChange={(e) => setKoleksiForm({...koleksiForm, url_digital: e.target.value})}
                                            className="w-full p-2 border border-slate-300 rounded bg-white text-sm font-mono text-indigo-600"
                                            placeholder="https://example.com/ebook-klinis.pdf"
                                        />
                                    </div>
                                )}
                                
                                <div className="space-y-1 md:col-span-3">
                                    <label className="text-xs font-semibold text-slate-600">Deskripsi / Abstrak Singkat</label>
                                    <textarea
                                        value={koleksiForm.deskripsi}
                                        onChange={(e) => setKoleksiForm({...koleksiForm, deskripsi: e.target.value})}
                                        className="w-full p-2 border border-slate-300 rounded bg-white text-sm h-20"
                                        placeholder="Tambahkan sinopsis, deskripsi, atau abstrak singkat dari koleksi ini..."
                                    />
                                </div>
                            </div>
                            <div className="flex justify-end gap-2 pt-2 border-t">
                                <button
                                    type="button"
                                    onClick={() => setShowAddKoleksi(false)}
                                    className="px-4 py-2 border border-slate-300 text-slate-600 rounded text-sm hover:bg-slate-100 transition-colors"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-sm font-semibold transition-colors flex items-center gap-2 shadow-sm disabled:bg-indigo-400"
                                >
                                    {loading ? "Menyimpan..." : "Daftarkan Koleksi"}
                                </button>
                            </div>
                        </form>
                    )}

                    {/* Catalog Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {filteredKoleksi.map((k) => (
                            <div key={k.id} className="bg-white border border-slate-200 rounded-xl shadow-sm hover:shadow-md transition-all flex flex-col p-5 relative overflow-hidden group">
                                <div className="absolute right-0 top-0 w-24 h-24 bg-slate-50 group-hover:bg-indigo-50/50 rounded-bl-full transition-colors flex items-center justify-center">
                                    {k.kategori === "BUKU" && <Book className="w-6 h-6 text-slate-400 group-hover:text-indigo-400 transition-colors" />}
                                    {k.kategori === "EBOOK" && <BookOpen className="w-6 h-6 text-slate-400 group-hover:text-sky-400 transition-colors" />}
                                    {k.kategori === "PENELITIAN" && <FileText className="w-6 h-6 text-slate-400 group-hover:text-amber-400 transition-colors" />}
                                </div>

                                <div className="pr-12">
                                    <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider mb-2 ${
                                        k.kategori === "BUKU" ? "bg-indigo-100 text-indigo-800" :
                                        k.kategori === "EBOOK" ? "bg-sky-100 text-sky-800" : "bg-amber-100 text-amber-800"
                                    }`}>
                                        {k.kategori}
                                    </span>
                                    <h4 className="font-bold text-slate-800 text-base leading-tight group-hover:text-indigo-600 transition-colors line-clamp-2">{k.judul}</h4>
                                    <p className="text-xs text-slate-500 mt-1">Oleh: <span className="font-medium">{k.pengarang}</span></p>
                                    <p className="text-[11px] text-slate-400 mt-0.5">{k.kode_koleksi} {k.isbn_issn ? `| ${k.isbn_issn}` : ""}</p>
                                </div>

                                <div className="mt-4 pt-4 border-t border-slate-100 text-xs text-slate-600 flex-1 flex flex-col justify-end space-y-2">
                                    {k.kategori === "BUKU" ? (
                                        <div className="flex justify-between items-center bg-slate-50 p-2 rounded">
                                            <span>Stok: <strong className={k.stok_tersedia > 0 ? "text-slate-800" : "text-rose-600"}>{k.stok_tersedia} eks</strong></span>
                                            <span>Rak: <strong>{k.lokasi_rak || "-"}</strong></span>
                                        </div>
                                    ) : (
                                        <div className="flex justify-between items-center bg-indigo-50/50 p-2 rounded text-indigo-700 font-medium">
                                            <span>Akses: <strong>Digital / E-Dokumen</strong></span>
                                            {k.url_digital ? (
                                                <a 
                                                    href={k.url_digital} 
                                                    target="_blank" 
                                                    rel="noopener noreferrer"
                                                    className="text-indigo-600 hover:text-indigo-800 flex items-center gap-1 hover:underline text-[11px]"
                                                >
                                                    <Download className="w-3.5 h-3.5" /> Buka PDF
                                                </a>
                                            ) : (
                                                <span className="text-slate-400">PDF tidak tersedia</span>
                                            )}
                                        </div>
                                    )}

                                    {k.deskripsi && (
                                        <p className="text-slate-500 text-[11px] italic line-clamp-2 leading-relaxed bg-slate-50 p-2 rounded">
                                            &ldquo;{k.deskripsi}&rdquo;
                                        </p>
                                    )}
                                </div>
                            </div>
                        ))}

                        {filteredKoleksi.length === 0 && (
                            <div className="col-span-full bg-slate-50 rounded-xl p-12 border-2 border-dashed border-slate-200 text-center text-slate-500">
                                <Book className="w-12 h-12 mx-auto text-slate-300 mb-3" />
                                <p className="font-semibold text-slate-600">Belum ada koleksi yang terdaftar</p>
                                <p className="text-xs text-slate-400 mt-1">Coba gunakan filter pencarian lain atau tambahkan koleksi baru.</p>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* TAB CONTENT: ANGGOTA */}
            {activeTab === "anggota" && (
                <div className="space-y-6 print:hidden">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="relative flex-1 max-w-md">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                            <input
                                type="text"
                                placeholder="Cari nama atau nomor anggota..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm"
                            />
                        </div>
                        <button
                            onClick={() => setShowAddAnggota(!showAddAnggota)}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition-colors shrink-0 shadow-sm"
                        >
                            <Plus className="w-4 h-4" />
                            Daftarkan Anggota Baru
                        </button>
                    </div>

                    {/* Add Anggota Panel */}
                    {showAddAnggota && (
                        <form onSubmit={handleAddAnggota} className="bg-slate-50 border border-slate-200 p-6 rounded-xl space-y-4 animate-slide-down">
                            <h3 className="font-bold text-slate-800 text-base border-b pb-2">Form Pendaftaran Anggota Perpustakaan</h3>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-600">Tipe Keanggotaan <span className="text-rose-500">*</span></label>
                                    <select
                                        value={anggotaForm.tipe}
                                        onChange={(e: any) => setAnggotaForm({...anggotaForm, tipe: e.target.value, id_pasien: "", id_pegawai: "", nama: ""})}
                                        className="w-full p-2 border border-slate-300 rounded bg-white text-sm"
                                    >
                                        <option value="UMUM">Umum / Luar</option>
                                        <option value="PASIEN">Pasien SIMRS</option>
                                        <option value="PEGAWAI">Pegawai RS</option>
                                    </select>
                                </div>

                                {anggotaForm.tipe === "PASIEN" ? (
                                    <div className="space-y-1">
                                        <label className="text-xs font-semibold text-slate-600">Pilih Pasien Terdaftar <span className="text-rose-500">*</span></label>
                                        <select
                                            required
                                            value={anggotaForm.id_pasien}
                                            onChange={(e) => setAnggotaForm({...anggotaForm, id_pasien: e.target.value})}
                                            className="w-full p-2 border border-slate-300 rounded bg-white text-sm"
                                        >
                                            <option value="">-- Pilih Pasien --</option>
                                            {pasiens.map(p => (
                                                <option key={p.id} value={p.id}>{p.no_rekam_medis} - {p.nama}</option>
                                            ))}
                                        </select>
                                    </div>
                                ) : anggotaForm.tipe === "PEGAWAI" ? (
                                    <div className="space-y-1">
                                        <label className="text-xs font-semibold text-slate-600">Pilih Pegawai Terdaftar <span className="text-rose-500">*</span></label>
                                        <select
                                            required
                                            value={anggotaForm.id_pegawai}
                                            onChange={(e) => setAnggotaForm({...anggotaForm, id_pegawai: e.target.value})}
                                            className="w-full p-2 border border-slate-300 rounded bg-white text-sm"
                                        >
                                            <option value="">-- Pilih Pegawai --</option>
                                            {pegawais.map(p => (
                                                <option key={p.id} value={p.id}>{p.nik} - {p.nama}</option>
                                            ))}
                                        </select>
                                    </div>
                                ) : (
                                    <div className="space-y-1">
                                        <label className="text-xs font-semibold text-slate-600">Nama Anggota Umum <span className="text-rose-500">*</span></label>
                                        <input
                                            type="text"
                                            required
                                            value={anggotaForm.nama}
                                            onChange={(e) => setAnggotaForm({...anggotaForm, nama: e.target.value})}
                                            className="w-full p-2 border border-slate-300 rounded bg-white text-sm"
                                            placeholder="cth. Budi Setiadi"
                                        />
                                    </div>
                                )}

                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-600">No. Telepon / HP</label>
                                    <input
                                        type="tel"
                                        value={anggotaForm.no_telp}
                                        onChange={(e) => setAnggotaForm({...anggotaForm, no_telp: e.target.value})}
                                        className="w-full p-2 border border-slate-300 rounded bg-white text-sm"
                                        placeholder="cth. 0812..."
                                    />
                                </div>
                            </div>
                            <div className="flex justify-end gap-2 pt-2 border-t">
                                <button
                                    type="button"
                                    onClick={() => setShowAddAnggota(false)}
                                    className="px-4 py-2 border border-slate-300 text-slate-600 rounded text-sm hover:bg-slate-100 transition-colors"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-sm font-semibold transition-colors flex items-center gap-2 shadow-sm disabled:bg-indigo-400"
                                >
                                    {loading ? "Menyimpan..." : "Daftarkan Anggota"}
                                </button>
                            </div>
                        </form>
                    )}

                    {/* Member Table */}
                    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-left text-sm text-slate-600">
                                <thead className="bg-slate-50 text-slate-800 font-bold border-b border-slate-200">
                                    <tr>
                                        <th className="px-6 py-4">No. Anggota</th>
                                        <th className="px-6 py-4">Nama Lengkap</th>
                                        <th className="px-6 py-4">Tipe Keanggotaan</th>
                                        <th className="px-6 py-4">Referensi ID</th>
                                        <th className="px-6 py-4">Kontak</th>
                                        <th className="px-6 py-4">Tgl Gabung</th>
                                        <th className="px-6 py-4">Status</th>
                                        <th className="px-6 py-4 text-center">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {filteredAnggota.map((a) => (
                                        <tr key={a.id} className="hover:bg-slate-50/50 transition-colors">
                                            <td className="px-6 py-4 font-mono font-bold text-indigo-600">{a.no_anggota}</td>
                                            <td className="px-6 py-4 font-semibold text-slate-800">{a.nama}</td>
                                            <td className="px-6 py-4">
                                                <span className={`inline-block text-[11px] font-bold px-2 py-0.5 rounded-full ${
                                                    a.tipe === "PASIEN" ? "bg-blue-100 text-blue-800" :
                                                    a.tipe === "PEGAWAI" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-800"
                                                }`}>
                                                    {a.tipe}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 font-mono text-xs text-slate-400">
                                                {a.tipe === "PASIEN" ? `RM: ${a.pasien?.no_rekam_medis || "-"}` :
                                                 a.tipe === "PEGAWAI" ? `NIK: ${a.pegawai?.nik || "-"}` : "-"}
                                            </td>
                                            <td className="px-6 py-4">{a.no_telp || "-"}</td>
                                            <td className="px-6 py-4">{new Date(a.tgl_gabung).toLocaleDateString("id-ID")}</td>
                                            <td className="px-6 py-4">
                                                <span className={`inline-flex items-center gap-1 text-xs font-semibold ${a.status_aktif ? "text-emerald-600" : "text-rose-500"}`}>
                                                    <span className={`w-2 h-2 rounded-full ${a.status_aktif ? "bg-emerald-600" : "bg-rose-500"}`}></span>
                                                    {a.status_aktif ? "Aktif" : "Non-aktif"}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <button
                                                    onClick={() => printMemberCard(a)}
                                                    className="text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 p-2 rounded transition-colors inline-flex items-center gap-1 text-xs font-semibold border border-slate-200"
                                                    title="Cetak Kartu Anggota"
                                                >
                                                    <Printer className="w-3.5 h-3.5" />
                                                    Cetak Kartu
                                                </button>
                                            </td>
                                        </tr>
                                    ))}

                                    {filteredAnggota.length === 0 && (
                                        <tr>
                                            <td colSpan={8} className="px-6 py-12 text-center text-slate-400">
                                                Tidak ada data anggota ditemukan.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB CONTENT: SIRKULASI */}
            {activeTab === "sirkulasi" && (
                <div className="space-y-6 print:hidden">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="relative flex-1 max-w-md">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                            <input
                                type="text"
                                placeholder="Cari nama peminjam, judul buku..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm"
                            />
                        </div>
                        <button
                            onClick={() => setShowAddPeminjaman(!showAddPeminjaman)}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition-colors shrink-0 shadow-sm"
                        >
                            <Plus className="w-4 h-4" />
                            Peminjaman Baru (Loan Book)
                        </button>
                    </div>

                    {/* Add Peminjaman Panel */}
                    {showAddPeminjaman && (
                        <form onSubmit={handleAddPeminjaman} className="bg-slate-50 border border-slate-200 p-6 rounded-xl space-y-4 animate-slide-down">
                            <h3 className="font-bold text-slate-800 text-base border-b pb-2">Form Pencatatan Sirkulasi Peminjaman</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-600">Pilih Anggota Perpustakaan <span className="text-rose-500">*</span></label>
                                    <select
                                        required
                                        value={peminjamanForm.id_anggota}
                                        onChange={(e) => setPeminjamanForm({...peminjamanForm, id_anggota: e.target.value})}
                                        className="w-full p-2 border border-slate-300 rounded bg-white text-sm"
                                    >
                                        <option value="">-- Pilih Anggota --</option>
                                        {initialAnggota.filter(a => a.status_aktif).map(a => (
                                            <option key={a.id} value={a.id}>{a.no_anggota} - {a.nama} ({a.tipe})</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-600">Pilih Koleksi / Buku <span className="text-rose-500">*</span></label>
                                    <select
                                        required
                                        value={peminjamanForm.id_koleksi}
                                        onChange={(e) => setPeminjamanForm({...peminjamanForm, id_koleksi: e.target.value})}
                                        className="w-full p-2 border border-slate-300 rounded bg-white text-sm"
                                    >
                                        <option value="">-- Pilih Pustaka --</option>
                                        {initialKoleksi.map(k => (
                                            <option 
                                                key={k.id} 
                                                value={k.id}
                                                disabled={k.kategori === "BUKU" && k.stok_tersedia <= 0}
                                            >
                                                {k.kode_koleksi} - {k.judul} ({k.kategori}) {k.kategori === "BUKU" ? `[Stok: ${k.stok_tersedia}]` : "[Digital]"}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            <div className="flex justify-end gap-2 pt-2 border-t">
                                <button
                                    type="button"
                                    onClick={() => setShowAddPeminjaman(false)}
                                    className="px-4 py-2 border border-slate-300 text-slate-600 rounded text-sm hover:bg-slate-100 transition-colors"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-sm font-semibold transition-colors flex items-center gap-2 shadow-sm disabled:bg-indigo-400"
                                >
                                    {loading ? "Memproses..." : "Catat Peminjaman"}
                                </button>
                            </div>
                        </form>
                    )}

                    {/* Loan Table */}
                    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-left text-sm text-slate-600">
                                <thead className="bg-slate-50 text-slate-800 font-bold border-b border-slate-200">
                                    <tr>
                                        <th className="px-6 py-4">Kode Koleksi</th>
                                        <th className="px-6 py-4">Judul Pustaka</th>
                                        <th className="px-6 py-4">No. Anggota</th>
                                        <th className="px-6 py-4">Nama Peminjam</th>
                                        <th className="px-6 py-4">Tgl Pinjam</th>
                                        <th className="px-6 py-4">Tgl Pengembalian</th>
                                        <th className="px-6 py-4">Status</th>
                                        <th className="px-6 py-4">Petugas</th>
                                        <th className="px-6 py-4 text-center">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {filteredPeminjaman.map((p) => (
                                        <tr key={p.id} className="hover:bg-slate-50/50 transition-colors">
                                            <td className="px-6 py-4 font-mono text-xs">{p.koleksi.kode_koleksi}</td>
                                            <td className="px-6 py-4 font-semibold text-slate-800">{p.koleksi.judul}</td>
                                            <td className="px-6 py-4 font-mono text-xs text-indigo-600">{p.anggota.no_anggota}</td>
                                            <td className="px-6 py-4 font-semibold text-slate-800">{p.anggota.nama}</td>
                                            <td className="px-6 py-4">{new Date(p.tgl_pinjam).toLocaleDateString("id-ID")}</td>
                                            <td className="px-6 py-4">
                                                {p.tgl_kembali ? new Date(p.tgl_kembali).toLocaleDateString("id-ID") : "-"}
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full ${
                                                    p.status === "KEMBALI" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                                                }`}>
                                                    {p.status === "KEMBALI" ? <Check className="w-3 h-3" /> : <Clock className="w-3 h-3 animate-spin" />}
                                                    {p.status}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-xs">{p.petugas_nama}</td>
                                            <td className="px-6 py-4 text-center">
                                                {p.status === "DIPINJAM" ? (
                                                    <button
                                                        onClick={() => handleReturn(p.id)}
                                                        disabled={loading}
                                                        className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded text-xs font-semibold transition-all inline-flex items-center gap-1 shadow-sm"
                                                    >
                                                        Kembalikan Buku
                                                    </button>
                                                ) : (
                                                    <span className="text-slate-400 text-xs">Selesai</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}

                                    {filteredPeminjaman.length === 0 && (
                                        <tr>
                                            <td colSpan={9} className="px-6 py-12 text-center text-slate-400">
                                                Belum ada transaksi sirkulasi peminjaman.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB CONTENT: INVENTARIS */}
            {activeTab === "inventaris" && (
                <div className="space-y-6 print:hidden">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="relative flex-1 max-w-md">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                            <input
                                type="text"
                                placeholder="Cari nama barang..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm"
                            />
                        </div>
                        <button
                            onClick={() => setShowAddInventaris(!showAddInventaris)}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition-colors shrink-0 shadow-sm"
                        >
                            <Plus className="w-4 h-4" />
                            Tambah Barang Inventaris
                        </button>
                    </div>

                    {/* Add Inventaris Panel */}
                    {showAddInventaris && (
                        <form onSubmit={handleAddInventaris} className="bg-slate-50 border border-slate-200 p-6 rounded-xl space-y-4 animate-slide-down">
                            <h3 className="font-bold text-slate-800 text-base border-b pb-2">Form Pencatatan Inventaris Fisik Perpustakaan</h3>
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-600">Nama Barang/Sarpras <span className="text-rose-500">*</span></label>
                                    <input
                                        type="text"
                                        required
                                        value={inventarisForm.nama_barang}
                                        onChange={(e) => setInventarisForm({...inventarisForm, nama_barang: e.target.value})}
                                        className="w-full p-2 border border-slate-300 rounded bg-white text-sm"
                                        placeholder="cth. AC 1.5 PK Sharp"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-600">Kondisi Barang <span className="text-rose-500">*</span></label>
                                    <select
                                        value={inventarisForm.kondisi}
                                        onChange={(e: any) => setInventarisForm({...inventarisForm, kondisi: e.target.value})}
                                        className="w-full p-2 border border-slate-300 rounded bg-white text-sm"
                                    >
                                        <option value="BAIK">Baik / Berfungsi</option>
                                        <option value="RUSAK">Rusak / Mati</option>
                                    </select>
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-600">Lokasi Penempatan <span className="text-rose-500">*</span></label>
                                    <input
                                        type="text"
                                        required
                                        value={inventarisForm.lokasi}
                                        onChange={(e) => setInventarisForm({...inventarisForm, lokasi: e.target.value})}
                                        className="w-full p-2 border border-slate-300 rounded bg-white text-sm"
                                        placeholder="cth. Ruang Baca Utama"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-600">Jumlah Unit <span className="text-rose-500">*</span></label>
                                    <input
                                        type="number"
                                        min="1"
                                        required
                                        value={inventarisForm.jumlah}
                                        onChange={(e) => setInventarisForm({...inventarisForm, jumlah: e.target.value})}
                                        className="w-full p-2 border border-slate-300 rounded bg-white text-sm"
                                    />
                                </div>
                            </div>
                            <div className="flex justify-end gap-2 pt-2 border-t">
                                <button
                                    type="button"
                                    onClick={() => setShowAddInventaris(false)}
                                    className="px-4 py-2 border border-slate-300 text-slate-600 rounded text-sm hover:bg-slate-100 transition-colors"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-sm font-semibold transition-colors flex items-center gap-2 shadow-sm disabled:bg-indigo-400"
                                >
                                    {loading ? "Menyimpan..." : "Simpan Inventaris"}
                                </button>
                            </div>
                        </form>
                    )}

                    {/* Inventory Table */}
                    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-left text-sm text-slate-600">
                                <thead className="bg-slate-50 text-slate-800 font-bold border-b border-slate-200">
                                    <tr>
                                        <th className="px-6 py-4">Kode Inventaris</th>
                                        <th className="px-6 py-4">Nama Barang</th>
                                        <th className="px-6 py-4">Kondisi</th>
                                        <th className="px-6 py-4">Lokasi Penempatan</th>
                                        <th className="px-6 py-4">Jumlah Unit</th>
                                        <th className="px-6 py-4">Tgl Input</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {initialInventaris.filter(i => 
                                        i.nama_barang.toLowerCase().includes(searchQuery.toLowerCase())
                                    ).map((i) => (
                                        <tr key={i.id} className="hover:bg-slate-50/50 transition-colors">
                                            <td className="px-6 py-4 font-mono font-semibold">{i.kode_inventaris}</td>
                                            <td className="px-6 py-4 font-semibold text-slate-800">{i.nama_barang}</td>
                                            <td className="px-6 py-4">
                                                <span className={`inline-block text-[10px] font-bold px-2.5 py-0.5 rounded ${
                                                    i.kondisi === "BAIK" ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
                                                }`}>
                                                    {i.kondisi}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">{i.lokasi}</td>
                                            <td className="px-6 py-4 font-semibold">{i.jumlah} unit</td>
                                            <td className="px-6 py-4">{new Date(i.createdAt).toLocaleDateString("id-ID")}</td>
                                        </tr>
                                    ))}

                                    {initialInventaris.length === 0 && (
                                        <tr>
                                            <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                                                Tidak ada data inventaris ditemukan.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
