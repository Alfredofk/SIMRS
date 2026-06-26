"use client"

import { useState } from "react"
import Link from "next/link"
import { useSession, signOut } from "next-auth/react"
import { 
    LayoutDashboard, 
    Users, 
    UserSquare2, 
    Stethoscope, 
    ClipboardList, 
    ActivitySquare, 
    Pill, 
    Banknote, 
    PackagePlus, 
    LogOut, 
    History as HistoryIcon, 
    Layers, 
    HeartPulse, 
    Compass, 
    UserPlus, 
    FlaskConical, 
    Calendar, 
    Scissors, 
    Barcode, 
    BarChart3, 
    Coins, 
    Settings, 
    BookOpen, 
    FolderArchive, 
    Boxes, 
    Package,
    ChevronDown,
    FileText
} from "lucide-react"

export function Sidebar() {
    const { data: session } = useSession()
    const role = session?.user?.role || "GUEST"
    const isAdmin = role === "ADMIN"

    // Accordion State
    const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
        master: true,
        pelayanan: true,
        farmasi: true,
        logistik: true,
        keuangan: true,
        laporan: true,
    })

    const toggleGroup = (group: string) => {
        setOpenGroups(prev => ({
            ...prev,
            [group]: !prev[group]
        }))
    }

    // Role permissions checks
    const hasMaster = isAdmin
    const hasPelayanan = isAdmin || role === "PENDAFTARAN" || role === "DOKTER" || role === "KASIR" || role === "FARMASI"
    const hasFarmasi = isAdmin || role === "FARMASI" || role === "PENDAFTARAN" || role === "DOKTER" || role === "KASIR"
    const hasLogistik = isAdmin || role === "PENDAFTARAN" || role === "DOKTER" || role === "FARMASI" || role === "KASIR"
    const hasKeuangan = isAdmin || role === "KASIR" || role === "PENDAFTARAN" || role === "DOKTER" || role === "FARMASI"
    const hasLaporan = isAdmin || role === "DOKTER" || role === "KASIR" || role === "PENDAFTARAN" || role === "FARMASI"

    return (
        <aside className="w-64 shrink-0 bg-slate-900 h-screen sticky top-0 text-slate-100 p-4 border-r border-slate-800 flex flex-col print:hidden select-none overflow-y-auto">
            <div className="flex items-center gap-3 mb-6 px-2">
                <Stethoscope className="w-8 h-8 text-blue-400" />
                <h1 className="text-xl font-bold tracking-wider text-white">SIMRS V1</h1>
            </div>

            <nav className="space-y-3 flex-1">
                {/* Dashboard (Selalu Muncul) */}
                <Link href="/" className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-slate-800 transition-colors text-slate-300 hover:text-white">
                    <LayoutDashboard className="w-5 h-5 text-blue-400" />
                    <span className="font-medium text-sm">Dashboard</span>
                </Link>

                {/* Jadwal Dokter (Selalu Muncul) */}
                <Link href="/jadwal-dokter" className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-slate-800 transition-colors text-slate-300 hover:text-white">
                    <Calendar className="w-5 h-5 text-sky-400" />
                    <span className="font-medium text-sm">Jadwal Dokter</span>
                </Link>

                {/* 1. Registrasi & Master Data */}
                {hasMaster && (
                    <div className="space-y-1">
                        <button 
                            onClick={() => toggleGroup("master")}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold text-slate-400 uppercase tracking-wider hover:bg-slate-800 hover:text-white transition-colors"
                        >
                            <span>Registrasi & Master Data</span>
                            <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${openGroups.master ? "rotate-180" : ""}`} />
                        </button>
                        {openGroups.master && (
                            <div className="pl-2 space-y-1 border-l border-slate-800 ml-3 mt-1">
                                <Link href="/master/poli" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white text-sm">
                                    <Users className="w-4 h-4 text-emerald-400" />
                                    <span>Data Poli</span>
                                </Link>
                                <Link href="/master/dokter" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white text-sm">
                                    <Stethoscope className="w-4 h-4 text-teal-400" />
                                    <span>Data Dokter</span>
                                </Link>
                                <Link href="/master/pasien" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white text-sm">
                                    <UserSquare2 className="w-4 h-4 text-indigo-400" />
                                    <span>Data Pasien</span>
                                </Link>
                                <Link href="/master/obat" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white text-sm">
                                    <PackagePlus className="w-4 h-4 text-amber-400" />
                                    <span>Data Obat</span>
                                </Link>
                            </div>
                        )}
                    </div>
                )}

                {/* 2. Pelayanan Medis (Klinis) */}
                {hasPelayanan && (
                    <div className="space-y-1">
                        <button 
                            onClick={() => toggleGroup("pelayanan")}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold text-slate-400 uppercase tracking-wider hover:bg-slate-800 hover:text-white transition-colors"
                        >
                            <span>Pelayanan Medis</span>
                            <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${openGroups.pelayanan ? "rotate-180" : ""}`} />
                        </button>
                        {openGroups.pelayanan && (
                            <div className="pl-2 space-y-1 border-l border-slate-800 ml-3 mt-1">
                                {(isAdmin || role === "PENDAFTARAN") && (
                                    <Link href="/pendaftaran" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white text-sm">
                                        <ClipboardList className="w-4 h-4 text-sky-400" />
                                        <span>Pendaftaran Antrean</span>
                                    </Link>
                                )}
                                {(isAdmin || role === "PENDAFTARAN" || role === "DOKTER" || role === "KASIR") && (
                                    <Link href="/rawat-inap" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white text-sm">
                                        <UserPlus className="w-4 h-4 text-indigo-400" />
                                        <span>Pelayanan Rawat Inap</span>
                                    </Link>
                                )}
                                {(isAdmin || role === "DOKTER") && (
                                    <Link href="/pemeriksaan" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white text-sm">
                                        <ActivitySquare className="w-4 h-4 text-rose-400" />
                                        <span>Pemeriksaan Dokter</span>
                                    </Link>
                                )}
                                {(isAdmin || role === "PENDAFTARAN" || role === "DOKTER") && (
                                    <Link href="/olah-pasien" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white text-sm">
                                        <Layers className="w-4 h-4 text-purple-400" />
                                        <span>Olah Data Pasien</span>
                                    </Link>
                                )}
                                {(isAdmin || role === "DOKTER" || role === "FARMASI" || role === "KASIR") && (
                                    <Link href="/penunjang" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white text-sm">
                                        <FlaskConical className="w-4 h-4 text-emerald-400" />
                                        <span>Penunjang Medis</span>
                                    </Link>
                                )}
                                {(isAdmin || role === "DOKTER") && (
                                    <Link href="/operasi" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white text-sm">
                                        <Scissors className="w-4 h-4 text-amber-400" />
                                        <span>Bedah & VK (Operasi)</span>
                                    </Link>
                                )}
                                {(isAdmin || role === "PENDAFTARAN" || role === "DOKTER") && (
                                    <Link href="/rujukan" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white text-sm">
                                        <Compass className="w-4 h-4 text-cyan-400" />
                                        <span>Rujukan Pasien</span>
                                    </Link>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {/* 3. Farmasi & Laboratorium UTD */}
                {hasFarmasi && (
                    <div className="space-y-1">
                        <button 
                            onClick={() => toggleGroup("farmasi")}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold text-slate-400 uppercase tracking-wider hover:bg-slate-800 hover:text-white transition-colors"
                        >
                            <span>Farmasi & UTD</span>
                            <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${openGroups.farmasi ? "rotate-180" : ""}`} />
                        </button>
                        {openGroups.farmasi && (
                            <div className="pl-2 space-y-1 border-l border-slate-800 ml-3 mt-1">
                                {(isAdmin || role === "FARMASI") && (
                                    <Link href="/farmasi" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white text-sm">
                                        <Pill className="w-4 h-4 text-teal-400" />
                                        <span>Apotek Farmasi</span>
                                    </Link>
                                )}
                                {(isAdmin || role === "DOKTER" || role === "FARMASI") && (
                                    <Link href="/utd" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white text-sm">
                                        <HeartPulse className="w-4 h-4 text-red-400" />
                                        <span>Unit Transfusi Darah</span>
                                    </Link>
                                )}
                                {(isAdmin || role === "PENDAFTARAN" || role === "DOKTER" || role === "KASIR" || role === "FARMASI") && (
                                    <Link href="/barcode-input" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white text-sm">
                                        <Barcode className="w-4 h-4 text-amber-400" />
                                        <span>Input Cepat Barcode</span>
                                    </Link>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {/* 4. Logistik & Inventori */}
                {hasLogistik && (
                    <div className="space-y-1">
                        <button 
                            onClick={() => toggleGroup("logistik")}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold text-slate-400 uppercase tracking-wider hover:bg-slate-800 hover:text-white transition-colors"
                        >
                            <span>Logistik & Inventori</span>
                            <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${openGroups.logistik ? "rotate-180" : ""}`} />
                        </button>
                        {openGroups.logistik && (
                            <div className="pl-2 space-y-1 border-l border-slate-800 ml-3 mt-1">
                                {(isAdmin || role === "DOKTER" || role === "FARMASI") && (
                                    <Link href="/inventory/medis" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white text-sm">
                                        <Boxes className="w-4 h-4 text-emerald-400" />
                                        <span>Inventori Medis & Alkes</span>
                                    </Link>
                                )}
                                {(isAdmin || role === "PENDAFTARAN") && (
                                    <Link href="/inventory/non-medis" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white text-sm">
                                        <Package className="w-4 h-4 text-sky-400" />
                                        <span>Inventori Non-Medis</span>
                                    </Link>
                                )}
                                {(isAdmin || role === "FARMASI") && (
                                    <Link href="/inventory/history" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white text-sm">
                                        <HistoryIcon className="w-4 h-4 text-yellow-500" />
                                        <span>Riwayat Stok</span>
                                    </Link>
                                )}
                                {(isAdmin || role === "PENDAFTARAN") && (
                                    <Link href="/aset-lingkungan" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white text-sm">
                                        <Compass className="w-4 h-4 text-teal-400" />
                                        <span>Aset & Sanitasi</span>
                                    </Link>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {/* 5. Keuangan & Administrasi */}
                {hasKeuangan && (
                    <div className="space-y-1">
                        <button 
                            onClick={() => toggleGroup("keuangan")}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold text-slate-400 uppercase tracking-wider hover:bg-slate-800 hover:text-white transition-colors"
                        >
                            <span>Keuangan & Admin</span>
                            <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${openGroups.keuangan ? "rotate-180" : ""}`} />
                        </button>
                        {openGroups.keuangan && (
                            <div className="pl-2 space-y-1 border-l border-slate-800 ml-3 mt-1">
                                {(isAdmin || role === "KASIR") && (
                                    <>
                                        <Link href="/kasir" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white text-sm">
                                            <Banknote className="w-4 h-4 text-emerald-400" />
                                            <span>Kasir / Tagihan</span>
                                        </Link>
                                        <Link href="/keuangan" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white text-sm">
                                            <Coins className="w-4 h-4 text-emerald-400" />
                                            <span>Keuangan & Akuntansi</span>
                                        </Link>
                                    </>
                                )}
                                <Link href="/kepegawaian" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white text-sm">
                                    <HeartPulse className="w-4 h-4 text-rose-400" />
                                    <span>Kepegawaian & K3</span>
                                </Link>
                                {(isAdmin || role === "DOKTER" || role === "FARMASI" || role === "KASIR") && (
                                    <Link href="/rekam-medis" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white text-sm">
                                        <FolderArchive className="w-4 h-4 text-yellow-500" />
                                        <span>Arsip Rekam Medis</span>
                                    </Link>
                                )}
                                {(isAdmin || role === "PENDAFTARAN") && (
                                    <Link href="/surat" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white text-sm">
                                        <ClipboardList className="w-4 h-4 text-indigo-400" />
                                        <span>Manajemen Surat</span>
                                    </Link>
                                )}
                                {(isAdmin || role === "PENDAFTARAN") && (
                                    <Link href="/perpustakaan" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white text-sm">
                                        <BookOpen className="w-4 h-4 text-sky-400" />
                                        <span>Perpustakaan RS</span>
                                    </Link>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {/* 6. Laporan & Konfigurasi */}
                {hasLaporan && (
                    <div className="space-y-1">
                        <button 
                            onClick={() => toggleGroup("laporan")}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold text-slate-400 uppercase tracking-wider hover:bg-slate-800 hover:text-white transition-colors"
                        >
                            <span>Laporan & Sistem</span>
                            <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${openGroups.laporan ? "rotate-180" : ""}`} />
                        </button>
                        {openGroups.laporan && (
                            <div className="pl-2 space-y-1 border-l border-slate-800 ml-3 mt-1">
                                {(isAdmin || role === "DOKTER" || role === "KASIR") && (
                                    <Link href="/laporan" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white text-sm">
                                        <BarChart3 className="w-4 h-4 text-indigo-400" />
                                        <span>Laporan & Statistik</span>
                                    </Link>
                                )}
                                <Link href="/panduan" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white text-sm">
                                    <FileText className="w-4 h-4 text-emerald-400" />
                                    <span>Panduan Penggunaan</span>
                                </Link>
                                {isAdmin && (
                                    <Link href="/pengaturan" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white text-sm">
                                        <Settings className="w-4 h-4 text-slate-400" />
                                        <span>Pengaturan SIMRS</span>
                                    </Link>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </nav>

            {session?.user && (
                <div className="mt-auto pt-4 border-t border-slate-800 shrink-0">
                    <div className="px-3 mb-4">
                        <p className="text-sm font-medium text-white truncate">{session.user.name}</p>
                        <p className="text-xs text-slate-400 capitalize">{session.user.role.toLowerCase()}</p>
                    </div>
                    <button
                        onClick={() => signOut({ callbackUrl: '/login' })}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-red-500/10 transition-colors text-slate-300 hover:text-red-400 text-sm"
                    >
                        <LogOut className="w-5 h-5 text-red-500" />
                        <span>Logout</span>
                    </button>
                </div>
            )}
        </aside>
    )
}
