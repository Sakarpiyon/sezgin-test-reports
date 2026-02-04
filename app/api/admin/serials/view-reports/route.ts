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
  const status = searchParams.get("status") ?? "success";
  const productCode = searchParams.get("productCode") ?? "";
  const brandId = searchParams.get("brandId") ?? "";
  const limit = Number(searchParams.get("limit") ?? "200");
  const offset = Number(searchParams.get("offset") ?? "0");

  const admin = createSupabaseAdminClient();
  const applyFilters = (query: ReturnType<typeof admin.from>) => {
    let filtered = query;
    if (dateFrom) {
      filtered = filtered.gte("created_at", new Date(dateFrom).toISOString());
    }
    if (dateTo) {
      const end = new Date(dateTo);
      end.setHours(23, 59, 59, 999);
      filtered = filtered.lte("created_at", end.toISOString());
    }
    if (serial) {
      filtered = filtered.ilike("serial", `%${serial}%`);
    }
    if (locale) {
      filtered = filtered.eq("locale", locale);
    }
    return filtered;
  };

  const applyProductionFilters = async () => {
    if (!productCode && !brandId) return null;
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
      return { error: productionError } as const;
    }

    const serials = Array.from(
      new Set((productionRows ?? []).map((row) => row.serial_no).filter(Boolean))
    );

    return { serials } as const;
  };

  const filteredSerialsResult = await applyProductionFilters();
  if (filteredSerialsResult && "error" in filteredSerialsResult) {
    return NextResponse.json({ error: filteredSerialsResult.error.message }, { status: 500 });
  }

  const filteredSerials = filteredSerialsResult?.serials ?? null;

  if (filteredSerials && !filteredSerials.length) {
    return NextResponse.json({ total: 0, items: [] });
  }

  const buildQuery = (tableName: "public_query_logs" | "public_query_failed_logs") => {
    let query = admin
      .from(tableName)
      .select("serial, locale, created_at", { count: "exact" });

    query = applyFilters(query);
    if (filteredSerials) {
      query = query.in("serial", filteredSerials);
    }

    return query;
  };

  type RawLog = { serial: string; locale: string; created_at: string; source: "success" | "failed" };
  let logs: RawLog[] = [];
  let totalCount = 0;

  if (status === "all") {
    const [successResult, failedResult] = await Promise.all([
      buildQuery("public_query_logs"),
      buildQuery("public_query_failed_logs"),
    ]);

    if (successResult.error || failedResult.error) {
      const message = successResult.error?.message ?? failedResult.error?.message ?? "Hata";
      return NextResponse.json({ error: message }, { status: 500 });
    }

    const successLogs = (successResult.data ?? []).map((row) => ({
      ...row,
      source: "success" as const,
    }));
    const failedLogs = (failedResult.data ?? []).map((row) => ({
      ...row,
      source: "failed" as const,
    }));
    totalCount = (successResult.count ?? successLogs.length) + (failedResult.count ?? failedLogs.length);

    logs = [...successLogs, ...failedLogs]
      .sort((a, b) => (a.created_at > b.created_at ? -1 : 1))
      .slice(offset, offset + limit);
  } else {
    const tableName = status === "failed" ? "public_query_failed_logs" : "public_query_logs";
    const query = buildQuery(tableName)
      .order("created_at", { ascending: false })
      .range(offset, Math.max(offset, offset + limit - 1));

    const { data, error, count } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    logs = (data ?? []).map((row) => ({
      ...row,
      source: status === "failed" ? "failed" : "success",
    }));
    totalCount = count ?? logs.length;
  }
  const serials = Array.from(
    new Set(
      logs
        .filter((row) => row.source === "success")
        .map((row) => row.serial)
        .filter(Boolean)
    )
  );

  const serialMap = new Map<
    string,
    {
      productCode: string | null;
      brandId: string | null;
      brandName: string | null;
      translations: { lang: string; product_name: string }[];
    }
  >();

  if (serials.length && status !== "failed") {
    const { data: productionRows, error: productionError } = await admin
      .from("production_items")
      .select(
        "serial_no, product_code, brand_id, products:product_code ( brand_id, product_translations ( product_name, lang ), brands:brand_id ( name ) )"
      )
      .in("serial_no", serials);

    if (productionError) {
      return NextResponse.json({ error: productionError.message }, { status: 500 });
    }

    (productionRows ?? []).forEach((row) => {
      const product = Array.isArray(row.products) ? row.products[0] : row.products;
      const translations = Array.isArray(product?.product_translations)
        ? product.product_translations
        : [];
      serialMap.set(row.serial_no, {
        productCode: row.product_code ?? null,
        brandId: row.brand_id ?? product?.brand_id ?? null,
        brandName: product?.brands?.name ?? null,
        translations,
      });
    });
  }

  const filteredLogs = logs.filter((row) =>
    row.source === "failed" ? true : serialMap.has(row.serial)
  );

  const items = filteredLogs.map((row) => {
    const mapped = serialMap.get(row.serial);
    const translation = mapped?.translations?.find(
      (entry) => entry.lang === row.locale
    );

    return {
      serial: row.serial,
      locale: row.locale,
      createdAt: row.created_at,
      productCode: row.source === "success" ? mapped?.productCode ?? null : null,
      productName:
        row.source === "success"
          ? translation?.product_name ?? mapped?.translations?.[0]?.product_name ?? ""
          : "",
      brandId: row.source === "success" ? mapped?.brandId ?? null : null,
      brandName: row.source === "success" ? mapped?.brandName ?? null : null,
    };
  });

  return NextResponse.json({ total: totalCount || items.length, items });
}
