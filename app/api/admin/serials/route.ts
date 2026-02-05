import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/services/supabase/admin";
import { createSupabaseServerClient } from "@/services/supabase/server";
import { insertAuditLog } from "@/services/logs/auditLogService";

async function hasColumn(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  tableName: string,
  columnName: string
) {
  const { data } = await admin
    .from("information_schema.columns")
    .select("column_name")
    .eq("table_schema", "public")
    .eq("table_name", tableName)
    .eq("column_name", columnName)
    .limit(1);

  return Boolean(data?.length);
}

function parseSerialNo(serialNo: string | null | undefined) {
  if (!serialNo) return { prefix: null, number: null };
  const [prefix, numberPart] = serialNo.split("/");
  const number = Number(numberPart);
  return {
    prefix: prefix ? prefix.trim() : null,
    number: Number.isFinite(number) ? number : null,
  };
}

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

  return { ok: true, userId: user.id } as const;
}

export async function GET(request: Request) {
  const guard = await ensureAdmin(request);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim() ?? "";
  const productCode = searchParams.get("productCode") ?? "";
  const dateFrom = searchParams.get("dateFrom") ?? "";
  const dateTo = searchParams.get("dateTo") ?? "";
  const prefix = searchParams.get("prefix") ?? "";
  const startNumber = searchParams.get("startNumber");
  const endNumber = searchParams.get("endNumber");
  const lang = searchParams.get("lang") ?? "tr";
  const status = searchParams.get("status") ?? "active";

  const admin = createSupabaseAdminClient();
  const [hasSerialNumber, hasSerialPrefix] = await Promise.all([
    hasColumn(admin, "production_items", "serial_number"),
    hasColumn(admin, "production_items", "serial_prefix"),
  ]);

  const selectFields = [
    "serial_no",
    hasSerialPrefix ? "serial_prefix" : null,
    hasSerialNumber ? "serial_number" : null,
    "production_date",
    "product_code",
    "brand_id",
    "report_template_code",
    "manual_override",
    "override_note",
    "active",
    "created_by",
    "updated_by",
    "deactivated_at",
    "deactivated_by",
    "created_at",
    "updated_at",
    "products:product_code ( product_translations ( product_name, lang ) )",
  ]
    .filter(Boolean)
    .join(", ");

  let query = admin
    .from("production_items")
    .select(selectFields)
    .order("production_date", { ascending: false })
    .order(hasSerialNumber ? "serial_number" : "serial_no", {
      ascending: false,
      nullsFirst: false,
    });

  if (search) {
    query = query.ilike("serial_no", `%${search}%`);
  }
  if (productCode) {
    query = query.eq("product_code", productCode);
  }
  if (dateFrom) {
    query = query.gte("production_date", dateFrom);
  }
  if (dateTo) {
    query = query.lte("production_date", dateTo);
  }
  if (prefix) {
    query = hasSerialPrefix
      ? query.eq("serial_prefix", prefix)
      : query.ilike("serial_no", `${prefix}/%`);
  }
  if (hasSerialNumber && startNumber) {
    query = query.gte("serial_number", Number(startNumber));
  }
  if (hasSerialNumber && endNumber) {
    query = query.lte("serial_number", Number(endNumber));
  }
  if (status !== "all") {
    query = query.eq("active", status === "active");
  }
  if (lang) {
    query = query.eq("products.product_translations.lang", lang);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const rows: any[] = Array.isArray(data) ? data : [];
  let records = rows.map((row: any) => {
    const translation = row.products?.product_translations?.[0];
    const parsed = parseSerialNo(row.serial_no);
    return {
      serialNo: row.serial_no,
      serialPrefix: row.serial_prefix ?? parsed.prefix,
      serialNumber: row.serial_number ?? parsed.number,
      productionDate: row.production_date ?? "",
      productCode: row.product_code,
      productName: translation?.product_name ?? "",
      reportTemplateCode: row.report_template_code ?? null,
      manualOverride: row.manual_override ?? false,
      overrideNote: row.override_note ?? null,
      isActive: row.active ?? true,
      createdBy: row.created_by ?? null,
      updatedBy: row.updated_by ?? null,
      deactivatedBy: row.deactivated_by ?? null,
      deactivatedAt: row.deactivated_at ?? null,
      createdAt: row.created_at ?? null,
      updatedAt: row.updated_at ?? null,
    };
  });

  if (!hasSerialNumber && (startNumber || endNumber || prefix)) {
    const start = startNumber ? Number(startNumber) : null;
    const end = endNumber ? Number(endNumber) : null;
    records = records.filter((record) => {
      if (prefix && record.serialPrefix !== prefix) return false;
      if (start != null && (record.serialNumber ?? 0) < start) return false;
      if (end != null && (record.serialNumber ?? 0) > end) return false;
      return true;
    });
  }

  return NextResponse.json({ records, hasSerialNumber });
}

export async function POST(request: Request) {
  const guard = await ensureAdmin(request);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const productionDate =
    typeof body?.productionDate === "string" ? body.productionDate : "";
  const yearPrefix =
    typeof body?.yearPrefix === "string" ? body.yearPrefix.trim() : "";
  const rows = Array.isArray(body?.rows) ? body.rows : [];

  if (!productionDate || !yearPrefix || !rows.length) {
    return NextResponse.json(
      { error: "Tarih, yıl ön eki ve en az bir satır zorunlu." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  const hasEffectiveFrom = await hasColumn(
    admin,
    "product_report_templates",
    "effective_from"
  );

  const resolveTemplateCode = async (productCode: string) => {
    if (hasEffectiveFrom) {
      const { data, error } = await admin
        .from("product_report_templates")
        .select("template_code, effective_from")
        .eq("product_code", productCode)
        .lte("effective_from", productionDate)
        .order("effective_from", { ascending: false })
        .limit(1);
      if (error) {
        throw new Error(error.message);
      }
      return data?.[0]?.template_code ?? null;
    }

    const { data, error } = await admin
      .from("product_report_templates")
      .select("template_code")
      .eq("product_code", productCode)
      .limit(1);
    if (error) {
      throw new Error(error.message);
    }
    return data?.[0]?.template_code ?? null;
  };

  const templateCache = new Map<string, string>();

  for (const row of rows) {
    const startNumber = Number(row?.startNumber);
    const endNumber = Number(row?.endNumber);
    if (!row?.productCode || !Number.isFinite(startNumber) || !Number.isFinite(endNumber)) {
      return NextResponse.json({ error: "Geçersiz seri aralığı." }, { status: 400 });
    }
    const { data: existing, error: conflictError } = await admin
      .from("production_items")
      .select("serial_no")
      .eq("serial_prefix", yearPrefix)
      .gte("serial_number", startNumber)
      .lte("serial_number", endNumber);

    if (conflictError) {
      return NextResponse.json({ error: conflictError.message }, { status: 500 });
    }

    if (existing && existing.length) {
      return NextResponse.json(
        {
          error: "Seri numaraları çakışıyor.",
          details: existing.map((item) => item.serial_no),
        },
        { status: 409 }
      );
    }
  }

  for (const row of rows) {
    const productCode = row.productCode as string;
    if (templateCache.has(productCode)) continue;
    const resolved = await resolveTemplateCode(productCode);
    if (!resolved) {
      return NextResponse.json(
        { error: `${productCode} ürünü için geçerli şablon bulunamadı.` },
        { status: 400 }
      );
    }
    templateCache.set(productCode, resolved);
  }

  const productCodes = Array.from(new Set(rows.map((row: any) => row.productCode)))
    .filter(Boolean) as string[];
  const brandMap = new Map<string, string | null>();
  if (productCodes.length) {
    const { data: products, error: brandError } = await admin
      .from("products")
      .select("product_code, brand_id")
      .in("product_code", productCodes);

    if (brandError) {
      return NextResponse.json({ error: brandError.message }, { status: 500 });
    }

    (products ?? []).forEach((product) => {
      brandMap.set(product.product_code, product.brand_id ?? null);
    });
  }

  const insertRows = rows.flatMap((row: any) => {
    const startNumber = Number(row.startNumber);
    const endNumber = Number(row.endNumber);
    const productCode = row.productCode as string;
    const templateCode = templateCache.get(productCode) ?? null;
    const brandId = brandMap.get(productCode) ?? null;

    const serials = [] as Array<Record<string, unknown>>;
    for (let current = startNumber; current <= endNumber; current += 1) {
      serials.push({
        serial_no: `${yearPrefix}/${current}`,
        serial_prefix: yearPrefix,
        serial_number: current,
        production_date: productionDate,
        product_code: productCode,
        brand_id: brandId,
        report_template_code: templateCode,
        created_by: guard.userId,
        updated_by: guard.userId,
        updated_at: new Date().toISOString(),
      });
    }
    return serials;
  });

  const { error } = await admin.from("production_items").insert(insertRows);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await insertAuditLog(admin, {
    action: "CREATE",
    tableName: "production_items",
    recordId: `${yearPrefix}`,
    actorId: guard.userId,
    newData: {
      yearPrefix,
      productionDate,
      count: insertRows.length,
      productCodes,
    },
  });

  return NextResponse.json({ ok: true, count: insertRows.length });
}

export async function PATCH(request: Request) {
  const guard = await ensureAdmin(request);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const serialNo = typeof body?.serialNo === "string" ? body.serialNo : "";
  if (!serialNo) {
    return NextResponse.json({ error: "Seri numarası zorunlu." }, { status: 400 });
  }

  const productionDate =
    typeof body?.productionDate === "string" ? body.productionDate : undefined;
  const productCode =
    typeof body?.productCode === "string" ? body.productCode : undefined;
  const admin = createSupabaseAdminClient();
  const { data: existingItem } = await admin
    .from("production_items")
    .select(
      "serial_no, production_date, product_code, report_template_code, active, manual_override, override_note, brand_id"
    )
    .eq("serial_no", serialNo)
    .single();
  const [hasEffectiveFrom, hasActive, hasDeactivatedAt, hasDeactivatedBy] =
    await Promise.all([
      hasColumn(admin, "product_report_templates", "effective_from"),
      hasColumn(admin, "production_items", "active"),
      hasColumn(admin, "production_items", "deactivated_at"),
      hasColumn(admin, "production_items", "deactivated_by"),
    ]);

  const resolveTemplateCode = async (product: string, date: string) => {
    if (hasEffectiveFrom) {
      const { data, error } = await admin
        .from("product_report_templates")
        .select("template_code, effective_from")
        .eq("product_code", product)
        .lte("effective_from", date)
        .order("effective_from", { ascending: false })
        .limit(1);
      if (error) {
        throw new Error(error.message);
      }
      return data?.[0]?.template_code ?? null;
    }

    const { data, error } = await admin
      .from("product_report_templates")
      .select("template_code")
      .eq("product_code", product)
      .limit(1);
    if (error) {
      throw new Error(error.message);
    }
    return data?.[0]?.template_code ?? null;
  };

  const updates: Record<string, unknown> = {
    updated_by: guard.userId,
    updated_at: new Date().toISOString(),
  };
  if (typeof body?.isActive === "boolean") {
    updates.active = body.isActive;
    if (body.isActive) {
      updates.deactivated_at = null;
      updates.deactivated_by = null;
    } else {
      updates.deactivated_at = new Date().toISOString();
      updates.deactivated_by = guard.userId;
    }
  }
  if (productionDate) updates.production_date = productionDate;
  if (productCode) updates.product_code = productCode;

  if (productCode || productionDate) {
    let effectiveProduct = productCode ?? "";
    let effectiveDate = productionDate ?? "";

    if (!effectiveProduct || !effectiveDate) {
      const { data, error } = await admin
        .from("production_items")
        .select("product_code, production_date")
        .eq("serial_no", serialNo)
        .single();
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      effectiveProduct = effectiveProduct || data?.product_code || "";
      effectiveDate = effectiveDate || data?.production_date || "";
    }

    const resolved = await resolveTemplateCode(effectiveProduct, effectiveDate);
    if (!resolved) {
      return NextResponse.json({ error: "Geçerli şablon bulunamadı." }, { status: 400 });
    }
    updates.report_template_code = resolved;
  }
  const { error } = await admin
    .from("production_items")
    .update(updates)
    .eq("serial_no", serialNo);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await insertAuditLog(admin, {
    action: "UPDATE",
    tableName: "production_items",
    recordId: serialNo,
    actorId: guard.userId,
    oldData: existingItem
      ? {
        serial_no: existingItem.serial_no,
        production_date: existingItem.production_date,
        product_code: existingItem.product_code,
        report_template_code: existingItem.report_template_code,
        active: existingItem.active,
        brand_id: existingItem.brand_id ?? null,
        manual_override: existingItem.manual_override ?? false,
        override_note: existingItem.override_note ?? null,
      }
      : null,
    newData: {
      serial_no: serialNo,
      production_date: updates.production_date ?? existingItem?.production_date,
      product_code: updates.product_code ?? existingItem?.product_code,
      report_template_code:
        updates.report_template_code ?? existingItem?.report_template_code,
      active: updates.active ?? existingItem?.active,
      brand_id: existingItem?.brand_id ?? null,
      manual_override: existingItem?.manual_override ?? false,
      override_note: existingItem?.override_note ?? null,
      deactivated_at: updates.deactivated_at ?? null,
      deactivated_by: updates.deactivated_by ?? null,
    },
  });

  return NextResponse.json({ ok: true });
}
