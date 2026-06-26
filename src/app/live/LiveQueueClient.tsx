"use client"

import { useEffect, useState } from "react"
import { getAntreans } from "@/actions/antrean"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Clock, Users, RefreshCw, Volume2, VolumeX, AlertCircle, Play } from "lucide-react"

interface LiveQueueClientProps {
    initialAntreans: any[]
    polis: any[]
}

export default function LiveQueueClient({ initialAntreans, polis }: LiveQueueClientProps) {
    const [antreans, setAntreans] = useState(initialAntreans)
    const [loading, setLoading] = useState(false)
    const [lastUpdated, setLastUpdated] = useState(new Date())
    
    // Audio announcer states
    const [audioEnabled, setAudioEnabled] = useState(false)
    const [announcedTickets, setAnnouncedTickets] = useState<Record<string, string>>({})
    
    // Voice selection states
    const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
    const [selectedVoiceIndo, setSelectedVoiceIndo] = useState<string>("")
    const [selectedVoiceEng, setSelectedVoiceEng] = useState<string>("")

    const refreshData = async () => {
        setLoading(true)
        const res = await getAntreans()
        if (res.data) {
            setAntreans(res.data)
            setLastUpdated(new Date())
        }
        setLoading(false)
    }

    // Load available browser voices
    useEffect(() => {
        const updateVoices = () => {
            if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                const availableVoices = window.speechSynthesis.getVoices()
                setVoices(availableVoices)
                
                // Set default Indo voice
                const defaultIndo = availableVoices.find(v => v.lang.startsWith('id'))?.name || ""
                setSelectedVoiceIndo(defaultIndo)

                // Set default Eng voice
                const defaultEng = availableVoices.find(v => v.lang.startsWith('en'))?.name || ""
                setSelectedVoiceEng(defaultEng)
            }
        }
        
        updateVoices()
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.onvoiceschanged = updateVoices
        }
    }, [])

    // Synthesize dual-tone hospital chime using Web Audio API
    const playChime = () => {
        if (typeof window === 'undefined') return
        try {
            const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext
            if (!AudioContextClass) return
            const audioCtx = new AudioContextClass()
            
            const playTone = (freq: number, start: number, duration: number) => {
                const osc = audioCtx.createOscillator()
                const gainNode = audioCtx.createGain()
                
                osc.connect(gainNode)
                gainNode.connect(audioCtx.destination)
                
                osc.type = 'sine'
                osc.frequency.setValueAtTime(freq, start)
                
                gainNode.gain.setValueAtTime(0, start)
                gainNode.gain.linearRampToValueAtTime(0.3, start + 0.05)
                gainNode.gain.exponentialRampToValueAtTime(0.001, start + duration)
                
                osc.start(start)
                osc.stop(start + duration)
            }
            
            const now = audioCtx.currentTime
            playTone(392, now, 0.4)
            playTone(329.63, now + 0.35, 0.6)
        } catch (e) {
            console.error("Web Audio API not supported", e)
        }
    }

    // Dynamic clinic translation helper
    const translatePoli = (namaPoli: string) => {
        const p = namaPoli.toLowerCase()
        if (p.includes('umum')) return 'General Clinic'
        if (p.includes('gigi')) return 'Dental Clinic'
        if (p.includes('anak')) return 'Pediatric Clinic'
        if (p.includes('dalam')) return 'Internal Medicine Clinic'
        if (p.includes('mata')) return 'Ophthalmology Clinic'
        return namaPoli
    }

    // Speak announcement once in Indonesian and English via Web Speech API
    const announceQueueSingle = (noAntrean: number, namaPoli: string) => {
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
        
        playChime()
        
        setTimeout(() => {
            const poliEng = translatePoli(namaPoli)
            
            // Indonesian Utterance
            const textIndo = `Antrean nomor ${noAntrean}, silakan menuju ${namaPoli}`
            const utteranceIndo = new SpeechSynthesisUtterance(textIndo)
            utteranceIndo.lang = 'id-ID'
            utteranceIndo.rate = 0.95
            if (selectedVoiceIndo) {
                const voice = voices.find(v => v.name === selectedVoiceIndo)
                if (voice) utteranceIndo.voice = voice
            }
            window.speechSynthesis.speak(utteranceIndo)
            
            // English Utterance
            const textEng = `Queue number ${noAntrean}, please proceed to ${poliEng}`
            const utteranceEng = new SpeechSynthesisUtterance(textEng)
            utteranceEng.lang = 'en-US'
            utteranceEng.rate = 0.95
            if (selectedVoiceEng) {
                const voice = voices.find(v => v.name === selectedVoiceEng)
                if (voice) utteranceEng.voice = voice
            }
            window.speechSynthesis.speak(utteranceEng)
        }, 900)
    }

    // Initialize announcedTickets with currently active called queues to prevent shouting on mount
    useEffect(() => {
        const initialMap: Record<string, string> = {}
        polis.forEach(poli => {
            const antreanPoliIni = initialAntreans.filter(a => {
                const today = new Date()
                const antreanDate = new Date(a.tanggal)
                const isToday = antreanDate.getDate() === today.getDate() &&
                    antreanDate.getMonth() === today.getMonth() &&
                    antreanDate.getFullYear() === today.getFullYear()

                return isToday && a.id_poli === poli.id
            })
            const dipanggil = antreanPoliIni.find(a => a.status === 'DIPANGGIL')
            if (dipanggil) {
                initialMap[poli.id] = dipanggil.id
            }
        })
        setAnnouncedTickets(initialMap)
    }, [])

    // Trigger looping announcement when database update detects active DIPANGGIL status
    useEffect(() => {
        if (!audioEnabled) return

        const newAnnounced = { ...announcedTickets }
        let updated = false

        const todayStr = new Date().toDateString()
        const activeTickets = antreans.filter(a => {
            const isToday = new Date(a.tanggal).toDateString() === todayStr
            return isToday && a.status === 'DIPANGGIL'
        })

        // Call immediately for newly detected tickets
        activeTickets.forEach(ticket => {
            const lastId = announcedTickets[ticket.id_poli]
            if (lastId !== ticket.id) {
                const matchingPoli = polis.find(p => p.id === ticket.id_poli)
                if (matchingPoli) {
                    announceQueueSingle(ticket.no_antrean, matchingPoli.nama_poli)
                }
                newAnnounced[ticket.id_poli] = ticket.id
                updated = true
            }
        })

        if (updated) {
            setAnnouncedTickets(newAnnounced)
        }

        // Loop calls every 12 seconds for all active DIPANGGIL tickets
        const timer = setInterval(() => {
            activeTickets.forEach(ticket => {
                const matchingPoli = polis.find(p => p.id === ticket.id_poli)
                if (matchingPoli) {
                    announceQueueSingle(ticket.no_antrean, matchingPoli.nama_poli)
                }
            })
        }, 12000)

        return () => clearInterval(timer)
    }, [antreans, audioEnabled, announcedTickets, voices, selectedVoiceIndo, selectedVoiceEng])

    // Auto refresh every 20 seconds
    useEffect(() => {
        const interval = setInterval(refreshData, 20000)
        return () => clearInterval(interval)
    }, [])

    // Get today's active calling list
    const todayStr = new Date().toDateString()
    const todayAntreans = antreans.filter(a => new Date(a.tanggal).toDateString() === todayStr)
    const activeCallingList = todayAntreans.filter(a => a.status === 'DIPANGGIL')

    // Sort to find the absolute latest calling queue number
    const sortedActive = [...activeCallingList].sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    )

    const latestCall = sortedActive[0] || null
    const otherCalls = sortedActive.slice(1)

    return (
        <div className="space-y-6">
            <style>{`
                @keyframes marquee {
                    0% { transform: translateX(0%); }
                    100% { transform: translateX(-100%); }
                }
                .marquee-container {
                    overflow: hidden;
                    white-space: nowrap;
                    display: flex;
                    align-items: center;
                }
                .marquee-content {
                    display: inline-block;
                    animation: marquee 25s linear infinite;
                    padding-left: 100%;
                }
            `}</style>

            {/* TV Audio & Settings Bar */}
            <div className="flex flex-col gap-4 bg-white p-4 rounded-xl border shadow-sm print:hidden">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div className="flex items-center space-x-2 text-slate-600">
                        <Clock className="w-4 h-4" />
                        <span className="text-sm font-medium">Update Terakhir: {lastUpdated.toLocaleTimeString('id-ID')}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <button
                            onClick={() => {
                                setAudioEnabled(!audioEnabled)
                                if (!audioEnabled) {
                                    playChime()
                                }
                            }}
                            className={`flex items-center space-x-2 px-3 py-2 rounded-lg font-semibold text-sm transition-all duration-300 ${
                                audioEnabled 
                                    ? 'bg-green-100 text-green-700 border border-green-200 hover:bg-green-200' 
                                    : 'bg-rose-50 text-rose-600 border border-rose-100 hover:bg-rose-100 animate-pulse'
                            }`}
                        >
                            {audioEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                            <span>{audioEnabled ? "Suara Aktif" : "Aktifkan Suara Panggilan"}</span>
                        </button>
                        <button
                            onClick={refreshData}
                            disabled={loading}
                            className="flex items-center space-x-2 text-blue-600 hover:text-blue-700 font-semibold text-sm transition-colors border border-blue-200 px-3 py-2 rounded-lg hover:bg-blue-50/50"
                        >
                            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                            <span>Refresh</span>
                        </button>
                    </div>
                </div>

                {audioEnabled && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100 text-xs">
                        <div className="flex flex-col gap-1.5">
                            <label className="font-semibold text-slate-500">Pilih Suara Panggilan (Bahasa Indonesia):</label>
                            <select
                                value={selectedVoiceIndo}
                                onChange={(e) => setSelectedVoiceIndo(e.target.value)}
                                className="h-9 px-2 py-1 rounded-md border border-slate-200 text-slate-700 bg-white"
                            >
                                <option value="">Default System Voice</option>
                                {voices
                                    .filter(v => v.lang.startsWith('id'))
                                    .map(v => (
                                        <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>
                                    ))}
                                {voices
                                    .filter(v => !v.lang.startsWith('id'))
                                    .map(v => (
                                        <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>
                                    ))}
                            </select>
                        </div>
                        <div className="flex flex-col gap-1.5">
                            <label className="font-semibold text-slate-500">Pilih Suara Panggilan (English):</label>
                            <select
                                value={selectedVoiceEng}
                                onChange={(e) => setSelectedVoiceEng(e.target.value)}
                                className="h-9 px-2 py-1 rounded-md border border-slate-200 text-slate-700 bg-white"
                            >
                                <option value="">Default System Voice</option>
                                {voices
                                    .filter(v => v.lang.startsWith('en'))
                                    .map(v => (
                                        <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>
                                    ))}
                                {voices
                                    .filter(v => !v.lang.startsWith('en'))
                                    .map(v => (
                                        <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>
                                    ))}
                            </select>
                        </div>
                    </div>
                )}
            </div>

            {/* Central Main Queue Display (Grid Layout) */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                
                {/* 1. LATEST ACTIVE CALL CARD (FOCAL POINT) */}
                <div className="lg:col-span-2 space-y-6">
                    <Card className="border-4 border-blue-500 overflow-hidden shadow-2xl relative bg-white">
                        <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-blue-500 to-indigo-600" />
                        <CardContent className="p-10 flex flex-col items-center justify-center min-h-[450px]">
                            {latestCall ? (
                                <div className="text-center space-y-8 w-full">
                                    {/* Now Calling Label */}
                                    <div className="inline-flex items-center gap-2.5 px-6 py-2 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-full font-black text-sm tracking-widest uppercase animate-pulse">
                                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                                        Panggilan Aktif / Now Calling
                                    </div>

                                    {/* Queue Number */}
                                    <div className="relative inline-block w-full">
                                        <span className="text-[12rem] md:text-[15rem] font-black font-mono leading-none tracking-tighter text-blue-600 block">
                                            {latestCall.no_antrean}
                                        </span>
                                    </div>

                                    {/* Destination Poli */}
                                    <div className="space-y-2">
                                        <h3 className="text-4xl md:text-5xl font-extrabold uppercase text-indigo-900 tracking-wide">
                                            {latestCall.poli?.nama_poli || "Poli Tujuan"}
                                        </h3>
                                        <p className="text-lg md:text-2xl text-slate-500 font-medium">
                                            {latestCall.dokter?.nama ? `Dokter: ${latestCall.dokter.nama}` : "Pelayanan Medis"}
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                <div className="text-center space-y-6 text-slate-400 p-8 flex flex-col items-center">
                                    <AlertCircle className="w-20 h-20 text-slate-300 animate-bounce" />
                                    <div>
                                        <h3 className="text-2xl font-bold text-slate-600">Belum Ada Antrean Dipanggil</h3>
                                        <p className="text-sm mt-1 text-slate-400 max-w-sm">
                                            Menunggu operator klinik atau loket memanggil nomor antrean berikutnya.
                                        </p>
                                    </div>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>

                {/* 2. SIDE BAR: OTHER ACTIVE CALLS & WAIT COUNTS */}
                <div className="space-y-6">
                    {/* Other Active Called Tickets */}
                    <Card className="shadow-lg border border-slate-200">
                        <CardHeader className="bg-slate-50 border-b py-4">
                            <CardTitle className="text-slate-700 text-sm font-bold uppercase tracking-wider flex items-center gap-2">
                                <Play className="w-4 h-4 text-emerald-600" />
                                Antrean Poli Lainnya
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-4 divide-y divide-slate-100 max-h-[220px] overflow-y-auto">
                            {otherCalls.length === 0 ? (
                                <div className="text-center py-8 text-xs text-slate-400 italic">
                                    Tidak ada antrean aktif di poli lainnya saat ini.
                                </div>
                            ) : (
                                otherCalls.map(call => (
                                    <div key={call.id} className="py-3 flex justify-between items-center bg-slate-50/50 px-2 rounded-lg border border-slate-100 mb-2">
                                        <div className="text-left">
                                            <div className="font-extrabold text-slate-800 text-sm">{call.poli?.nama_poli}</div>
                                            <div className="text-[10px] text-slate-400">Dr. {call.dokter?.nama}</div>
                                        </div>
                                        <div className="text-right">
                                            <span className="font-mono font-black text-2xl text-blue-600 bg-white border px-3 py-1 rounded-xl shadow-sm">
                                                {call.no_antrean}
                                            </span>
                                        </div>
                                    </div>
                                ))
                            )}
                        </CardContent>
                    </Card>

                    {/* Wait Queue Counts per Poli */}
                    <Card className="shadow-lg border border-slate-200">
                        <CardHeader className="bg-slate-50 border-b py-4">
                            <CardTitle className="text-slate-700 text-sm font-bold uppercase tracking-wider flex items-center gap-2">
                                <Users className="w-4 h-4 text-indigo-600" />
                                Sisa Antrean Menunggu
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-4 max-h-[240px] overflow-y-auto text-xs">
                            <div className="space-y-3">
                                {polis.map(poli => {
                                    const waitingCount = todayAntreans.filter(
                                        a => a.id_poli === poli.id && a.status === 'MENUNGGU'
                                    ).length
                                    return (
                                        <div key={poli.id} className="flex justify-between items-center pb-2 border-b border-slate-100 last:border-0">
                                            <span className="font-bold text-slate-700 truncate max-w-[170px]" title={poli.nama_poli}>
                                                {poli.nama_poli}
                                            </span>
                                            <span className="bg-slate-100 text-slate-800 border px-2 py-0.5 rounded-full font-bold font-mono text-center min-w-[30px]">
                                                {waitingCount}
                                            </span>
                                        </div>
                                    )
                                })}
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>

            {/* Bottom Marquee Scrolling Health Tips Ticker */}
            <div className="bg-slate-900 text-slate-100 py-3.5 px-6 rounded-xl overflow-hidden shadow-inner border border-slate-800 flex items-center gap-3">
                <span className="bg-red-600 text-[10px] font-black uppercase tracking-wider px-2 py-1 rounded shrink-0 animate-pulse">
                    INFORMASI
                </span>
                <div className="marquee-container flex-1">
                    <div className="marquee-content text-sm font-semibold tracking-wide">
                        📢 Selamat datang di RSUD SIMRS Terpadu V1. Mohon siapkan NIK, No. BPJS, atau berkas rujukan Anda saat dipanggil. Tetap jaga protokol kesehatan dan kenyamanan bersama. Jam kunjungan poliklinik operasional Senin s.d Jumat mulai pukul 08.00 WIB. Terima kasih atas kerja sama Anda.
                    </div>
                </div>
            </div>
        </div>
    )
}
