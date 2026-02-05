-- Supabase SQL Editor (RLS ve Policy seti)

-- 0) Şablon-Ürün/Marka İlişkileri (M2M)
CREATE TABLE IF NOT EXISTS public.brand_report_templates (
  brand_id uuid NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  template_code text NOT NULL REFERENCES public.report_templates(template_code) ON DELETE CASCADE,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (brand_id, template_code)
);

CREATE TABLE IF NOT EXISTS public.product_report_templates (
  product_code text NOT NULL REFERENCES public.products(product_code) ON DELETE CASCADE,
  template_code text NOT NULL REFERENCES public.report_templates(template_code) ON DELETE CASCADE,
  effective_from date NOT NULL DEFAULT current_date,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (product_code, template_code, effective_from)
);

CREATE INDEX IF NOT EXISTS brand_report_templates_template_idx
  ON public.brand_report_templates (template_code);

CREATE INDEX IF NOT EXISTS product_report_templates_template_idx
  ON public.product_report_templates (template_code);

CREATE UNIQUE INDEX IF NOT EXISTS brand_report_templates_primary_idx
  ON public.brand_report_templates (brand_id)
  WHERE is_primary = true;

CREATE UNIQUE INDEX IF NOT EXISTS product_report_templates_primary_idx
  ON public.product_report_templates (product_code)
  WHERE is_primary = true;

CREATE INDEX IF NOT EXISTS product_report_templates_effective_idx
  ON public.product_report_templates (product_code, effective_from DESC);

-- 1) Yardımcı Fonksiyonlar
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_profiles
    WHERE user_id = auth.uid() AND role = 'admin' AND active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_test_officer()
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_profiles
    WHERE user_id = auth.uid() AND role = 'test_officer' AND active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT public.is_admin() OR public.is_test_officer();
$$;

-- 2) Hassas Tablolar (RLS Açık + Sıkı Yetki)
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_template_translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.production_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_report_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_report_templates ENABLE ROW LEVEL SECURITY;

-- public_query_logs (görüntüleme kayıtları)
CREATE TABLE IF NOT EXISTS public.public_query_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  serial text NOT NULL,
  locale text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- public_query_failed_logs (başarısız sorgu kayıtları)
CREATE TABLE IF NOT EXISTS public.public_query_failed_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  serial text NOT NULL,
  locale text NOT NULL,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.public_query_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.public_query_failed_logs ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS public_query_logs_created_at_idx
  ON public.public_query_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS public_query_logs_serial_idx
  ON public.public_query_logs (serial);

CREATE INDEX IF NOT EXISTS public_query_logs_locale_idx
  ON public.public_query_logs (locale);

CREATE INDEX IF NOT EXISTS public_query_failed_logs_created_at_idx
  ON public.public_query_failed_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS public_query_failed_logs_serial_idx
  ON public.public_query_failed_logs (serial);

CREATE INDEX IF NOT EXISTS public_query_failed_logs_locale_idx
  ON public.public_query_failed_logs (locale);

-- report_templates (meta bilgiler)
ALTER TABLE public.report_templates
  ADD COLUMN IF NOT EXISTS name text,
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS fixed_template_key text,
  ADD COLUMN IF NOT EXISTS fixed_template_data jsonb;

-- audit_logs (triggerler için değişiklik alanı)
ALTER TABLE public.audit_logs
  ADD COLUMN IF NOT EXISTS changes jsonb,
  ADD COLUMN IF NOT EXISTS actor_id uuid;

-- audit_logs (user_profiles tetikleyicisi - NEW.id yerine user_id kullan)
CREATE OR REPLACE FUNCTION public.audit_log_trigger()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  record_id text;
BEGIN
  record_id := COALESCE(
    to_jsonb(NEW)->>"id",
    to_jsonb(NEW)->>"user_id",
    to_jsonb(OLD)->>"id",
    to_jsonb(OLD)->>"user_id"
  );

  INSERT INTO public.audit_logs (
    user_id,
    action,
    table_name,
    record_id,
    old_data,
    new_data,
    changes,
    actor_id
  )
  VALUES (
    auth.uid(),
    TG_OP,
    TG_TABLE_NAME,
    record_id,
    to_jsonb(OLD),
    to_jsonb(NEW),
    NULL,
    auth.uid()
  );

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS user_profiles_audit_trigger ON public.user_profiles;
CREATE TRIGGER user_profiles_audit_trigger
AFTER INSERT OR UPDATE OR DELETE ON public.user_profiles
FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();

