'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Laporan, Profile, StatusLaporan } from '@/types'
import { formatDistanceToNow } from 'date-fns'
import { id } from 'date-fns/locale'
import * as XLSX from 'xlsx'

const STATUS_OPTIONS: { value: StatusLaporan; label: string; color: string }[] = [
    { value: 'menunggu', label: '🟡 Menunggu', color: 'bg-gray-100 text-gray-700' },
    { value: 'diterima', label: '🔵 Diterima', color: 'bg-blue-100 text-blue-700' },
    { value: 'diproses', label: '🚧 Diproses', color: 'bg-amber-100 text-amber-700' },
    { value: 'selesai', label: '✅ Selesai', color: 'bg-green-100 text-green-700' },
]

const KATEGORI_LABEL: Record<string, string> = {
    bansos: 'Bantuan Sosial',
    anggaran: 'Transparansi Anggaran',
    fasilitas: 'Fasilitas Rusak',
}

interface Props {
    profile: Profile
    laporan: Laporan[]
}

export default function LaporanBPDClient({ profile, laporan: initialLaporan }: Props) {
    const supabase = createClient()
    const [laporan, setLaporan] = useState(initialLaporan)
    const [updating, setUpdating] = useState<string | null>(null)
    const [expandedId, setExpandedId] = useState<string | null>(null)

    // Fungsi Ekspor Excel
    const handleExport = () => {
        const dataToExport = laporan.map(l => ({
            Tanggal: new Date(l.created_at).toLocaleDateString('id-ID'),
            Judul: l.judul,
            Kategori: KATEGORI_LABEL[l.kategori] || l.kategori,
            Status: l.status.toUpperCase(),
            Isi: l.isi,
            Tanggapan: l.tanggapan_bpd || '-'
        }))
        const worksheet = XLSX.utils.json_to_sheet(dataToExport)
        const workbook = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(workbook, worksheet, "Laporan BPD")
        XLSX.writeFile(workbook, `Laporan_BPD_${profile.nama_wilayah}.xlsx`)
    }

    const updateStatus = async (id: string, status: StatusLaporan) => {
        setUpdating(id)
        const { error } = await supabase
            .from('laporan')
            .update({ status, bpd_id: profile.id, ditanggapi_at: new Date().toISOString() })
            .eq('id', id)

        if (!error) {
            setLaporan(prev => prev.map(l => l.id === id ? { ...l, status } : l))
        }
        setUpdating(null)
    }

    return (
        <div className="min-h-screen bg-gray-50 pb-20">
            <header className="bg-white border-b border-gray-200 px-6 py-4 sticky top-0 z-10 shadow-sm">
                <div className="max-w-5xl mx-auto flex items-center justify-between">
                    <div>
                        <h1 className="font-black text-gray-900 tracking-tight">DASHBOARD BPD</h1>
                        <p className="text-[10px] uppercase font-bold text-gray-400">{profile.nama_instansi} • {profile.nama_wilayah}</p>
                    </div>
                    <div className="flex gap-3">
                        <button onClick={handleExport} className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-emerald-700 transition flex items-center gap-2">
                            📥 Ekspor Excel
                        </button>
                        <form action="/api/auth/signout" method="post">
                            <button className="bg-red-50 text-red-500 px-4 py-2 rounded-xl text-xs font-bold hover:bg-red-100 transition" type="submit">Keluar</button>
                        </form>
                    </div>
                </div>
            </header>

            <div className="max-w-5xl mx-auto px-6 py-8">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                    {STATUS_OPTIONS.map(s => (
                        <div key={s.value} className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
                            <p className="text-2xl font-black text-gray-800">{laporan.filter(l => l.status === s.value).length}</p>
                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mt-1">{s.label.split(' ')[1]}</p>
                        </div>
                    ))}
                </div>

                <div className="space-y-4">
                    {laporan.map(l => {
                        const statusInfo = STATUS_OPTIONS.find(s => s.value === l.status)!
                        const isOpen = expandedId === l.id

                        return (
                            <div key={l.id} className={`bg-white rounded-[2rem] border transition-all ${isOpen ? 'ring-2 ring-blue-500 shadow-xl' : 'border-gray-100'}`}>
                                {/* Header Card (Klik untuk Detail) */}
                                <div onClick={() => setExpandedId(isOpen ? null : l.id)} className="p-6 cursor-pointer flex justify-between items-start">
                                    <div className="flex-1">
                                        <div className="flex gap-2 mb-2">
                                            <span className={`text-[10px] font-black px-3 py-1 rounded-full uppercase ${statusInfo.color}`}>
                                                {statusInfo.label}
                                            </span>
                                            <span className="text-[10px] font-black bg-gray-100 text-gray-500 px-3 py-1 rounded-full uppercase">
                                                {KATEGORI_LABEL[l.kategori]}
                                            </span>
                                        </div>
                                        <h3 className="font-bold text-gray-900 text-lg leading-tight">{l.judul}</h3>
                                        <p className="text-xs text-gray-400 mt-1 font-medium">
                                            Laporan Anonim • {formatDistanceToNow(new Date(l.created_at), { addSuffix: true, locale: id })}
                                        </p>
                                    </div>

                                    {/* Dropdown Status */}
                                    <select
                                        value={l.status}
                                        onClick={(e) => e.stopPropagation()}
                                        onChange={(e) => updateStatus(l.id, e.target.value as StatusLaporan)}
                                        disabled={updating === l.id}
                                        className="text-xs font-bold bg-gray-50 border-none rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                                    >
                                        {STATUS_OPTIONS.map(opt => (
                                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                                        ))}
                                    </select>
                                </div>

                                {/* Expanded Detail */}
                                {isOpen && (
                                    <div className="px-6 pb-6 pt-2 border-t border-gray-50 animate-in fade-in slide-in-from-top-2">
                                        <div className="bg-gray-50 rounded-2xl p-5 mb-4">
                                            <p className="text-[10px] font-black text-gray-400 uppercase mb-2">Isi Laporan:</p>
                                            <p className="text-sm text-gray-700 leading-relaxed italic">"{l.isi}"</p>
                                        </div>

                                        {l.bukti_url && (
                                            <div className="mb-4">
                                                <p className="text-[10px] font-black text-gray-400 uppercase mb-2">Bukti Lampiran (Anonim):</p>
                                                <img
                                                    src={l.bukti_url}
                                                    alt="Bukti"
                                                    className="w-full max-h-64 object-cover rounded-2xl border-4 border-white shadow-sm hover:scale-[1.01] transition-transform cursor-zoom-in"
                                                    onClick={() => window.open(l.bukti_url, '_blank')}
                                                />
                                            </div>
                                        )}

                                        <div className="flex justify-end pt-4">
                                            <button onClick={() => setExpandedId(null)} className="text-xs font-bold text-gray-400 hover:text-gray-600 uppercase">Tutup Detail</button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )
                    })}
                </div>
            </div>
        </div>
    )
}