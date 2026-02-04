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
  const productCode = searchParams.get("productCode") ?? "";
  const brandId = searchParams.get("brandId") ?? "";
  const userId = searchParams.get("userId") ?? "";

  const admin = createSupabaseAdminClient();

  const baseQuery = () => {
    let query = admin
      .from("production_items")
      .select("serial_no", { count: "exact", head: true });

    if (productCode) {
      query = query.eq("product_code", productCode);
    }
    if (brandId) {
      query = query.eq("brand_id", brandId);
    }
    if (userId) {
      query = query.eq("created_by", userId);
    }

    return query;
  };

  const now = new Date();
  const yearStart = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  const yearEnd = new Date(Date.UTC(now.getUTCFullYear(), 11, 31));
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const monthEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0));

  const [totalResult, yearResult, monthResult] = await Promise.all([
    baseQuery(),
    baseQuery().gte("production_date", yearStart.toISOString().slice(0, 10)).lte(
      "production_date",
      yearEnd.toISOString().slice(0, 10)
    ),
    baseQuery()
      .gte("production_date", monthStart.toISOString().slice(0, 10))
      .lte("production_date", monthEnd.toISOString().slice(0, 10)),
  ]);

  const error = totalResult.error || yearResult.error || monthResult.error;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    total: totalResult.count ?? 0,
    year: yearResult.count ?? 0,
    month: monthResult.count ?? 0,
  });
}