DROP TRIGGER IF EXISTS brands_audit_trigger ON public.brands;
CREATE TRIGGER brands_audit_trigger
AFTER INSERT OR UPDATE OR DELETE ON public.brands
FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();

DROP TRIGGER IF EXISTS products_audit_trigger ON public.products;
CREATE TRIGGER products_audit_trigger
AFTER INSERT OR UPDATE OR DELETE ON public.products
FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();

DROP TRIGGER IF EXISTS report_templates_audit_trigger ON public.report_templates;
CREATE TRIGGER report_templates_audit_trigger
AFTER INSERT OR UPDATE OR DELETE ON public.report_templates
FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();

DROP TRIGGER IF EXISTS production_items_audit_trigger ON public.production_items;
CREATE TRIGGER production_items_audit_trigger
AFTER INSERT OR UPDATE OR DELETE ON public.production_items
FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();

-- production_items (seri yönetimi alanları)
ALTER TABLE public.production_items
  ADD COLUMN IF NOT EXISTS id uuid DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS serial_prefix text,
  ADD COLUMN IF NOT EXISTS serial_number integer,
  ADD COLUMN IF NOT EXISTS report_template_code text,
  ADD COLUMN IF NOT EXISTS brand_id uuid,
  ADD COLUMN IF NOT EXISTS manual_override boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS override_note text;

CREATE UNIQUE INDEX IF NOT EXISTS production_items_id_unique
  ON public.production_items (id);

CREATE INDEX IF NOT EXISTS production_items_brand_id_idx
  ON public.production_items (brand_id);

-- production_items (mevcut kayıtlar için brand_id doldur)
UPDATE public.production_items pi
SET brand_id = p.brand_id
FROM public.products p
WHERE pi.product_code = p.product_code
  AND pi.brand_id IS NULL;

ALTER TABLE public.product_report_templates
  ADD COLUMN IF NOT EXISTS effective_from date NOT NULL DEFAULT current_date;

ALTER TABLE public.product_report_templates
  DROP CONSTRAINT IF EXISTS product_report_templates_pkey;

ALTER TABLE public.product_report_templates
  ADD PRIMARY KEY (product_code, template_code, effective_from);

CREATE UNIQUE INDEX IF NOT EXISTS production_items_serial_no_unique
  ON public.production_items (serial_no);

CREATE INDEX IF NOT EXISTS production_items_serial_prefix_number_idx
  ON public.production_items (serial_prefix, serial_number);

CREATE INDEX IF NOT EXISTS production_items_production_date_idx
  ON public.production_items (production_date);

-- user_profiles (Admin tümüne erişir, kullanıcı kendi kaydını okuyabilir)
DROP POLICY IF EXISTS "profiles_admin_read" ON public.user_profiles;
DROP POLICY IF EXISTS "profiles_self_read" ON public.user_profiles;
DROP POLICY IF EXISTS "profiles_admin_insert" ON public.user_profiles;
DROP POLICY IF EXISTS "profiles_admin_update" ON public.user_profiles;
DROP POLICY IF EXISTS "profiles_admin_delete" ON public.user_profiles;

CREATE POLICY "profiles_admin_read"
  ON public.user_profiles FOR SELECT
  USING (public.is_admin());

CREATE POLICY "profiles_self_read"
  ON public.user_profiles FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "profiles_admin_insert"
  ON public.user_profiles FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "profiles_admin_update"
  ON public.user_profiles FOR UPDATE
  USING (public.is_admin());

CREATE POLICY "profiles_admin_delete"
  ON public.user_profiles FOR DELETE
  USING (public.is_admin());

