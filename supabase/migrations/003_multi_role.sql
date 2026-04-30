-- ============================================================
-- MIGRATION 002: Multi-Role System dengan Admin Approval
-- ============================================================

-- 1. Drop & recreate profiles dengan role baru + status pending
-- ============================================================

DROP TABLE IF EXISTS public.profiles CASCADE;

CREATE TABLE public.profiles (
  id          uuid references auth.users on delete cascade primary key,
  role        text not null check (role in (
                'operator_desa', 'bpd', 'camat', 'inspektorat', 'admin'
              )),
  status      text not null default 'pending'
                check (status in ('pending', 'aktif', 'ditolak')),
  nama_lengkap    text not null,
  nama_instansi   text not null,

  -- Wilayah (diisi sesuai role)
  provinsi_id     text,
  provinsi_nama   text,
  kabupaten_id    text,
  kabupaten_nama  text,
  kecamatan_id    text,
  kecamatan_nama  text,
  desa_id         text,   -- untuk operator_desa & bpd
  desa_nama       text,

  -- kode_wilayah = kunci unik per role
  -- operator_desa → kode desa
  -- bpd           → kode desa
  -- camat         → kode kecamatan
  -- inspektorat   → kode kabupaten
  -- admin         → bebas (mis. 'ADMIN')
  kode_wilayah    text not null,

  created_at      timestamptz default now(),
  updated_at      timestamptz default now()
);

-- Trigger updated_at profiles
CREATE OR REPLACE FUNCTION update_profiles_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION update_profiles_updated_at();

-- ============================================================
-- 2. UNIQUE CONSTRAINT: 1 akun aktif per wilayah per role
--    (operator_desa & bpd per desa, camat per kecamatan,
--     inspektorat per kabupaten)
-- ============================================================

CREATE UNIQUE INDEX unique_operator_desa_per_desa
  ON public.profiles (role, kode_wilayah)
  WHERE role = 'operator_desa' AND status = 'aktif';

CREATE UNIQUE INDEX unique_bpd_per_desa
  ON public.profiles (role, kode_wilayah)
  WHERE role = 'bpd' AND status = 'aktif';

CREATE UNIQUE INDEX unique_camat_per_kecamatan
  ON public.profiles (role, kode_wilayah)
  WHERE role = 'camat' AND status = 'aktif';

CREATE UNIQUE INDEX unique_inspektorat_per_kabupaten
  ON public.profiles (role, kode_wilayah)
  WHERE role = 'inspektorat' AND status = 'aktif';

-- ============================================================
-- 3. RLS Policies untuk profiles
-- ============================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- User bisa lihat & insert profil sendiri
CREATE POLICY "users view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "users insert own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

-- Admin bisa lihat semua profil
CREATE POLICY "admin view all profiles"
  ON public.profiles FOR SELECT
  USING (
    auth.uid() IN (
      SELECT id FROM public.profiles WHERE role = 'admin'
    )
  );

-- Admin bisa update status (approve/tolak)
CREATE POLICY "admin update profile status"
  ON public.profiles FOR UPDATE
  USING (
    auth.uid() IN (
      SELECT id FROM public.profiles WHERE role = 'admin'
    )
  );

-- ============================================================
-- 4. Recreate laporan dengan relasi ke profiles baru
-- ============================================================

-- Tambah kolom operator_desa_id & camat_id jika belum ada
ALTER TABLE public.laporan
  ADD COLUMN IF NOT EXISTS operator_desa_id uuid REFERENCES public.profiles(id),
  ADD COLUMN IF NOT EXISTS camat_id         uuid REFERENCES public.profiles(id),
  ADD COLUMN IF NOT EXISTS tanggapan_camat  text,
  ADD COLUMN IF NOT EXISTS camat_at         timestamptz;

-- ============================================================
-- 5. Update RLS laporan untuk semua role
-- ============================================================

DROP POLICY IF EXISTS "bpd see own village reports" ON public.laporan;
DROP POLICY IF EXISTS "bpd update own village reports" ON public.laporan;

-- SELECT: masing-masing role lihat laporan wilayahnya
CREATE POLICY "role see own wilayah reports"
  ON public.laporan FOR SELECT
  USING (
    -- Operator Desa: laporan desa sendiri
    auth.uid() IN (
      SELECT id FROM public.profiles
      WHERE role = 'operator_desa' AND kode_wilayah = laporan.desa_id AND status = 'aktif'
    )
    OR
    -- BPD: laporan desa sendiri
    auth.uid() IN (
      SELECT id FROM public.profiles
      WHERE role = 'bpd' AND kode_wilayah = laporan.desa_id AND status = 'aktif'
    )
    OR
    -- Camat: laporan seluruh desa di kecamatannya
    auth.uid() IN (
      SELECT id FROM public.profiles
      WHERE role = 'camat' AND kode_wilayah = laporan.kecamatan_id AND status = 'aktif'
    )
    OR
    -- Inspektorat: laporan seluruh kecamatan di kabupatennya
    auth.uid() IN (
      SELECT id FROM public.profiles
      WHERE role = 'inspektorat' AND kode_wilayah = laporan.kabupaten_id AND status = 'aktif'
    )
    OR
    -- Admin: lihat semua
    auth.uid() IN (
      SELECT id FROM public.profiles WHERE role = 'admin' AND status = 'aktif'
    )
  );

-- UPDATE laporan sesuai role
CREATE POLICY "role update own wilayah reports"
  ON public.laporan FOR UPDATE
  USING (
    auth.uid() IN (
      SELECT id FROM public.profiles
      WHERE role IN ('operator_desa','bpd') AND kode_wilayah = laporan.desa_id AND status = 'aktif'
    )
    OR
    auth.uid() IN (
      SELECT id FROM public.profiles
      WHERE role = 'camat' AND kode_wilayah = laporan.kecamatan_id AND status = 'aktif'
    )
    OR
    auth.uid() IN (
      SELECT id FROM public.profiles
      WHERE role = 'inspektorat' AND kode_wilayah = laporan.kabupaten_id AND status = 'aktif'
    )
    OR
    auth.uid() IN (
      SELECT id FROM public.profiles WHERE role = 'admin' AND status = 'aktif'
    )
  );

-- ============================================================
-- 6. Helper function: cek apakah wilayah sudah ada akun aktif
--    Dipanggil dari frontend sebelum registrasi
-- ============================================================

CREATE OR REPLACE FUNCTION cek_slot_wilayah(
  p_role         text,
  p_kode_wilayah text
) RETURNS boolean AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE role = p_role
      AND kode_wilayah = p_kode_wilayah
      AND status = 'aktif'
  );
$$ LANGUAGE sql SECURITY DEFINER;

-- ============================================================
-- 7. Seed akun admin pertama (jalankan manual setelah
--    mendaftarkan user admin di Supabase Auth)
-- ============================================================
-- Ganti <ADMIN_UUID> dengan UUID dari auth.users
--
-- INSERT INTO public.profiles (id, role, status, nama_lengkap, nama_instansi, kode_wilayah)
-- VALUES ('<ADMIN_UUID>', 'admin', 'aktif', 'Administrator', 'Pemda', 'ADMIN');