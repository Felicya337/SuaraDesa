
-- ============================================================
-- 002_fix_sync.sql
-- Sinkronisasi Supabase agar sesuai dengan 001_init.sql (lokal)
-- Jalankan di: Supabase Dashboard > SQL Editor
-- ============================================================


-- ============================================================
-- 1. TAMBAH ROLE 'admin' KE profiles (jika belum ada)
-- ============================================================
ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_role_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('operator_desa', 'bpd', 'camat', 'inspektorat', 'admin'));


-- ============================================================
-- 2. BUAT TABEL WILAYAH (jika belum ada di 001_init.sql lokal)
--    → Di file lokal tidak ada, tapi di Supabase ada.
--    → Kita PERTAHANKAN tabel wilayah yang sudah ada di Supabase.
--    → Tidak perlu diubah.
-- ============================================================
-- (provinces, regencies, districts, desa_raw, desa → dibiarkan)


-- ============================================================
-- 3. REBUILD TABEL laporan SESUAI 001_init.sql
--    ⚠️  BACKUP DATA DULU jika ada data penting!
-- ============================================================

-- Hapus tabel lama
DROP TABLE IF EXISTS public.laporan CASCADE;

-- Buat ulang sesuai skema terbaru (001_init.sql)
CREATE TABLE public.laporan (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,

  -- Konten laporan
  kategori TEXT NOT NULL CHECK (kategori IN ('bansos', 'anggaran', 'fasilitas')),
  judul TEXT,
  isi TEXT NOT NULL,
  bukti_url TEXT,

  -- Status & tracking
  status TEXT NOT NULL DEFAULT 'menunggu'
    CHECK (status IN ('menunggu', 'diterima', 'diproses', 'selesai', 'dieskalasi')),
  kode_pantau CHAR(8) UNIQUE,
  kode_tracking TEXT UNIQUE,

  -- Wilayah (lengkap: id + nama per level)
  provinsi_id TEXT NOT NULL,
  provinsi_nama TEXT NOT NULL,
  kabupaten_id TEXT NOT NULL,
  kabupaten_nama TEXT NOT NULL,
  kecamatan_id TEXT NOT NULL,
  kecamatan_nama TEXT NOT NULL,
  desa_id TEXT NOT NULL,
  desa_nama TEXT NOT NULL,

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  eskalasi_at TIMESTAMPTZ,
  ditanggapi_at TIMESTAMPTZ,

  -- Tanggapan BPD
  tanggapan_bpd TEXT,
  bpd_id UUID REFERENCES public.profiles(id)
);


-- ============================================================
-- 4. TRIGGER updated_at otomatis untuk laporan
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS laporan_updated_at ON public.laporan;
CREATE TRIGGER laporan_updated_at
  BEFORE UPDATE ON public.laporan
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();


-- ============================================================
-- 5. RLS laporan (sesuai 001_init.sql)
-- ============================================================
ALTER TABLE public.laporan ENABLE ROW LEVEL SECURITY;

-- Siapa saja (anonim) bisa insert laporan
DROP POLICY IF EXISTS "petugas aktif bisa insert laporan" ON public.laporan;
DROP POLICY IF EXISTS "publik insert laporan" ON public.laporan;
CREATE POLICY "publik insert laporan"
  ON public.laporan FOR INSERT
  WITH CHECK (true);

-- Siapa saja bisa baca laporan
DROP POLICY IF EXISTS "publik baca laporan" ON public.laporan;
CREATE POLICY "publik baca laporan"
  ON public.laporan FOR SELECT
  USING (true);

-- BPD hanya update laporan desanya
DROP POLICY IF EXISTS "petugas wilayah bisa update laporan" ON public.laporan;
DROP POLICY IF EXISTS "bpd update laporan desanya" ON public.laporan;
CREATE POLICY "bpd update laporan desanya"
  ON public.laporan FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid()
        AND role = 'bpd'
        AND status = 'aktif'
        AND kode_wilayah = laporan.desa_id
    )
  );

-- Operator desa update laporan desanya
DROP POLICY IF EXISTS "operator update laporan desanya" ON public.laporan;
CREATE POLICY "operator update laporan desanya"
  ON public.laporan FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid()
        AND role = 'operator_desa'
        AND status = 'aktif'
        AND kode_wilayah = laporan.desa_id
    )
  );

-- Inspektorat update laporan di wilayah kabupatennya
DROP POLICY IF EXISTS "inspektorat update laporan wilayahnya" ON public.laporan;
CREATE POLICY "inspektorat update laporan wilayahnya"
  ON public.laporan FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid()
        AND role = 'inspektorat'
        AND status = 'aktif'
        AND kode_wilayah = laporan.kabupaten_id
    )
  );


-- ============================================================
-- 6. RLS profiles — tambah policy untuk admin
-- ============================================================

-- Admin bisa lihat semua profil
DROP POLICY IF EXISTS "admin lihat semua profil" ON public.profiles;
CREATE POLICY "admin lihat semua profil"
  ON public.profiles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin' AND status = 'aktif'
    )
  );

-- Admin bisa update status profil (misal: approve/tolak pendaftar)
DROP POLICY IF EXISTS "admin update status profil" ON public.profiles;
CREATE POLICY "admin update status profil"
  ON public.profiles FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin' AND status = 'aktif'
    )
  );


-- ============================================================
-- 7. Storage bucket bukti-laporan (jika belum ada)
-- ============================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('bukti-laporan', 'bukti-laporan', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "public upload bukti" ON storage.objects;
DROP POLICY IF EXISTS "public view bukti" ON storage.objects;

CREATE POLICY "public upload bukti"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'bukti-laporan');

CREATE POLICY "public view bukti"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'bukti-laporan');


-- ============================================================
-- 8. Fungsi cek_slot_wilayah — pastikan versi terbaru
-- ============================================================
CREATE OR REPLACE FUNCTION public.cek_slot_wilayah(
  p_role TEXT,
  p_kode_wilayah TEXT
)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE role = p_role
      AND kode_wilayah = p_kode_wilayah
      AND status IN ('aktif', 'pending')
  );
$$;

GRANT EXECUTE ON FUNCTION public.cek_slot_wilayah(TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.cek_slot_wilayah(TEXT, TEXT) TO authenticated;


-- ============================================================
-- 9. Reload schema cache PostgREST
-- ============================================================
NOTIFY pgrst, 'reload schema';

ALTER TABLE keluhan
  ADD COLUMN IF NOT EXISTS kewenangan_id uuid REFERENCES kewenangan(id),
  ADD COLUMN IF NOT EXISTS urgensi text CHECK (urgensi IN ('Tinggi','Sedang','Rendah')),
  ADD COLUMN IF NOT EXISTS skor_urgensi int,
  ADD COLUMN IF NOT EXISTS dinas_tujuan text,
  ADD COLUMN IF NOT EXISTS kata_kunci text[],
  ADD COLUMN IF NOT EXISTS estimasi_sla_hari int,
  ADD COLUMN IF NOT EXISTS nlp_processed_at timestamptz;