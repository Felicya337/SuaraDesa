// app/api/nlp-keluhan/route.ts
// Dipanggil secara non-blocking setelah laporan berhasil disimpan
// Membaca dari & menulis ke tabel `laporan` (bukan `keluhan`)

import { createClient } from '@supabase/supabase-js'
import Anthropic from '@anthropic-ai/sdk'
import { NextRequest, NextResponse } from 'next/server'

// Service role — bisa bypass RLS, hanya dipakai di server
const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL as string,
    process.env.SUPABASE_SERVICE_ROLE_KEY as string
)

const anthropic = new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY as string,
})

// ----------------------------------------------------------------
// Tipe hasil analisis NLP
// ----------------------------------------------------------------
interface NLPResult {
    kewenangan: 'desa' | 'kecamatan' | 'kabupaten' | 'provinsi'
    alasan_kewenangan: string
    urgensi: 'tinggi' | 'sedang' | 'rendah'
    alasan_urgensi: string
    sla_hari: number          // NLP bisa override default 14 hari
    kata_kunci: string[]
    skor_urgensi: number      // 1–100
}

// ----------------------------------------------------------------
// Prompt builder
// ----------------------------------------------------------------
function buildPrompt(judul: string, isi: string, lokasi: string): string {
    return `Kamu adalah sistem NLP pemerintah daerah Indonesia.
Analisis laporan warga berikut dan kembalikan HANYA JSON valid, tanpa teks tambahan, tanpa markdown.

Judul: "${judul}"
Detail: "${isi}"
Lokasi: "${lokasi}"

Format JSON persis seperti ini:
{
  "kewenangan": "desa atau kecamatan atau kabupaten atau provinsi",
  "alasan_kewenangan": "alasan singkat 1 kalimat",
  "urgensi": "tinggi atau sedang atau rendah",
  "alasan_urgensi": "alasan singkat 1 kalimat",
  "sla_hari": 14,
  "kata_kunci": ["kata1", "kata2", "kata3"],
  "skor_urgensi": 75
}

Panduan kewenangan:
- desa      : jalan setapak, saluran desa, fasilitas dusun, balai desa
- kecamatan : fasilitas kecamatan, pasar kecamatan
- kabupaten : jalan kabupaten, jembatan kabupaten, puskesmas, irigasi sekunder, PJU
- provinsi  : jalan provinsi, jembatan lintas kabupaten, RS provinsi, irigasi primer

Panduan urgensi & SLA:
- tinggi  : bahaya jiwa, akses lumpuh, dampak banyak orang → sla_hari: 3–7
- sedang  : mengganggu aktivitas harian, kerusakan signifikan → sla_hari: 14
- rendah  : gangguan minor, estetika → sla_hari: 30

Khusus: jika kewenangan bukan "desa", naikkan level eskalasi awal sesuai hierarki.`
}

// ----------------------------------------------------------------
// POST /api/nlp-keluhan
// Body: { laporan_id: string }
// ----------------------------------------------------------------
export async function POST(req: NextRequest) {
    try {
        const body = await req.json()
        const { laporan_id } = body

        if (!laporan_id) {
            return NextResponse.json({ error: 'laporan_id wajib diisi' }, { status: 400 })
        }

        // 1. Ambil laporan dari DB
        const { data: laporan, error: fetchError } = await supabase
            .from('laporan')
            .select('id, judul, isi, kecamatan_nama, kabupaten_nama, provinsi_nama')
            .eq('id', laporan_id)
            .single()

        if (fetchError || !laporan) {
            return NextResponse.json({ error: 'Laporan tidak ditemukan' }, { status: 404 })
        }

        const lokasi = [laporan.kecamatan_nama, laporan.kabupaten_nama, laporan.provinsi_nama]
            .filter(Boolean)
            .join(', ')

        // 2. Kirim ke Claude
        const response = await anthropic.messages.create({
            model: 'claude-sonnet-4-20250514',
            max_tokens: 512,
            messages: [
                {
                    role: 'user',
                    content: buildPrompt(laporan.judul ?? '', laporan.isi ?? '', lokasi),
                },
            ],
        })

        // 3. Parse JSON dari respons Claude
        const rawText = response.content
            .filter((b) => b.type === 'text')
            .map((b) => (b.type === 'text' ? b.text : ''))
            .join('')

        const cleaned = rawText.replace(/```json|```/g, '').trim()
        const hasil: NLPResult = JSON.parse(cleaned)

        // 4. Tentukan level_eskalasi awal berdasarkan kewenangan NLP
        //    desa=0, kecamatan=1, kabupaten=2 (langsung ke camat/inspektorat), provinsi=3
        const levelMap: Record<NLPResult['kewenangan'], number> = {
            desa: 0,
            kecamatan: 1,
            kabupaten: 2,
            provinsi: 3,
        }
        const levelAwal = levelMap[hasil.kewenangan] ?? 0

        // Status awal berdasarkan level
        const statusMap: Record<number, string> = {
            0: 'menunggu',
            1: 'eskalasi_bpd',      // Camat tangani langsung (level 1 skip ke camat)
            2: 'eskalasi_camat',    // Kabupaten = langsung ke camat
            3: 'eskalasi_inspektorat',
        }

        // Hitung deadline berdasarkan SLA dari NLP
        const deadlineAt = new Date(Date.now() + hasil.sla_hari * 24 * 60 * 60 * 1000).toISOString()

        // 5. Update laporan dengan hasil NLP
        const { error: updateError } = await supabase
            .from('laporan')
            .update({
                // Kolom NLP
                urgensi: hasil.urgensi,
                skor_urgensi: hasil.skor_urgensi,
                kewenangan: hasil.kewenangan,
                kata_kunci: hasil.kata_kunci,
                sla_hari: hasil.sla_hari,
                nlp_processed: true,
                nlp_at: new Date().toISOString(),
                // Level eskalasi awal (NLP bisa langsung loncat level)
                level_eskalasi: levelAwal,
                status: statusMap[levelAwal] ?? 'menunggu',
                deadline_at: deadlineAt,
                // Jika langsung eskalasi, catat waktunya
                eskalasi_at: levelAwal > 0 ? new Date().toISOString() : null,
            })
            .eq('id', laporan_id)

        if (updateError) {
            console.error('[NLP] Supabase update error:', updateError)
            return NextResponse.json({ error: 'Gagal menyimpan hasil NLP' }, { status: 500 })
        }

        return NextResponse.json({ success: true, hasil })
    } catch (err) {
        console.error('[NLP] Route error:', err)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}