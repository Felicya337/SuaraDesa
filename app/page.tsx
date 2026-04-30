"use client";

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { motion, useScroll, useSpring, useInView } from 'framer-motion';
import {
  FileText, Shield, TrendingUp, Wrench,
  ArrowRight, Lock, CheckCircle2, Search,
  AlertTriangle, Clock, Users
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

// ─── Animated counter ────────────────────────────────────────────
function Counter({ to, duration = 1.4 }: { to: number; duration?: number }) {
  const [val, setVal] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });

  useEffect(() => {
    if (!inView || to === 0) return;
    let start = 0;
    const step = to / (duration * 60);
    const id = setInterval(() => {
      start += step;
      if (start >= to) { setVal(to); clearInterval(id); }
      else setVal(Math.floor(start));
    }, 1000 / 60);
    return () => clearInterval(id);
  }, [inView, to, duration]);

  return <span ref={ref}>{val}</span>;
}

// ─── Noise texture SVG (data-uri) ────────────────────────────────
const NOISE = `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.04'/%3E%3C/svg%3E")`;

export default function HomePage() {
  const supabase = createClient();
  const [mounted, setMounted] = useState(false);
  const [stats, setStats] = useState({ total: 0, selesai: 0, menunggu: 0, diproses: 0 });
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 100, damping: 30 });

  useEffect(() => {
    setMounted(true);
    (async () => {
      const { data } = await supabase.from('laporan').select('status');
      if (data) {
        setStats({
          total: data.length,
          selesai: data.filter(d => d.status === 'selesai').length,
          menunggu: data.filter(d => d.status === 'menunggu').length,
          diproses: data.filter(d => d.status === 'diproses').length,
        });
      }
    })();
  }, []);

  if (!mounted) return null;

  return (
    <main
      className="min-h-screen overflow-x-hidden"
      style={{
        background: '#f7f5f0',
        backgroundImage: NOISE,
        fontFamily: "'Georgia', 'Times New Roman', serif",
        color: '#1a1a1a',
      }}
    >
      {/* ── Scroll progress ── */}
      <motion.div
        className="fixed top-0 left-0 right-0 h-[3px] origin-left z-[200]"
        style={{ scaleX, background: '#8B0000' }}
      />

      {/* ── Ambient blobs ── */}
      <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden">
        <div style={{
          position: 'absolute', top: '-20%', left: '-15%',
          width: '60vw', height: '60vw', borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(139,0,0,0.06) 0%, transparent 70%)',
          animation: 'pulse 8s ease-in-out infinite',
        }} />
        <div style={{
          position: 'absolute', bottom: '-15%', right: '-10%',
          width: '50vw', height: '50vw', borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(139,0,0,0.05) 0%, transparent 70%)',
          animation: 'pulse 10s ease-in-out infinite 3s',
        }} />
      </div>

      {/* ═══════════════════════════════════════════
          NAVBAR
      ═══════════════════════════════════════════ */}
      <nav style={{
        position: 'sticky', top: 0, zIndex: 100,
        background: 'rgba(247,245,240,0.85)',
        backdropFilter: 'blur(16px)',
        borderBottom: '1px solid rgba(0,0,0,0.08)',
      }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 32px', height: 72, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 40, height: 40, background: '#8B0000', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 16px rgba(139,0,0,0.35)' }}>
              <Shield color="white" size={20} />
            </div>
            <span style={{ fontWeight: 900, fontSize: 22, letterSpacing: '-0.03em', fontFamily: 'Georgia, serif' }}>
              Suara<span style={{ color: '#8B0000' }}>Desa</span>
            </span>
          </motion.div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {/* ✅ FIX: /cek-status → /cek-laporan */}
            <Link href="/cek-laporan" style={{ display: 'none' }} className="md:block">
              <span style={{ fontSize: 13, fontWeight: 700, color: '#666', padding: '8px 16px', borderRadius: 8, fontFamily: 'Georgia, serif', letterSpacing: '-0.01em' }}>
                Cek Status
              </span>
            </Link>
            <Link href="/publik" style={{ display: 'none' }} className="md:block">
              <span style={{ fontSize: 13, fontWeight: 700, color: '#666', padding: '8px 16px', borderRadius: 8, fontFamily: 'Georgia, serif', letterSpacing: '-0.01em' }}>
                Laporan Publik
              </span>
            </Link>
            <Link href="/auth/login">
              <span style={{
                display: 'flex', alignItems: 'center', gap: 8,
                background: '#1a1a1a', color: 'white',
                padding: '10px 22px', borderRadius: 999,
                fontSize: 13, fontWeight: 700, fontFamily: 'Georgia, serif',
                letterSpacing: '-0.01em',
                boxShadow: '0 2px 12px rgba(0,0,0,0.15)',
                transition: 'background 0.2s',
              }}>
                <Lock size={13} /> Login Petugas
              </span>
            </Link>
          </div>
        </div>
      </nav>

      {/* ═══════════════════════════════════════════
          HERO
      ═══════════════════════════════════════════ */}
      <section style={{ padding: '100px 32px 80px', maxWidth: 1200, margin: '0 auto' }}>
        <div style={{ maxWidth: 780 }}>

          <motion.div
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 10,
              background: 'white', border: '1px solid rgba(0,0,0,0.1)',
              borderRadius: 999, padding: '8px 18px', marginBottom: 40,
              boxShadow: '0 2px 12px rgba(0,0,0,0.06)',
            }}
          >
            <span style={{ position: 'relative', width: 8, height: 8 }}>
              <span style={{
                position: 'absolute', inset: 0, borderRadius: '50%',
                background: '#8B0000', animation: 'ping 1.5s cubic-bezier(0,0,0.2,1) infinite',
                opacity: 0.6,
              }} />
              <span style={{ position: 'relative', display: 'block', width: 8, height: 8, borderRadius: '50%', background: '#8B0000' }} />
            </span>
            <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.18em', color: '#888', textTransform: 'uppercase', fontFamily: 'Georgia, serif' }}>
              Platform Pengawasan Desa Independen
            </span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
            style={{
              fontSize: 'clamp(52px, 8vw, 96px)',
              fontWeight: 900,
              lineHeight: 0.92,
              letterSpacing: '-0.04em',
              marginBottom: 32,
              fontFamily: 'Georgia, serif',
            }}
          >
            Berani Lapor,{' '}
            <em style={{
              fontStyle: 'italic',
              background: 'linear-gradient(135deg, #8B0000, #cc0000, #8B0000)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
            }}>
              Desa Lebih Baik.
            </em>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25 }}
            style={{
              fontSize: 18, lineHeight: 1.7, color: '#555',
              maxWidth: 560, marginBottom: 48,
              fontFamily: 'Georgia, serif',
            }}
          >
            Laporkan masalah desamu secara anonim. Tidak perlu akun, tidak perlu takut.
            Laporan diproses dalam <strong style={{ color: '#1a1a1a' }}>14 hari</strong> — jika diabaikan,
            otomatis dieskalasi ke <strong style={{ color: '#1a1a1a' }}>Inspektorat Kabupaten.</strong>
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
            style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}
          >
            {/* ✅ FIX: /cari-desa → /lapor */}
            <Link href="/lapor">
              <span style={{
                display: 'inline-flex', alignItems: 'center', gap: 12,
                background: '#8B0000', color: 'white',
                padding: '18px 36px', borderRadius: 16,
                fontSize: 15, fontWeight: 800, fontFamily: 'Georgia, serif',
                letterSpacing: '-0.02em',
                boxShadow: '0 8px 32px rgba(139,0,0,0.3)',
                transition: 'all 0.25s',
              }}
                onMouseEnter={e => {
                  (e.currentTarget as HTMLElement).style.transform = 'translateY(-2px)';
                  (e.currentTarget as HTMLElement).style.boxShadow = '0 16px 48px rgba(139,0,0,0.4)';
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLElement).style.transform = '';
                  (e.currentTarget as HTMLElement).style.boxShadow = '0 8px 32px rgba(139,0,0,0.3)';
                }}
              >
                <FileText size={17} /> Buat Laporan Sekarang
                <ArrowRight size={17} />
              </span>
            </Link>
            {/* ✅ FIX: /cek-status → /cek-laporan */}
            <Link href="/cek-laporan">
              <span style={{
                display: 'inline-flex', alignItems: 'center', gap: 10,
                background: 'white', color: '#1a1a1a',
                border: '2px solid rgba(0,0,0,0.12)',
                padding: '16px 28px', borderRadius: 16,
                fontSize: 15, fontWeight: 700, fontFamily: 'Georgia, serif',
                letterSpacing: '-0.02em',
                transition: 'border-color 0.2s',
              }}>
                <Search size={16} /> Cek Status Laporan
              </span>
            </Link>
          </motion.div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════
          STATS LIVE
      ═══════════════════════════════════════════ */}
      <section style={{ maxWidth: 1200, margin: '0 auto', padding: '0 32px 80px' }}>
        <motion.div
          initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          style={{
            display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)',
            gap: 1, background: 'rgba(0,0,0,0.08)', borderRadius: 24,
            overflow: 'hidden', boxShadow: '0 4px 24px rgba(0,0,0,0.07)',
          }}
        >
          {[
            { val: stats.total, suffix: '', label: 'Total Laporan', icon: <FileText size={18} /> },
            { val: stats.menunggu, suffix: '', label: 'Menunggu Respons', icon: <Clock size={18} /> },
            { val: stats.diproses, suffix: '', label: 'Sedang Diproses', icon: <AlertTriangle size={18} /> },
            { val: stats.selesai, suffix: '', label: 'Selesai Ditangani', icon: <CheckCircle2 size={18} /> },
          ].map((s, i) => (
            <div key={i} style={{
              background: 'white', padding: '32px 28px',
              display: 'flex', flexDirection: 'column', gap: 8,
            }}>
              <div style={{ color: '#8B0000', opacity: 0.7 }}>{s.icon}</div>
              <div style={{ fontSize: 40, fontWeight: 900, letterSpacing: '-0.04em', lineHeight: 1, fontFamily: 'Georgia, serif' }}>
                <Counter to={s.val} />
              </div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#999', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                {s.label}
              </div>
            </div>
          ))}
        </motion.div>
      </section>

      {/* ═══════════════════════════════════════════
          KATEGORI LAPORAN
      ═══════════════════════════════════════════ */}
      <section style={{ maxWidth: 1200, margin: '0 auto', padding: '0 32px 120px' }}>
        <div style={{ marginBottom: 64 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#8B0000', letterSpacing: '0.22em', textTransform: 'uppercase', marginBottom: 16, fontFamily: 'Georgia, serif' }}>
            Kategori Laporan
          </div>
          <h2 style={{ fontSize: 'clamp(32px, 4vw, 52px)', fontWeight: 900, letterSpacing: '-0.03em', lineHeight: 1.05, fontFamily: 'Georgia, serif' }}>
            Apa yang terjadi<br />di desamu?
          </h2>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 20 }}>
          {[
            {
              icon: <FileText size={28} />,
              title: 'Bansos Salah Sasaran',
              badge: 'Paling Sering',
              badgeColor: '#8B0000',
              desc: 'Bantuan sosial tidak tepat sasaran, diberikan ke keluarga perangkat desa, atau disertai pungutan liar.',
              // ✅ FIX: /cari-desa → /lapor?kategori=bansos
              href: '/lapor?kategori=bansos',
              accent: '#8B0000',
            },
            {
              icon: <TrendingUp size={28} />,
              title: 'Anggaran Mencurigakan',
              badge: 'Dampak Besar',
              badgeColor: '#b34700',
              desc: 'Dana desa tidak sesuai realisasi. Proyek mahal tapi hasilnya tidak wajar atau fiktif.',
              href: '/lapor?kategori=anggaran',
              accent: '#b34700',
            },
            {
              icon: <Wrench size={28} />,
              title: 'Fasilitas & Infrastruktur',
              badge: 'Paling Terlihat',
              badgeColor: '#333',
              desc: 'Jalan rusak bertahun-tahun, fasilitas umum diabaikan, laporan ke desa tidak ditindaklanjuti.',
              href: '/lapor?kategori=fasilitas',
              accent: '#333',
            }
          ].map((item, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.12 }}
              whileHover={{ y: -8 }}
              style={{
                background: 'white', borderRadius: 24, padding: 36,
                border: '1px solid rgba(0,0,0,0.07)',
                boxShadow: '0 4px 24px rgba(0,0,0,0.06)',
                transition: 'box-shadow 0.3s',
                display: 'flex', flexDirection: 'column', gap: 20,
                cursor: 'pointer',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <div style={{
                  width: 56, height: 56, borderRadius: 16,
                  background: `${item.accent}12`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: item.accent,
                }}>
                  {item.icon}
                </div>
                <span style={{
                  fontSize: 11, fontWeight: 800, padding: '4px 12px',
                  borderRadius: 999, background: `${item.accent}12`,
                  color: item.badgeColor, letterSpacing: '0.05em',
                  fontFamily: 'Georgia, serif',
                }}>
                  {item.badge}
                </span>
              </div>

              <div>
                <h4 style={{ fontSize: 20, fontWeight: 900, marginBottom: 10, letterSpacing: '-0.02em', fontFamily: 'Georgia, serif' }}>
                  {item.title}
                </h4>
                <p style={{ fontSize: 14, lineHeight: 1.65, color: '#666', fontFamily: 'Georgia, serif' }}>
                  {item.desc}
                </p>
              </div>

              <Link href={item.href}>
                <span style={{
                  display: 'inline-flex', alignItems: 'center', gap: 6,
                  fontSize: 13, fontWeight: 800, color: item.accent,
                  fontFamily: 'Georgia, serif', letterSpacing: '-0.01em',
                }}>
                  Lapor Sekarang <ArrowRight size={14} />
                </span>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ═══════════════════════════════════════════
          DARK SECTION — Transparansi
      ═══════════════════════════════════════════ */}
      <section style={{ padding: '0 32px 120px', maxWidth: 1200, margin: '0 auto' }}>
        <div style={{
          background: '#111', borderRadius: 40, padding: '72px 64px',
          position: 'relative', overflow: 'hidden',
          boxShadow: '0 32px 80px rgba(0,0,0,0.2)',
        }}>
          {/* glow */}
          <div style={{
            position: 'absolute', top: -100, right: -100,
            width: 500, height: 500, borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(139,0,0,0.25) 0%, transparent 70%)',
            pointerEvents: 'none',
          }} />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 64, alignItems: 'center', position: 'relative', zIndex: 1 }}>
            <div>
              <h2 style={{
                fontSize: 'clamp(36px, 4vw, 56px)', fontWeight: 900, color: 'white',
                letterSpacing: '-0.03em', lineHeight: 1.05, marginBottom: 24,
                fontFamily: 'Georgia, serif',
              }}>
                Transparansi{' '}
                <em style={{ color: '#cc3333', fontStyle: 'italic' }}>Tanpa Batas.</em>
              </h2>
              <p style={{ fontSize: 15, lineHeight: 1.75, color: 'rgba(255,255,255,0.5)', marginBottom: 40, fontFamily: 'Georgia, serif' }}>
                Setiap laporan punya rekam jejak publik yang tidak bisa dihapus siapapun —
                termasuk perangkat desa. Pengabaian jadi tidak nyaman.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {[
                  'Laporan anonim — identitas terlindungi sepenuhnya',
                  'Timer publik — semua orang bisa pantau progres',
                  'Auto-eskalasi ke Inspektorat Kabupaten (14 hari)',
                ].map((f, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, color: 'white', fontSize: 14, fontFamily: 'Georgia, serif' }}>
                    <CheckCircle2 size={18} color="#cc3333" style={{ flexShrink: 0 }} />
                    <span style={{ fontWeight: 600 }}>{f}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Terminal card */}
            <div style={{
              background: '#0d0d0d', border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: 24, padding: 32, fontFamily: 'monospace',
            }}>
              <div style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
                <div style={{ width: 12, height: 12, borderRadius: '50%', background: 'rgba(255,100,100,0.6)' }} />
                <div style={{ width: 12, height: 12, borderRadius: '50%', background: 'rgba(255,165,0,0.6)' }} />
                <div style={{ width: 12, height: 12, borderRadius: '50%', background: 'rgba(100,220,100,0.6)' }} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 13 }}>
                <p style={{ color: '#4ade80' }}>[OK] Laporan #SD-4421 diterima.</p>
                <p style={{ color: 'rgba(255,255,255,0.35)' }}>{'>'} Menyembunyikan identitas pelapor...</p>
                <p style={{ color: 'rgba(255,255,255,0.35)' }}>{'>'} Notifikasi dikirim ke operator desa...</p>
                <p style={{ color: 'rgba(255,255,255,0.35)' }}>{'>'} Analisis NLP berjalan...</p>
                <p style={{ color: 'rgba(255,255,255,0.35)' }}>{'>'} Timer publik dimulai...</p>
                <div style={{ height: 2, background: 'rgba(255,255,255,0.06)', borderRadius: 999, overflow: 'hidden', margin: '4px 0' }}>
                  <motion.div
                    initial={{ x: '-100%' }} animate={{ x: '100%' }}
                    transition={{ repeat: Infinity, duration: 2.5, ease: 'linear' }}
                    style={{ height: '100%', width: '40%', background: '#8B0000' }}
                  />
                </div>
                <p style={{ color: 'white', fontWeight: 700 }}>STATUS: MENUNGGU RESPONS DESA</p>
                <p style={{ color: '#facc15', fontSize: 12 }}>
                  ⏳ Sisa 13 hari — jika tidak direspons → Inspektorat Kabupaten
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════
          PANEL PENGELOLA
      ═══════════════════════════════════════════ */}
      <section style={{ maxWidth: 1200, margin: '0 auto', padding: '0 32px 120px' }}>
        <div style={{ marginBottom: 52, textAlign: 'center' }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#8B0000', letterSpacing: '0.22em', textTransform: 'uppercase', marginBottom: 12, fontFamily: 'Georgia, serif' }}>
            Akses Terverifikasi
          </div>
          <h2 style={{ fontSize: 'clamp(28px, 3.5vw, 44px)', fontWeight: 900, letterSpacing: '-0.03em', fontFamily: 'Georgia, serif' }}>
            Panel Pengelola
          </h2>
          <p style={{ color: '#888', marginTop: 12, fontFamily: 'Georgia, serif', fontSize: 15 }}>Khusus petugas yang berwenang — login diperlukan</p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
          {[
            {
              icon: '🏘️', title: 'Operator Desa',
              desc: 'Respons laporan warga, kelola status, dan dokumentasi penanganan.',
              href: '/operator', badge: 'Perangkat Desa', level: 1,
            },
            {
              icon: '🏛️', title: 'Panel BPD',
              desc: 'Pengawasan independen laporan desa & eskalasi ke tingkat kecamatan.',
              href: '/bpd', badge: 'BPD', level: 2,
            },
            {
              icon: '🔎', title: 'Inspektorat',
              desc: 'Terima eskalasi lintas desa & investigasi kasus formal kabupaten.',
              href: '/inspektorat', badge: 'Kabupaten', level: 3,
            },
          ].map((p, i) => (
            <motion.div
              key={p.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              whileHover={{ y: -4 }}
            >
              <Link href={p.href}>
                <div style={{
                  background: 'white', borderRadius: 20, padding: 28,
                  border: '1px solid rgba(0,0,0,0.07)',
                  boxShadow: '0 2px 16px rgba(0,0,0,0.05)',
                  cursor: 'pointer', transition: 'all 0.2s',
                  height: '100%',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
                    <span style={{ fontSize: 32 }}>{p.icon}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{
                        fontSize: 11, fontWeight: 800, color: '#999',
                        background: '#f5f5f5', padding: '4px 10px', borderRadius: 999,
                        fontFamily: 'Georgia, serif', letterSpacing: '0.04em',
                      }}>
                        Lvl {p.level}
                      </span>
                      <span style={{
                        fontSize: 11, fontWeight: 800, color: '#555',
                        background: '#f0f0f0', padding: '4px 10px', borderRadius: 999,
                        fontFamily: 'Georgia, serif',
                      }}>
                        {p.badge}
                      </span>
                    </div>
                  </div>
                  <h3 style={{ fontSize: 17, fontWeight: 900, marginBottom: 8, letterSpacing: '-0.02em', fontFamily: 'Georgia, serif' }}>
                    {p.title}
                  </h3>
                  <p style={{ fontSize: 13, color: '#888', lineHeight: 1.6, fontFamily: 'Georgia, serif' }}>{p.desc}</p>
                  <div style={{ marginTop: 20, display: 'flex', alignItems: 'center', gap: 6, color: '#8B0000', fontSize: 13, fontWeight: 700, fontFamily: 'Georgia, serif' }}>
                    <Lock size={13} /> Masuk dengan akun
                  </div>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ═══════════════════════════════════════════
          FOOTER
      ═══════════════════════════════════════════ */}
      <footer style={{
        borderTop: '1px solid rgba(0,0,0,0.08)',
        padding: '64px 32px 40px',
        background: 'rgba(0,0,0,0.02)',
      }}>
        <div style={{ maxWidth: 1200, margin: '0 auto' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 48, marginBottom: 56 }}>
            <div>
              <div style={{ fontWeight: 900, fontSize: 20, letterSpacing: '-0.03em', marginBottom: 16, fontFamily: 'Georgia, serif' }}>
                Suara<span style={{ color: '#8B0000' }}>Desa</span>
              </div>
              <p style={{ fontSize: 13, color: '#888', lineHeight: 1.7, fontFamily: 'Georgia, serif' }}>
                Platform pengawasan masyarakat untuk desa yang lebih transparan dan berintegritas.
                Berdasarkan UU No. 25/2009 tentang Pelayanan Publik.
              </p>
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#999', letterSpacing: '0.15em', textTransform: 'uppercase', marginBottom: 20, fontFamily: 'Georgia, serif' }}>
                Layanan
              </div>
              {[
                ['Buat Laporan', '/lapor'],
                // ✅ FIX: /cek-status → /cek-laporan
                ['Cek Status', '/cek-laporan'],
                ['Laporan Publik', '/publik'],
                ['Anggaran Desa', '/anggaran'],
              ].map(([label, href]) => (
                <div key={href} style={{ marginBottom: 12 }}>
                  <Link href={href}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: '#666', fontFamily: 'Georgia, serif' }}>{label}</span>
                  </Link>
                </div>
              ))}
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#999', letterSpacing: '0.15em', textTransform: 'uppercase', marginBottom: 20, fontFamily: 'Georgia, serif' }}>
                Panel
              </div>
              {[
                ['Operator Desa', '/operator'],
                ['Panel BPD', '/bpd'],
                ['Camat', '/camat'],
                ['Inspektorat', '/inspektorat'],
              ].map(([label, href]) => (
                <div key={href} style={{ marginBottom: 12 }}>
                  <Link href={href}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: '#666', fontFamily: 'Georgia, serif' }}>{label}</span>
                  </Link>
                </div>
              ))}
            </div>
          </div>

          <div style={{
            borderTop: '1px solid rgba(0,0,0,0.06)',
            paddingTop: 32,
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          }}>
            <p style={{ fontSize: 11, color: '#aaa', fontFamily: 'Georgia, serif', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
              © 2026 SuaraDesa — Platform Independen, Bukan Milik Pemerintah
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Users size={12} color="#aaa" />
              <span style={{ fontSize: 11, color: '#aaa', fontFamily: 'Georgia, serif' }}>
                {stats.total} laporan diterima
              </span>
            </div>
          </div>
        </div>
      </footer>

      <style>{`
        @keyframes ping {
          75%, 100% { transform: scale(2); opacity: 0; }
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
        * { box-sizing: border-box; }
        a { text-decoration: none; }
      `}</style>
    </main>
  );
}