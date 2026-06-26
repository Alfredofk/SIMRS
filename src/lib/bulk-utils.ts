import * as XLSX from 'xlsx'

export interface GuideLine {
    nama_kolom: string
    tipe: string
    wajib: string
    keterangan: string
}

/**
 * Generates an Excel workbook with a data template sheet, a guidelines sheet, and an optional reference data sheet.
 */
export function downloadExcelTemplate(
    fileName: string,
    sheetName: string,
    sampleRows: any[],
    guideLines: GuideLine[],
    additionalDataSheet?: { name: string; headers: string[]; rows: any[] }
) {
    const workbook = XLSX.utils.book_new()

    // 1. Template Sheet
    const wsData = XLSX.utils.json_to_sheet(sampleRows)
    XLSX.utils.book_append_sheet(workbook, wsData, sheetName)

    // 2. Guide Sheet
    const wsGuide = XLSX.utils.json_to_sheet(guideLines)
    XLSX.utils.book_append_sheet(workbook, wsGuide, "PANDUAN_IMPORT")

    // 3. Reference Sheet (e.g. for listing valid Polikliniks or rooms)
    if (additionalDataSheet) {
        const wsRef = XLSX.utils.json_to_sheet(additionalDataSheet.rows, { header: additionalDataSheet.headers })
        XLSX.utils.book_append_sheet(workbook, wsRef, additionalDataSheet.name)
    }

    // Adjust column widths for better aesthetics
    const sampleKeys = sampleRows[0] ? Object.keys(sampleRows[0]) : []
    const dataCols = sampleKeys.map(key => {
        let maxLen = key.length
        sampleRows.forEach(row => {
            const val = row[key] ? String(row[key]) : ""
            if (val.length > maxLen) maxLen = val.length
        })
        return { wch: Math.max(maxLen + 3, 12) }
    })
    wsData['!cols'] = dataCols

    wsGuide['!cols'] = [
        { wch: 20 }, // nama_kolom
        { wch: 15 }, // tipe
        { wch: 12 }, // wajib
        { wch: 60 }  // keterangan
    ]

    if (additionalDataSheet && additionalDataSheet.rows[0]) {
        const refKeys = Object.keys(additionalDataSheet.rows[0])
        const refCols = refKeys.map(key => ({ wch: Math.max(key.length + 5, 25) }))
        const wsRef = workbook.Sheets[additionalDataSheet.name]
        if (wsRef) {
            wsRef['!cols'] = refCols
        }
    }

    // Write file
    XLSX.writeFile(workbook, fileName)
}
