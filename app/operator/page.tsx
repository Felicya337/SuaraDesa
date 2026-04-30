'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

interface Laporan {
    id: string
    judul: string
    isi: string
    status: 'pending' | 'proses' | 'selesai' | 'eskalasi'
    foto_url?: string
    skor_urgensi: number
    created_at: string
}

export default function OperatorPage() {
    const supabase = createClient()
    const [laporanList, setLaporanList] = useState<Laporan[]>([])

    // Fungsi update status via Dropdown
    async function updateStatus(id: string, newStatus: string) {
        const { error } = await supabase
            .from('laporan')
            .update({ status: newStatus })
            .eq('id', id)

        if (!error) fetchLaporan()
    }

    async function fetchLaporan() {
        const { data } = await supabase.from('laporan').select('*').order('created_at', { ascending: false })
        setLaporanList(data || [])
    }

    useEffect(() => { fetchLaporan() }, [])

    return (
        <main className="p-8 bg-[#FAFAFA] min-h-screen">
            <h1 className="text-2xl font-black mb-8 text-[#8B0000]">PANEL OPERATOR DESA</h1>

            <div className="grid gap-6">
                {laporanList.map((lp) => (
                    <div key={lp.id} className="bg-white p-6 rounded-[2rem] shadow-sm border border-gray-100">
                        <div className="flex justify-between items-start mb-4">
                            <div>
                                <h3 className="font-bold text-lg">{lp.judul}</h3>
                                <p className="text-gray-400 text-[10px] uppercase font-bold tracking-widest">User Anonim • {lp.id.slice(0, 8)}</p>
                            </div>

                            {/* Dropdown Status */}
                            <select
                                value={lp.status}
                                onChange={(e) => updateStatus(lp.id, e.target.value)}
                                className="bg-gray-50 border-none rounded-xl px-4 py-2 text-xs font-bold outline-none ring-1 ring-gray-100"
                            >
                                <option value="pending">⏳ Menunggu</option>
                                <option value="proses">🚧 Sedang Diproses</option>
                                <option value="selesai">✅ Selesai</option>
                            </select>
                        </div>

                        <p className="text-gray-600 text-sm mb-4 italic">"{lp.isi}"</p>

                        {/* Bukti Foto Anonim */}
                        {lp.foto_url && (
                            <div className="mb-4">
                                <p className="text-[9px] font-black text-gray-400 mb-2 uppercase">Lampiran Bukti:</p>
                                <img
                                    src={lp.foto_url}
                                    className="w-40 h-28 object-cover rounded-2xl border-4 border-gray-50 hover:scale-105 transition-transform cursor-pointer"
                                    onClick={() => window.open(lp.foto_url, '_blank')}
                                />
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </main>
    )
}