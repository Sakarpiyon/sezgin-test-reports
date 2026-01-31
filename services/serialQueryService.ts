import type { Locale } from "@/i18n";
import { logPublicSerialQuery } from "@/services/logs/publicQueryLog";
import { createSupabaseBrowserClient } from "@/services/supabase/client";

export type SerialReport = {
  serial: string;
  productName: string;
  productCode: string;
  productionDate: string;
  reportTemplateId: string | null;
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
      "serial_no, production_date, products:product_code ( product_code, report_template_code, product_translations ( product_name, lang ) )"
    )
    .eq("serial_no", normalized)
    .eq("products.product_translations.lang", locale)
    .maybeSingle();

  if (error || !data || !data.products) {
    return null;
  }

  const translation = data.products.product_translations?.[0];

  return {
    serial: data.serial_no,
    productName: translation?.product_name ?? "",
    productCode: data.products.product_code,
    productionDate: data.production_date ?? "",
    reportTemplateId: data.products.report_template_code ?? null,
  };
}
