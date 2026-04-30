// ========================
// ENUM / UNION TYPES
// ========================

export type KategoriLaporan = 'bansos' | 'anggaran' | 'fasilitas'

/**
 * StatusLaporan — diselaraskan dengan statusMap di NLP route
 *
 * Flow normal  : menunggu → diterima → diproses → selesai
 * Flow eskalasi: menunggu → eskalasi_bpd → eskalasi_camat → eskalasi_inspektorat → selesai
 *
 * 'dieskalasi' dipertahankan untuk kompatibilitas data lama.
 */
export type StatusLaporan =
    | 'menunggu'
    | 'diterima'
    | 'diproses'
    | 'selesai'
    | 'dieskalasi'          // legacy — data lama
    | 'eskalasi_bpd'        // level 1 — NLP: kewenangan kecamatan
    | 'eskalasi_camat'      // level 2 — NLP: kewenangan kabupaten
    | 'eskalasi_inspektorat' // level 3 — NLP: kewenangan provinsi

export type RolePengguna = 'bpd' | 'inspektorat'

/** Kewenangan penanganan laporan berdasarkan analisis NLP */
export type KategoriKewenangan = 'desa' | 'kecamatan' | 'kabupaten' | 'provinsi'

export type TingkatUrgensi = 'tinggi' | 'sedang' | 'rendah'

// ========================
// WILAYAH (API)
// ========================

export interface WilayahItem {
    id: string
    name: string
}

// ========================
// MAIN ENTITY TYPES
// ========================

export interface Laporan {
    id: string
    kategori: KategoriLaporan
    judul: string
    isi: string

    /**
     * bukti_url — TEXT[] di database (array URL)
     * Diisi saat submit laporan, bisa kosong array jika tidak ada bukti.
     */
    bukti_url: string[]

    status: StatusLaporan
    kode_tracking: string

    // Wilayah
    provinsi_id: string
    provinsi_nama: string
    kabupaten_id: string
    kabupaten_nama: string
    kecamatan_id: string
    kecamatan_nama: string
    desa_id: string
    desa_nama: string

    // Tracking waktu
    created_at: string
    updated_at: string
    eskalasi_at: string | null
    ditanggapi_at: string | null
    deadline_at: string | null

    // Relasi BPD
    tanggapan_bpd: string | null
    bpd_id: string | null

    // ========================
    // Kolom NLP (diisi otomatis oleh /api/nlp-keluhan)
    // ========================
    urgensi: TingkatUrgensi | null
    skor_urgensi: number | null         // 1–100
    kewenangan: KategoriKewenangan | null
    kata_kunci: string[] | null
    sla_hari: number | null
    level_eskalasi: number | null       // 0=desa, 1=kecamatan, 2=kabupaten, 3=provinsi
    nlp_processed: boolean
    nlp_at: string | null
}

// ========================
// INSERT TYPE (CREATE DATA)
// ========================

/**
 * Kolom yang diisi user saat submit laporan.
 * Kolom sistem (id, status, tracking waktu, NLP) di-exclude — diisi otomatis.
 */
export type InsertLaporan = Omit<
    Laporan,
    // Kolom sistem
    | 'id'
    | 'status'
    | 'created_at'
    | 'updated_at'
    | 'eskalasi_at'
    | 'ditanggapi_at'
    | 'deadline_at'
    | 'tanggapan_bpd'
    | 'bpd_id'
    // Kolom NLP (diisi oleh NLP route setelah insert)
    | 'urgensi'
    | 'skor_urgensi'
    | 'kewenangan'
    | 'kata_kunci'
    | 'sla_hari'
    | 'level_eskalasi'
    | 'nlp_processed'
    | 'nlp_at'
>

// ========================
// UPDATE TYPE
// ========================

/** Update oleh BPD / admin untuk merespons laporan */
export type UpdateLaporan = Partial<
    Pick<
        Laporan,
        | 'status'
        | 'tanggapan_bpd'
        | 'ditanggapi_at'
        | 'bpd_id'
        | 'eskalasi_at'
        | 'level_eskalasi'
        | 'deadline_at'
    >
>

/** Update kolom NLP — dipakai eksklusif oleh /api/nlp-keluhan */
export type UpdateLaporanNLP = Partial<
    Pick<
        Laporan,
        | 'urgensi'
        | 'skor_urgensi'
        | 'kewenangan'
        | 'kata_kunci'
        | 'sla_hari'
        | 'level_eskalasi'
        | 'status'
        | 'deadline_at'
        | 'eskalasi_at'
        | 'nlp_processed'
        | 'nlp_at'
    >
>

// ========================
// NLP RESULT TYPE
// ========================

/**
 * Struktur JSON yang dikembalikan oleh Claude di /api/nlp-keluhan.
 * Disatukan di sini agar bisa di-import dari route maupun komponen lain.
 */
export interface NLPResult {
    kewenangan: KategoriKewenangan
    alasan_kewenangan: string
    urgensi: TingkatUrgensi
    alasan_urgensi: string
    sla_hari: number
    kata_kunci: string[]
    skor_urgensi: number    // 1–100
}

// ========================
// PROFILE (USER)
// ========================

export interface Profile {
    id: string
    role: RolePengguna
    nama_instansi: string
    kode_wilayah: string
    nama_wilayah: string
    created_at: string
}