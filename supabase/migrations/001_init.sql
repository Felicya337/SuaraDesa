-- ============================================================
-- 1. DROP & RECREATE profiles dengan semua role
-- ============================================================
DROP TABLE IF EXISTS public.profiles CASCADE;

CREATE TABLE public.profiles (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN (
    'operator_desa', 'bpd', 'camat', 'inspektorat', 'admin'
  )),
  status TEXT NOT NULL DEFAULT 'pending' 
    CHECK (status IN ('pending', 'aktif', 'ditolak')),
  nama_instansi TEXT NOT NULL,
  kode_wilayah TEXT NOT NULL,
  nama_wilayah TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 1 akun per role per wilayah (hanya pending + aktif)
CREATE UNIQUE INDEX unique_role_per_wilayah
ON public.profiles (role, kode_wilayah)
WHERE status IN ('aktif', 'pending');

-- ============================================================
-- 2. RLS profiles
-- ============================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user lihat profil sendiri"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "user insert profil sendiri"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

CREATE POLICY "user update profil sendiri"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);

-- Admin bisa lihat semua profil
CREATE POLICY "admin lihat semua profil"
  ON public.profiles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin' AND status = 'aktif'
    )
  );

-- Admin bisa update status profil
CREATE POLICY "admin update status profil"
  ON public.profiles FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin' AND status = 'aktif'
    )
  );

-- ============================================================
-- 3. Fungsi cek_slot_wilayah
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
-- 4. Laporan (sesuaikan dengan skema lama + tambahan)
-- ============================================================
DROP TABLE IF EXISTS public.laporan CASCADE;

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
  -- Wilayah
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
  -- Tanggapan
  tanggapan_bpd TEXT,
  bpd_id UUID REFERENCES public.profiles(id)
);

-- Trigger updated_at otomatis
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER laporan_updated_at
  BEFORE UPDATE ON public.laporan
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- 5. RLS laporan
-- ============================================================
ALTER TABLE public.laporan ENABLE ROW LEVEL SECURITY;

-- Siapa saja bisa buat laporan (anonim)
CREATE POLICY "publik insert laporan"
  ON public.laporan FOR INSERT
  WITH CHECK (true);

-- Siapa saja bisa baca laporan (publik)
CREATE POLICY "publik baca laporan"
  ON public.laporan FOR SELECT
  USING (true);

-- BPD hanya update laporan desanya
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

-- Inspektorat bisa update laporan di wilayahnya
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
-- 6. Storage bucket bukti laporan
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
-- 7. Reload schema cache
-- ============================================================
NOTIFY pgrst, 'reload schema';