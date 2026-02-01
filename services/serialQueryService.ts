import type { Locale } from "@/i18n";
import { logPublicSerialQuery } from "@/services/logs/publicQueryLog";
import { createSupabaseBrowserClient } from "@/services/supabase/client";

export type SerialReport = {
  serial: string;
  productName: string;
  productCode: string;
  productionDate: string;
  reportTemplateId: string | null;
  validUntil: string | null;
  isExpired: boolean;
};

export async function getSerialReport(
  serial: string,
  locale: Locale
): Promise<SerialReport | null> {
  const normalized = serial.trim().toUpperCase();
  if (!normalized) {
    return null;
  }

  void logPublicSerialQuery({
    serial: normalized,
    locale,
  }).catch(() => undefined);

  const supabase = createSupabaseBrowserClient();

  const { data, error } = await supabase
    .from("production_items")
    .select(
      "serial_no, production_date, report_template_code, products:product_code ( product_code, product_translations ( product_name, lang ) )"
    )
    .eq("serial_no", normalized)
    .eq("products.product_translations.lang", locale)
    .maybeSingle();

  if (error || !data || !data.products) {
    return null;
  }

  const product = Array.isArray(data.products) ? data.products[0] : data.products;
  const translation = product?.product_translations?.[0];

  return {
    serial: data.serial_no,
    productName: translation?.product_name ?? "",
    productCode: product?.product_code ?? "",
    productionDate: data.production_date ?? "",
    reportTemplateId: data.report_template_code ?? null,
    validUntil: data.production_date
      ? new Date(new Date(data.production_date).setFullYear(new Date(data.production_date).getFullYear() + 3))
        .toISOString()
        .slice(0, 10)
      : null,
    isExpired: data.production_date
      ? new Date() >
      new Date(new Date(data.production_date).setFullYear(new Date(data.production_date).getFullYear() + 3))
      : false,
  };
}
