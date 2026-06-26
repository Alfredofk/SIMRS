"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { 
    Plus, Search, CheckCircle2, AlertTriangle, Printer,
    LayoutGrid, UserPlus, CreditCard, Receipt, Stethoscope, Info,
    Scissors, FlaskConical, Utensils
} from "lucide-react"
import { useHospitalSettings } from "@/components/providers/HospitalSettingsProvider"

import {
    createKamar,
    createAdmisiRanap,
    createTindakanRanap,
    createDepositRanap,
    getSimulasiBiaya,
    checkoutPasienRanap,
    bayarTagihanRanap
} from "@/actions/ranap"
import { createInpatientPenunjang } from "@/actions/penunjang"
import { createOperasi } from "@/actions/operasi"
import { getDietList, upsertDietPasien } from "@/actions/diet"

// Types
type Kamar = {
    id: string
    nama_kamar: string
    kelas: string
    tarif_per_hari: number
    total_bed: number
    bed_terisi: number
}

type Patient = {
    id: string
    nama: string
    no_rekam_medis: string
    nik: string
}

type Doctor = {
    id: string
    nama: string
}

type Tindakan = {
    id: string
    nama_tindakan: string
    biaya: number
    tanggal: Date | string
    petugas_nama: string
}

type Deposit = {
    id: string
    jumlah: number
    tanggal: Date | string
    petugas_nama: string
}

type Admisi = {
    id: string
    no_admisi: string
    id_pasien: string
    id_kamar: string
    id_dokter_dpjp: string
    tgl_masuk: Date | string
    tgl_keluar: Date | string | null
    status: string // RAWAT, DISCHARGE
    pasien: Patient
    kamar: Kamar
    dokter: Doctor
    tindakans?: Tindakan[]
    deposits?: Deposit[]
}

type Tagihan = {
    id: string
    id_admisi: string
    biaya_kamar: number
    biaya_tindakan: number
    biaya_obat: number
    biaya_penunjang: number
    biaya_operasi: number
    total_deposit: number
    total_tagihan: number
    net_tagihan: number
    status: string // BELUM_DIBAYAR, LUNAS
    tgl_bayar: Date | string | null
    petugas_kasir: string | null
    admisi: Admisi
}

interface RawatInapProps {
    initialKamar: Kamar[]
    initialActive: Admisi[]
    initialHistory: Admisi[]
    initialPending: Tagihan[]
    listPasien: Patient[]
    listDokter: Doctor[]
    listIcd9: { kode: string; deskripsi: string }[]
    listIcd10: { kode: string; deskripsi: string }[]
}

const INPATIENT_LAB_CATALOG = [
    { nama: "Darah Lengkap", tarif: 100000 },
    { nama: "Gula Darah Sewaktu", tarif: 50000 },
    { nama: "Kolesterol Total", tarif: 80000 },
    { nama: "Asam Urat", tarif: 60000 }
]

const INPATIENT_RAD_CATALOG = [
    { nama: "Thorax AP/PA", tarif: 250000 },
    { nama: "USG Abdomen", tarif: 350000 },
    { nama: "Rontgen Ekstremitas", tarif: 200000 },
    { nama: "CT Scan Kepala", tarif: 1200000 }
]

interface SimulasiBiaya {
    hari_rawat: number
    tarif_kamar: number
    biaya_kamar: number
    biaya_tindakan: number
    biaya_obat: number
    biaya_penunjang: number
    biaya_operasi: number
    total_deposit: number
}

interface DietItem {
    id: string
    tgl_diet: string | Date
    pagi?: string | null
    siang?: string | null
    malam?: string | null
    catatan?: string | null
    petugas_nama: string | null
}

