import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export default async function DashboardPage() {
    const supabase = await createClient()

    // 1. Ambil user
    const {
        data: { user },
        error: userError,
    } = await supabase.auth.getUser()

    if (userError || !user) {
        redirect('/auth/login')
    }

    // 2. Ambil profile
    const {
        data: profile,
        error: profileError,
    } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single()

    // 3. Handle error / belum ada profile
    if (profileError || !profile) {
        // Bisa redirect ke register ulang / error page
        redirect('/auth/login')
    }

    // 4. Redirect berdasarkan role
    switch (profile.role) {
        case 'inspektorat':
            redirect('/dashboard/inspektorat')

        case 'bpd':
            redirect('/dashboard/bpd')

        default:
            // fallback safety
            redirect('/auth/login')
    }
}