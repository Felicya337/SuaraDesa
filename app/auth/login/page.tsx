'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { motion, AnimatePresence } from 'framer-motion'
import { createClient } from '@/lib/supabase/client'  // ✅ FIX: pakai createClient

const ROLE_REDIRECT: Record<string, string> = {
  operator_desa: '/operator',
  bpd: '/bpd',
  camat: '/camat',
  inspektorat: '/inspektorat',
  admin: '/admin',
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

export default function LoginPage() {
  const router = useRouter()
  const supabase = createClient()  // ✅ FIX: inisialisasi di dalam component

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      // 1. Login dengan email & password
      const { data: authData, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })

      console.log('AUTH RESULT:', { authData, signInError })

      if (signInError) {
        if (signInError.message === 'Invalid login credentials') {
          throw new Error('Email atau password salah')
        }
        if (signInError.message === 'Email not confirmed') {
          throw new Error('Email belum dikonfirmasi. Cek inbox email Anda.')
        }
        throw new Error(signInError.message)
      }

      const user = authData.user
      if (!user) throw new Error('Login gagal, coba lagi')

      // 2. Ambil profil & cek status akun
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role, status, nama_instansi')
        .eq('id', user.id)
        .single()

      if (profileError || !profile) {
        await supabase.auth.signOut()
        throw new Error('Akun tidak ditemukan. Hubungi admin.')
      }

      if (profile.status === 'pending') {
        await supabase.auth.signOut()
        throw new Error('Akun Anda masih menunggu verifikasi admin. Sabar ya!')
      }

      if (profile.status === 'ditolak') {
        await supabase.auth.signOut()
        throw new Error('Akun Anda telah ditolak. Hubungi admin untuk informasi lebih lanjut.')
      }

      if (profile.status !== 'aktif') {
        await supabase.auth.signOut()
        throw new Error('Status akun tidak valid. Hubungi admin.')
      }

      // 3. Redirect sesuai role
      const tujuan = ROLE_REDIRECT[profile.role] ?? '/'
      console.log('PROFILE:', profile)
      console.log('REDIRECT TO:', tujuan)
      window.location.href = tujuan

    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan')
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
        style={{ width: '100%', maxWidth: 400, position: 'relative', zIndex: 1 }}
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
          <div style={{ fontSize: 12, color: '#aaa', marginTop: 2 }}>Portal Petugas</div>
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
          <div style={{ padding: '28px 28px 0' }}>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: '#111', letterSpacing: '-0.2px' }}>
              Masuk ke Akun
            </h2>
            <p style={{ margin: '4px 0 20px', fontSize: 13, color: '#999' }}>
              Khusus petugas yang telah terverifikasi
            </p>
          </div>

          <div style={{ padding: '0 28px 28px' }}>
            <form
              onSubmit={handleLogin}
              style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
            >
              {/* Email */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0, ease: [0.22, 1, 0.36, 1] }}
              >
                <label style={{
                  display: 'block', fontSize: 11, fontWeight: 600,
                  letterSpacing: '0.08em', textTransform: 'uppercase',
                  color: '#6b6b6b', marginBottom: 6,
                }}>
                  Email
                </label>
                <input
                  type="email"
                  required
                  placeholder="nama@instansi.go.id"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={inputStyle}
                  onFocus={(e) => (e.target.style.borderColor = '#C0001E')}
                  onBlur={(e) => (e.target.style.borderColor = '#e2dedd')}
                />
              </motion.div>

              {/* Password */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
              >
                <label style={{
                  display: 'block', fontSize: 11, fontWeight: 600,
                  letterSpacing: '0.08em', textTransform: 'uppercase',
                  color: '#6b6b6b', marginBottom: 6,
                }}>
                  Password
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="Password Anda"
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
                      background: 'none', border: 'none', cursor: 'pointer', padding: 0,
                    }}
                  >
                    {showPassword ? 'Sembunyikan' : 'Tampilkan'}
                  </button>
                </div>
              </motion.div>

              {/* Error */}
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
                      lineHeight: 1.5,
                    }}
                  >
                    {error}
                    {error.includes('menunggu verifikasi') && (
                      <div style={{ marginTop: 6 }}>
                        <Link
                          href="/auth/pending"
                          style={{ color: '#C0001E', fontWeight: 600, fontSize: 12 }}
                        >
                          Lihat status pendaftaran →
                        </Link>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Submit */}
              <motion.button
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.12, duration: 0.3 }}
                whileHover={{ scale: loading ? 1 : 1.015 }}
                whileTap={{ scale: loading ? 1 : 0.975 }}
                type="submit"
                disabled={loading}
                style={{
                  width: '100%', padding: '13px 0',
                  background: loading ? '#e8a0aa' : '#C0001E',
                  color: 'white', border: 'none', borderRadius: 12,
                  fontSize: 14, fontWeight: 700,
                  cursor: loading ? 'not-allowed' : 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                  marginTop: 4,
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
                    Memverifikasi...
                  </>
                ) : (
                  <>
                    Masuk
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                      <path d="M3 8h10M9 4l4 4-4 4" stroke="white" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </>
                )}
              </motion.button>
            </form>

            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          </div>
        </div>

        {/* ── Footer links ── */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.35 }}
          style={{ textAlign: 'center', marginTop: 20 }}
        >
          <p style={{ fontSize: 13, color: '#aaa', margin: '0 0 8px' }}>
            Belum punya akun?{' '}
            <Link
              href="/auth/register"
              style={{ color: '#C0001E', fontWeight: 600, textDecoration: 'none' }}
            >
              Daftar di sini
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