export default function RawatInapClient({
    initialKamar,
    initialActive,
    initialPending,
    listPasien,
    listDokter,
    listIcd9,
    listIcd10
}: RawatInapProps) {
    const { hospitalName, hospitalAddress, hospitalPhone } = useHospitalSettings()
    const router = useRouter()
    const { data: session } = useSession()
    const userRole = session?.user?.role || "GUEST"
    const isAdmin = userRole === "ADMIN"

    // Tab search / filters
    const [searchPasien, setSearchPasien] = useState("")
    const [searchBilling, setSearchBilling] = useState("")

    // Dialog controls
    const [isAddKamarOpen, setIsAddKamarOpen] = useState(false)
    const [isCheckInOpen, setIsCheckInOpen] = useState(false)
    const [isTindakanOpen, setIsTindakanOpen] = useState(false)
    const [isDepositOpen, setIsDepositOpen] = useState(false)
    const [isSimulasiOpen, setIsSimulasiOpen] = useState(false)
    const [isCheckoutOpen, setIsCheckoutOpen] = useState(false)
    const [isPayInvoiceOpen, setIsPayInvoiceOpen] = useState(false)
    const [isPrintReceiptOpen, setIsPrintReceiptOpen] = useState(false)
    const [isPenunjangOpen, setIsPenunjangOpen] = useState(false)

    // Penunjang states
    const [penunjangJenis, setPenunjangJenis] = useState<"LABORATORIUM" | "RADIOLOGI">("LABORATORIUM")
    const [selectedTests, setSelectedTests] = useState<string[]>([])
    const [penunjangNotes, setPenunjangNotes] = useState("")
    const [loadingPenunjang, setLoadingPenunjang] = useState(false)

    // Selection states
    const [selectedActive, setSelectedActive] = useState<Admisi | null>(null)
    const [selectedBilling, setSelectedBilling] = useState<Tagihan | null>(null)
    const [simulasiData, setSimulasiData] = useState<SimulasiBiaya | null>(null)

    // Form inputs: Kamar
    const [kamarNama, setKamarNama] = useState("")
    const [kamarKelas, setKamarKelas] = useState("KELAS_3")
    const [kamarTarif, setKamarTarif] = useState(150000)
    const [kamarBed, setKamarBed] = useState(6)

    // Form inputs: Check-In Admisi
    const [admisiPasienId, setAdmisiPasienId] = useState("")
    const [admisiKamarId, setAdmisiKamarId] = useState("")
    const [admisiDpjpId, setAdmisiDpjpId] = useState("")
    const [admisiTgl, setAdmisiTgl] = useState(new Date().toISOString().substring(0, 10))

    // Form inputs: Tindakan
    const [tindakanNama, setTindakanNama] = useState("")
    const [tindakanIcd9, setTindakanIcd9] = useState("NONE")
    const [tindakanBiaya, setTindakanBiaya] = useState(150000)
    const [tindakanPetugas, setTindakanPetugas] = useState(session?.user?.name || "")

    // Form inputs: Deposit
    const [depJumlah, setDepJumlah] = useState(500000)
    const [depPetugas, setDepPetugas] = useState(session?.user?.name || "")

    // Form inputs: Checkout
    const [checkoutObat, setCheckoutObat] = useState(0)
    const [checkoutDiagnosa, setCheckoutDiagnosa] = useState("")
    const [checkoutIcd10, setCheckoutIcd10] = useState("")
    const [checkoutCaraKeluar, setCheckoutCaraKeluar] = useState("SEMBUH")
    const [checkoutVap, setCheckoutVap] = useState(false)
    const [checkoutIad, setCheckoutIad] = useState(false)
    const [checkoutIlo, setCheckoutIlo] = useState(false)
    const [checkoutIsk, setCheckoutIsk] = useState(false)

    // Form inputs: Kasir Payment
    const [payUang, setPayUang] = useState(0)
    const [payPetugas, setPayPetugas] = useState(session?.user?.name || "")

    // Operasi/VK states
    const [isOperasiOpen, setIsOperasiOpen] = useState(false)
    const [operasiJenis, setOperasiJenis] = useState<"OPERASI" | "VK">("OPERASI")
    const [operasiDokterOperatorId, setOperasiDokterOperatorId] = useState("")
    const [operasiDokterAnestesiId, setOperasiDokterAnestesiId] = useState("")
    const [operasiDokterAnakId, setOperasiDokterAnakId] = useState("")
    const [operasiNamaTindakan, setOperasiNamaTindakan] = useState("")
    const [operasiTglRencana, setOperasiTglRencana] = useState(new Date().toISOString().substring(0, 10))
    const [operasiCatatan, setOperasiCatatan] = useState("")
    const [operasiBiaya, setOperasiBiaya] = useState(1500000)
    const [operasiBiayaAnestesi, setOperasiBiayaAnestesi] = useState(500000)
    const [operasiBiayaSewaOk, setOperasiBiayaSewaOk] = useState(1000000)
    const [loadingOperasi, setLoadingOperasi] = useState(false)

    // Diet states
    const [isDietOpen, setIsDietOpen] = useState(false)
    const [dietDate, setDietDate] = useState(new Date().toISOString().substring(0, 10))
    const [dietPagi, setDietPagi] = useState("")
    const [dietSiang, setDietSiang] = useState("")
    const [dietMalam, setDietMalam] = useState("")
    const [dietCatatan, setDietCatatan] = useState("")
    const [dietPetugas, setDietPetugas] = useState("")
    const [dietList, setDietList] = useState<DietItem[]>([])
    const [loadingDiet, setLoadingDiet] = useState(false)

    // Handlers: Kamar
    const handleOpenAddKamar = () => {
        setKamarNama("")
        setKamarKelas("KELAS_3")
        setKamarTarif(150000)
        setKamarBed(6)
        setIsAddKamarOpen(true)
    }

    const onSubmitKamar = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!kamarNama) {
            alert("Nama kamar wajib diisi.")
            return
        }
        const res = await createKamar({
            nama_kamar: kamarNama,
            kelas: kamarKelas,
            tarif_per_hari: Number(kamarTarif),
            total_bed: Number(kamarBed)
        })
        if (res.error) alert(res.error)
        else {
            setIsAddKamarOpen(false)
            router.refresh()
        }
    }

    // Handlers: Check-In Admisi
    const handleOpenCheckIn = () => {
        setAdmisiPasienId("")
        setAdmisiKamarId("")
        setAdmisiDpjpId("")
        setAdmisiTgl(new Date().toISOString().substring(0, 10))
        setIsCheckInOpen(true)
    }

    const onSubmitCheckIn = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!admisiPasienId || !admisiKamarId || !admisiDpjpId) {
            alert("Lengkapi data pasien, kamar, dan dokter DPJP.")
            return
        }
        const res = await createAdmisiRanap({
            id_pasien: admisiPasienId,
            id_kamar: admisiKamarId,
            id_dokter_dpjp: admisiDpjpId,
            tgl_masuk: admisiTgl
        })
        if (res.error) alert(res.error)
        else {
            setIsCheckInOpen(false)
            router.refresh()
        }
    }

    // Handlers: Tindakan
    const handleOpenTindakan = (adm: Admisi) => {
        setSelectedActive(adm)
        setTindakanNama("")
        setTindakanIcd9("NONE")
        setTindakanBiaya(150000)
        setTindakanPetugas(session?.user?.name || "")
        setIsTindakanOpen(true)
    }

    const onSubmitTindakan = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!selectedActive) return
        
        let finalNama = tindakanNama
        if (tindakanIcd9 !== "NONE") {
            const code = listIcd9.find(i => i.kode === tindakanIcd9)
            if (code) finalNama = `${code.kode} - ${code.deskripsi}`
        }

        if (!finalNama || !tindakanPetugas) {
            alert("Nama tindakan dan petugas pelaksana wajib diisi.")
            return
        }

        const res = await createTindakanRanap({
            id_admisi: selectedActive.id,
            kode_icd9: tindakanIcd9 === "NONE" ? null : tindakanIcd9,
            nama_tindakan: finalNama,
            biaya: Number(tindakanBiaya),
            petugas_nama: tindakanPetugas
        })
        if (res.error) alert(res.error)
        else {
            setIsTindakanOpen(false)
            router.refresh()
        }
    }

    // Handlers: Deposit
    const handleOpenDeposit = (adm: Admisi) => {
        setSelectedActive(adm)
        setDepJumlah(500000)
        setDepPetugas(session?.user?.name || "")
        setIsDepositOpen(true)
    }

    const onSubmitDeposit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!selectedActive) return
        if (!depJumlah || !depPetugas) {
            alert("Lengkapi jumlah deposit dan petugas penerima.")
            return
        }

        const res = await createDepositRanap({
            id_admisi: selectedActive.id,
            jumlah: Number(depJumlah),
            petugas_nama: depPetugas
        })
        if (res.error) alert(res.error)
        else {
            setIsDepositOpen(false)
            router.refresh()
        }
    }

    // Handlers: Simulasi Cost
    const handleOpenSimulasi = async (adm: Admisi) => {
        setSelectedActive(adm)
        setSimulasiData(null)
        setIsSimulasiOpen(true)
        const res = await getSimulasiBiaya(adm.id)
        if (res.error) alert(res.error)
        else setSimulasiData(res.data)
    }

    // Handlers: Checkout
    const handleOpenCheckout = (adm: Admisi) => {
        setSelectedActive(adm)
        setCheckoutObat(0)
        setCheckoutDiagnosa("")
        setCheckoutIcd10("")
        setCheckoutCaraKeluar("SEMBUH")
        setCheckoutVap(false)
        setCheckoutIad(false)
        setCheckoutIlo(false)
        setCheckoutIsk(false)
        setIsCheckoutOpen(true)
    }

    const onSubmitCheckout = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!selectedActive) return
        const confirm = window.confirm(`Apakah Anda yakin checkout pasien ${selectedActive.pasien.nama} dan melepaskan bed kamar?`)
        if (!confirm) return

        const res = await checkoutPasienRanap(selectedActive.id, {
            biaya_obat: Number(checkoutObat),
            diagnosa: checkoutDiagnosa || null,
            kode_icd10: checkoutIcd10 || null,
            cara_keluar: checkoutCaraKeluar,
            hai_vap: checkoutVap,
            hai_iad: checkoutIad,
            hai_ilo: checkoutIlo,
            hai_isk: checkoutIsk
        })
        if (res.error) alert(res.error)
        else {
            setIsCheckoutOpen(false)
            router.refresh()
        }
    }

    // Handlers: Penunjang
    const handleOpenPenunjang = (adm: Admisi) => {
        setSelectedActive(adm)
        setPenunjangJenis("LABORATORIUM")
        setSelectedTests([])
        setPenunjangNotes("")
        setIsPenunjangOpen(true)
    }

    const onSubmitPenunjang = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!selectedActive) return
        if (selectedTests.length === 0) {
            alert("Pilih minimal satu pemeriksaan.")
            return
        }

        setLoadingPenunjang(true)
        const res = await createInpatientPenunjang(
            selectedActive.id,
            penunjangJenis,
            selectedTests,
            penunjangNotes || undefined
        )
        setLoadingPenunjang(false)

        if (res.error) {
            alert(res.error)
        } else {
            setIsPenunjangOpen(false)
            router.refresh()
        }
    }

    // Handlers: Operasi/VK
    const handleOpenOperasi = (adm: Admisi) => {
        setSelectedActive(adm)
        setOperasiJenis("OPERASI")
        setOperasiDokterOperatorId("")
        setOperasiDokterAnestesiId("")
        setOperasiDokterAnakId("")
        setOperasiNamaTindakan("")
        setOperasiTglRencana(new Date().toISOString().substring(0, 10))
        setOperasiCatatan("")
        setOperasiBiaya(1500000)
        setOperasiBiayaAnestesi(500000)
        setOperasiBiayaSewaOk(1000000)
        setIsOperasiOpen(true)
    }

    const onSubmitOperasi = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!selectedActive) return
        if (!operasiDokterOperatorId || !operasiNamaTindakan || !operasiTglRencana) {
            alert("Lengkapi Dokter Operator, Nama Tindakan, dan Tanggal Rencana.")
            return
        }
        setLoadingOperasi(true)
        const res = await createOperasi({
            jenis: operasiJenis,
            id_pasien: selectedActive.id_pasien,
            id_dokter_operator: operasiDokterOperatorId,
            id_dokter_anestesi: operasiDokterAnestesiId || null,
            id_dokter_anak: operasiDokterAnakId || null,
            nama_tindakan: operasiNamaTindakan,
            tgl_rencana: operasiTglRencana,
            catatan: operasiCatatan || null,
            biaya_operasi: Number(operasiBiaya),
            biaya_anestesi: operasiJenis === "OPERASI" ? Number(operasiBiayaAnestesi) : 0,
            biaya_sewa_ok: Number(operasiBiayaSewaOk),
            id_admisi: selectedActive.id
        })
        setLoadingOperasi(false)
        if (res.error) {
            alert(res.error)
        } else {
            setIsOperasiOpen(false)
            router.refresh()
            alert("Jadwal tindakan Bedah/VK berhasil disimpan!")
        }
    }

    // Handlers: Diet Pasien
    const handleOpenDiet = async (adm: Admisi) => {
        setSelectedActive(adm)
        setDietDate(new Date().toISOString().substring(0, 10))
        setDietPagi("")
        setDietSiang("")
        setDietMalam("")
        setDietCatatan("")
        setDietPetugas(session?.user?.name || "")
        setIsDietOpen(true)
        setDietList([])
        
        const res = await getDietList(adm.id)
        if (res.data) {
            setDietList(res.data)
        }
    }

    const onSubmitDiet = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!selectedActive) return
        setLoadingDiet(true)
        const res = await upsertDietPasien({
            id_admisi: selectedActive.id,
            tgl_diet: dietDate,
            pagi: dietPagi || null,
            siang: dietSiang || null,
            malam: dietMalam || null,
            catatan: dietCatatan || null,
            petugas_nama: dietPetugas
        })
        setLoadingDiet(false)
        if (res.error) {
            alert(res.error)
        } else {
            // refresh list
            const refreshRes = await getDietList(selectedActive.id)
            if (refreshRes.data) {
                setDietList(refreshRes.data)
            }
            alert("Diet harian berhasil disimpan!")
        }
    }

    // Handlers: Kasir Pelunasan
    const handleOpenPayment = (tag: Tagihan) => {
        setSelectedBilling(tag)
        setPayUang(tag.net_tagihan)
        setPayPetugas(session?.user?.name || "")
        setIsPayInvoiceOpen(true)
    }

    const onSubmitPayment = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!selectedBilling) return
        if (payUang < selectedBilling.net_tagihan) {
            alert("Uang bayar kurang.")
            return
        }

        const res = await bayarTagihanRanap(selectedBilling.id, Number(payUang), payPetugas)
        if (res.error) alert(res.error)
        else {
            setIsPayInvoiceOpen(false)
            // Auto open print kuitansi
            setSelectedBilling({ ...selectedBilling, status: "LUNAS", petugas_kasir: payPetugas, tgl_bayar: new Date() })
            setIsPrintReceiptOpen(true)
            router.refresh()
        }
    }

    // Helpers formatting
    const formatDate = (date: Date | string | null) => {
        if (!date) return "-"
        return new Date(date).toLocaleDateString("id-ID", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        })
    }

    const formatRp = (angka: number) => {
        return new Intl.NumberFormat("id-ID", {
            style: "currency",
            currency: "IDR",
            minimumFractionDigits: 0
        }).format(angka)
    }

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center print:hidden">
                <div>
                    <h2 className="text-3xl font-extrabold tracking-tight text-slate-900">
                        Pelayanan Rawat Inap (Ranap)
                    </h2>
                    <p className="text-slate-500 mt-1">
                        Sistem Informasi Manajemen Bed, Admisi Kamar, Visite Tindakan Medis, Deposit, & Billing Terpadu
                    </p>
                </div>
            </div>

            <Tabs defaultValue="active" className="w-full print:hidden">
                <TabsList className="grid grid-cols-3 w-full bg-slate-100 p-1 rounded-xl h-12 shadow-sm border border-slate-200/50">
                    <TabsTrigger value="active" className="rounded-lg font-semibold py-2">
                        <UserPlus className="w-4 h-4 mr-2" /> Pasien Aktif Rawat
                    </TabsTrigger>
                    <TabsTrigger value="kamar" className="rounded-lg font-semibold py-2">
                        <LayoutGrid className="w-4 h-4 mr-2" /> Bed & Kamar
                    </TabsTrigger>
                    <TabsTrigger value="billing" className="rounded-lg font-semibold py-2">
                        <Receipt className="w-4 h-4 mr-2" /> Kasir / Kuitansi Ranap
                    </TabsTrigger>
                </TabsList>

                {/* TAB 1: ACTIVE PATIENTS */}
                <TabsContent value="active" className="space-y-4 mt-4">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                        <div className="flex-1 relative w-full">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <Input
                                placeholder="Cari nama pasien aktif rawat atau no rekam medis..."
                                className="pl-10 border-slate-200 w-full"
                                value={searchPasien}
                                onChange={(e) => setSearchPasien(e.target.value)}
                            />
                        </div>
                        <Button onClick={handleOpenCheckIn} className="bg-blue-600 hover:bg-blue-700 text-white w-full sm:w-auto">
                            <Plus className="w-4 h-4 mr-2" /> Admisi Pasien Ranap
                        </Button>
                    </div>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg">Pasien Rawat Inap Berjalan</CardTitle>
                            <CardDescription>Pasien yang sedang menempati bed di ruang perawatan saat ini.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Pasien / No. RM</TableHead>
                                        <TableHead>Kamar & Kelas</TableHead>
                                        <TableHead>Dokter DPJP</TableHead>
                                        <TableHead>Tanggal Masuk</TableHead>
                                        <TableHead>Total Deposit</TableHead>
                                        <TableHead className="text-right">Pelayanan / Aksi</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {initialActive.filter(adm => 
                                        adm.pasien.nama.toLowerCase().includes(searchPasien.toLowerCase()) ||
                                        adm.pasien.no_rekam_medis.toLowerCase().includes(searchPasien.toLowerCase())
                                    ).length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={6} className="text-center py-10 text-slate-400 italic">
                                                Tidak ada pasien rawat inap yang sedang dirawat.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        initialActive
                                            .filter(adm => 
                                                adm.pasien.nama.toLowerCase().includes(searchPasien.toLowerCase()) ||
                                                adm.pasien.no_rekam_medis.toLowerCase().includes(searchPasien.toLowerCase())
                                            )
                                            .map((adm) => {
                                                const totalDep = adm.deposits?.reduce((sum, d) => sum + d.jumlah, 0) || 0
                                                return (
                                                    <TableRow key={adm.id} className="hover:bg-slate-50/50">
                                                        <TableCell>
                                                            <div className="font-semibold text-slate-900">{adm.pasien.nama}</div>
                                                            <div className="text-xs text-slate-500 font-mono">RM: {adm.pasien.no_rekam_medis} | NIK: {adm.pasien.nik}</div>
                                                        </TableCell>
                                                        <TableCell>
                                                            <div className="font-semibold text-slate-800">{adm.kamar.nama_kamar}</div>
                                                            <Badge variant="secondary" className="text-[10px] py-0">{adm.kamar.kelas}</Badge>
                                                        </TableCell>
                                                        <TableCell className="font-medium text-slate-700">{adm.dokter.nama}</TableCell>
                                                        <TableCell className="text-sm font-medium">{formatDate(adm.tgl_masuk)}</TableCell>
                                                        <TableCell className="font-mono text-sm text-emerald-600 font-bold">{formatRp(totalDep)}</TableCell>
                                                        <TableCell className="text-right space-x-1.5 whitespace-nowrap">
                                                            <Button variant="outline" size="sm" onClick={() => handleOpenTindakan(adm)} className="inline-flex items-center gap-1.5 border-slate-300 hover:bg-slate-50 text-slate-700 font-medium">
                                                                <Stethoscope className="w-3.5 h-3.5 text-slate-500" />
                                                                <span>Tindakan</span>
                                                            </Button>
                                                            <Button variant="outline" size="sm" onClick={() => handleOpenPenunjang(adm)} className="inline-flex items-center gap-1.5 border-indigo-300 hover:bg-indigo-50 text-indigo-700 font-medium">
                                                                <FlaskConical className="w-3.5 h-3.5 text-indigo-500" />
                                                                <span>Penunjang</span>
                                                            </Button>
                                                            <Button variant="outline" size="sm" onClick={() => handleOpenOperasi(adm)} className="inline-flex items-center gap-1.5 border-purple-300 hover:bg-purple-50 text-purple-700 font-medium">
                                                                <Scissors className="w-3.5 h-3.5 text-purple-500" />
                                                                <span>Operasi/VK</span>
                                                            </Button>
                                                            <Button variant="outline" size="sm" onClick={() => handleOpenDiet(adm)} className="inline-flex items-center gap-1.5 border-amber-300 hover:bg-amber-50 text-amber-700 font-medium">
                                                                <Utensils className="w-3.5 h-3.5 text-amber-500" />
                                                                <span>Diet Harian</span>
                                                            </Button>
                                                            <Button variant="outline" size="sm" onClick={() => handleOpenDeposit(adm)} className="inline-flex items-center gap-1.5 border-emerald-300 hover:bg-emerald-50 text-emerald-700 font-medium">
                                                                <CreditCard className="w-3.5 h-3.5 text-emerald-500" />
                                                                <span>Deposit</span>
                                                            </Button>
                                                            <Button variant="outline" size="sm" onClick={() => handleOpenSimulasi(adm)} className="inline-flex items-center gap-1.5 border-blue-300 hover:bg-blue-50 text-blue-700 font-medium">
                                                                <Receipt className="w-3.5 h-3.5 text-blue-500" />
                                                                <span>Estimasi</span>
                                                            </Button>
                                                            <Button onClick={() => handleOpenCheckout(adm)} className="inline-flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold" size="sm">
                                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                                                <span>Checkout</span>
                                                            </Button>
                                                        </TableCell>
                                                    </TableRow>
                                                )
                                            })
                                    )}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* TAB 2: BED & ROOM MANAGEMENT */}
                <TabsContent value="kamar" className="space-y-6 mt-4">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <Card className="bg-blue-50 border-blue-200">
                            <CardContent className="pt-4 text-center">
                                <div className="text-sm font-semibold text-blue-700">Total Ruang Kamar</div>
                                <div className="text-2xl font-extrabold text-blue-900 mt-1">{initialKamar.length} Kamar</div>
                            </CardContent>
                        </Card>
                        <Card className="bg-emerald-50 border-emerald-200">
                            <CardContent className="pt-4 text-center">
                                <div className="text-sm font-semibold text-emerald-700">Total Kapasitas Bed</div>
                                <div className="text-2xl font-extrabold text-emerald-900 mt-1">
                                    {initialKamar.reduce((sum, k) => sum + k.total_bed, 0)} Bed
                                </div>
                            </CardContent>
                        </Card>
                        <Card className="bg-rose-50 border-rose-200">
                            <CardContent className="pt-4 text-center">
                                <div className="text-sm font-semibold text-rose-700">Bed Terisi</div>
                                <div className="text-2xl font-extrabold text-rose-900 mt-1">
                                    {initialKamar.reduce((sum, k) => sum + k.bed_terisi, 0)} Bed
                                </div>
                            </CardContent>
                        </Card>
                        <Card className="bg-amber-50 border-amber-200">
                            <CardContent className="pt-4 text-center">
                                <div className="text-sm font-semibold text-amber-700">Bed Tersedia</div>
                                <div className="text-2xl font-extrabold text-amber-900 mt-1">
                                    {initialKamar.reduce((sum, k) => sum + k.total_bed - k.bed_terisi, 0)} Bed
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    <div className="flex justify-end print:hidden">
                        {isAdmin && (
                            <Button onClick={handleOpenAddKamar} className="bg-blue-600 hover:bg-blue-700 text-white">
                                <Plus className="w-4 h-4 mr-2" /> Daftarkan Kamar Baru
                            </Button>
                        )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {initialKamar.map((room) => {
                            const ratio = room.total_bed > 0 ? (room.bed_terisi / room.total_bed) * 100 : 0
                            return (
                                <Card key={room.id} className="shadow-sm border border-slate-200 hover:shadow-md transition-shadow">
                                    <CardHeader className="pb-2">
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <CardTitle className="text-base font-bold text-slate-800">{room.nama_kamar}</CardTitle>
                                                <Badge className="mt-1" variant="outline">{room.kelas}</Badge>
                                            </div>
                                            <div className="text-right">
                                                <div className="text-sm font-bold text-slate-900">{formatRp(room.tarif_per_hari)}</div>
                                                <span className="text-[10px] text-slate-500 font-medium">/hari rawat</span>
                                            </div>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        <div className="space-y-1">
                                            <div className="flex justify-between text-xs font-semibold text-slate-600">
                                                <span>Okupansi Bed</span>
                                                <span>{room.bed_terisi} / {room.total_bed} Bed</span>
                                            </div>
                                            <div className="w-full bg-slate-100 rounded-full h-2">
                                                <div 
                                                    className={`h-2 rounded-full ${
                                                        ratio === 100 ? "bg-rose-500" : (ratio > 50 ? "bg-amber-500" : "bg-emerald-500")
                                                    }`} 
                                                    style={{ width: `${ratio}%` }}
                                                />
                                            </div>
                                        </div>
                                        <div className="flex justify-between items-center text-xs pt-1 border-t border-slate-100">
                                            <span className="text-slate-500">Status Kamar</span>
                                            {room.bed_terisi >= room.total_bed ? (
                                                <span className="text-rose-600 font-bold flex items-center gap-1">
                                                    <AlertTriangle className="w-3.5 h-3.5" /> Penuh
                                                </span>
                                            ) : (
                                                <span className="text-emerald-600 font-bold flex items-center gap-1">
                                                    <CheckCircle2 className="w-3.5 h-3.5" /> Tersedia
                                                </span>
                                            )}
                                        </div>
                                    </CardContent>
                                </Card>
                            )
                        })}
                    </div>
                </TabsContent>

                {/* TAB 3: INPATIENT BILLING & CASHIER */}
                <TabsContent value="billing" className="space-y-4 mt-4">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                        <div className="flex-1 relative w-full">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <Input
                                placeholder="Cari kuitansi tagihan berdasarkan nama pasien..."
                                className="pl-10 border-slate-200 w-full"
                                value={searchBilling}
                                onChange={(e) => setSearchBilling(e.target.value)}
                            />
                        </div>
                    </div>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg">Kuitansi Rawat Inap Pending (Belum Lunas)</CardTitle>
                            <CardDescription>Tagihan akhir ranap yang sudah melalui checkout pasien dan siap dilunasi di kasir.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Pasien / No. RM</TableHead>
                                        <TableHead>Kamar & Lama Rawat</TableHead>
                                        <TableHead>Subtotal Tagihan</TableHead>
                                        <TableHead className="text-rose-600">Total Deposit</TableHead>
                                        <TableHead>Bersih (Net)</TableHead>
                                        <TableHead className="text-right">Pelunasan</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {initialPending.filter(tag => 
                                        tag.admisi.pasien.nama.toLowerCase().includes(searchBilling.toLowerCase())
                                    ).length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={6} className="text-center py-10 text-slate-400 italic">
                                                Tidak ada tagihan pending rawat inap.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        initialPending
                                            .filter(tag => 
                                                tag.admisi.pasien.nama.toLowerCase().includes(searchBilling.toLowerCase())
                                            )
                                            .map((tag) => (
                                                <TableRow key={tag.id} className="hover:bg-slate-50/50">
                                                    <TableCell>
                                                        <div className="font-semibold text-slate-900">{tag.admisi.pasien.nama}</div>
                                                        <div className="text-xs text-slate-500 font-mono">RM: {tag.admisi.pasien.no_rekam_medis} | No. Admisi: {tag.admisi.no_admisi}</div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="font-semibold text-slate-800">{tag.admisi.kamar.nama_kamar}</div>
                                                        <div className="text-xs text-slate-500">
                                                            {formatDate(tag.admisi.tgl_masuk)} - {formatDate(tag.admisi.tgl_keluar)}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="font-mono text-xs text-slate-800">
                                                        <div>Kamar: {formatRp(tag.biaya_kamar)}</div>
                                                        <div>Medis: {formatRp(tag.biaya_tindakan)}</div>
                                                        <div>Obat: {formatRp(tag.biaya_obat)}</div>
                                                        {tag.biaya_penunjang > 0 && <div>Penunjang: {formatRp(tag.biaya_penunjang)}</div>}
                                                        {tag.biaya_operasi > 0 && <div>Operasi/VK: {formatRp(tag.biaya_operasi)}</div>}
                                                        <div className="font-semibold border-t pt-0.5">Total: {formatRp(tag.total_tagihan)}</div>
                                                    </TableCell>
                                                    <TableCell className="font-mono text-sm text-rose-600 font-semibold">-{formatRp(tag.total_deposit)}</TableCell>
                                                    <TableCell className="font-mono text-sm font-bold text-slate-900">{formatRp(tag.net_tagihan)}</TableCell>
                                                    <TableCell className="text-right whitespace-nowrap">
                                                        <Button onClick={() => handleOpenPayment(tag)} className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold" size="sm">
                                                            Proses Bayar
                                                        </Button>
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                    )}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>

            {/* DIALOGS SECTION */}
            {/* 1. Tambah Kamar */}
            <Dialog open={isAddKamarOpen} onOpenChange={setIsAddKamarOpen}>
                <DialogContent className="sm:max-w-[400px]">
                    <DialogHeader>
                        <DialogTitle>Daftarkan Kamar Rawat Inap Baru</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={onSubmitKamar} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="kamar-nama">Nama Kamar / Bangsal</Label>
                            <Input id="kamar-nama" value={kamarNama} onChange={(e) => setKamarNama(e.target.value)} placeholder="Flamboyan Room 02" required />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="kamar-kelas">Kelas Kamar</Label>
                                <Select value={kamarKelas} onValueChange={setKamarKelas}>
                                    <SelectTrigger id="kamar-kelas">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="VIP">VIP</SelectItem>
                                        <SelectItem value="KELAS_1">Kelas 1</SelectItem>
                                        <SelectItem value="KELAS_2">Kelas 2</SelectItem>
                                        <SelectItem value="KELAS_3">Kelas 3</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="kamar-bed">Total Bed / Kapasitas</Label>
                                <Input id="kamar-bed" type="number" value={kamarBed} onChange={(e) => setKamarBed(Number(e.target.value))} required />
                            </div>
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="kamar-tarif">Tarif Kamar per Hari (Rp)</Label>
                            <Input id="kamar-tarif" type="number" value={kamarTarif} onChange={(e) => setKamarTarif(Number(e.target.value))} required />
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsAddKamarOpen(false)}>Batal</Button>
                            <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white font-semibold">Simpan Kamar</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* 2. Check-In Admisi Pasien */}
            <Dialog open={isCheckInOpen} onOpenChange={setIsCheckInOpen}>
                <DialogContent className="sm:max-w-[450px]">
                    <DialogHeader>
                        <DialogTitle>Admisi Masuk Rawat Inap</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={onSubmitCheckIn} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="adm-pasien">Pilih Pasien</Label>
                            <Select value={admisiPasienId} onValueChange={setAdmisiPasienId}>
                                <SelectTrigger id="adm-pasien">
                                    <SelectValue placeholder="Pilih pasien untuk dirawat..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {listPasien.map((p) => (
                                        <SelectItem key={p.id} value={p.id}>{p.nama} (RM: {p.no_rekam_medis})</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="adm-kamar">Pilih Kamar / Bed (Hanya yang masih kosong)</Label>
                            <Select value={admisiKamarId} onValueChange={setAdmisiKamarId}>
                                <SelectTrigger id="adm-kamar">
                                    <SelectValue placeholder="Pilih kamar kosong..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {initialKamar.filter(k => k.bed_terisi < k.total_bed).map((k) => (
                                        <SelectItem key={k.id} value={k.id}>{k.nama_kamar} - {k.kelas} (Sisa: {k.total_bed - k.bed_terisi} bed) - {formatRp(k.tarif_per_hari)}/hari</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="adm-dpjp">Dokter DPJP Penanggung Jawab</Label>
                            <Select value={admisiDpjpId} onValueChange={setAdmisiDpjpId}>
                                <SelectTrigger id="adm-dpjp">
                                    <SelectValue placeholder="Pilih dokter penanggung jawab..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {listDokter.map((d) => (
                                        <SelectItem key={d.id} value={d.id}>{d.nama}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="adm-tgl">Tanggal Masuk Rawat</Label>
                            <Input id="adm-tgl" type="date" value={admisiTgl} onChange={(e) => setAdmisiTgl(e.target.value)} required />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsCheckInOpen(false)}>Batal</Button>
                            <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white font-semibold">Proses Masuk</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* 3. Tambah Tindakan Medis */}
            <Dialog open={isTindakanOpen} onOpenChange={setIsTindakanOpen}>
                <DialogContent className="sm:max-w-[450px]">
                    <DialogHeader>
                        <DialogTitle>Catat Tindakan Rawat Inap</DialogTitle>
                    </DialogHeader>
                    {selectedActive && (
                        <form onSubmit={onSubmitTindakan} className="space-y-4">
                            <div className="p-3 bg-slate-50 rounded-lg text-xs space-y-1">
                                <div><strong>Pasien:</strong> {selectedActive.pasien.nama}</div>
                                <div><strong>Kamar:</strong> {selectedActive.kamar.nama_kamar} ({selectedActive.kamar.kelas})</div>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="tind-icd9">Autocomplete ICD-9-CM Prosedur (Opsional)</Label>
                                <Select value={tindakanIcd9} onValueChange={setTindakanIcd9}>
                                    <SelectTrigger id="tind-icd9">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="NONE">Tulis Tindakan Kustom (Teks Bebas)</SelectItem>
                                        {listIcd9.map((i) => (
                                            <SelectItem key={i.kode} value={i.kode}>{i.kode} - {i.deskripsi}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            {tindakanIcd9 === "NONE" && (
                                <div className="space-y-1.5">
                                    <Label htmlFor="tind-nama">Nama Tindakan Medis</Label>
                                    <Input id="tind-nama" value={tindakanNama} onChange={(e) => setTindakanNama(e.target.value)} placeholder="Visite Dokter Spesialis Bedah" required />
                                </div>
                            )}

                            <div className="space-y-1.5">
                                <Label htmlFor="tind-biaya">Biaya / Tarif Tindakan (Rp)</Label>
                                <Input id="tind-biaya" type="number" value={tindakanBiaya} onChange={(e) => setTindakanBiaya(Number(e.target.value))} required />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="tind-pet">Petugas Pelaksana</Label>
                                <Input id="tind-pet" value={tindakanPetugas} onChange={(e) => setTindakanPetugas(e.target.value)} required />
                            </div>

                            <DialogFooter>
                                <Button type="button" variant="outline" onClick={() => setIsTindakanOpen(false)}>Batal</Button>
                                <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white font-semibold">Simpan Tindakan</Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>

            {/* 4. Tambah Deposit */}
            <Dialog open={isDepositOpen} onOpenChange={setIsDepositOpen}>
                <DialogContent className="sm:max-w-[400px]">
                    <DialogHeader>
                        <DialogTitle>Penerimaan Deposit Pasien</DialogTitle>
                    </DialogHeader>
                    {selectedActive && (
                        <form onSubmit={onSubmitDeposit} className="space-y-4">
                            <div className="p-3 bg-slate-50 rounded-lg text-xs space-y-1">
                                <div><strong>Pasien:</strong> {selectedActive.pasien.nama}</div>
                                <div><strong>Kamar:</strong> {selectedActive.kamar.nama_kamar}</div>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="dep-jml">Jumlah Deposit (Rp)</Label>
                                <Input id="dep-jml" type="number" value={depJumlah} onChange={(e) => setDepJumlah(Number(e.target.value))} required />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="dep-pet">Petugas Penerima Kasir</Label>
                                <Input id="dep-pet" value={depPetugas} onChange={(e) => setDepPetugas(e.target.value)} required />
                            </div>

                            <DialogFooter>
                                <Button type="button" variant="outline" onClick={() => setIsDepositOpen(false)}>Batal</Button>
                                <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold">Terima Deposit</Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>

            {/* 5. Estimasi Simulasi Biaya */}
            <Dialog open={isSimulasiOpen} onOpenChange={setIsSimulasiOpen}>
                <DialogContent className="sm:max-w-[450px]">
                    <DialogHeader>
                        <DialogTitle>Simulasi Tagihan Sementara</DialogTitle>
                    </DialogHeader>
                    {selectedActive && (
                        <div className="space-y-4">
                            <div className="p-3 bg-blue-50 border border-blue-200 text-xs rounded-lg space-y-1.5 text-blue-900">
                                <div><strong>Nama Pasien:</strong> {selectedActive.pasien.nama}</div>
                                <div><strong>No. Admisi:</strong> {selectedActive.no_admisi}</div>
                                <div><strong>Kamar:</strong> {selectedActive.kamar.nama_kamar} ({selectedActive.kamar.kelas})</div>
                                <div><strong>DPJP:</strong> {selectedActive.dokter.nama}</div>
                            </div>

                            {simulasiData ? (
                                <div className="space-y-3">
                                    <div className="border rounded-lg divide-y divide-slate-100 text-sm">
                                        <div className="p-3 flex justify-between">
                                            <span>Biaya Kamar ({simulasiData.hari_rawat} hari &times; {formatRp(simulasiData.tarif_kamar)})</span>
                                            <span className="font-mono">{formatRp(simulasiData.biaya_kamar)}</span>
                                        </div>
                                        <div className="p-3 flex justify-between">
                                            <span>Total Tindakan Medis ({selectedActive.tindakans?.length || 0} tindakan)</span>
                                            <span className="font-mono">{formatRp(simulasiData.biaya_tindakan)}</span>
                                        </div>
                                        {simulasiData.biaya_penunjang > 0 && (
                                            <div className="p-3 flex justify-between">
                                                <span>Biaya Penunjang Medis (Lab & Rad)</span>
                                                <span className="font-mono">{formatRp(simulasiData.biaya_penunjang)}</span>
                                            </div>
                                        )}
                                        {simulasiData.biaya_operasi > 0 && (
                                            <div className="p-3 flex justify-between">
                                                <span>Biaya Bedah & VK (Operasi)</span>
                                                <span className="font-mono">{formatRp(simulasiData.biaya_operasi)}</span>
                                            </div>
                                        )}
                                        <div className="p-3 flex justify-between font-bold bg-slate-50 text-slate-900">
                                            <span>Total Estimasi Tagihan:</span>
                                            <span className="font-mono">{formatRp(simulasiData.biaya_kamar + simulasiData.biaya_tindakan + (simulasiData.biaya_penunjang || 0) + (simulasiData.biaya_operasi || 0))}</span>
                                        </div>
                                        <div className="p-3 flex justify-between text-rose-600 font-semibold bg-rose-50/50">
                                            <span>Total Uang Muka / Deposit:</span>
                                            <span className="font-mono">-{formatRp(simulasiData.total_deposit)}</span>
                                        </div>
                                        <div className="p-3 flex justify-between font-extrabold text-base bg-blue-50 text-blue-900">
                                            <span>Perkiraan Sisa Bayar (Net):</span>
                                            <span className="font-mono">
                                                {formatRp(Math.max(0, (simulasiData.biaya_kamar + simulasiData.biaya_tindakan + (simulasiData.biaya_penunjang || 0) + (simulasiData.biaya_operasi || 0)) - simulasiData.total_deposit))}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="text-[10px] text-slate-400 italic flex items-start gap-1">
                                        <Info className="w-3.5 h-3.5 inline text-slate-400" />
                                        <span>Perkiraan biaya bersifat simulasi sementara. Biaya final akan dihitung saat pasien checkout dari ruangan.</span>
                                    </div>
                                </div>
                            ) : (
                                <div className="text-center py-10 text-slate-400 italic">Menghitung tagihan sementara...</div>
                            )}

                            <DialogFooter>
                                <Button onClick={() => setIsSimulasiOpen(false)}>Tutup</Button>
                            </DialogFooter>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* 6. Checkout Inpatient */}
            <Dialog open={isCheckoutOpen} onOpenChange={setIsCheckoutOpen}>
                <DialogContent className="sm:max-w-[450px]">
                    <DialogHeader>
                        <DialogTitle>Discharge / Checkout Pasien</DialogTitle>
                    </DialogHeader>
                    {selectedActive && (
                        <form onSubmit={onSubmitCheckout} className="space-y-4">
                            <div className="p-3 bg-slate-50 rounded-lg text-xs space-y-1">
                                <div><strong>Pasien:</strong> {selectedActive.pasien.nama}</div>
                                <div><strong>Kamar:</strong> {selectedActive.kamar.nama_kamar}</div>
                                <div><strong>Masuk:</strong> {formatDate(selectedActive.tgl_masuk)}</div>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="chk-obat">Biaya Tambahan Obat Resep / Resep Pulang (Rp)</Label>
                                <Input id="chk-obat" type="number" value={checkoutObat} onChange={(e) => setCheckoutObat(Number(e.target.value))} required />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="chk-cara-keluar">Cara Keluar / Kondisi Pasien</Label>
                                <select
                                    id="chk-cara-keluar"
                                    className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                                    value={checkoutCaraKeluar}
                                    onChange={(e) => setCheckoutCaraKeluar(e.target.value)}
                                    required
                                >
                                    <option value="SEMBUH">SEMBUH (PULANG HIDUP)</option>
                                    <option value="DIRUJUK">DIRUJUK KE RS LAIN</option>
                                    <option value="APS">PULANG PAKSA / APS</option>
                                    <option value="MENINGGAL">MENINGGAL DUNIA</option>
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="chk-icd10">Kode ICD-10 (Diagnosa Utama)</Label>
                                <select
                                    id="chk-icd10"
                                    className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                                    value={checkoutIcd10}
                                    onChange={(e) => {
                                        setCheckoutIcd10(e.target.value)
                                        const chosen = listIcd10.find(i => i.kode === e.target.value)
                                        if (chosen) {
                                            setCheckoutDiagnosa(chosen.deskripsi)
                                        }
                                    }}
                                >
                                    <option value="">Pilih kode ICD-10...</option>
                                    {listIcd10.map((i) => (
                                        <option key={i.kode} value={i.kode}>
                                            {i.kode} - {i.deskripsi}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="chk-diagnosa">Keterangan Diagnosa</Label>
                                <Input
                                    id="chk-diagnosa"
                                    type="text"
                                    placeholder="Keterangan penyakit detail..."
                                    value={checkoutDiagnosa}
                                    onChange={(e) => setCheckoutDiagnosa(e.target.value)}
                                />
                            </div>

                            <div className="space-y-1.5 border-t pt-2 mt-2">
                                <Label className="text-xs font-bold text-slate-500 uppercase">Infeksi Nosokomial (HAIs)</Label>
                                <div className="grid grid-cols-2 gap-2 text-xs">
                                    <label className="flex items-center gap-1.5 cursor-pointer font-medium text-slate-700">
                                        <input type="checkbox" checked={checkoutVap} onChange={(e) => setCheckoutVap(e.target.checked)} />
                                        <span>VAP (Pneumonia)</span>
                                    </label>
                                    <label className="flex items-center gap-1.5 cursor-pointer font-medium text-slate-700">
                                        <input type="checkbox" checked={checkoutIad} onChange={(e) => setCheckoutIad(e.target.checked)} />
                                        <span>IAD (Alat Infus)</span>
                                    </label>
                                    <label className="flex items-center gap-1.5 cursor-pointer font-medium text-slate-700">
                                        <input type="checkbox" checked={checkoutIlo} onChange={(e) => setCheckoutIlo(e.target.checked)} />
                                        <span>ILO (Luka Operasi)</span>
                                    </label>
                                    <label className="flex items-center gap-1.5 cursor-pointer font-medium text-slate-700">
                                        <input type="checkbox" checked={checkoutIsk} onChange={(e) => setCheckoutIsk(e.target.checked)} />
                                        <span>ISK (Urin/Kateter)</span>
                                    </label>
                                </div>
                            </div>

                            <DialogFooter>
                                <Button type="button" variant="outline" onClick={() => setIsCheckoutOpen(false)}>Batal</Button>
                                <Button type="submit" className="bg-rose-600 hover:bg-rose-700 text-white font-semibold">Proses Checkout</Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>

            {/* 7. Kasir Pelunasan Invoice */}
            <Dialog open={isPayInvoiceOpen} onOpenChange={setIsPayInvoiceOpen}>
                <DialogContent className="sm:max-w-[450px]">
                    <DialogHeader>
                        <DialogTitle>Pelunasan Pembayaran Inpatient</DialogTitle>
                    </DialogHeader>
                    {selectedBilling && (
                        <form onSubmit={onSubmitPayment} className="space-y-4">
                            <div className="p-3 bg-slate-50 border rounded-lg text-xs space-y-1.5 text-slate-800">
                                <div><strong>Pasien:</strong> {selectedBilling.admisi.pasien.nama}</div>
                                <div><strong>Kamar:</strong> {selectedBilling.admisi.kamar.nama_kamar}</div>
                                <div><strong>No. Admisi:</strong> {selectedBilling.admisi.no_admisi}</div>
                            </div>

                            <div className="border rounded-lg divide-y divide-slate-100 text-sm">
                                <div className="p-2.5 flex justify-between">
                                    <span>Biaya Kamar:</span>
                                    <span className="font-mono">{formatRp(selectedBilling.biaya_kamar)}</span>
                                </div>
                                <div className="p-2.5 flex justify-between">
                                    <span>Biaya Tindakan:</span>
                                    <span className="font-mono">{formatRp(selectedBilling.biaya_tindakan)}</span>
                                </div>
                                <div className="p-2.5 flex justify-between">
                                    <span>Biaya Obat / Resep Pulang:</span>
                                    <span className="font-mono">{formatRp(selectedBilling.biaya_obat)}</span>
                                </div>
                                {selectedBilling.biaya_penunjang > 0 && (
                                    <div className="p-2.5 flex justify-between">
                                        <span>Biaya Penunjang Medis (Lab/Rad):</span>
                                        <span className="font-mono">{formatRp(selectedBilling.biaya_penunjang)}</span>
                                    </div>
                                )}
                                {selectedBilling.biaya_operasi > 0 && (
                                    <div className="p-2.5 flex justify-between">
                                        <span>Biaya Bedah & VK (Operasi):</span>
                                        <span className="font-mono">{formatRp(selectedBilling.biaya_operasi)}</span>
                                    </div>
                                )}
                                <div className="p-2.5 flex justify-between font-semibold bg-slate-50">
                                    <span>Total Tagihan Bulat:</span>
                                    <span className="font-mono">{formatRp(selectedBilling.total_tagihan)}</span>
                                </div>
                                <div className="p-2.5 flex justify-between text-rose-600 font-semibold bg-rose-50/50">
                                    <span>Total Uang Muka (Deposit):</span>
                                    <span className="font-mono">-{formatRp(selectedBilling.total_deposit)}</span>
                                </div>
                                <div className="p-2.5 flex justify-between font-extrabold text-base bg-emerald-50 text-emerald-900">
                                    <span>Tagihan Bersih (Net):</span>
                                    <span className="font-mono">{formatRp(selectedBilling.net_tagihan)}</span>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <Label htmlFor="pay-uang">Uang Diterima (Rp)</Label>
                                    <Input id="pay-uang" type="number" value={payUang} onChange={(e) => setPayUang(Number(e.target.value))} required />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="pay-pet">Petugas Kasir</Label>
                                    <Input id="pay-pet" value={payPetugas} onChange={(e) => setPayPetugas(e.target.value)} required />
                                </div>
                            </div>

                            <div className="p-3 bg-blue-50/50 text-blue-900 font-bold rounded-lg text-sm flex justify-between">
                                <span>Kembalian Tunai:</span>
                                <span className="font-mono">
                                    {formatRp(Math.max(0, payUang - selectedBilling.net_tagihan))}
                                </span>
                            </div>

                            <DialogFooter>
                                <Button type="button" variant="outline" onClick={() => setIsPayInvoiceOpen(false)}>Batal</Button>
                                <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold">Lunasi & Cetak</Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>

            {/* 8. Kuitansi Thermal Print Pop-Up */}
            <Dialog open={isPrintReceiptOpen} onOpenChange={setIsPrintReceiptOpen}>
                <DialogContent className="sm:max-w-[400px]">
                    <DialogHeader className="print:hidden">
                        <DialogTitle>Kuitansi Pelunasan Rawat Inap</DialogTitle>
                    </DialogHeader>
                    {selectedBilling && (
                        <div className="space-y-6">
                            {/* printed-slip container */}
                            <div id="printed-slip" className="p-6 border border-slate-200 rounded-lg text-slate-800 text-xs font-mono bg-white shadow-sm space-y-4">
                                <div className="text-center space-y-1 pb-4 border-b border-dashed border-slate-300">
                                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">{hospitalName}</h3>
                                    <p className="text-[10px] text-slate-500">{hospitalAddress}</p>
                                    <p className="text-[10px] text-slate-500">Telp: {hospitalPhone}</p>
                                </div>

                                <div className="space-y-1.5 pb-2 border-b border-dashed border-slate-300">
                                    <div><strong>No. Admisi:</strong> {selectedBilling.admisi.no_admisi}</div>
                                    <div><strong>No. RM / Nama:</strong> {selectedBilling.admisi.pasien.no_rekam_medis} - {selectedBilling.admisi.pasien.nama}</div>
                                    <div><strong>Kamar / Kelas:</strong> {selectedBilling.admisi.kamar.nama_kamar} / {selectedBilling.admisi.kamar.kelas}</div>
                                    <div><strong>DPJP:</strong> {selectedBilling.admisi.dokter.nama}</div>
                                    <div><strong>Periode Rawat:</strong> {formatDate(selectedBilling.admisi.tgl_masuk)} - {formatDate(selectedBilling.admisi.tgl_keluar)}</div>
                                </div>

                                <div className="space-y-2 border-b border-dashed border-slate-300 pb-2">
                                    <div className="flex justify-between">
                                        <span>Biaya Sewa Kamar:</span>
                                        <span>{formatRp(selectedBilling.biaya_kamar)}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span>Visite & Tindakan Medis:</span>
                                        <span>{formatRp(selectedBilling.biaya_tindakan)}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span>Farmasi / Obat Pulang:</span>
                                        <span>{formatRp(selectedBilling.biaya_obat)}</span>
                                    </div>
                                    {selectedBilling.biaya_penunjang > 0 && (
                                        <div className="flex justify-between">
                                            <span>Penunjang Medis (Lab/Rad):</span>
                                            <span>{formatRp(selectedBilling.biaya_penunjang)}</span>
                                        </div>
                                    )}
                                    {selectedBilling.biaya_operasi > 0 && (
                                        <div className="flex justify-between">
                                            <span>Tindakan Bedah & VK:</span>
                                            <span>{formatRp(selectedBilling.biaya_operasi)}</span>
                                        </div>
                                    )}
                                    <div className="flex justify-between font-bold border-t pt-1 border-dashed">
                                        <span>TOTAL TAGIHAN:</span>
                                        <span>{formatRp(selectedBilling.total_tagihan)}</span>
                                    </div>
                                    <div className="flex justify-between text-slate-600 italic">
                                        <span>Total Uang Muka (Deposit):</span>
                                        <span>-{formatRp(selectedBilling.total_deposit)}</span>
                                    </div>
                                </div>

                                <div className="space-y-1.5 text-slate-900 pb-2 border-b border-dashed border-slate-300">
                                    <div className="flex justify-between font-bold text-sm">
                                        <span>TAGIHAN NETTO:</span>
                                        <span>{formatRp(selectedBilling.net_tagihan)}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span>UANG BAYAR:</span>
                                        <span>{formatRp(payUang)}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span>KEMBALIAN:</span>
                                        <span>{formatRp(Math.max(0, payUang - selectedBilling.net_tagihan))}</span>
                                    </div>
                                </div>

                                <div className="space-y-1 text-center pt-2">
                                    <div className="text-[10px] text-slate-500 font-bold uppercase">LUNAS PADA: {formatDate(selectedBilling.tgl_bayar)}</div>
                                    <div className="text-[10px] text-slate-400">KASIR: {selectedBilling.petugas_kasir || payPetugas}</div>
                                    <div className="text-[9px] text-slate-400 italic mt-3 pt-2 border-t border-slate-100">{"Semoga lekas sembuh dan sehat selalu"}</div>
                                </div>
                            </div>

                            <DialogFooter className="print:hidden">
                                <Button variant="outline" onClick={() => setIsPrintReceiptOpen(false)}>Tutup</Button>
                                <Button onClick={() => window.print()} className="bg-slate-950 hover:bg-slate-900 text-white">
                                    <Printer className="w-4 h-4 mr-2" /> Cetak Slip Thermal
                                </Button>
                            </DialogFooter>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* 9. Order Penunjang Medis Dialog */}
            <Dialog open={isPenunjangOpen} onOpenChange={setIsPenunjangOpen}>
                <DialogContent className="sm:max-w-[450px]">
                    <DialogHeader>
                        <DialogTitle>Order Pemeriksaan Penunjang Medis</DialogTitle>
                    </DialogHeader>
                    {selectedActive && (
                        <form onSubmit={onSubmitPenunjang} className="space-y-4">
                            <div className="p-3 bg-slate-50 rounded-lg text-xs space-y-1">
                                <div><strong>Pasien:</strong> {selectedActive.pasien.nama}</div>
                                <div><strong>Kamar:</strong> {selectedActive.kamar.nama_kamar} ({selectedActive.kamar.kelas})</div>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="penunjang-jenis">Jenis Penunjang</Label>
                                <Select 
                                    value={penunjangJenis} 
                                    onValueChange={(val: "LABORATORIUM" | "RADIOLOGI") => {
                                        setPenunjangJenis(val)
                                        setSelectedTests([])
                                    }}
                                >
                                    <SelectTrigger id="penunjang-jenis">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="LABORATORIUM">Laboratorium Patologi Klinik</SelectItem>
                                        <SelectItem value="RADIOLOGI">Radiologi & Imaging</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-2 border border-slate-100 p-3 rounded-lg bg-slate-50/50">
                                <Label className="text-xs font-semibold text-slate-700 block mb-1">Daftar Pemeriksaan</Label>
                                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                                    {(penunjangJenis === "LABORATORIUM" ? INPATIENT_LAB_CATALOG : INPATIENT_RAD_CATALOG).map((test) => (
                                        <label key={test.nama} className="flex items-center gap-2.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer py-0.5">
                                            <input
                                                type="checkbox"
                                                checked={selectedTests.includes(test.nama)}
                                                onChange={(e) => {
                                                    if (e.target.checked) {
                                                        setSelectedTests([...selectedTests, test.nama])
                                                    } else {
                                                        setSelectedTests(selectedTests.filter(t => t !== test.nama))
                                                    }
                                                }}
                                                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 animate-none"
                                            />
                                            <span className="flex-1 font-medium">{test.nama}</span>
                                            <span className="text-slate-400 font-mono">Rp {test.tarif.toLocaleString("id-ID")}</span>
                                        </label>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="pen-notes">Catatan Klinis / Indikasi</Label>
                                <Input id="pen-notes" value={penunjangNotes} onChange={(e) => setPenunjangNotes(e.target.value)} placeholder="Indikasi klinis pemeriksaan..." />
                            </div>

                            <div className="p-3 bg-indigo-50 text-indigo-900 font-bold rounded-lg text-sm flex justify-between">
                                <span>Estimasi Biaya:</span>
                                <span className="font-mono">
                                    {formatRp(
                                        selectedTests.reduce((sum, name) => {
                                            const cat = penunjangJenis === "LABORATORIUM" ? INPATIENT_LAB_CATALOG : INPATIENT_RAD_CATALOG
                                            return sum + (cat.find(t => t.nama === name)?.tarif || 0)
                                        }, 0)
                                    )}
                                </span>
                            </div>

                            <DialogFooter>
                                <Button type="button" variant="outline" onClick={() => setIsPenunjangOpen(false)} disabled={loadingPenunjang}>
                                    Batal
                                </Button>
                                <Button type="submit" className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold" disabled={loadingPenunjang}>
                                    {loadingPenunjang ? "Memproses..." : "Kirim Order Penunjang"}
                                </Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>

            {/* 10. Dialog Order Operasi / VK */}
            <Dialog open={isOperasiOpen} onOpenChange={setIsOperasiOpen}>
                <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Jadwalkan Tindakan Bedah / VK (Persalinan)</DialogTitle>
                    </DialogHeader>
                    {selectedActive && (
                        <form onSubmit={onSubmitOperasi} className="space-y-4">
                            <div className="p-3 bg-slate-50 rounded-lg text-xs space-y-1">
                                <div><strong>Pasien:</strong> {selectedActive.pasien.nama} (RM: {selectedActive.pasien.no_rekam_medis})</div>
                                <div><strong>Kamar:</strong> {selectedActive.kamar.nama_kamar}</div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <Label htmlFor="op-jenis">Jenis Tindakan</Label>
                                    <Select value={operasiJenis} onValueChange={(val: "OPERASI" | "VK") => setOperasiJenis(val)}>
                                        <SelectTrigger id="op-jenis">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="OPERASI">BEDAH (OPERASI)</SelectItem>
                                            <SelectItem value="VK">PERSALINAN (VK)</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="op-tgl">Tanggal Rencana</Label>
                                    <Input id="op-tgl" type="date" value={operasiTglRencana} onChange={(e) => setOperasiTglRencana(e.target.value)} required />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="op-operator">Dokter Operator (Utama)</Label>
                                <Select value={operasiDokterOperatorId} onValueChange={setOperasiDokterOperatorId}>
                                    <SelectTrigger id="op-operator">
                                        <SelectValue placeholder="Pilih dokter operator..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {listDokter.map((d) => (
                                            <SelectItem key={d.id} value={d.id}>{d.nama}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            {operasiJenis === "OPERASI" && (
                                <div className="space-y-1.5">
                                    <Label htmlFor="op-anestesi">Dokter Anestesi (Opsional)</Label>
                                    <Select value={operasiDokterAnestesiId} onValueChange={setOperasiDokterAnestesiId}>
                                        <SelectTrigger id="op-anestesi">
                                            <SelectValue placeholder="Pilih dokter anestesi..." />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="">Tanpa Dokter Anestesi</SelectItem>
                                            {listDokter.map((d) => (
                                                <SelectItem key={d.id} value={d.id}>{d.nama}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}

                            {operasiJenis === "VK" && (
                                <div className="space-y-1.5">
                                    <Label htmlFor="op-anak">Dokter Anak (Opsional)</Label>
                                    <Select value={operasiDokterAnakId} onValueChange={setOperasiDokterAnakId}>
                                        <SelectTrigger id="op-anak">
                                            <SelectValue placeholder="Pilih dokter spesialis anak..." />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="">Tanpa Dokter Anak</SelectItem>
                                            {listDokter.map((d) => (
                                                <SelectItem key={d.id} value={d.id}>{d.nama}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}

                            <div className="space-y-1.5">
                                <Label htmlFor="op-tindakan">Nama Prosedur / Tindakan</Label>
                                <Input id="op-tindakan" value={operasiNamaTindakan} onChange={(e) => setOperasiNamaTindakan(e.target.value)} placeholder="Sectio Caesarea / Appendectomy" required />
                            </div>

                            <div className="grid grid-cols-3 gap-2">
                                <div className="space-y-1.5">
                                    <Label htmlFor="op-biaya">Tarif Operator</Label>
                                    <Input id="op-biaya" type="number" value={operasiBiaya} onChange={(e) => setOperasiBiaya(Number(e.target.value))} required />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="op-anestesi-biaya">Tarif Anestesi</Label>
                                    <Input id="op-anestesi-biaya" type="number" value={operasiJenis === "OPERASI" ? operasiBiayaAnestesi : 0} onChange={(e) => setOperasiBiayaAnestesi(Number(e.target.value))} disabled={operasiJenis !== "OPERASI"} required />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="op-ok-biaya">Sewa Kamar OK</Label>
                                    <Input id="op-ok-biaya" type="number" value={operasiBiayaSewaOk} onChange={(e) => setOperasiBiayaSewaOk(Number(e.target.value))} required />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="op-catatan">Catatan Tambahan</Label>
                                <Textarea id="op-catatan" value={operasiCatatan} onChange={(e) => setOperasiCatatan(e.target.value)} placeholder="Catatan resep, persiapan darah, dll." />
                            </div>

                            <div className="p-3 bg-purple-50 text-purple-900 font-bold rounded-lg text-sm flex justify-between">
                                <span>Estimasi Total Biaya Operasi:</span>
                                <span className="font-mono">
                                    {formatRp(Number(operasiBiaya) + (operasiJenis === "OPERASI" ? Number(operasiBiayaAnestesi) : 0) + Number(operasiBiayaSewaOk))}
                                </span>
                            </div>

                            <DialogFooter>
                                <Button type="button" variant="outline" onClick={() => setIsOperasiOpen(false)} disabled={loadingOperasi}>
                                    Batal
                                </Button>
                                <Button type="submit" className="bg-purple-600 hover:bg-purple-700 text-white font-semibold" disabled={loadingOperasi}>
                                    {loadingOperasi ? "Menyimpan..." : "Jadwalkan Operasi/VK"}
                                </Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>

            {/* 11. Dialog Diet Harian Pasien */}
            <Dialog open={isDietOpen} onOpenChange={setIsDietOpen}>
                <DialogContent className="sm:max-w-[550px] max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Pengaturan & Catatan Diet Harian Pasien</DialogTitle>
                    </DialogHeader>
                    {selectedActive && (
                        <div className="space-y-6">
                            <div className="p-3 bg-slate-50 rounded-lg text-xs space-y-1">
                                <div><strong>Pasien:</strong> {selectedActive.pasien.nama} (RM: {selectedActive.pasien.no_rekam_medis})</div>
                                <div><strong>Kamar:</strong> {selectedActive.kamar.nama_kamar}</div>
                            </div>

                            <form onSubmit={onSubmitDiet} className="space-y-4 border-b pb-6">
                                <h4 className="text-sm font-semibold text-slate-800">Atur / Perbarui Menu Diet Harian</h4>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="diet-tgl">Tanggal Diet</Label>
                                        <Input id="diet-tgl" type="date" value={dietDate} onChange={(e) => setDietDate(e.target.value)} required />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="diet-pet">Petugas Gizi / Pelaksana</Label>
                                        <Input id="diet-pet" value={dietPetugas} onChange={(e) => setDietPetugas(e.target.value)} required />
                                    </div>
                                </div>

                                <div className="grid grid-cols-3 gap-2">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="diet-pagi">Menu Pagi</Label>
                                        <Input id="diet-pagi" value={dietPagi} onChange={(e) => setDietPagi(e.target.value)} placeholder="Bubur Kasar, Telur Rebus" />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="diet-siang">Menu Siang</Label>
                                        <Input id="diet-siang" value={dietSiang} onChange={(e) => setDietSiang(e.target.value)} placeholder="Nasi Tim, Sayur Sop" />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="diet-malam">Menu Malam</Label>
                                        <Input id="diet-malam" value={dietMalam} onChange={(e) => setDietMalam(e.target.value)} placeholder="Nasi, Ayam Suwir" />
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="diet-catatan">Instruksi Khusus / Alergi</Label>
                                    <Input id="diet-catatan" value={dietCatatan} onChange={(e) => setDietCatatan(e.target.value)} placeholder="Rendah garam, hindari protein telur" />
                                </div>

                                <div className="flex justify-end pt-2">
                                    <Button type="submit" className="bg-amber-600 hover:bg-amber-700 text-white font-semibold" disabled={loadingDiet}>
                                        {loadingDiet ? "Menyimpan..." : "Simpan Menu Diet"}
                                    </Button>
                                </div>
                            </form>

                            <div className="space-y-3">
                                <h4 className="text-sm font-semibold text-slate-800">Riwayat Diet Harian Selama Ranap</h4>
                                {dietList.length === 0 ? (
                                    <div className="text-center py-6 text-xs text-slate-400 italic bg-slate-50 rounded-lg">
                                        Belum ada catatan diet untuk pasien ini.
                                    </div>
                                ) : (
                                    <div className="border rounded-lg overflow-hidden text-xs">
                                        <Table>
                                            <TableHeader className="bg-slate-50">
                                                <TableRow>
                                                    <TableHead className="py-2">Tanggal</TableHead>
                                                    <TableHead className="py-2">Pagi</TableHead>
                                                    <TableHead className="py-2">Siang</TableHead>
                                                    <TableHead className="py-2">Malam</TableHead>
                                                    <TableHead className="py-2">Catatan/Petugas</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {dietList.map((dt) => (
                                                    <TableRow key={dt.id} className="hover:bg-slate-50/50">
                                                        <TableCell className="font-semibold py-2">{formatDate(dt.tgl_diet)}</TableCell>
                                                        <TableCell className="py-2">{dt.pagi || "-"}</TableCell>
                                                        <TableCell className="py-2">{dt.siang || "-"}</TableCell>
                                                        <TableCell className="py-2">{dt.malam || "-"}</TableCell>
                                                        <TableCell className="py-2 text-slate-500">
                                                            <div>{dt.catatan || "-"}</div>
                                                            <div className="text-[10px] italic text-slate-400">Petugas: {dt.petugas_nama}</div>
                                                        </TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </div>
                                )}
                            </div>

                            <DialogFooter>
                                <Button onClick={() => setIsDietOpen(false)}>Tutup</Button>
                            </DialogFooter>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* PRINT-ONLY CSS */}
            <style jsx global>{`
                @media print {
                    body * {
                        visibility: hidden;
                    }
                    #printed-slip, #printed-slip * {
                        visibility: visible;
                    }
                    #printed-slip {
                        position: absolute;
                        left: 0;
                        top: 0;
                        width: 100%;
                        border: none !important;
                        padding: 0 !important;
                        box-shadow: none !important;
                    }
                    .print\\:hidden {
                        display: none !important;
                    }
                }
            `}</style>
        </div>
    )
}