-- report_requests (staff okuyabilir, admin yazabilir/silebilir)
DROP POLICY IF EXISTS "report_requests_read_staff" ON public.report_requests;
DROP POLICY IF EXISTS "report_requests_write_admin" ON public.report_requests;
DROP POLICY IF EXISTS "report_requests_update_admin" ON public.report_requests;
DROP POLICY IF EXISTS "report_requests_delete_admin" ON public.report_requests;

CREATE POLICY "report_requests_read_staff"
  ON public.report_requests FOR SELECT
  USING (public.is_staff());

CREATE POLICY "report_requests_write_admin"
  ON public.report_requests FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "report_requests_update_admin"
  ON public.report_requests FOR UPDATE
  USING (public.is_admin());

CREATE POLICY "report_requests_delete_admin"
  ON public.report_requests FOR DELETE
  USING (public.is_admin());

-- report_templates + translations (staff okuyabilir, admin yazabilir/silebilir)
DROP POLICY IF EXISTS "report_templates_read_staff" ON public.report_templates;
DROP POLICY IF EXISTS "report_templates_write_admin" ON public.report_templates;
DROP POLICY IF EXISTS "report_templates_update_admin" ON public.report_templates;
DROP POLICY IF EXISTS "report_templates_delete_admin" ON public.report_templates;
DROP POLICY IF EXISTS "report_template_translations_read_staff" ON public.report_template_translations;
DROP POLICY IF EXISTS "report_template_translations_write_admin" ON public.report_template_translations;
DROP POLICY IF EXISTS "report_template_translations_update_admin" ON public.report_template_translations;
DROP POLICY IF EXISTS "report_template_translations_delete_admin" ON public.report_template_translations;

CREATE POLICY "report_templates_read_staff"
  ON public.report_templates FOR SELECT
  USING (public.is_staff());

CREATE POLICY "report_templates_write_admin"
  ON public.report_templates FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "report_templates_update_admin"
  ON public.report_templates FOR UPDATE
  USING (public.is_admin());

CREATE POLICY "report_templates_delete_admin"
  ON public.report_templates FOR DELETE
  USING (public.is_admin());

CREATE POLICY "report_template_translations_read_staff"
  ON public.report_template_translations FOR SELECT
  USING (public.is_staff());

CREATE POLICY "report_template_translations_write_admin"
  ON public.report_template_translations FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "report_template_translations_update_admin"
  ON public.report_template_translations FOR UPDATE
  USING (public.is_admin());

CREATE POLICY "report_template_translations_delete_admin"
  ON public.report_template_translations FOR DELETE
  USING (public.is_admin());

-- brand_report_templates (staff okuyabilir, admin yazabilir/silebilir)
DROP POLICY IF EXISTS "brand_report_templates_read_staff" ON public.brand_report_templates;
DROP POLICY IF EXISTS "brand_report_templates_write_admin" ON public.brand_report_templates;
DROP POLICY IF EXISTS "brand_report_templates_update_admin" ON public.brand_report_templates;
DROP POLICY IF EXISTS "brand_report_templates_delete_admin" ON public.brand_report_templates;

CREATE POLICY "brand_report_templates_read_staff"
  ON public.brand_report_templates FOR SELECT
  USING (public.is_staff());

CREATE POLICY "brand_report_templates_write_admin"
  ON public.brand_report_templates FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "brand_report_templates_update_admin"
  ON public.brand_report_templates FOR UPDATE
  USING (public.is_admin());

CREATE POLICY "brand_report_templates_delete_admin"
  ON public.brand_report_templates FOR DELETE
  USING (public.is_admin());

-- product_report_templates (staff okuyabilir, admin yazabilir/silebilir)
DROP POLICY IF EXISTS "product_report_templates_read_staff" ON public.product_report_templates;
DROP POLICY IF EXISTS "product_report_templates_write_admin" ON public.product_report_templates;
DROP POLICY IF EXISTS "product_report_templates_update_admin" ON public.product_report_templates;
DROP POLICY IF EXISTS "product_report_templates_delete_admin" ON public.product_report_templates;

CREATE POLICY "product_report_templates_read_staff"
  ON public.product_report_templates FOR SELECT
  USING (public.is_staff());

CREATE POLICY "product_report_templates_write_admin"
  ON public.product_report_templates FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "product_report_templates_update_admin"
  ON public.product_report_templates FOR UPDATE
  USING (public.is_admin());

