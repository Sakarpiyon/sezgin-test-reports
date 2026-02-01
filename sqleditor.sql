-- Supabase SQL Editor (RLS ve Policy seti)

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

-- user_profiles (Admin tümüne erişir, kullanıcı kendi kaydını okuyabilir)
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

-- production_items (staff okuyabilir, admin yazabilir/silebilir)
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

-- audit_logs (sadece admin okuyabilir)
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
