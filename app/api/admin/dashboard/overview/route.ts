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
  const lang = searchParams.get("lang") ?? "tr";

  const admin = createSupabaseAdminClient();

  const { data: queryLogs, error: queryError } = await admin
    .from("public_query_logs")
    .select("serial, locale, created_at")
    .order("created_at", { ascending: false })
    .limit(5);

  if (queryError) {
    return NextResponse.json({ error: queryError.message }, { status: 500 });
  }

  const serials = Array.from(
    new Set((queryLogs ?? []).map((row) => row.serial).filter(Boolean))
  );
  const serialMap = new Map<
    string,
    { productCode: string | null; productName: string; locale: string }
  >();

  if (serials.length) {
    const { data: productionRows, error: productionError } = await admin
      .from("production_items")
      .select(
        "serial_no, product_code, products:product_code ( product_translations ( product_name, lang ) )"
      )
      .in("serial_no", serials);

    if (productionError) {
      return NextResponse.json({ error: productionError.message }, { status: 500 });
    }

    (productionRows ?? []).forEach((row) => {
      const product = Array.isArray(row.products) ? row.products[0] : row.products;
      const translation = product?.product_translations?.find(
        (entry: { lang: string }) => entry.lang === lang
      );
      serialMap.set(row.serial_no, {
        productCode: row.product_code ?? null,
        productName: translation?.product_name ?? "",
        locale: lang,
      });
    });
  }

  const recentQueries = (queryLogs ?? [])
    .filter((row) => serialMap.has(row.serial))
    .map((row) => {
    const mapped = serialMap.get(row.serial);
    return {
      serial: row.serial,
      productCode: mapped?.productCode ?? null,
      productName: mapped?.productName ?? "",
      createdAt: row.created_at,
    };
  });

  const { data: productionItems, error: productionItemsError } = await admin
    .from("production_items")
    .select(
      "serial_no, product_code, production_date, created_at, products:product_code ( product_translations ( product_name, lang ) )"
    )
    .order("created_at", { ascending: false })
    .limit(5);

  if (productionItemsError) {
    return NextResponse.json({ error: productionItemsError.message }, { status: 500 });
  }

  const recentProductions = (productionItems ?? []).map((row) => {
    const product = Array.isArray(row.products) ? row.products[0] : row.products;
    const translation = product?.product_translations?.find(
      (entry: { lang: string }) => entry.lang === lang
    );
    return {
      serialNo: row.serial_no,
      productCode: row.product_code ?? null,
      productName: translation?.product_name ?? "",
      productionDate: row.production_date,
      createdAt: row.created_at,
    };
  });

  const { data: searchLogs, error: searchLogsError } = await admin
    .from("public_query_logs")
    .select("serial")
    .order("created_at", { ascending: false })
    .limit(2000);

  if (searchLogsError) {
    return NextResponse.json({ error: searchLogsError.message }, { status: 500 });
  }

  const searchSerials = Array.from(
    new Set((searchLogs ?? []).map((row) => row.serial).filter(Boolean))
  );

  const serialToProduct = new Map<
    string,
    { productCode: string | null; productName: string }
  >();

  if (searchSerials.length) {
    const { data: searchProductionRows, error: searchProductionError } = await admin
      .from("production_items")
      .select(
        "serial_no, product_code, products:product_code ( product_translations ( product_name, lang ) )"
      )
      .in("serial_no", searchSerials);

    if (searchProductionError) {
      return NextResponse.json(
        { error: searchProductionError.message },
        { status: 500 }
      );
    }

    (searchProductionRows ?? []).forEach((row) => {
      const product = Array.isArray(row.products) ? row.products[0] : row.products;
      const translation = product?.product_translations?.find(
        (entry: { lang: string }) => entry.lang === lang
      );
      serialToProduct.set(row.serial_no, {
        productCode: row.product_code ?? null,
        productName: translation?.product_name ?? "",
      });
    });
  }

  const productCounts = new Map<string, { productName: string; total: number }>();
  (searchLogs ?? []).forEach((row) => {
    const mapping = serialToProduct.get(row.serial);
    if (!mapping?.productCode) return;
    const current = productCounts.get(mapping.productCode);
    if (current) {
      current.total += 1;
    } else {
      productCounts.set(mapping.productCode, {
        productName: mapping.productName,
        total: 1,
      });
    }
  });

  const mostSearchedProducts = Array.from(productCounts.entries())
    .map(([productCode, item]) => ({
      productCode,
      productName: item.productName,
      total: item.total,
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);

  const [reportsCount, usersCount, productsCount, queriesSuccessCount, queriesFailedCount] = await Promise.all([
    admin.from("report_templates").select("template_code", { count: "exact", head: true }),
    admin.from("user_profiles").select("user_id", { count: "exact", head: true }),
    admin.from("products").select("product_code", { count: "exact", head: true }),
    admin.from("public_query_logs").select("id", { count: "exact", head: true }),
    admin.from("public_query_failed_logs").select("id", { count: "exact", head: true }),
  ]);

  const countError =
    reportsCount.error ||
    usersCount.error ||
    productsCount.error ||
    queriesSuccessCount.error ||
    queriesFailedCount.error;
  if (countError) {
    return NextResponse.json({ error: countError.message }, { status: 500 });
  }

  const successCount = queriesSuccessCount.count ?? 0;
  const failedCount = queriesFailedCount.count ?? 0;

  return NextResponse.json({
    recentQueries,
    recentProductions,
    mostSearchedProducts,
    totals: {
      reports: reportsCount.count ?? 0,
      users: usersCount.count ?? 0,
      products: productsCount.count ?? 0,
      queries: successCount + failedCount,
      queriesSuccess: successCount,
      queriesFailed: failedCount,
    },
  });
}