CREATE POLICY "product_report_templates_delete_admin"
  ON public.product_report_templates FOR DELETE
  USING (public.is_admin());

-- production_items (staff okuyabilir, admin yazabilir/silebilir)
DROP POLICY IF EXISTS "production_items_read_staff" ON public.production_items;
DROP POLICY IF EXISTS "production_items_write_admin" ON public.production_items;
DROP POLICY IF EXISTS "production_items_update_admin" ON public.production_items;
DROP POLICY IF EXISTS "production_items_delete_admin" ON public.production_items;

CREATE POLICY "production_items_read_staff"
  ON public.production_items FOR SELECT
  USING (public.is_staff());

CREATE POLICY "production_items_write_admin"
  ON public.production_items FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "production_items_update_admin"
  ON public.production_items FOR UPDATE
  USING (public.is_admin());

CREATE POLICY "production_items_delete_admin"
  ON public.production_items FOR DELETE
  USING (public.is_admin());

-- public_query_logs (public insert, admin read)
DROP POLICY IF EXISTS "public_query_logs_insert_public" ON public.public_query_logs;
DROP POLICY IF EXISTS "public_query_logs_read_admin" ON public.public_query_logs;

DROP POLICY IF EXISTS "public_query_failed_logs_insert_public" ON public.public_query_failed_logs;
DROP POLICY IF EXISTS "public_query_failed_logs_read_admin" ON public.public_query_failed_logs;

CREATE POLICY "public_query_logs_insert_public"
  ON public.public_query_logs FOR INSERT
  WITH CHECK (true);

CREATE POLICY "public_query_logs_read_admin"
  ON public.public_query_logs FOR SELECT
  USING (public.is_admin());

CREATE POLICY "public_query_failed_logs_insert_public"
  ON public.public_query_failed_logs FOR INSERT
  WITH CHECK (true);

CREATE POLICY "public_query_failed_logs_read_admin"
  ON public.public_query_failed_logs FOR SELECT
  USING (public.is_admin());

-- audit_logs (sadece admin okuyabilir)
DROP POLICY IF EXISTS "audit_logs_read_admin" ON public.audit_logs;

CREATE POLICY "audit_logs_read_admin"
  ON public.audit_logs FOR SELECT
  USING (public.is_admin());

-- 3) Genel Okunabilir Tablolar (RLS Kapalı veya Sadece SELECT)
-- RLS açmak isterseniz:
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_translations ENABLE ROW LEVEL SECURITY;

-- products (ürün görseli ve açıklama)
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS image_path text;

CREATE INDEX IF NOT EXISTS products_created_at_idx
  ON public.products (created_at DESC);

DROP POLICY IF EXISTS "brands_read_public" ON public.brands;
DROP POLICY IF EXISTS "products_read_public" ON public.products;
DROP POLICY IF EXISTS "product_translations_read_public" ON public.product_translations;

CREATE POLICY "brands_read_public"
  ON public.brands FOR SELECT
  USING (true);

CREATE POLICY "products_read_public"
  ON public.products FOR SELECT
  USING (true);

CREATE POLICY "product_translations_read_public"
  ON public.product_translations FOR SELECT
  USING (true);

-- 4) Storage: templates bucket (public read, admin write)
insert into storage.buckets (id, name, public)
values ('templates', 'templates', true)
on conflict (id) do update set public = true;

alter table storage.objects enable row level security;

drop policy if exists "templates_public_read" on storage.objects;
drop policy if exists "templates_admin_insert" on storage.objects;
drop policy if exists "templates_admin_update" on storage.objects;
drop policy if exists "templates_admin_delete" on storage.objects;

create policy "templates_public_read"
  on storage.objects for select
  using (bucket_id = 'templates');

create policy "templates_admin_insert"
  on storage.objects for insert
  with check (bucket_id = 'templates' and public.is_admin());

create policy "templates_admin_update"
  on storage.objects for update
  using (bucket_id = 'templates' and public.is_admin());

create policy "templates_admin_delete"
  on storage.objects for delete
  using (bucket_id = 'templates' and public.is_admin());
