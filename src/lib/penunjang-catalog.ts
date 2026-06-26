export const PENUNJANG_CATALOG = {
    LABORATORIUM: [
        { nama: "Darah Lengkap", tarif: 100000, rujukan: "P:12-16, W:11.5-15", satuan: "g/dL" },
        { nama: "Gula Darah Sewaktu", tarif: 50000, rujukan: "< 140", satuan: "mg/dL" },
        { nama: "Kolesterol Total", tarif: 80000, rujukan: "< 200", satuan: "mg/dL" },
        { nama: "Asam Urat", tarif: 60000, rujukan: "P:3.4-7.0, W:2.4-5.7", satuan: "mg/dL" }
    ],
    RADIOLOGI: [
        { nama: "Thorax AP/PA", tarif: 250000, rujukan: "-", satuan: "-" },
        { nama: "USG Abdomen", tarif: 350000, rujukan: "-", satuan: "-" },
        { nama: "Rontgen Ekstremitas", tarif: 200000, rujukan: "-", satuan: "-" },
        { nama: "CT Scan Kepala", tarif: 1200000, rujukan: "-", satuan: "-" }
    ]
} as const;

export type PenunjangJenis = keyof typeof PENUNJANG_CATALOG;
export type PenunjangTestItem = typeof PENUNJANG_CATALOG[PenunjangJenis][number];
