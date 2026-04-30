const BASE = 'https://ibnux.github.io/data-indonesia'

export interface WilayahItem {
    id: string
    name: string  // perhatikan: field ini "nama" bukan "name" di API ini
}

async function fetchWilayah(url: string): Promise<WilayahItem[]> {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`Gagal fetch: ${res.status}`)
    const data = await res.json()
    // API ibnux pakai field "nama", kita normalisasi ke "name"
    return data.map((item: { id: string; nama: string }) => ({
        id: String(item.id),
        name: item.nama,
    }))
}

export async function getProvinsi(): Promise<WilayahItem[]> {
    return fetchWilayah(`${BASE}/provinsi.json`)
}

export async function getKabupaten(provinsiId: string): Promise<WilayahItem[]> {
    return fetchWilayah(`${BASE}/kabupaten/${provinsiId}.json`)
}

export async function getKecamatan(kabupatenId: string): Promise<WilayahItem[]> {
    return fetchWilayah(`${BASE}/kecamatan/${kabupatenId}.json`)
}

export async function getDesa(kecamatanId: string): Promise<WilayahItem[]> {
    return fetchWilayah(`${BASE}/kelurahan/${kecamatanId}.json`)
}