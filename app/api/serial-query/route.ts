import { NextResponse } from "next/server";
import type { Locale } from "@/i18n";
import { createSupabaseServerClient } from "@/services/supabase/server";
import { createSupabaseAdminClient } from "@/services/supabase/admin";

type SerialReport = {
  serial: string;
  productName: string;
  productCode: string;
  productionDate: string;
  reportTemplateId: string | null;
    validUntil: string | null;
    isExpired: boolean;
};

type SerialQueryRow = {
    serial_no: string;
  production_date: string | null;
    report_template_code: string | null;
    brand_id: string | null;
  products: {
    product_code: string;
    product_translations: Array<{
      product_name: string;
      lang: string;
    }>;
  } | null;
};

const DEFAULT_MODE = "default_only" as const;

const buildSerialRegex = (format: string) => {
  const escaped = format.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&");
  const withDigits = escaped.replace(/#+/g, (match) => `\\d{${match.length}}`);
  return new RegExp(`^${withDigits}$`, "i");
};

const getSerialRuleFormat = async (
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  brandId?: string | null
) => {
  if (brandId) {
    const { data: brand } = await supabase
      .from("brands")
      .select("id, brand_serial_rules")
      .eq("id", brandId)
      .eq("status", "Aktif")
      .maybeSingle();
    const format = (brand?.brand_serial_rules as { format?: string } | null)?.format;
    if (brand?.id) {
      return { format: format ?? null, brandId: brand.id };
    }
  }

  const { data: defaultBrand } = await supabase
    .from("brands")
    .select("id, brand_serial_rules")
    .eq("default", true)
    .eq("status", "Aktif")
    .maybeSingle();

  const defaultFormat =
    (defaultBrand?.brand_serial_rules as { format?: string } | null)?.format ??
    null;

  return { format: defaultFormat, brandId: defaultBrand?.id ?? null };
};

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const serial = typeof body?.serial === "string" ? body.serial : "";
  const requestedBrandId =
    typeof body?.brandId === "string" ? body.brandId : null;
  const forceBrand = body?.forceBrand === true;
  const locale = body?.locale as Locale | undefined;

  const normalized = serial.trim().toUpperCase();
  if (!normalized || !locale) {
    return NextResponse.json({ data: null }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const admin = createSupabaseAdminClient();

  const { data: settingsRow } = await admin
    .from("app_settings")
    .select("value")
    .eq("key", "serial_query_brand_visibility")
    .maybeSingle();

  const rawMode = (settingsRow?.value as { mode?: string } | null)?.mode;
  const mode = rawMode === "all" ? "all" : DEFAULT_MODE;

  if (mode === "all" && !forceBrand && !requestedBrandId) {
    void (async () => {
      try {
        await supabase.from("public_query_failed_logs").insert({
          serial: normalized,
          locale,
          reason: "brand_required",
          created_at: new Date().toISOString(),
        });
      } catch {
        return;
      }
    })();
    return NextResponse.json({ data: null }, { status: 400 });
  }

  const effectiveBrandId = forceBrand
    ? requestedBrandId
    : mode === "all"
      ? requestedBrandId
      : null;
  const rule = await getSerialRuleFormat(supabase, effectiveBrandId);

  if (rule.format) {
    const regex = buildSerialRegex(rule.format);
    if (!regex.test(normalized)) {
      void (async () => {
        try {
          await supabase.from("public_query_failed_logs").insert({
            serial: normalized,
            locale,
            reason: "invalid_format",
            created_at: new Date().toISOString(),
          });
        } catch {
          return;
        }
      })();
      return NextResponse.json({ data: null }, { status: 400 });
    }
  }

  let query = supabase
    .from("production_items")
    .select(
      "serial_no, production_date, report_template_code, brand_id, products:product_code ( product_code, product_translations ( product_name, lang ) )"
    )
    .eq("serial_no", normalized)
    .eq("products.product_translations.lang", locale);

  const brandFilterId = mode === "all" ? rule.brandId : rule.brandId;
  if (brandFilterId) {
    query = query.eq("brand_id", brandFilterId);
  }

  const { data, error } = await query.maybeSingle<SerialQueryRow>();

  if (error || !data || !data.products) {
    void (async () => {
      try {
        await supabase.from("public_query_failed_logs").insert({
          serial: normalized,
          locale,
          reason: error ? "query_error" : "not_found",
          created_at: new Date().toISOString(),
        });
      } catch {
        return;
      }
    })();
    return NextResponse.json({ data: null });
  }

  void (async () => {
    try {
      await supabase.from("public_query_logs").insert({
        serial: normalized,
        locale,
        created_at: new Date().toISOString(),
      });
    } catch {
      return;
    }
  })();

  const translation = data.products.product_translations?.[0];

    const productionDate = data.production_date ?? "";
    let validUntil: string | null = null;
    let isExpired = false;
    if (productionDate) {
        const base = new Date(productionDate);
        const expires = new Date(base);
        expires.setFullYear(base.getFullYear() + 3);
        validUntil = expires.toISOString().slice(0, 10);
        isExpired = new Date() > expires;
    }

  const result: SerialReport = {
      serial: data.serial_no,
    productName: translation?.product_name ?? "",
    productCode: data.products.product_code,
      productionDate,
      reportTemplateId: data.report_template_code ?? null,
      validUntil,
      isExpired,
  };

  return NextResponse.json({ data: result });
}
