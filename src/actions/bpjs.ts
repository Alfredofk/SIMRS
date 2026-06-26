"use server"

import { checkActionAuth } from "@/lib/auth-utils"
import { fetchBpjs } from "@/lib/bpjs"

/**
 * Check BPJS participant status by NIK or Card Number.
 * Falls back to mock data if credentials are the default placeholders.
 */
export async function checkPesertaBPJS(nomor: string, jenis: "nik" | "kartu") {
  try {
    const auth = await checkActionAuth()
    if (!auth.authorized) {
      return { data: null, error: auth.error }
    }

    const consId = process.env.BPJS_CONS_ID || ''
    
    // Check if using default mock credentials
    if (!consId || consId === '12345' || consId === 'your_cons_id_here') {
      console.log(`[BPJS Bridging - Mock Mode] Verifying ${jenis}: ${nomor}`)
      
      // Simulate network lag
      await new Promise(resolve => setTimeout(resolve, 800))
      
      if (nomor.startsWith('000') || nomor.length >= 10) {
        return {
          data: {
            peserta: {
              nama: "Rian Hidayat (Mock BPJS)",
              nik: nomor.length === 16 ? nomor : "3273251204920003",
              noKartu: nomor.length === 13 ? nomor : "0001648293021",
              tglLahir: "1992-04-12",
              sex: "L", // L/P
              statusPeserta: {
                keterangan: "AKTIF",
                kode: "0"
              },
              provUmum: {
                kdProvider: "0112B009",
                nmProvider: "Klinik Pratama Sehat Utama"
              },
              jenisPeserta: {
                keterangan: "Pekerja Penerima Upah"
              },
              umur: {
                umurSekarang: "34 Tahun"
              }
            }
          },
          error: null
        }
      } else {
        return {
          data: null,
          error: "Peserta tidak ditemukan atau status BPJS tidak aktif."
        }
      }
    }

    // Real integration fetch
    const endpoint = jenis === 'nik' 
      ? `/Peserta/nik/${nomor}` 
      : `/Peserta/nokartu/${nomor}`
      
    const result = await fetchBpjs('vclaim', endpoint)
    
    if (result.metaData.code === '200' && result.response) {
      return { data: result.response, error: null }
    } else {
      return { data: null, error: result.metaData.message || "Gagal menghubungi API BPJS Kesehatan" }
    }
  } catch (error: any) {
    console.error("Error in checkPesertaBPJS:", error)
    return { data: null, error: error.message || "Terjadi kesalahan internal" }
  }
}

/**
 * Create SEP (Surat Eligibilitas Peserta) via BPJS VClaim.
 */
export async function createSEP(noKartu: string, noRujukan: string, diagnosaAwal: string, idPoli: string) {
  try {
    const auth = await checkActionAuth()
    if (!auth.authorized) {
      return { data: null, error: auth.error }
    }

    const consId = process.env.BPJS_CONS_ID || ''
    const todayStr = new Date().toISOString().split('T')[0]

    if (!consId || consId === '12345' || consId === 'your_cons_id_here') {
      console.log(`[BPJS Bridging - Mock Mode] Creating SEP for Card: ${noKartu}, Rujukan: ${noRujukan}`)
      await new Promise(resolve => setTimeout(resolve, 1000))
      
      const randomSepNum = `1301R010${Math.floor(1000000 + Math.random() * 9000000)}`
      return {
        data: {
          sep: {
            noSep: randomSepNum,
            tglSep: todayStr,
            noRujukan: noRujukan,
            peserta: {
              noKartu: noKartu,
              nama: "Rian Hidayat",
              jnsPeserta: "Pekerja Penerima Upah"
            },
            poli: "Poli Umum",
            diagnosa: diagnosaAwal
          }
        },
        error: null
      }
    }

    // Real integration insert
    const requestBody = {
      request: {
        t_sep: {
          noKartu,
          tglSep: todayStr,
          ppkPelayanan: "0112R001", // Default/PPK RS
          jnsPelayanan: "2", // Rawat Jalan
          klsRawat: {
            klsRawatHak: "3",
            klsRawatNaik: "",
            pembiayaan: "",
            penanggungJawab: ""
          },
          noRujukan,
          asalRujukan: "1", // Faskes 1
          tglRujukan: todayStr,
          catatan: "Bridging Auto Created",
          diagAwal: diagnosaAwal,
          poli: {
            tujuan: idPoli,
            eksekutif: "0"
          },
          cob: { cob: "0" },
          katarak: { katarak: "0" },
          jaminan: {
            lakaLantas: "0",
            penjamin: {
              tglKejadian: "",
              keterangan: "",
              suamiIstri: ""
            }
          },
          dpjpLayan: "12345", // Kode DPJP
          noTelp: "0812345678",
          user: "Admin SIMRS"
        }
      }
    }

    const result = await fetchBpjs('vclaim', '/SEP/2.0/insert', {
      method: 'POST',
      body: JSON.stringify(requestBody)
    })

    if (result.metaData.code === '200' && result.response) {
      return { data: result.response, error: null }
    } else {
      return { data: null, error: result.metaData.message || "Gagal menerbitkan SEP BPJS" }
    }
  } catch (error: any) {
    console.error("Error in createSEP:", error)
    return { data: null, error: error.message || "Terjadi kesalahan internal" }
  }
}

/**
 * Send/Sync Queue status to BPJS Antrean RS.
 */
export async function syncAntreanBPJS(antreanId: string) {
  try {
    const auth = await checkActionAuth()
    if (!auth.authorized) {
      return { success: false, error: auth.error }
    }

    const consId = process.env.BPJS_CONS_ID || ''

    if (!consId || consId === '12345' || consId === 'your_cons_id_here') {
      console.log(`[BPJS Bridging - Mock Mode] Syncing Queue Ticket to Antrol: ${antreanId}`)
      return { success: true, error: null }
    }

    // Call real BPJS Antrol API
    const requestBody = {
      kodebooking: antreanId,
      jenispasien: "BPJS",
      nomorkartu: "0001648293021",
      nik: "3273251204920003",
      nohp: "0812345678",
      kodepoli: "UMU",
      namapoli: "Umum",
      kodedokter: 12345,
      namadokter: "Dr. John Doe",
      tanggalperiksa: new Date().toISOString().split('T')[0],
      nomorantrean: "A-5",
      angkaantrean: 5,
      estimasitinggaldilayani: Date.now() + 1800000,
      sisakuotajkn: 15,
      kuotajkn: 30,
      sisakuotanonjkn: 10,
      kuotanonjkn: 20,
      keterangan: "Pendaftaran via SIMRS Bridging"
    }

    const result = await fetchBpjs('antrol', '/antrean/add', {
      method: 'POST',
      body: JSON.stringify(requestBody)
    })

    if (result.metaData.code === '200') {
      return { success: true, error: null }
    } else {
      return { success: false, error: result.metaData.message || "Gagal sinkronisasi antrean ke BPJS Antrol" }
    }
  } catch (error: any) {
    console.error("Error in syncAntreanBPJS:", error)
    return { success: false, error: error.message || "Terjadi kesalahan internal" }
  }
}
