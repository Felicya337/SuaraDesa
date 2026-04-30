'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { motion, AnimatePresence } from 'framer-motion'
import { createClient } from '@/lib/supabase/client'  // ✅ FIX: pakai createClient
import WilayahSelector from '@/components/WilayahSelector'
import type { WilayahItem } from '@/types'

type RolePengguna = 'operator_desa' | 'bpd' | 'camat' | 'inspektorat'

interface WilayahValue {
    provinsi: WilayahItem | null
    kabupaten: WilayahItem | null
    kecamatan: WilayahItem | null
    desa: WilayahItem | null
}

const ROLES = [
    {
        value: 'operator_desa' as RolePengguna,
        label: 'Operator Desa',
        emoji: '🏢',
        desc: 'Perangkat desa yang ditunjuk',
        batas: 'desa',
    },
    {
        value: 'bpd' as RolePengguna,
        label: 'BPD',
        emoji: '🏛️',
        desc: 'Badan Permusyawaratan Desa',
        batas: 'desa',
    },
    {
        value: 'camat' as RolePengguna,
        label: 'Camat',
        emoji: '🏙️',
        desc: 'Pejabat Kecamatan',
        batas: 'kecamatan',
    },
    {
        value: 'inspektorat' as RolePengguna,
        label: 'Inspektorat',
        emoji: '🔎',
        desc: 'Inspektorat Kabupaten/Kota',
        batas: 'kabupaten',
    },
]

function Field({
    label,
    children,
    delay = 0,
}: {
    label: string
    children: React.ReactNode
    delay?: number
}) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay, ease: [0.22, 1, 0.36, 1] }}
        >
            <label
                style={{
                    display: 'block',
                    fontSize: 11,
                    fontWeight: 600,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    color: '#6b6b6b',
                    marginBottom: 6,
                }}
            >
                {label}
            </label>
            {children}
        </motion.div>
    )
}

const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '11px 14px',
    fontSize: 14,
    color: '#111',
    background: '#fff',
    border: '1.5px solid #e2dedd',
    borderRadius: 10,
    outline: 'none',
    transition: 'border-color 0.15s',
    boxSizing: 'border-box',
}

