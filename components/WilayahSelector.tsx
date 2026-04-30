'use client'

import { useState, useEffect } from 'react'
import { getProvinsi, getKabupaten, getKecamatan, getDesa } from '@/lib/wilayah'
import type { WilayahItem } from '@/types'

interface WilayahValue {
    provinsi: WilayahItem | null
    kabupaten: WilayahItem | null
    kecamatan: WilayahItem | null
    desa: WilayahItem | null
}

interface Props {
    onChange: (value: WilayahValue) => void
}

export default function WilayahSelector({ onChange }: Props) {
    const [provinsiList, setProvinsiList] = useState<WilayahItem[]>([])
    const [kabupatenList, setKabupatenList] = useState<WilayahItem[]>([])
    const [kecamatanList, setKecamatanList] = useState<WilayahItem[]>([])
    const [desaList, setDesaList] = useState<WilayahItem[]>([])

    const [loadingLevel, setLoadingLevel] = useState<'provinsi' | 'kabupaten' | 'kecamatan' | 'desa' | null>(null)
    const [error, setError] = useState('')

    const [selected, setSelected] = useState<WilayahValue>({
        provinsi: null,
        kabupaten: null,
        kecamatan: null,
        desa: null,
    })

    useEffect(() => {
        setLoadingLevel('provinsi')
        setError('')
        getProvinsi()
            .then(setProvinsiList)
            .catch(() => setError('Gagal memuat provinsi. Coba refresh halaman.'))
            .finally(() => setLoadingLevel(null))
    }, [])

    const handleProvinsi = async (e: React.ChangeEvent<HTMLSelectElement>) => {
        const id = e.target.value
        const item = provinsiList.find(p => p.id === id) || null

        const next: WilayahValue = { provinsi: item, kabupaten: null, kecamatan: null, desa: null }
        setSelected(next)
        setKabupatenList([])
        setKecamatanList([])
        setDesaList([])
        setError('')
        onChange(next)

        if (!item) return

        setLoadingLevel('kabupaten')
        try {
            const data = await getKabupaten(item.id)
            setKabupatenList(data)
        } catch {
            setError('Gagal memuat kabupaten')
        } finally {
            setLoadingLevel(null)
        }
    }

    const handleKabupaten = async (e: React.ChangeEvent<HTMLSelectElement>) => {
        const id = e.target.value
        const item = kabupatenList.find(k => k.id === id) || null

        const next: WilayahValue = { ...selected, kabupaten: item, kecamatan: null, desa: null }
        setSelected(next)
        setKecamatanList([])
        setDesaList([])
        setError('')
        onChange(next)

        if (!item) return

        setLoadingLevel('kecamatan')
        try {
            const data = await getKecamatan(item.id)
            setKecamatanList(data)
        } catch {
            setError('Gagal memuat kecamatan')
        } finally {
            setLoadingLevel(null)
        }
    }

    const handleKecamatan = async (e: React.ChangeEvent<HTMLSelectElement>) => {
        const id = e.target.value
        const item = kecamatanList.find(k => k.id === id) || null

        const next: WilayahValue = { ...selected, kecamatan: item, desa: null }
        setSelected(next)
        setDesaList([])
        setError('')
        onChange(next)

        if (!item) return

        setLoadingLevel('desa')
        try {
            const data = await getDesa(item.id)
            setDesaList(data)
        } catch {
            setError('Gagal memuat desa')
        } finally {
            setLoadingLevel(null)
        }
    }

    const handleDesa = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const item = desaList.find(d => d.id === e.target.value) || null
        const next: WilayahValue = { ...selected, desa: item }
        setSelected(next)
        onChange(next)
    }

    // Ganti focus-ring dari green → merah gelap (#8B0000) sesuai tema lapor page
    const cls = (disabled: boolean) =>
        `w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#8B0000]/30 focus:border-[#8B0000] transition-colors ${disabled
            ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed'
            : 'border-gray-200 bg-white text-gray-900 hover:border-gray-300'
        }`

    return (
        <div className="space-y-3">
            {error && (
                <div className="text-red-600 text-sm bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                    {error}
                </div>
            )}

            {/* Provinsi */}
            <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                    Provinsi{loadingLevel === 'provinsi' && <span className="text-gray-400 font-normal"> (memuat...)</span>}
                </label>
                <select
                    className={cls(loadingLevel === 'provinsi')}
                    value={selected.provinsi?.id || ''}
                    onChange={handleProvinsi}
                    disabled={loadingLevel === 'provinsi'}
                >
                    <option value="">-- Pilih Provinsi --</option>
                    {provinsiList.map(p => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                </select>
            </div>

            {/* Kabupaten */}
            <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                    Kabupaten / Kota{loadingLevel === 'kabupaten' && <span className="text-gray-400 font-normal"> (memuat...)</span>}
                </label>
                <select
                    className={cls(!selected.provinsi || loadingLevel === 'kabupaten')}
                    value={selected.kabupaten?.id || ''}
                    onChange={handleKabupaten}
                    disabled={!selected.provinsi || loadingLevel === 'kabupaten'}
                >
                    <option value="">-- Pilih Kabupaten --</option>
                    {kabupatenList.map(k => (
                        <option key={k.id} value={k.id}>{k.name}</option>
                    ))}
                </select>
            </div>

            {/* Kecamatan */}
            <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                    Kecamatan{loadingLevel === 'kecamatan' && <span className="text-gray-400 font-normal"> (memuat...)</span>}
                </label>
                <select
                    className={cls(!selected.kabupaten || loadingLevel === 'kecamatan')}
                    value={selected.kecamatan?.id || ''}
                    onChange={handleKecamatan}
                    disabled={!selected.kabupaten || loadingLevel === 'kecamatan'}
                >
                    <option value="">-- Pilih Kecamatan --</option>
                    {kecamatanList.map(k => (
                        <option key={k.id} value={k.id}>{k.name}</option>
                    ))}
                </select>
            </div>

            {/* Desa */}
            <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                    Desa / Kelurahan{loadingLevel === 'desa' && <span className="text-gray-400 font-normal"> (memuat...)</span>}
                </label>
                <select
                    className={cls(!selected.kecamatan || loadingLevel === 'desa')}
                    value={selected.desa?.id || ''}
                    onChange={handleDesa}
                    disabled={!selected.kecamatan || loadingLevel === 'desa'}
                >
                    <option value="">-- Pilih Desa --</option>
                    {desaList.map(d => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                </select>
            </div>
        </div>
    )
}