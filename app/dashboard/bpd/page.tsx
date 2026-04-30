import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import LaporanBPDClient from './LaporanBPDClient'

export default async function DashboardBPDPage() {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) redirect('/auth/login')

    const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single()

    if (!profile || profile.role !== 'bpd') redirect('/dashboard/inspektorat')

    const { data: laporan } = await supabase
        .from('laporan')
        .select('*')
        .eq('desa_id', profile.kode_wilayah)
        .order('created_at', { ascending: false })

    return <LaporanBPDClient profile={profile} laporan={laporan ?? []} />
}