export default function RegisterPage() {
    const router = useRouter()
    const supabase = createClient()  // ✅ FIX: inisialisasi di dalam component

    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [confirmPassword, setConfirmPassword] = useState('')
    const [showConfirmPassword, setShowConfirmPassword] = useState(false)
    const [namaInstansi, setNamaInstansi] = useState('')
    const [role, setRole] = useState<RolePengguna>('bpd')
    const [wilayah, setWilayah] = useState<WilayahValue>({
        provinsi: null,
        kabupaten: null,
        kecamatan: null,
        desa: null,
    })
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [step, setStep] = useState<1 | 2>(1)

    const roleInfo = ROLES.find((r) => r.value === role)!

    function validasiWilayah(): string | null {
        if ((role === 'operator_desa' || role === 'bpd') && !wilayah.desa)
            return `${roleInfo.label} harus memilih wilayah sampai desa`
        if (role === 'camat' && !wilayah.kecamatan)
            return 'Camat harus memilih wilayah sampai kecamatan'
        if (role === 'inspektorat' && !wilayah.kabupaten)
            return 'Inspektorat harus memilih wilayah sampai kabupaten/kota'
        return null
    }

    function getKodeWilayah() {
        if (role === 'operator_desa' || role === 'bpd') return wilayah.desa!.id
        if (role === 'camat') return wilayah.kecamatan!.id
        return wilayah.kabupaten!.id
    }

    function getNamaWilayah() {
        if (role === 'operator_desa' || role === 'bpd') return wilayah.desa!.name
        if (role === 'camat') return wilayah.kecamatan!.name
        return wilayah.kabupaten!.name
    }

    function handleNextStep(e: React.FormEvent) {
        e.preventDefault()
        setError('')
        if (!email.trim()) return setError('Email wajib diisi')
        if (!password.trim()) return setError('Password wajib diisi')
        if (password.length < 6) return setError('Password minimal 6 karakter')
        if (!confirmPassword.trim()) return setError('Konfirmasi password wajib diisi')
        if (password !== confirmPassword) return setError('Password dan konfirmasi password tidak sama')
        if (!namaInstansi.trim()) return setError('Nama instansi wajib diisi')
        setStep(2)
    }

    const handleRegister = async (e: React.FormEvent) => {
        e.preventDefault()
        setError('')
        const wilayahError = validasiWilayah()
        if (wilayahError) return setError(wilayahError)
        setLoading(true)
        try {
            const kodeWilayah = getKodeWilayah()

            // Cek slot via RPC
            const { data: slotPenuh, error: rpcError } = await supabase
                .rpc('cek_slot_wilayah', {
                    p_role: role,
                    p_kode_wilayah: kodeWilayah,
                })
            if (rpcError) throw new Error(`Cek wilayah gagal: ${rpcError.message}`)
            if (slotPenuh) {
                throw new Error(
                    `Sudah ada akun ${roleInfo.label} untuk wilayah ini. ` +
                    `Setiap wilayah hanya boleh 1 akun per role.`
                )
            }

            // Buat auth user
            const { data: authData, error: signUpError } = await supabase.auth.signUp({
                email: email.trim(),
                password,
            })
            if (signUpError) throw new Error(signUpError.message)
            const user = authData.user
            if (!user) throw new Error('User tidak terbuat')

            if (authData.session) {
                await supabase.auth.setSession(authData.session)
            }
            // Insert profil
            const { error: profileError } = await supabase.from('profiles').insert({
                id: user.id,
                role,
                status: 'pending',
                nama_lengkap: namaInstansi.trim(),   // schema pakai nama_lengkap
                nama_instansi: namaInstansi.trim(),
                kode_wilayah: kodeWilayah,
                // Isi kolom wilayah sesuai role
                provinsi_id: wilayah.provinsi?.id ?? null,
                provinsi_nama: wilayah.provinsi?.name ?? null,
                kabupaten_id: wilayah.kabupaten?.id ?? null,
                kabupaten_nama: wilayah.kabupaten?.name ?? null,
                kecamatan_id: wilayah.kecamatan?.id ?? null,
                kecamatan_nama: wilayah.kecamatan?.name ?? null,
                desa_id: wilayah.desa?.id ?? null,
                desa_nama: wilayah.desa?.name ?? null,
            })
            if (profileError) {
                if (profileError.code === '23505') {
                    throw new Error('Wilayah ini sudah terdaftar. Hubungi admin.')
                }
                throw new Error(profileError.message)
            }

            router.push('/auth/pending')
            router.refresh()
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Error tidak diketahui')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div
            style={{
                minHeight: '100vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '40px 16px',
                background: '#f5f3f1',
                fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
            }}
        >
            {/* bg glow */}
            <div
                style={{
                    position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none',
                    background: 'radial-gradient(ellipse 60% 40% at 15% 10%, rgba(192,0,30,0.07) 0%, transparent 70%), radial-gradient(ellipse 50% 40% at 85% 90%, rgba(0,0,0,0.04) 0%, transparent 70%)',
                }}
            />

            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                style={{ width: '100%', maxWidth: 440, position: 'relative', zIndex: 1 }}
            >
                {/* ── Brand ── */}
                <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.08, duration: 0.35 }}
                    style={{ textAlign: 'center', marginBottom: 28 }}
                >
                    <div
                        style={{
                            width: 52, height: 52, borderRadius: 16,
                            background: '#C0001E',
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                            marginBottom: 12,
                            boxShadow: '0 4px 16px rgba(192,0,30,0.25)',
                        }}
                    >
                        <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
                            <path d="M12 3L4 7v10l8 4 8-4V7L12 3z" stroke="white" strokeWidth="1.6" strokeLinejoin="round" />
                            <path d="M12 3v18M4 7l8 4 8-4" stroke="white" strokeWidth="1.6" strokeLinejoin="round" />
                        </svg>
                    </div>
                    <div>
                        <span style={{ fontSize: 20, fontWeight: 800, color: '#111', letterSpacing: '-0.3px' }}>Suara</span>
                        <span style={{ fontSize: 20, fontWeight: 800, color: '#C0001E', letterSpacing: '-0.3px' }}>Desa</span>
                    </div>
                    <div style={{ fontSize: 12, color: '#aaa', marginTop: 2 }}>Suara Rakyat Desa</div>
                </motion.div>

                {/* ── Card ── */}
                <div
                    style={{
                        background: '#fff',
                        borderRadius: 20,
                        border: '1px solid #ebe7e4',
                        boxShadow: '0 2px 24px rgba(0,0,0,0.06)',
                        overflow: 'hidden',
                    }}
                >
                    {/* step bar */}
                    <div style={{ padding: '24px 28px 0' }}>
                        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 20 }}>
                            {/* step 1 */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <div
                                    style={{
                                        width: 26, height: 26, borderRadius: '50%',
                                        background: '#C0001E',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        flexShrink: 0,
                                        transition: 'all 0.3s',
                                    }}
                                >
                                    {step > 1 ? (
                                        <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
                                            <path d="M2.5 6.5l3 3 5-5" stroke="white" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                                        </svg>
                                    ) : (
                                        <span style={{ fontSize: 11, fontWeight: 700, color: 'white' }}>1</span>
                                    )}
                                </div>
                                <span style={{ fontSize: 12, fontWeight: step === 1 ? 600 : 400, color: step === 1 ? '#111' : '#bbb', transition: 'all 0.3s' }}>
                                    Akun
                                </span>
                            </div>

                            {/* line */}
                            <div style={{ flex: 1, margin: '0 12px', height: 1, background: '#ebe7e4', position: 'relative' }}>
                                <div
                                    style={{
                                        position: 'absolute', left: 0, top: 0, height: '100%',
                                        background: '#C0001E',
                                        width: step === 2 ? '100%' : '0%',
                                        transition: 'width 0.4s ease',
                                    }}
                                />
                            </div>

                            {/* step 2 */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <span style={{ fontSize: 12, fontWeight: step === 2 ? 600 : 400, color: step === 2 ? '#111' : '#bbb', transition: 'all 0.3s' }}>
                                    Wilayah
                                </span>
                                <div
                                    style={{
                                        width: 26, height: 26, borderRadius: '50%',
                                        background: step === 2 ? '#C0001E' : '#ece8e5',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        flexShrink: 0,
                                        transition: 'all 0.3s',
                                    }}
                                >
                                    <span style={{ fontSize: 11, fontWeight: 700, color: step === 2 ? 'white' : '#aaa' }}>2</span>
                                </div>
                            </div>
                        </div>

                        {/* heading */}
                        <div style={{ marginBottom: 22 }}>
                            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: '#111', letterSpacing: '-0.2px' }}>
                                {step === 1 ? 'Daftar Akun Petugas' : 'Pilih Wilayah & Role'}
                            </h2>
                            <p style={{ margin: '4px 0 0', fontSize: 13, color: '#999' }}>
                                {step === 1 ? 'Isi data akun dan instansi Anda' : 'Tentukan area kerja dan jenis akun Anda'}
                            </p>
                        </div>
                    </div>

                    {/* forms */}
                    <div style={{ padding: '0 28px 28px' }}>
                        <AnimatePresence mode="wait">

                            {/* ── STEP 1 ── */}
                            {step === 1 && (
                                <motion.form
                                    key="step1"
                                    initial={{ opacity: 0, x: -16 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, x: -16 }}
                                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                                    onSubmit={handleNextStep}
                                    style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
                                >
                                    <Field label="Email" delay={0}>
                                        <input
                                            type="email"
                                            placeholder="nama@instansi.go.id"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            style={inputStyle}
                                            onFocus={(e) => (e.target.style.borderColor = '#C0001E')}
                                            onBlur={(e) => (e.target.style.borderColor = '#e2dedd')}
                                        />
                                    </Field>

                                    <Field label="Password" delay={0.06}>
                                        <div style={{ position: 'relative' }}>
                                            <input
                                                type={showPassword ? 'text' : 'password'}
                                                placeholder="Minimal 6 karakter"
                                                value={password}
                                                onChange={(e) => setPassword(e.target.value)}
                                                style={{ ...inputStyle, paddingRight: 90 }}
                                                onFocus={(e) => (e.target.style.borderColor = '#C0001E')}
                                                onBlur={(e) => (e.target.style.borderColor = '#e2dedd')}
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowPassword(!showPassword)}
                                                style={{
                                                    position: 'absolute', right: 12, top: '50%',
                                                    transform: 'translateY(-50%)',
                                                    fontSize: 12, fontWeight: 500, color: '#aaa',
                                                    background: 'none', border: 'none', cursor: 'pointer',
                                                    padding: 0,
                                                }}
                                            >
                                                {showPassword ? 'Sembunyikan' : 'Tampilkan'}
                                            </button>
                                        </div>
                                    </Field>

                                    <Field label="Konfirmasi Password" delay={0.09}>
                                        <div style={{ position: 'relative' }}>
                                            <input
                                                type={showConfirmPassword ? 'text' : 'password'}
                                                placeholder="Ulangi password"
                                                value={confirmPassword}
                                                onChange={(e) => setConfirmPassword(e.target.value)}
                                                style={{
                                                    ...inputStyle,
                                                    paddingRight: 90,
                                                    borderColor: confirmPassword && confirmPassword !== password
                                                        ? '#f87171'
                                                        : confirmPassword && confirmPassword === password
                                                            ? '#4ade80'
                                                            : '#e2dedd',
                                                }}
                                                onFocus={(e) => {
                                                    if (!confirmPassword || confirmPassword === password) {
                                                        e.target.style.borderColor = '#C0001E'
                                                    }
                                                }}
                                                onBlur={(e) => {
                                                    if (confirmPassword && confirmPassword !== password) {
                                                        e.target.style.borderColor = '#f87171'
                                                    } else if (confirmPassword && confirmPassword === password) {
                                                        e.target.style.borderColor = '#4ade80'
                                                    } else {
                                                        e.target.style.borderColor = '#e2dedd'
                                                    }
                                                }}
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                                style={{
                                                    position: 'absolute', right: 12, top: '50%',
                                                    transform: 'translateY(-50%)',
                                                    fontSize: 12, fontWeight: 500, color: '#aaa',
                                                    background: 'none', border: 'none', cursor: 'pointer',
                                                    padding: 0,
                                                }}
                                            >
                                                {showConfirmPassword ? 'Sembunyikan' : 'Tampilkan'}
                                            </button>
                                        </div>
                                        {confirmPassword && (
                                            <div style={{
                                                marginTop: 6, fontSize: 12, fontWeight: 500,
                                                color: confirmPassword === password ? '#16a34a' : '#dc2626',
                                                display: 'flex', alignItems: 'center', gap: 4,
                                            }}>
                                                {confirmPassword === password ? (
                                                    <>
                                                        <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
                                                            <path d="M2.5 6.5l3 3 5-5" stroke="#16a34a" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                                                        </svg>
                                                        Password cocok
                                                    </>
                                                ) : (
                                                    <>
                                                        <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
                                                            <path d="M3 3l7 7M10 3l-7 7" stroke="#dc2626" strokeWidth="1.6" strokeLinecap="round" />
                                                        </svg>
                                                        Password tidak cocok
                                                    </>
                                                )}
                                            </div>
                                        )}
                                    </Field>

                                    <Field label="Nama Instansi" delay={0.12}>
                                        <input
                                            type="text"
                                            placeholder={
                                                role === 'operator_desa' ? 'Operator Desa Sukamaju' :
                                                    role === 'bpd' ? 'contoh : BPD Desa Sukamaju' :
                                                        role === 'camat' ? 'Kecamatan Medan Timur' :
                                                            'Inspektorat Kota Medan'
                                            }
                                            value={namaInstansi}
                                            onChange={(e) => setNamaInstansi(e.target.value)}
                                            style={inputStyle}
                                            onFocus={(e) => (e.target.style.borderColor = '#C0001E')}
                                            onBlur={(e) => (e.target.style.borderColor = '#e2dedd')}
                                        />
                                    </Field>

                                    <AnimatePresence>
                                        {error && (
                                            <motion.div
                                                initial={{ opacity: 0, height: 0 }}
                                                animate={{ opacity: 1, height: 'auto' }}
                                                exit={{ opacity: 0, height: 0 }}
                                                style={{
                                                    fontSize: 13, padding: '10px 14px', borderRadius: 10,
                                                    background: '#fff5f5', color: '#b91c1c',
                                                    border: '1px solid #fecaca',
                                                }}
                                            >
                                                {error}
                                            </motion.div>
                                        )}
                                    </AnimatePresence>

                                    <motion.button
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.18, duration: 0.3 }}
                                        whileHover={{ scale: 1.015 }}
                                        whileTap={{ scale: 0.975 }}
                                        type="submit"
                                        style={{
                                            width: '100%', padding: '13px 0',
                                            background: '#C0001E', color: 'white',
                                            border: 'none', borderRadius: 12,
                                            fontSize: 14, fontWeight: 700,
                                            cursor: 'pointer',
                                            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                                            marginTop: 4,
                                            boxShadow: '0 2px 12px rgba(192,0,30,0.2)',
                                        }}
                                    >
                                        Lanjut
                                        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                                            <path d="M3 8h10M9 4l4 4-4 4" stroke="white" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                                        </svg>
                                    </motion.button>
                                </motion.form>
                            )}

                            {/* ── STEP 2 ── */}
                            {step === 2 && (
                                <motion.form
                                    key="step2"
                                    initial={{ opacity: 0, x: 16 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, x: 16 }}
                                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                                    onSubmit={handleRegister}
                                    style={{ display: 'flex', flexDirection: 'column', gap: 18 }}
                                >
                                    {/* Role grid */}
                                    <div>
                                        <div
                                            style={{
                                                fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
                                                textTransform: 'uppercase', color: '#6b6b6b', marginBottom: 10,
                                            }}
                                        >
                                            Jenis Akun
                                        </div>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                                            {ROLES.map((r, i) => (
                                                <motion.button
                                                    key={r.value}
                                                    type="button"
                                                    initial={{ opacity: 0, y: 8 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    transition={{ delay: i * 0.05, duration: 0.25 }}
                                                    whileHover={{ scale: 1.02 }}
                                                    whileTap={{ scale: 0.97 }}
                                                    onClick={() => {
                                                        setRole(r.value)
                                                        setError('')
                                                        setWilayah({ provinsi: null, kabupaten: null, kecamatan: null, desa: null })
                                                    }}
                                                    style={{
                                                        padding: '12px 14px',
                                                        borderRadius: 12,
                                                        border: role === r.value ? '2px solid #C0001E' : '1.5px solid #e2dedd',
                                                        background: role === r.value ? '#fff5f5' : '#faf9f8',
                                                        cursor: 'pointer',
                                                        textAlign: 'left',
                                                        transition: 'border-color 0.15s, background 0.15s',
                                                    }}
                                                >
                                                    <div style={{ fontSize: 18, lineHeight: 1, marginBottom: 6 }}>{r.emoji}</div>
                                                    <div style={{
                                                        fontSize: 13, fontWeight: 700,
                                                        color: role === r.value ? '#C0001E' : '#222',
                                                        marginBottom: 2,
                                                    }}>
                                                        {r.label}
                                                    </div>
                                                    <div style={{ fontSize: 11, color: '#aaa', lineHeight: 1.3 }}>{r.desc}</div>
                                                </motion.button>
                                            ))}
                                        </div>

                                        {/* info badge */}
                                        <motion.div
                                            key={role}
                                            initial={{ opacity: 0, y: -4 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ duration: 0.18 }}
                                            style={{
                                                marginTop: 10,
                                                padding: '9px 13px',
                                                borderRadius: 10,
                                                background: '#f0f6ff',
                                                border: '1px solid #d0e4ff',
                                                fontSize: 12,
                                                color: '#2563aa',
                                                display: 'flex', alignItems: 'flex-start', gap: 8,
                                            }}
                                        >
                                            <span style={{ flexShrink: 0, marginTop: 1 }}>ℹ️</span>
                                            <span>
                                                Pilih wilayah sampai{' '}
                                                <strong>
                                                    {roleInfo.batas === 'desa' ? 'desa/kelurahan' :
                                                        roleInfo.batas === 'kecamatan' ? 'kecamatan' : 'kabupaten/kota'}
                                                </strong>
                                                {' '}— 1 akun per wilayah
                                            </span>
                                        </motion.div>
                                    </div>

                                    {/* Wilayah */}
                                    <div>
                                        <div
                                            style={{
                                                fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
                                                textTransform: 'uppercase', color: '#6b6b6b', marginBottom: 8,
                                            }}
                                        >
                                            Pilih Wilayah{' '}
                                            <span style={{ textTransform: 'none', fontWeight: 400, color: '#bbb', letterSpacing: 0 }}>
                                                ({roleInfo.batas === 'desa' ? 'sampai desa' :
                                                    roleInfo.batas === 'kecamatan' ? 'sampai kecamatan' : 'sampai kab/kota'})
                                            </span>
                                        </div>
                                        <WilayahSelector onChange={setWilayah} />
                                    </div>

                                    <AnimatePresence>
                                        {error && (
                                            <motion.div
                                                initial={{ opacity: 0, height: 0 }}
                                                animate={{ opacity: 1, height: 'auto' }}
                                                exit={{ opacity: 0, height: 0 }}
                                                style={{
                                                    fontSize: 13, padding: '10px 14px', borderRadius: 10,
                                                    background: '#fff5f5', color: '#b91c1c',
                                                    border: '1px solid #fecaca',
                                                }}
                                            >
                                                {error}
                                            </motion.div>
                                        )}
                                    </AnimatePresence>

                                    <div style={{ display: 'flex', gap: 10 }}>
                                        <motion.button
                                            type="button"
                                            whileHover={{ scale: 1.015 }}
                                            whileTap={{ scale: 0.975 }}
                                            onClick={() => { setStep(1); setError('') }}
                                            style={{
                                                flex: 1, padding: '13px 0',
                                                background: '#fff',
                                                border: '1.5px solid #e2dedd',
                                                borderRadius: 12,
                                                fontSize: 14, fontWeight: 600, color: '#555',
                                                cursor: 'pointer',
                                            }}
                                        >
                                            ← Kembali
                                        </motion.button>

                                        <motion.button
                                            type="submit"
                                            disabled={loading}
                                            whileHover={{ scale: loading ? 1 : 1.015 }}
                                            whileTap={{ scale: loading ? 1 : 0.975 }}
                                            style={{
                                                flex: 2, padding: '13px 0',
                                                background: loading ? '#e8a0aa' : '#C0001E',
                                                border: 'none', borderRadius: 12,
                                                fontSize: 14, fontWeight: 700, color: 'white',
                                                cursor: loading ? 'not-allowed' : 'pointer',
                                                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                                                boxShadow: loading ? 'none' : '0 2px 12px rgba(192,0,30,0.2)',
                                                transition: 'background 0.2s',
                                            }}
                                        >
                                            {loading ? (
                                                <>
                                                    <svg
                                                        style={{ animation: 'spin 0.8s linear infinite' }}
                                                        width="15" height="15" viewBox="0 0 15 15" fill="none"
                                                    >
                                                        <circle cx="7.5" cy="7.5" r="5.5" stroke="white" strokeWidth="1.5" strokeDasharray="25" strokeDashoffset="8" />
                                                    </svg>
                                                    Mendaftarkan...
                                                </>
                                            ) : (
                                                <>
                                                    Daftar Sekarang
                                                    <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
                                                        <path d="M2.5 7.5h10M9 4l3.5 3.5L9 11" stroke="white" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                                                    </svg>
                                                </>
                                            )}
                                        </motion.button>
                                    </div>

                                    <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
                                </motion.form>
                            )}

                        </AnimatePresence>
                    </div>
                </div>

                {/* footer links */}
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.35 }}
                    style={{ textAlign: 'center', marginTop: 20 }}
                >
                    <p style={{ fontSize: 13, color: '#aaa', margin: '0 0 8px' }}>
                        Sudah punya akun?{' '}
                        <Link
                            href="/auth/login"
                            style={{ color: '#C0001E', fontWeight: 600, textDecoration: 'none' }}
                        >
                            Login di sini
                        </Link>
                    </p>
                    <Link
                        href="/"
                        style={{ fontSize: 12, color: '#ccc', textDecoration: 'none' }}
                    >
                        ← Kembali ke Beranda
                    </Link>
                </motion.div>

            </motion.div>
        </div>
    )
}