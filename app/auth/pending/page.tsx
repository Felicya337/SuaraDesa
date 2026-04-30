'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { motion } from 'framer-motion'

export default function PendingPage() {
    const router = useRouter()
    const [countdown, setCountdown] = useState(5)

    useEffect(() => {
        const interval = setInterval(() => {
            setCountdown((prev) => {
                if (prev <= 1) {
                    clearInterval(interval)
                    router.push('/auth/login')
                    return 0
                }
                return prev - 1
            })
        }, 1000)
        return () => clearInterval(interval)
    }, [router])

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
                style={{ width: '100%', maxWidth: 420, position: 'relative', zIndex: 1 }}
            >
                {/* Brand */}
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
                </motion.div>

                {/* Card */}
                <div
                    style={{
                        background: '#fff',
                        borderRadius: 20,
                        border: '1px solid #ebe7e4',
                        boxShadow: '0 2px 24px rgba(0,0,0,0.06)',
                        padding: '40px 32px',
                        textAlign: 'center',
                    }}
                >
                    {/* Icon animasi */}
                    <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ delay: 0.2, type: 'spring', stiffness: 200, damping: 15 }}
                        style={{
                            width: 72, height: 72, borderRadius: '50%',
                            background: '#fff8e1',
                            border: '2px solid #fcd34d',
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                            marginBottom: 24,
                            fontSize: 32,
                        }}
                    >
                        ⏳
                    </motion.div>

                    <motion.h2
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.3 }}
                        style={{ margin: '0 0 10px', fontSize: 20, fontWeight: 800, color: '#111', letterSpacing: '-0.3px' }}
                    >
                        Pendaftaran Diterima!
                    </motion.h2>

                    <motion.p
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.4 }}
                        style={{ fontSize: 14, color: '#777', lineHeight: 1.6, marginBottom: 32 }}
                    >
                        Akun Anda sedang menunggu verifikasi admin.
                        Anda akan dihubungi setelah akun disetujui.
                    </motion.p>

                    {/* Countdown ring */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.5 }}
                        style={{ marginBottom: 28 }}
                    >
                        <div style={{
                            position: 'relative',
                            width: 64, height: 64,
                            margin: '0 auto',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>
                            <svg width="64" height="64" style={{ position: 'absolute', transform: 'rotate(-90deg)' }}>
                                <circle cx="32" cy="32" r="28" fill="none" stroke="#f0ede9" strokeWidth="4" />
                                <motion.circle
                                    cx="32" cy="32" r="28"
                                    fill="none" stroke="#C0001E" strokeWidth="4"
                                    strokeLinecap="round"
                                    strokeDasharray={2 * Math.PI * 28}
                                    initial={{ strokeDashoffset: 0 }}
                                    animate={{ strokeDashoffset: 2 * Math.PI * 28 }}
                                    transition={{ duration: 5, ease: 'linear' }}
                                />
                            </svg>
                            <span style={{ fontSize: 22, fontWeight: 800, color: '#C0001E', position: 'relative', zIndex: 1 }}>
                                {countdown}
                            </span>
                        </div>
                        <p style={{ fontSize: 12, color: '#bbb', marginTop: 10 }}>
                            Dialihkan ke halaman login...
                        </p>
                    </motion.div>

                    {/* Tombol langsung */}
                    <Link href="/auth/login">
                        <motion.div
                            whileHover={{ scale: 1.015 }}
                            whileTap={{ scale: 0.975 }}
                            style={{
                                display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                                width: '100%', padding: '13px 0',
                                background: '#C0001E', color: 'white',
                                border: 'none', borderRadius: 12,
                                fontSize: 14, fontWeight: 700,
                                cursor: 'pointer',
                                boxShadow: '0 2px 12px rgba(192,0,30,0.2)',
                            }}
                        >
                            Ke Halaman Login
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                                <path d="M3 8h10M9 4l4 4-4 4" stroke="white" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </motion.div>
                    </Link>
                </div>

                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.6 }}
                    style={{ textAlign: 'center', marginTop: 20 }}
                >
                    <Link href="/" style={{ fontSize: 12, color: '#ccc', textDecoration: 'none' }}>
                        ← Kembali ke Beranda
                    </Link>
                </motion.div>
            </motion.div>
        </div>
    )
}