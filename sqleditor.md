# Supabase SQL Editor Notları (RLS ve Politikalar)

Bu dosya, güvenlik için önerilen Row Level Security (RLS) ve policy şablonlarını içerir.

Not: Supabase SQL Editor’da doğrudan çalıştırmak için düz SQL dosyasını kullanın: sqleditor.sql

## 1) Yardımcı Fonksiyonlar

```sql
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
```

## 0) Şablon-Ürün/Marka İlişkileri (M2M)

```sql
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
```

## 2) Hassas Tablolar (RLS Açık + Sıkı Yetki)

Aşağıdaki tablolar kritik kabul edilmiştir:
- user_profiles (kişisel veriler)
- report_requests (rapor talepleri)
- report_templates / report_template_translations (rapor içerikleri)
- production_items (üretim/seri bağlantıları)
- audit_logs (loglar)

### RLS Aç

```sql
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_template_translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.production_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_report_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_report_templates ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.report_templates
  ADD COLUMN IF NOT EXISTS name text,
  ADD COLUMN IF NOT EXISTS description text;

ALTER TABLE public.audit_logs
  ADD COLUMN IF NOT EXISTS changes jsonb,
  ADD COLUMN IF NOT EXISTS actor_id uuid;

ALTER TABLE public.production_items
  ADD COLUMN IF NOT EXISTS id uuid DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS serial_prefix text,
  ADD COLUMN IF NOT EXISTS serial_number integer,
  ADD COLUMN IF NOT EXISTS report_template_code text,
  ADD COLUMN IF NOT EXISTS manual_override boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS override_note text;

CREATE UNIQUE INDEX IF NOT EXISTS production_items_id_unique
  ON public.production_items (id);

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
```

### user_profiles (Admin tümüne erişir, kullanıcı kendi kaydını okuyabilir)

```sql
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
```

### report_requests (staff okuyabilir, admin yazabilir/silebilir)

```sql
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
```

### report_templates + translations (staff okuyabilir, admin yazabilir/silebilir)

```sql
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
```

### production_items (staff okuyabilir, admin yazabilir/silebilir)

```sql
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
```

### audit_logs (sadece admin okuyabilir)

```sql
DROP POLICY IF EXISTS "audit_logs_read_admin" ON public.audit_logs;

CREATE POLICY "audit_logs_read_admin"
  ON public.audit_logs FOR SELECT
  USING (public.is_admin());
```

## 3) Genel Okunabilir Tablolar (RLS Kapalı veya Sadece SELECT)

Aşağıdaki tablolar genel okunabilir sayılabilir:
- brands
- products
- product_translations

Eğer RLS kapalı bırakılacaksa politika gerekmez. RLS açmak isterseniz:

```sql
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_translations ENABLE ROW LEVEL SECURITY;

-- products (ürün görseli ve açıklama)
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS image_path text;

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
```

## Notlar

- Bu şablonlar varsayılan olarak admin yazma/silme, staff okuma yaklaşımını uygular.
- Eğer test_officer kullanıcılarının da yazma yetkisi olsun isterseniz, INSERT/UPDATE policy’lerinde public.is_staff() kullanabilirsiniz.
- Uygulamadan service role key ile yapılan işlemler RLS’e takılmaz (server admin işlemleri için normaldir).
