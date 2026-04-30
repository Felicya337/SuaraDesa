import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export default async function DashboardInspektoratPage() {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) redirect('/auth/login')

    const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single()

    if (!profile || profile.role !== 'inspektorat') redirect('/dashboard/bpd')

    // Ambil semua laporan yang dieskalasi di wilayah kecamatan/kabupaten ini
    const { data: laporan } = await supabase
        .from('laporan')
        .select('*')
        .eq('kecamatan_id', profile.kode_wilayah)
        .in('status', ['dieskalasi', 'diproses', 'selesai'])
        .order('eskalasi_at', { ascending: false })

    return (
        <div className="min-h-screen bg-gray-50">
            <header className="bg-white border-b border-gray-200 px-6 py-4">
                <div className="max-w-5xl mx-auto">
                    <h1 className="font-bold text-gray-900">Dashboard Inspektorat</h1>
                    <p className="text-sm text-gray-500">{profile.nama_instansi} · {profile.nama_wilayah}</p>
                </div>
            </header>

            <div className="max-w-5xl mx-auto px-6 py-8">
                <div className="mb-6">
                    <h2 className="text-lg font-semibold text-gray-900">Laporan Dieskalasi</h2>
                    <p className="text-sm text-gray-500 mt-1">
                        Laporan dari desa di wilayahmu yang tidak ditanggapi BPD dalam 7 hari
                    </p>
                </div>

                <div className="space-y-4">
                    {(!laporan || laporan.length === 0) && (
                        <div className="text-center text-gray-400 py-16">Tidak ada laporan yang dieskalasi</div>
                    )}
                    {laporan?.map(l => (
                        <div key={l.id} className="bg-white rounded-xl border border-amber-200 p-6">
                            <div className="flex items-center gap-2 mb-2 flex-wrap">
                                <span className="text-xs bg-amber-100 text-amber-700 font-medium px-2 py-0.5 rounded-full">
                                    ⚠ Dieskalasi
                                </span>
                                <span className="text-xs text-gray-500">{l.desa_nama} · {l.kecamatan_nama}</span>
                            </div>
                            <h3 className="font-semibold text-gray-900">{l.judul}</h3>
                            <p className="text-sm text-gray-500 mt-1">{l.isi}</p>
                            {l.bukti_url && (
                                <a href={l.bukti_url} target="_blank" className="text-xs text-blue-600 hover:underline mt-2 block">
                                    Lihat bukti →
                                </a>
                            )}
                            <p className="text-xs text-gray-400 mt-3">
                                Dilaporkan: {new Date(l.created_at).toLocaleDateString('id-ID')} ·
                                Dieskalasi: {l.eskalasi_at ? new Date(l.eskalasi_at).toLocaleDateString('id-ID') : '-'}
                            </p>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    )
}