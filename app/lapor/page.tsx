'use client'

import { useState, Suspense, useRef } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import WilayahSelector from '@/components/WilayahSelector'
import { createClient } from '@/lib/supabase/client'
import type { WilayahItem, KategoriLaporan } from '@/types'

interface WilayahValue {
    provinsi: WilayahItem | null
    kabupaten: WilayahItem | null
    kecamatan: WilayahItem | null
    desa: WilayahItem | null
}

const KATEGORI_OPTIONS: { value: KategoriLaporan; label: string }[] = [
    { value: 'bansos', label: 'Bantuan Sosial' },
    { value: 'anggaran', label: 'Transparansi Anggaran' },
    { value: 'fasilitas', label: 'Fasilitas Rusak' },
]

const ACCEPTED_TYPES = 'image/*,video/*,.pdf'
const MAX_FILE_SIZE_MB = 50

function getFileType(file: File): 'image' | 'video' | 'pdf' | 'unknown' {
    if (file.type.startsWith('image/')) return 'image'
    if (file.type.startsWith('video/')) return 'video'
    if (file.type === 'application/pdf') return 'pdf'
    return 'unknown'
}

function formatFileSize(bytes: number): string {
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/**
 * Panggil NLP API setelah laporan berhasil disimpan.
 * Non-blocking — kegagalan NLP tidak menggagalkan submit.
 */
async function prosesNLP(laporan_id: string): Promise<void> {
    try {
        const res = await fetch('/api/nlp-keluhan', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            // ✅ FIX: key harus "laporan_id", sesuai yang dibaca route NLP
            body: JSON.stringify({ laporan_id }),
        })
        if (!res.ok) {
            console.warn('[NLP] Response tidak OK:', res.status)
            return
        }
        const data = await res.json()
        console.log('[NLP] Hasil:', data.hasil)
    } catch (err) {
        console.warn('[NLP] Gagal (non-critical):', err)
    }
}

