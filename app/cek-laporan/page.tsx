'use client'

import { useState, useEffect, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

// ================================================================
// Selaraskan dengan StatusLaporan di types/index.ts
// ================================================================
const STATUS_INFO: Record<string, { label: string; color: string; bg: string; icon: string; desc: string }> = {
    menunggu: {
        label: 'Menunggu Tanggapan',
        color: 'text-gray-700',
        bg: 'bg-gray-100',
        icon: '🕐',
        desc: 'Laporan sudah diterima sistem. Operator desa belum merespons.',
    },
    diterima: {
        label: 'Diterima Operator',
        color: 'text-blue-700',
        bg: 'bg-blue-50',
        icon: '📋',
        desc: 'Operator desa sudah membaca dan menerima laporan ini.',
    },
    diproses: {
        label: 'Sedang Diproses',
        color: 'text-amber-700',
        bg: 'bg-amber-50',
        icon: '⚙️',
        desc: 'Laporan sedang ditindaklanjuti oleh petugas.',
    },
    selesai: {
        label: 'Selesai',
        color: 'text-green-700',
        bg: 'bg-green-50',
        icon: '✅',
        desc: 'Laporan telah selesai ditangani.',
    },
    // Legacy
    dieskalasi: {
        label: 'Dieskalasi',
        color: 'text-orange-700',
        bg: 'bg-orange-50',
        icon: '⬆️',
        desc: 'Laporan diteruskan ke tingkat yang lebih tinggi.',
    },
    // Status eskalasi baru (dari NLP route)
    eskalasi_bpd: {
        label: 'Eskalasi ke BPD',
        color: 'text-orange-700',
        bg: 'bg-orange-50',
        icon: '⬆️',
        desc: 'Laporan belum ditangani operator, diteruskan ke BPD desa.',
    },
    eskalasi_camat: {
        label: 'Eskalasi ke Camat',
        color: 'text-red-700',
        bg: 'bg-red-50',
        icon: '🔺',
        desc: 'Laporan belum ditangani BPD, diteruskan ke Kecamatan.',
    },
    eskalasi_inspektorat: {
        label: 'Eskalasi ke Inspektorat',
        color: 'text-[#8B0000]',
        bg: 'bg-red-50',
        icon: '🚨',
        desc: 'Laporan diteruskan ke Inspektorat untuk penanganan lebih lanjut.',
    },
}

const KATEGORI_LABEL: Record<string, string> = {
    bansos: 'Bantuan Sosial',
    anggaran: 'Transparansi Anggaran',
    fasilitas: 'Fasilitas Rusak',
}

const URGENSI_BADGE: Record<string, { label: string; cls: string }> = {
    tinggi: { label: 'Urgensi Tinggi', cls: 'bg-red-100 text-red-700' },
    sedang: { label: 'Urgensi Sedang', cls: 'bg-amber-100 text-amber-700' },
    rendah: { label: 'Urgensi Rendah', cls: 'bg-gray-100 text-gray-600' },
}

// Komponen timeline tanggapan per level
function TanggapanItem({
    level,
    icon,
    nama,
    tanggapan,
    waktu,
}: {
    level: string
    icon: string
    nama: string
    tanggapan: string | null
    waktu: string | null
}) {
    if (!tanggapan) return null
    return (
        <div className="flex gap-3">
            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-sm">
                {icon}
            </div>
            <div className="flex-1">
                <p className="text-xs font-semibold text-gray-500 mb-0.5">{nama}</p>
                <p className="text-sm text-gray-800 bg-gray-50 border rounded-xl px-3 py-2">{tanggapan}</p>
                {waktu && (
                    <p className="text-xs text-gray-400 mt-1">
                        {new Date(waktu).toLocaleDateString('id-ID', {
                            day: 'numeric', month: 'long', year: 'numeric',
                            hour: '2-digit', minute: '2-digit',
                        })}
                    </p>
                )}
            </div>
        </div>
    )
}

function CekLaporanContent() {
    const searchParams = useSearchParams()
    const supabase = createClient()

    const [kode, setKode] = useState('')
    const [laporan, setLaporan] = useState<Record<string, any> | null>(null)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [sudahCari, setSudahCari] = useState(false)

    useEffect(() => {
        const kodeUrl = searchParams.get('kode')
        if (kodeUrl) {
            setKode(kodeUrl)
            cariLaporan(kodeUrl)
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    const cariLaporan = async (kodeInput?: string) => {
        const kodeCari = (kodeInput ?? kode).trim().toUpperCase()
        if (!kodeCari) return setError('Masukkan kode pantau')

        setLoading(true)
        setError('')
        setSudahCari(true)
        setLaporan(null)

        try {
            const { data, error: fetchError } = await supabase
                .from('laporan')
                .select('*')
                // ✅ FIX: nama kolom di DB adalah "kode_pantau", bukan "kode_tracking"
                .eq('kode_pantau', kodeCari)
                .maybeSingle()

            if (fetchError) throw new Error(fetchError.message)
            if (!data) return setError('Laporan tidak ditemukan. Periksa kode yang kamu masukkan.')
            setLaporan(data)
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Terjadi kesalahan')
        } finally {
            setLoading(false)
        }
    }

    const statusInfo = laporan
        ? (STATUS_INFO[laporan.status] ?? STATUS_INFO['menunggu'])
        : null

    // Progress bar eskalasi (0–3)
    const levelLabels = ['Desa', 'BPD', 'Camat', 'Inspektorat']
    const levelEskalasi: number = laporan?.level_eskalasi ?? 0

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Navbar mini */}
            <nav className="bg-white border-b px-6 py-4 flex items-center gap-4">
                <Link href="/" className="text-gray-400 hover:text-gray-700 text-sm">
                    ← Beranda
                </Link>
                <span className="text-gray-300">/</span>
                <span className="text-sm font-semibold text-gray-700">Cek Status Laporan</span>
            </nav>

            <div className="max-w-lg mx-auto py-10 px-6">

                <div className="mb-8">
                    <h1 className="text-2xl font-black text-gray-900">Cek Status Laporan</h1>
                    <p className="text-gray-500 text-sm mt-1">
                        Masukkan kode pantau yang kamu terima saat mengirim laporan.
                    </p>
                </div>

                {/* Form pencarian */}
                <div className="bg-white rounded-2xl border shadow-sm p-5 mb-6">
                    <div className="flex gap-2">
                        <input
                            type="text"
                            value={kode}
                            onChange={e => setKode(e.target.value.toUpperCase())}
                            onKeyDown={e => e.key === 'Enter' && cariLaporan()}
                            placeholder="Contoh: AB12CD34"
                            maxLength={8}
                            className="flex-1 border border-gray-200 rounded-xl px-3 py-2.5 text-sm font-mono tracking-wider focus:outline-none focus:ring-2 focus:ring-[#8B0000]/30 focus:border-[#8B0000]"
                        />
                        <button
                            onClick={() => cariLaporan()}
                            disabled={loading}
                            className="bg-[#8B0000] text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-red-900 disabled:opacity-60 transition-colors"
                        >
                            {loading ? (
                                <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                                </svg>
                            ) : 'Cari'}
                        </button>
                    </div>

                    {error && (
                        <p className="text-red-600 text-sm mt-3 bg-red-50 border border-red-100 rounded-xl px-3 py-2">
                            {error}
                        </p>
                    )}
                </div>

                {/* Hasil laporan */}
                {laporan && statusInfo && (
                    <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">

                        {/* Status banner */}
                        <div className={`px-5 py-4 ${statusInfo.bg}`}>
                            <div className="flex items-start gap-3">
                                <span className="text-xl">{statusInfo.icon}</span>
                                <div>
                                    <p className={`font-bold text-sm ${statusInfo.color}`}>{statusInfo.label}</p>
                                    <p className={`text-xs mt-0.5 ${statusInfo.color} opacity-80`}>{statusInfo.desc}</p>
                                </div>
                            </div>
                        </div>

                        <div className="p-5 space-y-5">

                            {/* Kode + Judul */}
                            <div>
                                <p className="text-xs text-gray-400 font-mono mb-1 tracking-widest">
                                    KODE PANTAU: {laporan.kode_pantau}
                                </p>
                                <p className="font-bold text-gray-900">{laporan.judul}</p>
                            </div>

                            {/* Meta info */}
                            <div className="grid grid-cols-2 gap-3 text-sm">
                                <div className="bg-gray-50 rounded-xl px-3 py-2">
                                    <p className="text-xs text-gray-400 mb-0.5">Kategori</p>
                                    <p className="font-semibold text-gray-700">
                                        {KATEGORI_LABEL[laporan.kategori] ?? laporan.kategori}
                                    </p>
                                </div>
                                <div className="bg-gray-50 rounded-xl px-3 py-2">
                                    <p className="text-xs text-gray-400 mb-0.5">Wilayah</p>
                                    <p className="font-semibold text-gray-700">{laporan.desa_nama}</p>
                                </div>
                                <div className="bg-gray-50 rounded-xl px-3 py-2">
                                    <p className="text-xs text-gray-400 mb-0.5">Dilaporkan</p>
                                    <p className="font-semibold text-gray-700">
                                        {new Date(laporan.created_at).toLocaleDateString('id-ID', {
                                            day: 'numeric', month: 'long', year: 'numeric',
                                        })}
                                    </p>
                                </div>
                                {laporan.deadline_at && (
                                    <div className="bg-gray-50 rounded-xl px-3 py-2">
                                        <p className="text-xs text-gray-400 mb-0.5">Batas Penanganan</p>
                                        <p className="font-semibold text-gray-700">
                                            {new Date(laporan.deadline_at).toLocaleDateString('id-ID', {
                                                day: 'numeric', month: 'long', year: 'numeric',
                                            })}
                                        </p>
                                    </div>
                                )}
                            </div>

                            {/* Badge urgensi + kewenangan dari NLP */}
                            {laporan.nlp_processed && (
                                <div className="flex flex-wrap gap-2">
                                    {laporan.urgensi && URGENSI_BADGE[laporan.urgensi] && (
                                        <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${URGENSI_BADGE[laporan.urgensi].cls}`}>
                                            {URGENSI_BADGE[laporan.urgensi].label}
                                        </span>
                                    )}
                                    {laporan.kewenangan && (
                                        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700">
                                            Kewenangan: {laporan.kewenangan.charAt(0).toUpperCase() + laporan.kewenangan.slice(1)}
                                        </span>
                                    )}
                                    {laporan.kata_kunci && laporan.kata_kunci.length > 0 && (
                                        laporan.kata_kunci.slice(0, 3).map((kw: string) => (
                                            <span key={kw} className="text-xs px-2.5 py-1 rounded-full bg-gray-100 text-gray-500">
                                                {kw}
                                            </span>
                                        ))
                                    )}
                                </div>
                            )}

                            {/* Progress level eskalasi */}
                            <div>
                                <p className="text-xs font-semibold text-gray-500 mb-2">Level Penanganan</p>
                                <div className="flex items-center gap-1">
                                    {levelLabels.map((label, i) => (
                                        <div key={label} className="flex items-center flex-1">
                                            <div className={`flex-1 h-1.5 rounded-full transition-colors ${i <= levelEskalasi ? 'bg-[#8B0000]' : 'bg-gray-200'}`} />
                                            {i < levelLabels.length - 1 && <div className="w-1" />}
                                        </div>
                                    ))}
                                </div>
                                <div className="flex justify-between mt-1">
                                    {levelLabels.map((label, i) => (
                                        <p key={label} className={`text-[10px] ${i <= levelEskalasi ? 'text-[#8B0000] font-semibold' : 'text-gray-400'}`}>
                                            {label}
                                        </p>
                                    ))}
                                </div>
                            </div>

                            {/* Tanggapan timeline */}
                            {(laporan.tanggapan_operator || laporan.tanggapan_bpd ||
                                laporan.tanggapan_camat || laporan.tanggapan_inspektorat) && (
                                    <div>
                                        <p className="text-xs font-semibold text-gray-500 mb-3">Riwayat Tanggapan</p>
                                        <div className="space-y-3">
                                            <TanggapanItem
                                                level="operator"
                                                icon="🏘️"
                                                nama="Operator Desa"
                                                tanggapan={laporan.tanggapan_operator}
                                                waktu={laporan.operator_at}
                                            />
                                            <TanggapanItem
                                                level="bpd"
                                                icon="🏛️"
                                                nama="BPD"
                                                tanggapan={laporan.tanggapan_bpd}
                                                waktu={laporan.bpd_at}
                                            />
                                            <TanggapanItem
                                                level="camat"
                                                icon="🏢"
                                                nama="Kecamatan"
                                                tanggapan={laporan.tanggapan_camat}
                                                waktu={laporan.camat_at}
                                            />
                                            <TanggapanItem
                                                level="inspektorat"
                                                icon="🔍"
                                                nama="Inspektorat"
                                                tanggapan={laporan.tanggapan_inspektorat}
                                                waktu={laporan.inspektorat_at}
                                            />
                                        </div>
                                    </div>
                                )}

                            {/* Bukti file */}
                            {laporan.bukti_url && laporan.bukti_url.length > 0 && (
                                <div>
                                    <p className="text-xs font-semibold text-gray-500 mb-2">
                                        Bukti ({laporan.bukti_url.length} file)
                                    </p>
                                    <div className="grid grid-cols-3 gap-2">
                                        {laporan.bukti_url.map((url: string, i: number) => {
                                            const isImage = /\.(jpg|jpeg|png|webp|gif)(\?|$)/i.test(url)
                                            const isPdf = /\.pdf(\?|$)/i.test(url)
                                            return (
                                                <a
                                                    key={i}
                                                    href={url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="block rounded-xl overflow-hidden border border-gray-200 hover:border-[#8B0000] transition-colors"
                                                >
                                                    {isImage ? (
                                                        <img src={url} alt={`Bukti ${i + 1}`} className="w-full h-20 object-cover" />
                                                    ) : (
                                                        <div className="w-full h-20 flex flex-col items-center justify-center bg-gray-50 gap-1">
                                                            <span className="text-2xl">{isPdf ? '📄' : '🎥'}</span>
                                                            <span className="text-[10px] text-gray-400">
                                                                {isPdf ? 'PDF' : 'Video'}
                                                            </span>
                                                        </div>
                                                    )}
                                                </a>
                                            )
                                        })}
                                    </div>
                                </div>
                            )}

                        </div>
                    </div>
                )}

                {/* Empty state */}
                {!sudahCari && (
                    <div className="text-center text-gray-400 py-12">
                        <p className="text-4xl mb-3">🔍</p>
                        <p className="text-sm">Masukkan kode pantau untuk melihat status laporan</p>
                    </div>
                )}

                {sudahCari && !laporan && !loading && !error && (
                    <div className="text-center text-gray-400 py-12">
                        <p className="text-4xl mb-3">📭</p>
                        <p className="text-sm">Laporan tidak ditemukan</p>
                    </div>
                )}

                <div className="text-center mt-8">
                    <Link href="/" className="text-sm text-gray-400 hover:text-gray-600">
                        ← Kembali ke beranda
                    </Link>
                </div>
            </div>
        </div>
    )
}

export default function Page() {
    return (
        <Suspense fallback={
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <p className="text-gray-400">Memuat...</p>
            </div>
        }>
            <CekLaporanContent />
        </Suspense>
    )
}