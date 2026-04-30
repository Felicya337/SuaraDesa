import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

// Route ini dipanggil oleh Vercel Cron setiap hari
export async function GET(request: Request) {
    // Verifikasi secret agar tidak bisa dipanggil sembarang pihak
    const authHeader = request.headers.get('authorization')
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
        return new Response('Unauthorized', { status: 401 })
    }

    const supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY! // Service role bisa bypass RLS
    )

    const tujuhHariLalu = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()

    // Update semua laporan yang masih 'menunggu' lebih dari 7 hari
    const { data, error } = await supabase
        .from('laporan')
        .update({
            status: 'dieskalasi',
            eskalasi_at: new Date().toISOString(),
        })
        .eq('status', 'menunggu')
        .lt('created_at', tujuhHariLalu)
        .select()

    if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ dieskalasi: data?.length ?? 0 })
}