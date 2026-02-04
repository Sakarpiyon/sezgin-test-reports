import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/services/supabase/admin";
import { createSupabaseServerClient } from "@/services/supabase/server";

async function ensureAdmin(request: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  let user = session?.user ?? null;

  if (!user) {
    const authHeader =
      request.headers.get("authorization") ??
      request.headers.get("Authorization");
    const token = authHeader?.startsWith("Bearer ")
      ? authHeader.slice(7)
      : null;
    if (token) {
      const { data } = await supabase.auth.getUser(token);
      user = data.user ?? null;
    }
  }

  if (!user) {
    return { ok: false, response: NextResponse.json({}, { status: 401 }) };
  }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("role, active")
    .eq("user_id", user.id)
    .single();

  if (!profile || profile.role !== "admin" || !profile.active) {
    return { ok: false, response: NextResponse.json({}, { status: 403 }) };
  }

  return { ok: true } as const;
}

export async function GET(request: Request) {
  const guard = await ensureAdmin(request);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const dateFrom = searchParams.get("dateFrom") ?? "";
  const dateTo = searchParams.get("dateTo") ?? "";
  const productCode = searchParams.get("productCode") ?? "";
  const brandId = searchParams.get("brandId") ?? "";
  const userId = searchParams.get("userId") ?? "";
  const lang = searchParams.get("lang") ?? "tr";
  const limit = Number(searchParams.get("limit") ?? "200");
  const offset = Number(searchParams.get("offset") ?? "0");

  const admin = createSupabaseAdminClient();
  let query = admin
    .from("production_items")
    .select(
      "serial_no, production_date, product_code, brand_id, report_template_code, created_by, created_at, products:product_code ( product_translations ( product_name, lang ) )",
      { count: "exact" }
    )
    .order("production_date", { ascending: false })
    .order("serial_no", { ascending: false })
    .range(offset, Math.max(offset, offset + limit - 1));

  if (dateFrom) {
    query = query.gte("production_date", dateFrom);
  }
  if (dateTo) {
    query = query.lte("production_date", dateTo);
  }
  if (productCode) {
    query = query.eq("product_code", productCode);
  }
  if (brandId) {
    query = query.eq("brand_id", brandId);
  }
  if (userId) {
    query = query.eq("created_by", userId);
  }
  if (lang) {
    query = query.eq("products.product_translations.lang", lang);
  }

  const { data, error, count } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const items = (data ?? []).map((row) => {
    const product = Array.isArray(row.products) ? row.products[0] : row.products;
    const translation = product?.product_translations?.[0];

    return {
      serialNo: row.serial_no,
      productionDate: row.production_date,
      productCode: row.product_code,
      productName: translation?.product_name ?? "",
      brandId: row.brand_id,
      reportTemplateCode: row.report_template_code,
      createdBy: row.created_by,
      createdAt: row.created_at,
    };
  });

  return NextResponse.json({ total: count ?? items.length, items });
}
