import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
    console.log('Seeding database...')

    const hashedPassword = await bcrypt.hash('password', 10)

    // 1. Create Polis
    const poliUmum = await prisma.poli.upsert({
        where: { kode_poli: 'UMM' },
        update: {},
        create: { kode_poli: 'UMM', nama_poli: 'Poli Umum' }
    })

    const poliGigi = await prisma.poli.upsert({
        where: { kode_poli: 'GGI' },
        update: {},
        create: { kode_poli: 'GGI', nama_poli: 'Poli Gigi' }
    })

    const poliIgd = await prisma.poli.upsert({
        where: { kode_poli: 'IGD' },
        update: {},
        create: { kode_poli: 'IGD', nama_poli: 'Layanan Gawat Darurat (IGD)' }
    })

    // 2. Create Dokters
    const drBudi = await prisma.dokter.upsert({
        where: { sip: '123/BUDI/2024' },
        update: {},
        create: { sip: '123/BUDI/2024', nama: 'dr. Budi Santoso', spesialisasi: 'Umum', id_poli: poliUmum.id }
    })

    const drSiti = await prisma.dokter.upsert({
        where: { sip: '456/SITI/2024' },
        update: {},
        create: { sip: '456/SITI/2024', nama: 'dr. Siti Aminah', spesialisasi: 'Gigi', id_poli: poliGigi.id }
    })

    const drIgd = await prisma.dokter.upsert({
        where: { sip: '999/IGD/2026' },
        update: {},
        create: { sip: '999/IGD/2026', nama: 'Dokter Jaga IGD', spesialisasi: 'Gawat Darurat', id_poli: poliIgd.id }
    })

    // 3. Create Users
    const users = [
        { username: 'admin', password: hashedPassword, nama: 'Administrator', role: 'ADMIN' },
        { username: 'pendaftaran', password: hashedPassword, nama: 'Staf Pendaftaran', role: 'PENDAFTARAN' },
        { username: 'dokter1', password: hashedPassword, nama: 'dr. Budi Santoso', role: 'DOKTER', id_dokter: drBudi.id },
        { username: 'dokter2', password: hashedPassword, nama: 'dr. Siti Aminah', role: 'DOKTER', id_dokter: drSiti.id },
        { username: 'farmasi', password: hashedPassword, nama: 'Apoteker', role: 'FARMASI' },
        { username: 'kasir', password: hashedPassword, nama: 'Staf Kasir', role: 'KASIR' },
    ]

    // @ts-ignore
    for (const user of users) {
        await prisma.user.upsert({
            where: { username: user.username },
            // @ts-ignore
            update: { id_dokter: user.id_dokter || null },
            // @ts-ignore
            create: user,
        })
    }

    // 3.5. Create Obats
    const obats = [
        { kode_obat: 'OBT-001', nama_obat: 'Paracetamol 500mg', harga: 5000, stok: 100, jenis: 'OBAT', no_batch: 'BCH-PCT-01', tgl_kadaluarsa: new Date('2028-12-31') },
        { kode_obat: 'OBT-002', nama_obat: 'Amoxicillin 500mg', harga: 12000, stok: 50, jenis: 'OBAT', no_batch: 'BCH-AMX-02', tgl_kadaluarsa: new Date('2027-06-30') },
        { kode_obat: 'OBT-003', nama_obat: 'Dexamethasone 0.5mg', harga: 8000, stok: 200, jenis: 'OBAT', no_batch: 'BCH-DEX-03', tgl_kadaluarsa: new Date('2028-09-15') },
        { kode_obat: 'OBT-004', nama_obat: 'Cetirizine 10mg', harga: 6000, stok: 150, jenis: 'OBAT', no_batch: 'BCH-CTZ-04', tgl_kadaluarsa: new Date('2027-11-20') },
        { kode_obat: 'OBT-005', nama_obat: 'Ibuprofen 400mg', harga: 7500, stok: 80, jenis: 'OBAT', no_batch: 'BCH-IBU-05', tgl_kadaluarsa: new Date('2028-01-10') },
        
        // Alkes (Alat Kesehatan)
        { kode_obat: 'AKS-001', nama_obat: 'Spuit 3cc Terumo', harga: 3000, stok: 300, jenis: 'ALKES', no_batch: 'BCH-SP3-01', tgl_kadaluarsa: new Date('2029-01-01') },
        { kode_obat: 'AKS-002', nama_obat: 'Abocath No 20', harga: 15000, stok: 120, jenis: 'ALKES', no_batch: 'BCH-AB2-01', tgl_kadaluarsa: new Date('2028-05-15') },
        { kode_obat: 'AKS-003', nama_obat: 'Tensimeter Digital Omron', harga: 450000, stok: 10, jenis: 'ALKES', no_batch: 'BCH-TNS-01', tgl_kadaluarsa: null },

        // BHP Medis (Bahan Habis Pakai)
        { kode_obat: 'BHP-001', nama_obat: 'Masker Medis 3-Ply Box', harga: 35000, stok: 45, jenis: 'BHP', no_batch: 'BCH-MSK-01', tgl_kadaluarsa: new Date('2027-12-31') },
        { kode_obat: 'BHP-002', nama_obat: 'Sarung Tangan Steril M Pasang', harga: 8000, stok: 250, jenis: 'BHP', no_batch: 'BCH-GLV-01', tgl_kadaluarsa: new Date('2028-06-30') },
        { kode_obat: 'BHP-003', nama_obat: 'Kasa Steril 10x10 Box', harga: 45000, stok: 30, jenis: 'BHP', no_batch: 'BCH-KAS-01', tgl_kadaluarsa: new Date('2029-03-10') }
    ]

    for (const obat of obats) {
        await prisma.obat.upsert({
            where: { kode_obat: obat.kode_obat },
            update: {
                harga: obat.harga,
                stok: obat.stok,
                jenis: obat.jenis,
                no_batch: obat.no_batch,
                tgl_kadaluarsa: obat.tgl_kadaluarsa
            },
            create: obat
        })
    }

    // 4. Create ICD-10 Codes
    const icd10Codes = [
        { kode: 'A09', deskripsi: 'Gastroenteritis dan kolitis infeksius' },
        { kode: 'E11', deskripsi: 'Diabetes melitus tipe 2 (NIDDM)' },
        { kode: 'I10', deskripsi: 'Hipertensi esensial (primer)' },
        { kode: 'J00', deskripsi: 'Nasofaringitis akut (common cold)' },
        { kode: 'K21', deskripsi: 'Penyakit refluks gastroesofageal (GERD)' },
        { kode: 'Z00', deskripsi: 'Pemeriksaan umum dan investigasi tanpa keluhan' },
        { kode: 'J06', deskripsi: 'Infeksi saluran pernapasan atas akut atas situs multipel tidak spesifik' },
        { kode: 'M13', deskripsi: 'Artritis lainnya' },
        { kode: 'H10', deskripsi: 'Konjungtivitis' },
        { kode: 'L23', deskripsi: 'Dermatitis kontak alergi' },
    ]

    for (const code of icd10Codes) {
        await prisma.icd10.upsert({
            where: { kode: code.kode },
            update: { deskripsi: code.deskripsi },
            create: code
        })
    }

    // 4.5. Create ICD-9 Codes
    const icd9Codes = [
        { kode: '89.07', deskripsi: 'Konsultasi & Pemeriksaan Medis Umum (General consultation)' },
        { kode: '23.01', deskripsi: 'Pencabutan Gigi Sulung (Extraction of deciduous tooth)' },
        { kode: '23.09', deskripsi: 'Pencabutan Gigi Permanen (Other tooth extraction)' },
        { kode: '86.59', deskripsi: 'Penjahitan Luka Robek Kulit (Suture of skin and subcutaneous tissue)' },
        { kode: '96.59', deskripsi: 'Pembersihan dan Irigasi Luka (Irrigation of wound)' },
        { kode: '93.96', deskripsi: 'Terapi Oksigen (Oxygen therapy)' },
        { kode: '89.52', deskripsi: 'Pemeriksaan EKG (Electrocardiogram)' },
        { kode: '99.18', deskripsi: 'Injeksi Antibiotik (Injection of antibiotic)' }
    ]

    for (const code of icd9Codes) {
        await prisma.icd9.upsert({
            where: { kode: code.kode },
            update: { deskripsi: code.deskripsi },
            create: code
        })
    }

    // 5. Create BarangNonMedis (Non-Medical Items)
    const barangNonMedis = [
        { kode_barang: 'NMD-001', nama_barang: 'Kertas HVS A4 80gr', kategori: 'ATK', stok: 20, stok_minimal: 5, satuan: 'Rim' },
        { kode_barang: 'NMD-002', nama_barang: 'Pulpen Gel Hitam Joyko', kategori: 'ATK', stok: 50, stok_minimal: 10, satuan: 'Pcs' },
        { kode_barang: 'NMD-003', nama_barang: 'Sprei Linen Kasur Pasien', kategori: 'LINEN', stok: 15, stok_minimal: 3, satuan: 'Pcs' },
        { kode_barang: 'NMD-004', nama_barang: 'Sabun Cuci Tangan Antiseptik', kategori: 'KEBERSIHAN', stok: 12, stok_minimal: 4, satuan: 'Pcs' },
        { kode_barang: 'NMD-005', nama_barang: 'Sapu Lantai Nilon', kategori: 'KEBERSIHAN', stok: 6, stok_minimal: 2, satuan: 'Pcs' },
        { kode_barang: 'NMD-006', nama_barang: 'Buku Register Pendaftaran', kategori: 'ATK', stok: 8, stok_minimal: 2, satuan: 'Buku' }
    ]

    for (const barang of barangNonMedis) {
        await prisma.barangNonMedis.upsert({
            where: { kode_barang: barang.kode_barang },
            update: {
                stok: barang.stok,
                stok_minimal: barang.stok_minimal,
                nama_barang: barang.nama_barang,
                kategori: barang.kategori,
                satuan: barang.satuan
            },
            create: barang
        })
    }

    // 6. Create Pegawais and Presensi logs
    console.log('Seeding employees and attendance logs...')

    // Query Users
    const uAdmin = await prisma.user.findUnique({ where: { username: 'admin' } })
    const uPendaftaran = await prisma.user.findUnique({ where: { username: 'pendaftaran' } })
    const uDokter1 = await prisma.user.findUnique({ where: { username: 'dokter1' } })
    const uDokter2 = await prisma.user.findUnique({ where: { username: 'dokter2' } })
    const uFarmasi = await prisma.user.findUnique({ where: { username: 'farmasi' } })
    const uKasir = await prisma.user.findUnique({ where: { username: 'kasir' } })

    // Query Dokters
    const dBudi = await prisma.dokter.findUnique({ where: { sip: '123/BUDI/2024' } })
    const dSiti = await prisma.dokter.findUnique({ where: { sip: '456/SITI/2024' } })

    const pegawais = [
        {
            nik: 'PEG-001',
            nama: 'Administrator',
            jabatan: 'ADMINISTRASI',
            status_kepegawaian: 'TETAP',
            gaji_pokok: 5000000,
            tunjangan_jabatan: 1500000,
            tunjangan_makan: 300000,
            id_user: uAdmin?.id || null,
            id_dokter: null
        },
        {
            nik: 'PEG-002',
            nama: 'dr. Budi Santoso',
            jabatan: 'DOKTER',
            status_kepegawaian: 'TETAP',
            gaji_pokok: 8000000,
            tunjangan_jabatan: 3000000,
            tunjangan_makan: 500000,
            id_user: uDokter1?.id || null,
            id_dokter: dBudi?.id || null
        },
        {
            nik: 'PEG-003',
            nama: 'dr. Siti Aminah',
            jabatan: 'DOKTER',
            status_kepegawaian: 'TETAP',
            gaji_pokok: 8000000,
            tunjangan_jabatan: 3000000,
            tunjangan_makan: 500000,
            id_user: uDokter2?.id || null,
            id_dokter: dSiti?.id || null
        },
        {
            nik: 'PEG-004',
            nama: 'Staf Pendaftaran',
            jabatan: 'ADMINISTRASI',
            status_kepegawaian: 'KONTRAK',
            gaji_pokok: 4000000,
            tunjangan_jabatan: 500000,
            tunjangan_makan: 300000,
            id_user: uPendaftaran?.id || null,
            id_dokter: null
        },
        {
            nik: 'PEG-005',
            nama: 'Apoteker',
            jabatan: 'FARMASI',
            status_kepegawaian: 'TETAP',
            gaji_pokok: 4500000,
            tunjangan_jabatan: 1000000,
            tunjangan_makan: 300000,
            id_user: uFarmasi?.id || null,
            id_dokter: null
        },
        {
            nik: 'PEG-006',
            nama: 'Staf Kasir',
            jabatan: 'KASIR',
            status_kepegawaian: 'KONTRAK',
            gaji_pokok: 4000000,
            tunjangan_jabatan: 500000,
            tunjangan_makan: 300000,
            id_user: uKasir?.id || null,
            id_dokter: null
        }
    ]

    for (const peg of pegawais) {
        const createdPeg = await prisma.pegawai.upsert({
            where: { nik: peg.nik },
            update: {
                id_user: peg.id_user,
                id_dokter: peg.id_dokter,
                gaji_pokok: peg.gaji_pokok,
                tunjangan_jabatan: peg.tunjangan_jabatan,
                tunjangan_makan: peg.tunjangan_makan
            },
            create: peg
        })

        // Seed some attendance logs for this employee (e.g. 5 days ago until yesterday)
        for (let i = 1; i <= 5; i++) {
            const date = new Date()
            date.setDate(date.getDate() - i)
            date.setHours(0, 0, 0, 0)

            const masuk = new Date(date)
            masuk.setHours(8, 0, 0, 0)

            const pulang = new Date(date)
            pulang.setHours(16, 0, 0, 0)

            await prisma.presensiPegawai.upsert({
                where: {
                    id_pegawai_tanggal: {
                        id_pegawai: createdPeg.id,
                        tanggal: date
                    }
                },
                update: {},
                create: {
                    id_pegawai: createdPeg.id,
                    tanggal: date,
                    jam_masuk: masuk,
                    jam_pulang: pulang,
                    status: 'HADIR',
                    metode: 'SIDIK_JARI_IOT'
                }
            })
        }
    }

    // 7. Seed InventarisAset (Assets)
    console.log('Seeding assets and CSSD...')
    const asetUSG = await prisma.inventarisAset.upsert({
        where: { kode_aset: 'AST-MED-001' },
        update: {},
        create: {
            kode_aset: 'AST-MED-001',
            nama_barang: 'USG 4D Mindray DC-70',
            kategori: 'MEDIS',
            merk: 'Mindray',
            nomor_seri: 'MN-70X-998822',
            lokasi_awal: 'Poli Kandungan',
            tanggal_beli: new Date('2025-05-10'),
            harga_beli: 185000000,
            kondisi: 'BAIK',
            status: 'AKTIF'
        }
    })

    const asetBed = await prisma.inventarisAset.upsert({
        where: { kode_aset: 'AST-MEB-002' },
        update: {},
        create: {
            kode_aset: 'AST-MEB-002',
            nama_barang: 'Tempat Tidur Pasien Elektrik Parametrik',
            kategori: 'MEBEL',
            merk: 'Paramount Bed',
            nomor_seri: 'PB-EL-1122',
            lokasi_awal: 'Kamar Rawat Inap VIP 1',
            tanggal_beli: new Date('2025-08-20'),
            harga_beli: 42000000,
            kondisi: 'BAIK',
            status: 'AKTIF'
        }
    })

    const asetSurgicalKit = await prisma.inventarisAset.upsert({
        where: { kode_aset: 'AST-MED-003' },
        update: {},
        create: {
            kode_aset: 'AST-MED-003',
            nama_barang: 'Surgical Instrument Kit Mayor A',
            kategori: 'MEDIS',
            merk: 'Aesculap',
            nomor_seri: 'AS-SKM-001',
            lokasi_awal: 'Instalasi Bedah Sentral',
            tanggal_beli: new Date('2026-01-15'),
            harga_beli: 27500005,
            kondisi: 'BAIK',
            status: 'AKTIF'
        }
    })

    // Seed CSSD Sterilization
    const today = new Date()
    const tglKadaluarsa = new Date(today)
    tglKadaluarsa.setDate(today.getDate() + 30)

    await prisma.cssdSterilisasi.upsert({
        where: { nomor_sterilisasi: 'CSSD-2026-0001' },
        update: {},
        create: {
            nomor_sterilisasi: 'CSSD-2026-0001',
            nama_instrumen: 'Surgical Instrument Kit Mayor A',
            id_aset: asetSurgicalKit.id,
            tgl_sterilisasi: today,
            metode: 'AUTOCLAVE',
            status: 'STERIL',
            tgl_kadaluarsa: tglKadaluarsa,
            operator_nama: 'Perawat Handoko'
        }
    })

    // 8. Seed Kesehatan Lingkungan
    console.log('Seeding environmental health logs...')
    // KontrolAir
    const yesterday = new Date()
    yesterday.setDate(today.getDate() - 1)
    yesterday.setHours(0,0,0,0)

    await prisma.kontrolAir.upsert({
        where: { tanggal: yesterday },
        update: {},
        create: {
            tanggal: yesterday,
            meter_awal_pdam: 12050,
            meter_akhir_pdam: 12085,
            meter_awal_tanah: 5410,
            meter_akhir_tanah: 5462,
            konsumsi_pdam: 35,
            konsumsi_tanah: 52,
            petugas_nama: 'Sanitarian Rudi'
        }
    })

    // LimbahPadat
    await prisma.limbahPadat.create({
        data: {
            tanggal: yesterday,
            jenis_limbah: 'MEDIS_B3',
            berat_kg: 18.5,
            vendor_tujuan: 'PT. Waste Management Indonesia',
            no_manifes: 'MNF-2026-06001',
            petugas_nama: 'Sanitarian Rudi'
        }
    })

    await prisma.limbahPadat.create({
        data: {
            tanggal: yesterday,
            jenis_limbah: 'NON_MEDIS',
            berat_kg: 45.2,
            vendor_tujuan: 'TPA Regional',
            no_manifes: null,
            petugas_nama: 'Petugas Kebersihan Yudi'
        }
    })

    // MutuAirLimbah
    await prisma.mutuAirLimbah.upsert({
        where: { tanggal: yesterday },
        update: {},
        create: {
            tanggal: yesterday,
            ph: 7.2,
            bod_mg_l: 14.5,
            cod_mg_l: 45.0,
            tss_mg_l: 12.0,
            status: 'MEMENUHI',
            petugas_nama: 'Laboran Siska'
        }
    })

    // PestKontrol
    await prisma.pestKontrol.create({
        data: {
            tanggal: yesterday,
            lokasi: 'Dapur Gizi & Selasar Bangsal Melati',
            jenis_hama: 'NYAMUK',
            tindakan: 'Fogging thermal pest control & pembersihan jentik air',
            petugas_nama: 'Teknisi Pestisindo'
        }
    })

    // 9. Seed Kamar Inap (Rooms)
    console.log('Seeding inpatient rooms...')
    const kamarVip = await prisma.kamar.upsert({
        where: { id: 'kamar-vip-flamboyan' },
        update: {
            nama_kamar: 'Kamar VIP Flamboyan 01',
            kelas: 'VIP',
            tarif_per_hari: 800000,
            total_bed: 2,
            bed_terisi: 1
        },
        create: {
            id: 'kamar-vip-flamboyan',
            nama_kamar: 'Kamar VIP Flamboyan 01',
            kelas: 'VIP',
            tarif_per_hari: 800000,
            total_bed: 2,
            bed_terisi: 1
        }
    })

    const kamarKelas1 = await prisma.kamar.upsert({
        where: { id: 'kamar-k1-melati' },
        update: {
            nama_kamar: 'Kamar 101 Melati',
            kelas: 'KELAS_1',
            tarif_per_hari: 450000,
            total_bed: 4,
            bed_terisi: 0
        },
        create: {
            id: 'kamar-k1-melati',
            nama_kamar: 'Kamar 101 Melati',
            kelas: 'KELAS_1',
            tarif_per_hari: 450000,
            total_bed: 4,
            bed_terisi: 0
        }
    })

    const kamarKelas2 = await prisma.kamar.upsert({
        where: { id: 'kamar-k2-dahlia' },
        update: {
            nama_kamar: 'Kamar 201 Dahlia',
            kelas: 'KELAS_2',
            tarif_per_hari: 300000,
            total_bed: 6,
            bed_terisi: 0
        },
        create: {
            id: 'kamar-k2-dahlia',
            nama_kamar: 'Kamar 201 Dahlia',
            kelas: 'KELAS_2',
            tarif_per_hari: 300000,
            total_bed: 6,
            bed_terisi: 0
        }
    })

    // 10. Seed Pasien & Admisi Ranap
    console.log('Seeding patients and inpatient admissions...')
    const pasRian = await prisma.pasien.upsert({
        where: { no_rekam_medis: 'RM-0001' },
        update: {
            afiliasi: 'TNI_AD',
            pangkat: 'Sersan Dua',
            satuan: 'KODAM III/Siliwangi',
            nrp_nip: '31160123450995',
            hubungan_afiliasi: 'DIRI_SENDIRI'
        },
        create: {
            no_rekam_medis: 'RM-0001',
            nik: '3273251234567890',
            nama: 'Rian Hidayat',
            tgl_lahir: new Date('1995-08-15'),
            alamat: 'Jl. Merdeka No. 10',
            no_telp: '08123456789',
            afiliasi: 'TNI_AD',
            pangkat: 'Sersan Dua',
            satuan: 'KODAM III/Siliwangi',
            nrp_nip: '31160123450995',
            hubungan_afiliasi: 'DIRI_SENDIRI'
        }
    })

    const pasSiti = await prisma.pasien.upsert({
        where: { no_rekam_medis: 'RM-0002' },
        update: {
            afiliasi: 'UMUM'
        },
        create: {
            no_rekam_medis: 'RM-0002',
            nik: '3273259876543210',
            nama: 'Siti Rahma',
            tgl_lahir: new Date('1990-12-05'),
            alamat: 'Jl. Sudirman No. 25',
            no_telp: '08987654321',
            afiliasi: 'UMUM'
        }
    })

    const pasAisyah = await prisma.pasien.upsert({
        where: { no_rekam_medis: 'RM-0003' },
        update: {
            afiliasi: 'POLRI',
            pangkat: 'Bripda',
            satuan: 'POLDA Jabar',
            nrp_nip: '98051234',
            hubungan_afiliasi: 'DIRI_SENDIRI'
        },
        create: {
            no_rekam_medis: 'RM-0003',
            nik: '3273251111111111',
            nama: 'Aisyah Putri',
            tgl_lahir: new Date('1998-05-15'),
            alamat: 'Jl. Melati No. 5',
            no_telp: '081222223333',
            afiliasi: 'POLRI',
            pangkat: 'Bripda',
            satuan: 'POLDA Jabar',
            nrp_nip: '98051234',
            hubungan_afiliasi: 'DIRI_SENDIRI'
        }
    })

    const pasSubianto = await prisma.pasien.upsert({
        where: { no_rekam_medis: 'RM-0004' },
        update: {
            afiliasi: 'TNI_AD',
            pangkat: 'Mayor Purn',
            satuan: 'Korem 061',
            nrp_nip: '21054',
            hubungan_afiliasi: 'PENSIUNAN'
        },
        create: {
            no_rekam_medis: 'RM-0004',
            nik: '3273252222222222',
            nama: 'Subianto',
            tgl_lahir: new Date('1945-08-17'),
            alamat: 'Jl. Veteran No. 8',
            no_telp: '081333334444',
            afiliasi: 'TNI_AD',
            pangkat: 'Mayor Purn',
            satuan: 'Korem 061',
            nrp_nip: '21054',
            hubungan_afiliasi: 'PENSIUNAN'
        }
    })

    // Seed baby birth
    await prisma.kelahiranBayi.upsert({
        where: { id: 'seed-lahir-1' },
        update: {},
        create: {
            id: 'seed-lahir-1',
            nama_bayi: 'Bayi Aisyah Putri',
            tgl_lahir: new Date(),
            jenis_kelamin: 'LAKI_LAKI',
            berat_badan_gram: 3100,
            tinggi_badan_cm: 49.5,
            apgar_score: '8/9/10',
            id_pasien_ibu: pasAisyah.id,
            nama_ayah: 'Ahmad Faisal',
            penolong_persalinan: 'dr. Budi Santoso',
            cara_persalinan: 'NORMAL',
            catatan: 'Kondisi bayi sehat, menangis kuat.'
        }
    })

    // Seed deceased patient
    await prisma.pasienMeninggal.upsert({
        where: { id_pasien: pasSubianto.id },
        update: {},
        create: {
            id_pasien: pasSubianto.id,
            tgl_meninggal: new Date(),
            penyebab_kematian: 'Gagal Jantung (Cardiorespiratory Arrest)',
            dokter_pemeriksa: 'dr. Budi Santoso',
            no_surat_kematian: 'SKM/2026/001',
            catatan: 'Pasien meninggal setelah perawatan intensif.'
        }
    })

    // Seed triage record
    await prisma.triageUgd.upsert({
        where: { id: 'seed-triage-1' },
        update: {},
        create: {
            id: 'seed-triage-1',
            id_pasien: pasRian.id,
            triage_level: 'KUNING',
            keluhan_utama: 'Nyeri perut sebelah kanan bawah, mual dan demam sejak kemarin.',
            tensi_darah: '120/80',
            suhu_tubuh: 38.2,
            nadi_rate: 88,
            respirasi_rate: 20,
            saturasi_oksigen: 98,
            kesadaran: 'COMPOS_MENTIS',
            skrining_kriteria: JSON.stringify({ nyeriPerut: true, demam: true }),
            petugas_nama: 'Perawat Nia'
        }
    })

    // Get Dokters for DPJP
    const docBudi = await prisma.dokter.findFirst({ where: { nama: 'dr. Budi Santoso' } })
    const docSiti = await prisma.dokter.findFirst({ where: { nama: 'dr. Siti Aminah' } })

    if (docBudi && docSiti) {
        // Active Inpatient (Rian Hidayat)
        const tglMasukActive = new Date()
        tglMasukActive.setDate(tglMasukActive.getDate() - 3) // 3 days ago

        const admisiActive = await prisma.admisiRanap.upsert({
            where: { no_admisi: 'ADM-RANAP-2026-0001' },
            update: {
                id_kamar: kamarVip.id
            },
            create: {
                no_admisi: 'ADM-RANAP-2026-0001',
                id_pasien: pasRian.id,
                id_kamar: kamarVip.id,
                id_dokter_dpjp: docBudi.id,
                tgl_masuk: tglMasukActive,
                status: 'RAWAT'
            }
        })

        // Seed deposit for Rian
        await prisma.depositRanap.create({
            data: {
                id_admisi: admisiActive.id,
                jumlah: 1500000,
                petugas_nama: 'Staf Kasir'
            }
        })

        // Seed tindakan for Rian
        await prisma.tindakanRanap.create({
            data: {
                id_admisi: admisiActive.id,
                nama_tindakan: 'Pemeriksaan Visite Dokter Spesialis',
                biaya: 150000,
                petugas_nama: 'dr. Budi Santoso'
            }
        })
        await prisma.tindakanRanap.create({
            data: {
                id_admisi: admisiActive.id,
                nama_tindakan: 'Pemasangan Infus & Cairan IV',
                biaya: 200000,
                petugas_nama: 'Suster Nia'
            }
        })

        // Completed Inpatient with Unpaid Invoice (Siti Rahma)
        const tglMasukPast = new Date()
        tglMasukPast.setDate(tglMasukPast.getDate() - 5) // 5 days ago
        const tglKeluarPast = new Date()
        tglKeluarPast.setDate(tglKeluarPast.getDate() - 1) // 1 day ago

        const admisiPast = await prisma.admisiRanap.upsert({
            where: { no_admisi: 'ADM-RANAP-2026-0002' },
            update: {},
            create: {
                no_admisi: 'ADM-RANAP-2026-0002',
                id_pasien: pasSiti.id,
                id_kamar: kamarKelas1.id,
                id_dokter_dpjp: docSiti.id,
                tgl_masuk: tglMasukPast,
                tgl_keluar: tglKeluarPast,
                status: 'DISCHARGE'
            }
        })

        // Seed deposit for Siti
        await prisma.depositRanap.create({
            data: {
                id_admisi: admisiPast.id,
                jumlah: 1000000,
                petugas_nama: 'Staf Kasir'
            }
        })

        // Seed tindakan for Siti
        await prisma.tindakanRanap.create({
            data: {
                id_admisi: admisiPast.id,
                nama_tindakan: 'Pemeriksaan Visite Dokter Spesialis',
                biaya: 150000,
                petugas_nama: 'dr. Siti Aminah'
            }
        })

        // Calculate and create unpaid TagihanRanap
        // Room rate: 4 days * Rp 450.000 = Rp 1.800.000
        // Action: Rp 150.000
        // Medication: Rp 200.000
        // Deposit: Rp 1.000.000
        // Net: 1.800.000 + 150.000 + 200.000 - 1.000.000 = 1.150.000
        await prisma.tagihanRanap.upsert({
            where: { id_admisi: admisiPast.id },
            update: {},
            create: {
                id_admisi: admisiPast.id,
                biaya_kamar: 1800000,
                biaya_tindakan: 150000,
                biaya_obat: 200000,
                total_deposit: 1000000,
                total_tagihan: 2150000,
                net_tagihan: 1150000,
                status: 'BELUM_DIBAYAR'
            }
        })
    }

    // 11. Seed AkunRekening (Chart of Accounts / COA)
    console.log('Seeding Chart of Accounts (COA)...')
    const coaList = [
        { kode: '101', nama: 'Kas Kecil', kategori: 'ASET', saldo_awal: 2000000 },
        { kode: '102', nama: 'Kas Kasir Utama', kategori: 'ASET', saldo_awal: 10000000 },
        { kode: '103', nama: 'Bank Mandiri', kategori: 'ASET', saldo_awal: 50000000 },
        { kode: '104', nama: 'Piutang Klaim BPJS', kategori: 'ASET', saldo_awal: 0 },
        { kode: '401', nama: 'Pendapatan Rawat Jalan', kategori: 'PENDAPATAN', saldo_awal: 0 },
        { kode: '402', nama: 'Pendapatan Rawat Inap', kategori: 'PENDAPATAN', saldo_awal: 0 },
        { kode: '403', nama: 'Pendapatan Penunjang Medis', kategori: 'PENDAPATAN', saldo_awal: 0 },
        { kode: '404', nama: 'Pendapatan Bedah & VK', kategori: 'PENDAPATAN', saldo_awal: 0 },
        { kode: '405', nama: 'Pendapatan Apotek / Farmasi', kategori: 'PENDAPATAN', saldo_awal: 0 },
        { kode: '409', nama: 'Pemasukan Non-Medis Lain', kategori: 'PENDAPATAN', saldo_awal: 0 },
        { kode: '501', nama: 'Beban Gaji Staf', kategori: 'BEBAN', saldo_awal: 0 },
        { kode: '502', nama: 'Beban Pembelian Obat & BHP', kategori: 'BEBAN', saldo_awal: 0 },
        { kode: '503', nama: 'Beban Operasional Kantor & Sarpras', kategori: 'BEBAN', saldo_awal: 0 },
        { kode: '504', nama: 'Beban Rumah Tangga & Listrik', kategori: 'BEBAN', saldo_awal: 0 }
    ]

    for (const coa of coaList) {
        await prisma.akunRekening.upsert({
            where: { kode: coa.kode },
            update: {
                nama: coa.nama,
                kategori: coa.kategori,
                saldo_awal: coa.saldo_awal
            },
            create: coa
        })
    }

    // 12. Seed TarifLayanan (Service Tariffs)
    console.log('Seeding Service Tariffs...')
    const tarifList = [
        // Ralan
        { kategori: 'RALAN', nama: 'Pemeriksaan Poli Umum', tarif: 50000, deskripsi: 'Pemeriksaan dasar oleh dokter umum' },
        { kategori: 'RALAN', nama: 'Pemeriksaan Poli Spesialis', tarif: 150000, deskripsi: 'Konsultasi dokter spesialis rawat jalan' },
        { kategori: 'RALAN', nama: 'Konsultasi & Skrining Triage IGD', tarif: 75000, deskripsi: 'Skrining triage gawat darurat' },

        // Ranap
        { kategori: 'RANAP', nama: 'Visite Dokter Umum (DPJP)', tarif: 80000, deskripsi: 'Kunjungan rutin dokter penanggung jawab' },
        { kategori: 'RANAP', nama: 'Visite Dokter Spesialis', tarif: 150000, deskripsi: 'Kunjungan dokter spesialis rawat inap' },
        { kategori: 'RANAP', nama: 'Asuhan Keperawatan Harian', tarif: 50000, deskripsi: 'Jasa asuhan keperawatan per hari' },

        // Lab
        { kategori: 'LABORATORIUM', nama: 'Darah Lengkap', tarif: 100000, rujukan: 'P:12-16, W:11.5-15', satuan: 'g/dL', deskripsi: 'Pemeriksaan darah lengkap hematologi' },
        { kategori: 'LABORATORIUM', nama: 'Gula Darah Sewaktu', tarif: 50000, rujukan: '< 140', satuan: 'mg/dL', deskripsi: 'Gula darah acak sewaktu' },
        { kategori: 'LABORATORIUM', nama: 'Kolesterol Total', tarif: 80000, rujukan: '< 200', satuan: 'mg/dL', deskripsi: 'Kadar lemak darah kolesterol' },
        { kategori: 'LABORATORIUM', nama: 'Asam Urat', tarif: 60000, rujukan: 'P:3.4-7.0, W:2.4-5.7', satuan: 'mg/dL', deskripsi: 'Asam urat serum' },

        // Radiologi
        { kategori: 'RADIOLOGI', nama: 'Thorax AP/PA', tarif: 250000, rujukan: '-', satuan: '-', deskripsi: 'Foto rontgen dada dada' },
        { kategori: 'RADIOLOGI', nama: 'USG Abdomen', tarif: 350000, rujukan: '-', satuan: '-', deskripsi: 'Ultrasonography rongga perut' },
        { kategori: 'RADIOLOGI', nama: 'Rontgen Ekstremitas', tarif: 200000, rujukan: '-', satuan: '-', deskripsi: 'Foto tulang kaki atau tangan' },
        { kategori: 'RADIOLOGI', nama: 'CT Scan Kepala', tarif: 1200000, rujukan: '-', satuan: '-', deskripsi: 'Computerized Tomography scan kepala' },

        // Operasi / Paket OK
        { kategori: 'OPERASI', nama: 'Operasi Kecil / Minor', tarif: 2500000, deskripsi: 'Paket tindakan bedah tingkat minor' },
        { kategori: 'OPERASI', nama: 'Operasi Sedang / Medial', tarif: 6000000, deskripsi: 'Paket tindakan bedah tingkat sedang' },
        { kategori: 'OPERASI', nama: 'Operasi Besar / Mayor', tarif: 12000000, deskripsi: 'Paket tindakan bedah tingkat mayor' },
        { kategori: 'OPERASI', nama: 'Persalinan Normal VK', tarif: 3500000, deskripsi: 'Persalinan per vaginam normal di Kamar Bersalin' }
    ]

    for (const tarif of tarifList) {
        const existing = await prisma.tarifLayanan.findFirst({
            where: { nama: tarif.nama, kategori: tarif.kategori }
        })
        if (!existing) {
            await prisma.tarifLayanan.create({ data: tarif })
        } else {
            await prisma.tarifLayanan.update({
                where: { id: existing.id },
                data: {
                    tarif: tarif.tarif,
                    rujukan: tarif.rujukan || null,
                    satuan: tarif.satuan || null,
                    deskripsi: tarif.deskripsi || null
                }
            })
        }
    }

    // 13. Seed Unit Transfusi Darah (UTD)
    console.log('Seeding Blood Transfusion Unit (UTD)...')
    const donor1 = await prisma.donorDarah.upsert({
        where: { no_donor: 'DONOR-2026-0001' },
        update: {},
        create: {
            no_donor: 'DONOR-2026-0001',
            nama_donor: 'Sersan Ahmad',
            nik_donor: '3273250000000001',
            no_telp: '081299998888',
            golongan_darah: 'O',
            rhesus: 'POSITIF',
            tgl_donor: new Date(),
            jumlah_kantong: 1,
            no_kantong: 'BAG-O-991',
            tgl_kadaluarsa: new Date(Date.now() + 35 * 24 * 60 * 60 * 1000),
            tensi_darah: '120/80',
            berat_badan: 72,
            kadar_hb: 14.5,
            kesimpulan_fit: true,
            petugas_nama: 'Apoteker'
        }
    })

    const donor2 = await prisma.donorDarah.upsert({
        where: { no_donor: 'DONOR-2026-0002' },
        update: {},
        create: {
            no_donor: 'DONOR-2026-0002',
            nama_donor: 'Budi Sudarsono',
            nik_donor: '3273250000000002',
            no_telp: '081277776666',
            golongan_darah: 'A',
            rhesus: 'POSITIF',
            tgl_donor: new Date(),
            jumlah_kantong: 1,
            no_kantong: 'BAG-A-992',
            tgl_kadaluarsa: new Date(Date.now() + 35 * 24 * 60 * 60 * 1000),
            tensi_darah: '115/75',
            berat_badan: 68,
            kadar_hb: 13.8,
            kesimpulan_fit: true,
            petugas_nama: 'Apoteker'
        }
    })

    await prisma.penyerahanDarah.upsert({
        where: { no_transaksi: 'TRANSF-2026-0001' },
        update: {},
        create: {
            no_transaksi: 'TRANSF-2026-0001',
            id_pasien_penerima: pasRian.id,
            golongan_darah: 'O',
            rhesus: 'POSITIF',
            no_kantong: 'BAG-O-991',
            jumlah_kantong: 1,
            crossmatch_hasil: 'COMPATIBLE',
            tgl_penyerahan: new Date(),
            status: 'SELESAI',
            dokter_pengirim: 'dr. Budi Santoso',
            petugas_nama: 'Apoteker'
        }
    })

    // 14. Seed Mail Management (Manajemen Surat)
    console.log('Seeding Mail Management (Surat)...')
    const arsip1 = await prisma.arsipSurat.upsert({
        where: { kode_arsip: 'ARS-001' },
        update: {},
        create: {
            kode_arsip: 'ARS-001',
            nama_arsip: 'Arsip Surat Keputusan Direktur',
            lokasi_penyimpanan: 'Lemari A, Rak 1',
            deskripsi: 'Tempat penyimpanan surat keputusan direktur SIMRS harian.'
        }
    })

    const arsip2 = await prisma.arsipSurat.upsert({
        where: { kode_arsip: 'ARS-002' },
        update: {},
        create: {
            kode_arsip: 'ARS-002',
            nama_arsip: 'Arsip Surat Undangan & Kerjasama',
            lokasi_penyimpanan: 'Lemari B, Rak 2',
            deskripsi: 'Penyimpanan surat dinas keluar/masuk undangan dan perjanjian.'
        }
    })

    await prisma.suratMasuk.upsert({
        where: { no_agenda: 'AGD-M-2026-0001' },
        update: {},
        create: {
            no_agenda: 'AGD-M-2026-0001',
            no_surat: '025/UND-DINKES/VI/2026',
            pengirim: 'Dinas Kesehatan Kota Bandung',
            tgl_surat: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
            tgl_terima: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
            perihal: 'Undangan Rapat Evaluasi Akreditasi Faskes',
            kategori: 'UNDANGAN',
            status: 'DISPOSISI',
            id_arsip: arsip2.id,
            disposisi_kepada: 'Direktur Utama',
            petugas_nama: 'Administrator'
        }
    })

    await prisma.suratKeluar.upsert({
        where: { no_agenda: 'AGD-K-2026-0001' },
        update: {},
        create: {
            no_agenda: 'AGD-K-2026-0001',
            no_surat: '101/RS-OUT/VI/2026',
            penerima: 'PT. Kimia Farma Tbk',
            tgl_surat: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
            perihal: 'Pengajuan Penawaran Kerjasama Pengadaan Obat',
            kategori: 'DINAS',
            status: 'TERKIRIM',
            id_arsip: arsip2.id,
            penandatangan: 'Direktur SIMRS',
            petugas_nama: 'Administrator'
        }
    })

    // 15. Seed Library Management (Perpustakaan)
    console.log('Seeding Library Management...')
    const book1 = await prisma.koleksiPustaka.upsert({
        where: { kode_koleksi: 'BOK-001' },
        update: {},
        create: {
            kode_koleksi: 'BOK-001',
            judul: 'Buku Saku Diagnosis Keperawatan',
            pengarang: 'NANDA',
            penerbit: 'EGC',
            tahun_terbit: 2021,
            kategori: 'BUKU',
            isbn_issn: '978-602-271-001-0',
            stok_tersedia: 5,
            lokasi_rak: 'Rak Medis A-1',
            deskripsi: 'Panduan lengkap diagnosis asuhan keperawatan bagi perawat.'
        }
    })

    const ebook1 = await prisma.koleksiPustaka.upsert({
        where: { kode_koleksi: 'EBK-001' },
        update: {},
        create: {
            kode_koleksi: 'EBK-001',
            judul: 'Pedoman Diagnosis & Tatalaksana Klinis RS V1',
            pengarang: 'Komite Medik RS',
            penerbit: 'SIMRS Press',
            tahun_terbit: 2026,
            kategori: 'EBOOK',
            stok_tersedia: 999,
            url_digital: 'https://example.com/pedoman-klinis.pdf',
            deskripsi: 'Ebook pedoman pelayanan klinis (PPK) kedokteran internal.'
        }
    })

    const res1 = await prisma.koleksiPustaka.upsert({
        where: { kode_koleksi: 'RES-001' },
        update: {},
        create: {
            kode_koleksi: 'RES-001',
            judul: 'Analisis Prevalensi Penyakit Degeneratif di Jawa Barat',
            pengarang: 'dr. Budi Santoso',
            penerbit: 'Jurnal Kesehatan Nasional',
            tahun_terbit: 2025,
            kategori: 'PENELITIAN',
            isbn_issn: 'ISSN 2442-5826',
            stok_tersedia: 1,
            url_digital: 'https://example.com/research-budi.pdf',
            deskripsi: 'Penelitian epidemiologis deskriptif penyakit degeneratif.'
        }
    })

    const pegAdmin = await prisma.pegawai.findUnique({ where: { nik: 'PEG-001' } })

    const member1 = await prisma.anggotaPerpustakaan.upsert({
        where: { no_anggota: 'LIB-0001' },
        update: {},
        create: {
            no_anggota: 'LIB-0001',
            nama: 'Rian Hidayat',
            tipe: 'PASIEN',
            id_pasien: pasRian.id,
            status_aktif: true
        }
    })

    let member2Id = ""
    if (pegAdmin) {
        const member2 = await prisma.anggotaPerpustakaan.upsert({
            where: { no_anggota: 'LIB-0002' },
            update: {},
            create: {
                no_anggota: 'LIB-0002',
                nama: 'Administrator',
                tipe: 'PEGAWAI',
                id_pegawai: pegAdmin.id,
                status_aktif: true
            }
        })
        member2Id = member2.id
    }

    if (member2Id) {
        await prisma.peminjamanPustaka.create({
            data: {
                id_anggota: member2Id,
                id_koleksi: book1.id,
                status: 'DIPINJAM',
                petugas_nama: 'Administrator'
            }
        })
    }

    await prisma.inventarisPerpustakaan.upsert({
        where: { kode_inventaris: 'INV-LIB-001' },
        update: {},
        create: {
            kode_inventaris: 'INV-LIB-001',
            nama_barang: 'Rak Buku Kayu Jati',
            kondisi: 'BAIK',
            lokasi: 'Lobby Perpustakaan',
            jumlah: 3
        }
    })

    await prisma.inventarisPerpustakaan.upsert({
        where: { kode_inventaris: 'INV-LIB-002' },
        update: {},
        create: {
            kode_inventaris: 'INV-LIB-002',
            nama_barang: 'Komputer PC Anjungan Pencarian',
            kondisi: 'BAIK',
            lokasi: 'Meja Pencarian Digital',
            jumlah: 2
        }
    })

    // 16. Seed App Settings
    console.log('Seeding Application Settings...')
    const settings = [
        { key: 'hospital_name', value: 'RUMAH SAKIT UMUM SIMRS V1' },
        { key: 'hospital_address', value: 'Jl. Merdeka No. 100, Kota Bandung' },
        { key: 'hospital_phone', value: '(022) 123456' },
        { key: 'rm_prefix', value: 'RM-' },
        { key: 'rm_start_number', value: '0001' },
        { key: 'vedika_endpoint', value: 'https://api.bpjs.go.id/vedika-mock' },
        { key: 'inpatient_daily_fee', value: '50000' }
    ]

    for (const setting of settings) {
        await prisma.appSettings.upsert({
            where: { key: setting.key },
            update: { value: setting.value },
            create: setting
        })
    }

    // 17. Seed App Tracker Logs
    console.log('Seeding Application Action Tracker Logs...')
    await prisma.trackerAplikasi.createMany({
        data: [
            { username: 'admin', role: 'ADMIN', action: 'INIT_APP', details: 'Melakukan inisialisasi awal database SIMRS V1', ip_address: '127.0.0.1' },
            { username: 'dokter1', role: 'DOKTER', action: 'CREATE_EMR', details: 'Membuat resep racikan demam untuk RM-0001 (Rian Hidayat)', ip_address: '192.168.1.10' }
        ]
    })

    console.log('Seed completed successfully.')
}

main()
    .catch((e) => {
        console.error(e)
        process.exit(1)
    })
    .finally(async () => {
        await prisma.$disconnect()
    })
