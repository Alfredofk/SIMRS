-- CreateTable
CREATE TABLE "Poli" (
    "id" TEXT NOT NULL,
    "nama_poli" TEXT NOT NULL,
    "kode_poli" TEXT NOT NULL,
    "deskripsi" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Poli_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Dokter" (
    "id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "spesialisasi" TEXT NOT NULL,
    "id_poli" TEXT NOT NULL,
    "jadwal" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Dokter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pasien" (
    "id" TEXT NOT NULL,
    "no_rekam_medis" TEXT NOT NULL,
    "nik" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "tgl_lahir" TIMESTAMP(3) NOT NULL,
    "alamat" TEXT,
    "no_telp" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Pasien_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Antrean" (
    "id" TEXT NOT NULL,
    "id_pasien" TEXT NOT NULL,
    "id_poli" TEXT NOT NULL,
    "id_dokter" TEXT NOT NULL,
    "no_antrean" INTEGER NOT NULL,
    "tanggal" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'MENUNGGU',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Antrean_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Poli_kode_poli_key" ON "Poli"("kode_poli");

-- CreateIndex
CREATE UNIQUE INDEX "Pasien_no_rekam_medis_key" ON "Pasien"("no_rekam_medis");

-- CreateIndex
CREATE UNIQUE INDEX "Pasien_nik_key" ON "Pasien"("nik");

-- AddForeignKey
ALTER TABLE "Dokter" ADD CONSTRAINT "Dokter_id_poli_fkey" FOREIGN KEY ("id_poli") REFERENCES "Poli"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Antrean" ADD CONSTRAINT "Antrean_id_pasien_fkey" FOREIGN KEY ("id_pasien") REFERENCES "Pasien"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Antrean" ADD CONSTRAINT "Antrean_id_poli_fkey" FOREIGN KEY ("id_poli") REFERENCES "Poli"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Antrean" ADD CONSTRAINT "Antrean_id_dokter_fkey" FOREIGN KEY ("id_dokter") REFERENCES "Dokter"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
