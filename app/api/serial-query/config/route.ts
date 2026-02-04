import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/services/supabase/admin";
import { createSupabaseServerClient } from "@/services/supabase/server";

const DEFAULT_MODE = "default_only" as const;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const brandCode = searchParams.get("brandCode") ?? "";

  const admin = createSupabaseAdminClient();
  const { data: settingsRow, error: settingsError } = await admin
    .from("app_settings")
    .select("value")
    .eq("key", "serial_query_brand_visibility")
    .maybeSingle();

  if (settingsError) {
    return NextResponse.json({ error: settingsError.message }, { status: 500 });
  }

  const rawMode = (settingsRow?.value as { mode?: string } | null)?.mode;
  const mode = rawMode === "all" ? "all" : DEFAULT_MODE;

  const supabase = await createSupabaseServerClient();
  let brandsQuery = supabase
    .from("brands")
    .select("id, name, code, default, brand_serial_rules, logo_path, status")
    .eq("status", "Aktif")
    .order("name", { ascending: true });

  if (brandCode) {
    brandsQuery = brandsQuery.eq("code", brandCode.toUpperCase());
  }

  const { data: brands, error: brandsError } = await brandsQuery;

  if (brandsError) {
    return NextResponse.json({ error: brandsError.message }, { status: 500 });
  }

  const mapped = (brands ?? []).map((brand) => ({
    id: brand.id as string,
    name: brand.name as string,
    code: brand.code as string,
    isDefault: Boolean(brand.default),
    logoPath: (brand.logo_path as string | null) ?? null,
    serialRuleFormat:
      (brand.brand_serial_rules as { format?: string } | null)?.format ?? null,
  }));

  const defaultBrand = mapped.find((brand) => brand.isDefault) ?? mapped[0] ?? null;

  return NextResponse.json({
    mode,
    brands: mode === "default_only" ? (defaultBrand ? [defaultBrand] : []) : mapped,
    defaultBrandId: defaultBrand?.id ?? null,
  });
}
