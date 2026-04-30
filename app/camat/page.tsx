'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

const kategoriLabel: Record<string, string> = {
    jalan_rusak: '🛣️ Jalan Rusak',
    bansos: '🤝 Bansos',
    anggaran: '💰 Anggaran',
    lainnya: '📋 Lainnya',
}

const statusConfig: Record<string, { label: string; color: string }> = {
    masuk: { label: 'Menunggu Respons', color: 'bg-yellow-100 text-yellow-700' },
    diproses: { label: 'Diproses', color: 'bg-blue-100 text-blue-700' },
    selesai: { label: 'Selesai', color: 'bg-green-100 text-green-700' },
    dieskalasi_camat: { label: 'Di Camat', color: 'bg-orange-100 text-orange-700' },
    dieskalasi_inspektorat: { label: 'Di Inspektorat', color: 'bg-red-100 text-red-700' },
    investigasi: { label: 'Investigasi', color: 'bg-purple-100 text-purple-700' },
}

function hitungHari(createdAt: string) {
    const diff = Date.now() - new Date(createdAt).getTime()
    return Math.floor(diff / (1000 * 60 * 60 * 24))
}

export default function CamatPage() {
    const router = useRouter()
    const supabase = createClient()

    const [profile, setProfile] = useState<any>(null)
    const [laporan, setLaporan] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [updating, setUpdating] = useState<string | null>(null)
    const [filter, setFilter] = useState('semua')
    const [authChecked, setAuthChecked] = useState(false)

    useEffect(() => {
        checkAuth()
    }, [])

    async function checkAuth() {
        const { data: { user } } = await supabase.auth.getUser()

        if (!user) {
            router.push('/auth/login')
            return
        }

        const { data: prof } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', user.id)
            .single()

        if (!prof || prof.role !== 'camat') {
            router.push('/auth/login')
            return
        }

        if (prof.status === 'pending') {
            router.push('/auth/pending')
            return
        }

        setProfile(prof)
        setAuthChecked(true)
        fetchLaporan(prof.kode_wilayah)
    }

    async function fetchLaporan(kodeKecamatan: string) {
        setLoading(true)

        // Ambil semua desa di kecamatan ini
        const { data: desaList } = await supabase
            .from('desa')
            .select('id')
            .eq('kode_kecamatan', kodeKecamatan)

        if (!desaList || desaList.length === 0) {
            setLaporan([])
            setLoading(false)
            return
        }

        const desaIds = desaList.map((d) => d.id)

        // Ambil laporan yang sudah dieskalasi ke camat atau lebih
        const { data } = await supabase
            .from('laporan')
            .select('*')
            .in('desa_id', desaIds)
            .in('status', ['dieskalasi_camat', 'dieskalasi_inspektorat', 'investigasi', 'selesai'])
            .order('created_at', { ascending: false })

        setLaporan(data || [])
        setLoading(false)
    }

    async function updateStatus(id: string, status: string) {
        setUpdating(id)
        await supabase
            .from('laporan')
            .update({ status, updated_at: new Date().toISOString() })
            .eq('id', id)
        setLaporan((prev) =>
            prev.map((l) => (l.id === id ? { ...l, status } : l))
        )
        setUpdating(null)
    }

    async function handleLogout() {
        await supabase.auth.signOut()
        router.push('/auth/login')
    }

    const filtered = filter === 'semua'
        ? laporan
        : laporan.filter((l) => l.status === filter)

    const diCamat = laporan.filter((l) => l.status === 'dieskalasi_camat').length
    const diteruskan = laporan.filter((l) => l.status === 'dieskalasi_inspektorat').length

    if (!authChecked) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <p className="text-gray-400">Memeriksa akses...</p>
            </div>
        )
    }

    return (
        <main className="min-h-screen bg-gray-50 p-4">
            <div className="max-w-2xl mx-auto">

                {/* Header */}
                <div className="pt-8 pb-4 flex items-center justify-between">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-800">Panel Camat</h1>
                        <p className="text-gray-500 text-sm">{profile?.nama_instansi} · {profile?.nama_wilayah}</p>
                    </div>
                    <button
                        onClick={handleLogout}
                        className="text-sm text-gray-400 hover:text-gray-600"
                    >
                        Keluar
                    </button>
                </div>

                {/* Info alur */}
                <div className="bg-orange-50 border border-orange-200 rounded-2xl p-4 mb-4 text-xs text-orange-700">
                    <strong>⚖️ Peran Camat:</strong> Menerima eskalasi laporan dari BPD yang tidak ditanggapi desa selama 14 hari.
                    Camat dapat menindaklanjuti atau meneruskan ke Inspektorat Kabupaten jika diperlukan investigasi formal.
                </div>

                {/* Alert laporan masuk */}
                {diCamat > 0 && (
                    <div className="bg-red-50 border border-red-300 rounded-2xl p-4 mb-4 flex gap-3">
                        <span className="text-2xl">📨</span>
                        <div>
                            <p className="font-semibold text-red-700">
                                {diCamat} laporan perlu ditindaklanjuti
                            </p>
                            <p className="text-xs text-red-500 mt-0.5">
                                Dieskalasi dari BPD — desa tidak merespons dalam 14 hari
                            </p>
                        </div>
                    </div>
                )}

                {/* Stats */}
                <div className="grid grid-cols-4 gap-2 mb-4">
                    {[
                        { label: 'Total', value: laporan.length, color: 'text-gray-700' },
                        { label: 'Di Camat', value: diCamat, color: 'text-orange-600' },
                        { label: 'Diteruskan', value: diteruskan, color: 'text-red-600' },
                        { label: 'Selesai', value: laporan.filter(l => l.status === 'selesai').length, color: 'text-green-600' },
                    ].map((s) => (
                        <div key={s.label} className="bg-white rounded-2xl p-3 shadow-sm text-center">
                            <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
                            <p className="text-xs text-gray-400">{s.label}</p>
                        </div>
                    ))}
                </div>

                {/* Filter */}
                <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
                    {[
                        { value: 'semua', label: 'Semua' },
                        { value: 'dieskalasi_camat', label: '📨 Di Camat' },
                        { value: 'dieskalasi_inspektorat', label: '🚨 Diteruskan' },
                        { value: 'selesai', label: '✅ Selesai' },
                    ].map((f) => (
                        <button
                            key={f.value}
                            onClick={() => setFilter(f.value)}
                            className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition ${filter === f.value
                                    ? 'bg-orange-600 text-white'
                                    : 'bg-white text-gray-600 border border-gray-200'
                                }`}
                        >
                            {f.label}
                        </button>
                    ))}
                </div>

                {/* List laporan */}
                {loading ? (
                    <div className="text-center py-12 text-gray-400">Memuat laporan...</div>
                ) : filtered.length === 0 ? (
                    <div className="text-center py-12 text-gray-400">
                        <p className="text-4xl mb-2">📭</p>
                        <p>Tidak ada laporan di kategori ini</p>
                    </div>
                ) : (
                    <div className="space-y-3 pb-8">
                        {filtered.map((item) => {
                            const hari = hitungHari(item.created_at)
                            return (
                                <div
                                    key={item.id}
                                    className={`bg-white rounded-2xl shadow-sm p-5 border-l-4 ${item.status === 'dieskalasi_camat' ? 'border-orange-500' :
                                            item.status === 'dieskalasi_inspektorat' ? 'border-red-500' :
                                                item.status === 'investigasi' ? 'border-purple-500' :
                                                    item.status === 'selesai' ? 'border-green-500' :
                                                        'border-gray-200'
                                        }`}
                                >
                                    {/* Top */}
                                    <div className="flex justify-between items-start mb-2">
                                        <span className="text-sm font-medium text-gray-600">
                                            {kategoriLabel[item.kategori] || item.kategori}
                                        </span>
                                        <span className={`text-xs px-2 py-1 rounded-full font-medium ${statusConfig[item.status]?.color}`}>
                                            {statusConfig[item.status]?.label}
                                        </span>
                                    </div>

                                    {/* Deskripsi */}
                                    <p className="text-sm text-gray-700 leading-relaxed mb-3 line-clamp-3">
                                        {item.deskripsi}
                                    </p>

                                    {/* Foto */}
                                    {item.foto_url && (
                                        <img
                                            src={item.foto_url}
                                            alt="Bukti"
                                            className="w-full h-32 object-cover rounded-xl mb-3"
                                        />
                                    )}

                                    {/* Footer */}
                                    <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                                        <div>
                                            <p className="text-xs text-gray-400">
                                                {new Date(item.created_at).toLocaleDateString('id-ID', {
                                                    day: 'numeric', month: 'short', year: 'numeric'
                                                })}
                                            </p>
                                            <p className="text-xs text-gray-400 mt-0.5">
                                                {hari} hari sejak dilaporkan
                                            </p>
                                        </div>

                                        {/* Action buttons */}
                                        <div className="flex gap-2">
                                            {item.status === 'dieskalasi_camat' && (
                                                <>
                                                    <button
                                                        onClick={() => updateStatus(item.id, 'selesai')}
                                                        disabled={updating === item.id}
                                                        className="text-xs bg-green-600 text-white px-3 py-1.5 rounded-xl hover:bg-green-700 transition disabled:opacity-50"
                                                    >
                                                        ✅ Selesai
                                                    </button>
                                                    <button
                                                        onClick={() => updateStatus(item.id, 'dieskalasi_inspektorat')}
                                                        disabled={updating === item.id}
                                                        className="text-xs bg-red-600 text-white px-3 py-1.5 rounded-xl hover:bg-red-700 transition disabled:opacity-50"
                                                    >
                                                        🚨 → Inspektorat
                                                    </button>
                                                </>
                                            )}
                                            {item.status === 'dieskalasi_inspektorat' && (
                                                <span className="text-xs text-red-500 font-medium">
                                                    Diteruskan ke Inspektorat Kabupaten
                                                </span>
                                            )}
                                            {item.status === 'selesai' && (
                                                <span className="text-xs text-green-500 font-medium">
                                                    ✅ Sudah diselesaikan
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    {updating === item.id && (
                                        <p className="text-xs text-orange-600 mt-1 text-right">Menyimpan...</p>
                                    )}
                                </div>
                            )
                        })}
                    </div>
                )}
            </div>
        </main>
    )
}