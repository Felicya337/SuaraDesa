'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

const roleLabel: Record<string, string> = {
    operator_desa: '🏢 Operator Desa',
    bpd: '🏛️ BPD',
    camat: '🏙️ Camat',
    inspektorat: '🔎 Inspektorat',
}

const statusConfig: Record<string, { label: string; color: string }> = {
    pending: { label: 'Menunggu Verifikasi', color: 'bg-yellow-100 text-yellow-700' },
    aktif: { label: 'Aktif', color: 'bg-green-100 text-green-700' },
    ditolak: { label: 'Ditolak', color: 'bg-red-100 text-red-700' },
}

// Helper: ambil nama wilayah sesuai role
function getNamaWilayah(item: any): string {
    if (item.role === 'operator_desa' || item.role === 'bpd') {
        return item.desa_nama || item.kecamatan_nama || '-'
    }
    if (item.role === 'camat') return item.kecamatan_nama || '-'
    if (item.role === 'inspektorat') return item.kabupaten_nama || '-'
    return item.kode_wilayah || '-'
}

export default function AdminPage() {
    const router = useRouter()
    const supabase = createClient()  // ✅ FIX

    const [profiles, setProfiles] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [updating, setUpdating] = useState<string | null>(null)
    const [filter, setFilter] = useState('pending')
    const [authChecked, setAuthChecked] = useState(false)
    const [stats, setStats] = useState({
        total: 0, pending: 0, aktif: 0, ditolak: 0
    })

    useEffect(() => {
        checkAuth()
    }, [])

    async function checkAuth() {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) { router.push('/auth/login'); return }

        const { data: prof } = await supabase
            .from('profiles')
            .select('role, status')
            .eq('id', user.id)
            .single()

        if (!prof || prof.role !== 'admin') {
            router.push('/')
            return
        }

        setAuthChecked(true)
        fetchProfiles()
    }

    async function fetchProfiles() {
        setLoading(true)
        const { data } = await supabase
            .from('profiles')
            .select('*')
            .neq('role', 'admin')           // ✅ jangan tampilkan akun admin sendiri
            .order('created_at', { ascending: false })

        const all = data || []
        setProfiles(all)
        setStats({
            total: all.length,
            pending: all.filter(p => p.status === 'pending').length,
            aktif: all.filter(p => p.status === 'aktif').length,
            ditolak: all.filter(p => p.status === 'ditolak').length,
        })
        setLoading(false)
    }

    async function updateStatus(id: string, newStatus: string) {
        setUpdating(id)
        const { error } = await supabase
            .from('profiles')
            .update({ status: newStatus })
            .eq('id', id)

        if (!error) {
            setProfiles((prev) =>
                prev.map((p) => (p.id === id ? { ...p, status: newStatus } : p))
            )
            // Recalculate stats
            setStats((prev) => {
                const profile = profiles.find(p => p.id === id)
                if (!profile) return prev
                const oldStatus = profile.status as string
                return {
                    ...prev,
                    [oldStatus]: Math.max(0, (prev as any)[oldStatus] - 1),
                    [newStatus]: (prev as any)[newStatus] + 1,
                }
            })
        }
        setUpdating(null)
    }

    async function handleLogout() {
        await supabase.auth.signOut()
        router.push('/auth/login')
    }

    const filtered = filter === 'semua'
        ? profiles
        : profiles.filter((p) => p.status === filter)

    if (!authChecked) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <p className="text-gray-400">Memeriksa akses...</p>
            </div>
        )
    }

    return (
        <main className="min-h-screen bg-gray-50 p-4">
            <div className="max-w-3xl mx-auto">

                {/* Header */}
                <div className="pt-8 pb-4 flex items-center justify-between">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-800">Panel Admin</h1>
                        <p className="text-gray-500 text-sm">Verifikasi akun petugas SuaraDesa</p>
                    </div>
                    <button
                        onClick={handleLogout}
                        className="text-sm text-gray-400 hover:text-gray-600"
                    >
                        Keluar
                    </button>
                </div>

                {/* Alert pending */}
                {stats.pending > 0 && (
                    <div className="bg-yellow-50 border border-yellow-300 rounded-2xl p-4 mb-4 flex gap-3">
                        <span className="text-2xl">⏳</span>
                        <div>
                            <p className="font-semibold text-yellow-700">
                                {stats.pending} akun menunggu verifikasi
                            </p>
                            <p className="text-xs text-yellow-600 mt-0.5">
                                Verifikasi segera agar petugas bisa mulai bertugas
                            </p>
                        </div>
                    </div>
                )}

                {/* Stats */}
                <div className="grid grid-cols-4 gap-2 mb-4">
                    {[
                        { label: 'Total', value: stats.total, color: 'text-gray-700' },
                        { label: 'Pending', value: stats.pending, color: 'text-yellow-600' },
                        { label: 'Aktif', value: stats.aktif, color: 'text-green-600' },
                        { label: 'Ditolak', value: stats.ditolak, color: 'text-red-600' },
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
                        { value: 'pending', label: '⏳ Pending' },
                        { value: 'aktif', label: '✅ Aktif' },
                        { value: 'ditolak', label: '❌ Ditolak' },
                        { value: 'semua', label: 'Semua' },
                    ].map((f) => (
                        <button
                            key={f.value}
                            onClick={() => setFilter(f.value)}
                            className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition ${filter === f.value
                                    ? 'bg-gray-800 text-white'
                                    : 'bg-white text-gray-600 border border-gray-200'
                                }`}
                        >
                            {f.label}
                        </button>
                    ))}
                </div>

                {/* List akun */}
                {loading ? (
                    <div className="text-center py-12 text-gray-400">Memuat data...</div>
                ) : filtered.length === 0 ? (
                    <div className="text-center py-12 text-gray-400">
                        <p className="text-4xl mb-2">📭</p>
                        <p>Tidak ada akun di kategori ini</p>
                    </div>
                ) : (
                    <div className="space-y-3 pb-8">
                        {filtered.map((item) => (
                            <div
                                key={item.id}
                                className={`bg-white rounded-2xl shadow-sm p-5 border-l-4 ${item.status === 'pending' ? 'border-yellow-400' :
                                        item.status === 'aktif' ? 'border-green-500' :
                                            'border-red-400'
                                    }`}
                            >
                                {/* Top */}
                                <div className="flex justify-between items-start mb-3">
                                    <div>
                                        <span className="text-sm font-bold text-gray-800">
                                            {roleLabel[item.role] || item.role}
                                        </span>
                                        <p className="text-xs text-gray-400 mt-0.5">
                                            {new Date(item.created_at).toLocaleDateString('id-ID', {
                                                day: 'numeric', month: 'long', year: 'numeric',
                                                hour: '2-digit', minute: '2-digit'
                                            })}
                                        </p>
                                    </div>
                                    <span className={`text-xs px-2 py-1 rounded-full font-medium ${statusConfig[item.status]?.color}`}>
                                        {statusConfig[item.status]?.label}
                                    </span>
                                </div>

                                {/* Detail */}
                                <div className="grid grid-cols-2 gap-3 mb-4">
                                    <div className="bg-gray-50 rounded-xl p-3">
                                        <p className="text-xs text-gray-400 mb-1">Nama Instansi</p>
                                        <p className="text-sm font-semibold text-gray-700">{item.nama_instansi}</p>
                                    </div>
                                    <div className="bg-gray-50 rounded-xl p-3">
                                        <p className="text-xs text-gray-400 mb-1">Wilayah</p>
                                        {/* ✅ FIX: pakai helper getNamaWilayah, bukan nama_wilayah */}
                                        <p className="text-sm font-semibold text-gray-700">{getNamaWilayah(item)}</p>
                                    </div>
                                    <div className="bg-gray-50 rounded-xl p-3">
                                        <p className="text-xs text-gray-400 mb-1">Kabupaten</p>
                                        <p className="text-sm font-semibold text-gray-700">{item.kabupaten_nama || '-'}</p>
                                    </div>
                                    <div className="bg-gray-50 rounded-xl p-3">
                                        <p className="text-xs text-gray-400 mb-1">Provinsi</p>
                                        <p className="text-sm font-semibold text-gray-700">{item.provinsi_nama || '-'}</p>
                                    </div>
                                    <div className="bg-gray-50 rounded-xl p-3 col-span-2">
                                        <p className="text-xs text-gray-400 mb-1">Kode Wilayah</p>
                                        <p className="text-sm font-mono text-gray-700">{item.kode_wilayah}</p>
                                    </div>
                                </div>

                                {/* Actions */}
                                {item.status === 'pending' && (
                                    <div className="flex gap-3">
                                        <button
                                            onClick={() => updateStatus(item.id, 'aktif')}
                                            disabled={updating === item.id}
                                            className="flex-1 bg-green-600 text-white py-2.5 rounded-xl text-sm font-bold hover:bg-green-700 transition disabled:opacity-50"
                                        >
                                            {updating === item.id ? 'Menyimpan...' : '✅ Verifikasi & Aktifkan'}
                                        </button>
                                        <button
                                            onClick={() => updateStatus(item.id, 'ditolak')}
                                            disabled={updating === item.id}
                                            className="flex-1 bg-red-50 text-red-600 border border-red-200 py-2.5 rounded-xl text-sm font-bold hover:bg-red-100 transition disabled:opacity-50"
                                        >
                                            ❌ Tolak
                                        </button>
                                    </div>
                                )}

                                {item.status === 'aktif' && (
                                    <button
                                        onClick={() => updateStatus(item.id, 'ditolak')}
                                        disabled={updating === item.id}
                                        className="w-full bg-gray-100 text-gray-600 py-2.5 rounded-xl text-sm font-bold hover:bg-gray-200 transition disabled:opacity-50"
                                    >
                                        Nonaktifkan Akun
                                    </button>
                                )}

                                {item.status === 'ditolak' && (
                                    <button
                                        onClick={() => updateStatus(item.id, 'aktif')}
                                        disabled={updating === item.id}
                                        className="w-full bg-green-50 text-green-600 border border-green-200 py-2.5 rounded-xl text-sm font-bold hover:bg-green-100 transition disabled:opacity-50"
                                    >
                                        Aktifkan Kembali
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </main>
    )
}