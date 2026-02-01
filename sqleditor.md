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
```

### user_profiles (Admin tümüne erişir, kullanıcı kendi kaydını okuyabilir)

```sql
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
```

### production_items (staff okuyabilir, admin yazabilir/silebilir)

```sql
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
