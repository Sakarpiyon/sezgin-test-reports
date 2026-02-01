import { NextResponse } from "next/server";
import type { Locale } from "@/i18n";
import { createSupabaseServerClient } from "@/services/supabase/server";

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
  products: {
    product_code: string;
    product_translations: Array<{
      product_name: string;
      lang: string;
    }>;
  } | null;
};

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const serial = typeof body?.serial === "string" ? body.serial : "";
  const locale = body?.locale as Locale | undefined;

  const normalized = serial.trim().toUpperCase();
  if (!normalized || !locale) {
    return NextResponse.json({ data: null }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
      .from("production_items")
    .select(
        "serial_no, production_date, report_template_code, products:product_code ( product_code, product_translations ( product_name, lang ) )"
    )
      .eq("serial_no", normalized)
    .eq("products.product_translations.lang", locale)
    .maybeSingle<SerialQueryRow>();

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

  if (error || !data || !data.products) {
    return NextResponse.json({ data: null });
  }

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
