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
  const serial = searchParams.get("serial") ?? "";
  const locale = searchParams.get("locale") ?? "";
  const productCode = searchParams.get("productCode") ?? "";
  const brandId = searchParams.get("brandId") ?? "";

  const admin = createSupabaseAdminClient();

  let filteredSerials: string[] | null = null;
  if (productCode || brandId) {
    let productionQuery = admin
      .from("production_items")
      .select("serial_no")
      .not("serial_no", "is", null);

    if (productCode) {
      productionQuery = productionQuery.eq("product_code", productCode);
    }
    if (brandId) {
      productionQuery = productionQuery.eq("brand_id", brandId);
    }

    const { data: productionRows, error: productionError } = await productionQuery;
    if (productionError) {
      return NextResponse.json({ error: productionError.message }, { status: 500 });
    }

    filteredSerials = Array.from(
      new Set((productionRows ?? []).map((row) => row.serial_no).filter(Boolean))
    );

    if (!filteredSerials.length) {
      return NextResponse.json({ total: 0, year: 0, month: 0 });
    }
  }

  const baseQuery = () => {
    let query = admin
      .from("public_query_logs")
      .select("id", { count: "exact", head: true });

    if (serial) {
      query = query.ilike("serial", `%${serial}%`);
    }
    if (locale) {
      query = query.eq("locale", locale);
    }
    if (filteredSerials) {
      query = query.in("serial", filteredSerials);
    }

    if (dateFrom) {
      query = query.gte("created_at", new Date(dateFrom).toISOString());
    }
    if (dateTo) {
      const end = new Date(dateTo);
      end.setHours(23, 59, 59, 999);
      query = query.lte("created_at", end.toISOString());
    }

    return query;
  };

  const now = new Date();
  const yearStart = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  const yearEnd = new Date(Date.UTC(now.getUTCFullYear(), 11, 31, 23, 59, 59, 999));
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const monthEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59, 999));

  const [totalResult, yearResult, monthResult] = await Promise.all([
    baseQuery(),
    baseQuery().gte("created_at", yearStart.toISOString()).lte("created_at", yearEnd.toISOString()),
    baseQuery().gte("created_at", monthStart.toISOString()).lte("created_at", monthEnd.toISOString()),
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