function LaporForm() {
    const supabase = createClient()
    const searchParams = useSearchParams()
    const fileInputRef = useRef<HTMLInputElement>(null)

    const kategoriFromUrl = searchParams.get('kategori') as KategoriLaporan | null
    const validKategori: KategoriLaporan[] = ['bansos', 'anggaran', 'fasilitas']
    const initialKategori: KategoriLaporan =
        kategoriFromUrl && validKategori.includes(kategoriFromUrl)
            ? kategoriFromUrl
            : 'bansos'

    const [wilayah, setWilayah] = useState<WilayahValue>({
        provinsi: null,
        kabupaten: null,
        kecamatan: null,
        desa: null,
    })

    const [kategori, setKategori] = useState<KategoriLaporan>(initialKategori)
    const [judul, setJudul] = useState('')
    const [isi, setIsi] = useState('')
    const [buktiFiles, setBuktiFiles] = useState<File[]>([])
    const [previewUrls, setPreviewUrls] = useState<string[]>([])
    const [loading, setLoading] = useState(false)
    const [uploadProgress, setUploadProgress] = useState(0)
    const [error, setError] = useState('')
    const [kodePantau, setKodePantau] = useState('')
    const [copied, setCopied] = useState(false)

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || [])
        if (!files.length) return

        const oversized = files.find(f => f.size > MAX_FILE_SIZE_MB * 1024 * 1024)
        if (oversized) {
            setError(`File "${oversized.name}" terlalu besar. Maksimal ${MAX_FILE_SIZE_MB}MB.`)
            return
        }

        const combined = [...buktiFiles, ...files].slice(0, 3)
        setBuktiFiles(combined)

        const newPreviews = combined.map(f => {
            const type = getFileType(f)
            return (type === 'image' || type === 'video') ? URL.createObjectURL(f) : ''
        })
        setPreviewUrls(newPreviews)
        setError('')
    }

    const removeFile = (index: number) => {
        if (previewUrls[index]) URL.revokeObjectURL(previewUrls[index])
        setBuktiFiles(prev => prev.filter((_, i) => i !== index))
        setPreviewUrls(prev => prev.filter((_, i) => i !== index))
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setError('')

        // Validasi manual
        if (!wilayah.desa) return setError('Pilih desa terlebih dahulu')
        if (!judul.trim()) return setError('Judul wajib diisi')
        if (!isi.trim()) return setError('Isi laporan wajib diisi')

        setLoading(true)
        setUploadProgress(0)

        try {
            // ── 1. Upload semua file bukti ──────────────────────────────
            const buktiUrls: string[] = []

            for (let i = 0; i < buktiFiles.length; i++) {
                const file = buktiFiles[i]
                const ext = file.name.split('.').pop()
                const filename = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`

                const { error: uploadError } = await supabase.storage
                    .from('bukti-laporan')
                    .upload(filename, file, { cacheControl: '3600', upsert: false })

                if (uploadError) throw new Error(`Upload gagal: ${uploadError.message}`)

                const { data } = supabase.storage
                    .from('bukti-laporan')
                    .getPublicUrl(filename)

                buktiUrls.push(data.publicUrl)
                setUploadProgress(Math.round(((i + 1) / Math.max(buktiFiles.length, 1)) * 60))
            }

            setUploadProgress(70)

            // ── 2. Insert laporan ───────────────────────────────────────
            // Catatan penting — selaraskan dengan migration SQL:
            //   • kolom kode unik = "kode_pantau"  (BUKAN "kode_tracking")
            //   • bukti_url       = TEXT[]          (kirim array, bukan string)
            //   • status          = punya DEFAULT 'menunggu', tidak wajib dikirim
            //   • kode_pantau     = punya DEFAULT di DB, tidak perlu generate manual
            const { data: insertedData, error: insertError } = await supabase
                .from('laporan')
                .insert({
                    kategori,
                    judul: judul.trim(),
                    isi: isi.trim(),

                    // ✅ FIX 1: TEXT[] — kirim sebagai array (walaupun kosong)
                    bukti_url: buktiUrls,

                    // ✅ FIX 2: nama kolom "kode_pantau", bukan "kode_tracking"
                    //   Biarkan DB generate via DEFAULT, kita ambil setelah insert
                    //   (tidak perlu generate manual di sisi client)

                    // Wilayah
                    provinsi_id: wilayah.provinsi!.id,
                    provinsi_nama: wilayah.provinsi!.name,
                    kabupaten_id: wilayah.kabupaten!.id,
                    kabupaten_nama: wilayah.kabupaten!.name,
                    kecamatan_id: wilayah.kecamatan!.id,
                    kecamatan_nama: wilayah.kecamatan!.name,
                    desa_id: wilayah.desa.id,
                    desa_nama: wilayah.desa.name,
                })
                // ✅ Ambil kode_pantau yang di-generate DB
                .select('id, kode_pantau')
                .single()

            if (insertError) throw new Error(`Simpan laporan gagal: ${insertError.message}`)
            if (!insertedData) throw new Error('Tidak ada data yang dikembalikan dari database.')

            setUploadProgress(90)

            // ── 3. Proses NLP (non-blocking) ────────────────────────────
            // ✅ FIX 3: kirim laporan_id (bukan keluhan_id)
            prosesNLP(insertedData.id)

            setUploadProgress(100)

            // ✅ Gunakan kode_pantau dari DB
            setKodePantau(insertedData.kode_pantau)

        } catch (err: unknown) {
            console.error('[Submit] Error:', err)
            const message = err instanceof Error ? err.message : 'Gagal mengirim laporan. Coba lagi.'
            setError(message)
        } finally {
            setLoading(false)
            setUploadProgress(0)
        }
    }

    const handleCopy = () => {
        navigator.clipboard.writeText(kodePantau)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
    }

    // ── HALAMAN SUKSES ─────────────────────────────────────────────────
    if (kodePantau) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
                <div className="bg-white rounded-2xl p-8 max-w-md w-full shadow-sm border">
                    <div className="text-center mb-6">
                        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                            <svg className="w-8 h-8 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                        </div>
                        <h2 className="text-xl font-bold">Laporan Terkirim!</h2>
                        <p className="text-sm text-gray-500 mt-1">Simpan kode ini untuk memantau status laporan</p>
                    </div>

                    <div className="bg-gray-50 border-2 border-dashed border-gray-200 rounded-xl p-5 text-center mb-4">
                        <p className="text-xs text-gray-400 uppercase tracking-widest mb-1">Kode Pantau</p>
                        <p className="text-3xl font-black tracking-wider text-gray-800">{kodePantau}</p>
                    </div>

                    <button
                        onClick={handleCopy}
                        className="w-full bg-gray-100 hover:bg-gray-200 py-2.5 rounded-xl mb-3 text-sm font-semibold transition-colors"
                    >
                        {copied ? '✓ Disalin!' : 'Salin Kode'}
                    </button>

                    <Link
                        href={`/cek-laporan?kode=${kodePantau}`}
                        className="block w-full bg-[#8B0000] text-white text-center py-3 rounded-xl font-semibold hover:bg-red-900 transition-colors"
                    >
                        Pantau Status Laporan →
                    </Link>

                    <Link
                        href="/"
                        className="block text-center text-sm text-gray-400 mt-4 hover:text-gray-600"
                    >
                        ← Kembali ke beranda
                    </Link>
                </div>
            </div>
        )
    }

    // ── FORM LAPORAN ───────────────────────────────────────────────────
    return (
        <div className="min-h-screen bg-gray-50">
            <nav className="bg-white border-b px-6 py-4 flex items-center gap-4">
                <Link href="/" className="text-gray-400 hover:text-gray-700 text-sm">
                    ← Beranda
                </Link>
                <span className="text-gray-300">/</span>
                <span className="text-sm font-semibold text-gray-700">Kirim Laporan</span>
            </nav>

            <div className="max-w-2xl mx-auto py-10 px-6">
                <div className="mb-8">
                    <h1 className="text-2xl font-black text-gray-900">Kirim Laporan</h1>
                    <p className="text-gray-500 text-sm mt-1">
                        Laporan bersifat anonim. Identitas kamu tidak disimpan.
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="bg-white p-6 rounded-2xl shadow-sm border space-y-5">

                    {/* Wilayah */}
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">
                            Wilayah <span className="text-red-500">*</span>
                        </label>
                        <WilayahSelector onChange={setWilayah} />
                    </div>

                    {/* Kategori */}
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">
                            Kategori <span className="text-red-500">*</span>
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                            {KATEGORI_OPTIONS.map((opt) => (
                                <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => setKategori(opt.value)}
                                    className={`py-2 px-3 rounded-xl text-sm font-semibold border-2 transition-all ${kategori === opt.value
                                        ? 'border-[#8B0000] bg-red-50 text-[#8B0000]'
                                        : 'border-gray-200 text-gray-500 hover:border-gray-300'
                                        }`}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Judul */}
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">
                            Judul <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            placeholder="Singkat dan jelas, contoh: Dana bansos tidak dibagikan sejak 3 bulan"
                            value={judul}
                            onChange={(e) => setJudul(e.target.value)}
                            maxLength={120}
                            className="w-full border border-gray-200 rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#8B0000]/30 focus:border-[#8B0000]"
                        />
                    </div>

                    {/* Isi */}
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">
                            Detail Laporan <span className="text-red-500">*</span>
                        </label>
                        <textarea
                            placeholder="Ceritakan kejadian secara detail. Kapan? Siapa yang terlibat? Apa dampaknya?"
                            value={isi}
                            onChange={(e) => setIsi(e.target.value)}
                            rows={5}
                            className="w-full border border-gray-200 rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#8B0000]/30 focus:border-[#8B0000] resize-none"
                        />
                    </div>

                    {/* Bukti */}
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">
                            Bukti Foto / Video / Dokumen{' '}
                            <span className="text-gray-400 font-normal">(opsional, maks. 3 file, {MAX_FILE_SIZE_MB}MB per file)</span>
                        </label>

                        <div
                            onClick={() => buktiFiles.length < 3 && fileInputRef.current?.click()}
                            className={`border-2 border-dashed rounded-xl p-5 text-center transition-colors ${buktiFiles.length >= 3
                                ? 'border-gray-200 bg-gray-50 cursor-not-allowed opacity-50'
                                : 'border-gray-200 hover:border-gray-300 bg-gray-50 hover:bg-gray-100 cursor-pointer'
                                } ${buktiFiles.length > 0 ? 'border-[#8B0000]/40 bg-red-50/40' : ''}`}
                        >
                            <div className="flex flex-col items-center gap-1">
                                <div className="flex items-center gap-2 text-gray-400 mb-1">
                                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                                            d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                                            d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                                    </svg>
                                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                                            d="M15 10l4.553-2.069A1 1 0 0121 8.868v6.264a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                                    </svg>
                                </div>
                                <p className="text-sm font-semibold text-gray-600">
                                    {buktiFiles.length < 3 ? 'Klik untuk tambah foto/video' : 'Maksimal 3 file'}
                                </p>
                                <p className="text-xs text-gray-400">JPG, PNG, MP4, MOV, PDF</p>
                            </div>
                        </div>

                        <input
                            ref={fileInputRef}
                            type="file"
                            accept={ACCEPTED_TYPES}
                            multiple
                            onChange={handleFileChange}
                            className="hidden"
                            disabled={buktiFiles.length >= 3}
                        />

                        {buktiFiles.length > 0 && (
                            <div className="mt-3 grid grid-cols-3 gap-2">
                                {buktiFiles.map((file, i) => {
                                    const type = getFileType(file)
                                    return (
                                        <div key={i} className="relative group rounded-xl overflow-hidden border border-gray-200 bg-gray-50">
                                            {type === 'image' && previewUrls[i] && (
                                                <img src={previewUrls[i]} alt={file.name} className="w-full h-24 object-cover" />
                                            )}
                                            {type === 'video' && previewUrls[i] && (
                                                <video src={previewUrls[i]} className="w-full h-24 object-cover" muted />
                                            )}
                                            {(type === 'pdf' || type === 'unknown') && (
                                                <div className="w-full h-24 flex flex-col items-center justify-center gap-1">
                                                    <svg className="w-8 h-8 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                                                            d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                                    </svg>
                                                    <span className="text-xs text-gray-500 truncate w-full text-center px-1">
                                                        {file.name}
                                                    </span>
                                                </div>
                                            )}
                                            {type === 'video' && (
                                                <span className="absolute top-1 left-1 bg-black/60 text-white text-[10px] px-1.5 py-0.5 rounded-md font-semibold">
                                                    VIDEO
                                                </span>
                                            )}
                                            <div className="px-1.5 py-1 bg-white border-t border-gray-100">
                                                <p className="text-[10px] text-gray-400 truncate">{formatFileSize(file.size)}</p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => removeFile(i)}
                                                className="absolute top-1 right-1 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-xs font-bold"
                                            >
                                                ×
                                            </button>
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </div>

                    {error && (
                        <div className="bg-red-50 border border-red-200 rounded-xl p-3">
                            <p className="text-red-600 text-sm">{error}</p>
                        </div>
                    )}

                    {loading && uploadProgress > 0 && (
                        <div className="space-y-1">
                            <div className="flex justify-between text-xs text-gray-500">
                                <span>
                                    {uploadProgress < 70 ? 'Mengupload bukti...' :
                                        uploadProgress < 90 ? 'Menyimpan laporan...' :
                                            'Memproses...'}
                                </span>
                                <span>{uploadProgress}%</span>
                            </div>
                            <div className="w-full bg-gray-100 rounded-full h-1.5">
                                <div
                                    className="bg-[#8B0000] h-1.5 rounded-full transition-all duration-300"
                                    style={{ width: `${uploadProgress}%` }}
                                />
                            </div>
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-[#8B0000] text-white py-3 rounded-xl font-bold text-sm hover:bg-red-900 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                    >
                        {loading ? (
                            <span className="flex items-center justify-center gap-2">
                                <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                                </svg>
                                Mengirim...
                            </span>
                        ) : 'Kirim Laporan'}
                    </button>

                    <p className="text-xs text-gray-400 text-center">
                        Dengan mengirim laporan, kamu menyetujui bahwa informasi ini akurat sesuai pengetahuanmu.
                    </p>
                </form>
            </div>
        </div>
    )
}

export default function LaporPage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <p className="text-gray-400">Memuat...</p>
            </div>
        }>
            <LaporForm />
        </Suspense>
    )
}