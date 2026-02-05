import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/services/supabase/server";
import { createSupabaseAdminClient } from "@/services/supabase/admin";
import { insertAuditLog } from "@/services/logs/auditLogService";

const DEFAULT_LANG = "tr";

type ProductUpdatePayload = {
  name?: string;
  description?: string;
  brandId?: string;
  templateCode?: string | null;
  status?: "Aktif" | "Pasif";
  imagePath?: string | null;
  productCode?: string | null;
};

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

export async function PATCH(
  request: Request,
  { params }: { params: { productCode: string } }
) {
  const guard = await ensureAdmin(request);
  if (!guard.ok) return guard.response;

  const body = (await request.json().catch(() => null)) as ProductUpdatePayload | null;
  if (!body) {
    return NextResponse.json({ error: "Missing body" }, { status: 400 });
  }

  const effectiveProductCode =
    params.productCode && params.productCode !== "undefined"
      ? params.productCode
      : body.productCode ?? "";

  if (!effectiveProductCode || effectiveProductCode === "undefined") {
    return NextResponse.json({ error: "Missing product code" }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};
  if (body.brandId !== undefined) updates.brand_id = body.brandId;
  if (body.templateCode !== undefined)
    updates.report_template_code = body.templateCode || null;
  if (body.status !== undefined)
    updates.active = body.status === "Aktif";
  if (body.imagePath !== undefined) updates.image_path = body.imagePath;
  if (body.description !== undefined) updates.description = body.description;

  const admin = createSupabaseAdminClient();
  const { data: existingProduct } = await admin
    .from("products")
    .select("product_code, brand_id, report_template_code, active, image_path, description")
    .eq("product_code", effectiveProductCode)
    .single();
  const { data: existingTranslation } = await admin
    .from("product_translations")
    .select("product_name, lang")
    .eq("product_code", effectiveProductCode)
    .eq("lang", DEFAULT_LANG)
    .single();

  if (Object.keys(updates).length) {
    const { error } = await admin
      .from("products")
      .update(updates)
      .eq("product_code", effectiveProductCode);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
  }

  if (body.name !== undefined) {
    const { error: translationError } = await admin
      .from("product_translations")
      .upsert(
        {
          product_code: effectiveProductCode,
          lang: DEFAULT_LANG,
          product_name: body.name ?? "",
        },
        { onConflict: "product_code,lang" }
      );

    if (translationError) {
      return NextResponse.json(
        { error: translationError.message },
        { status: 500 }
      );
    }
  }

  await insertAuditLog(admin, {
    action: "UPDATE",
    tableName: "products",
    recordId: effectiveProductCode,
    actorId: guard.userId,
    oldData: existingProduct
      ? {
        product_code: existingProduct.product_code,
        name: existingTranslation?.product_name ?? "",
        description: existingProduct.description ?? "",
        brand_id: existingProduct.brand_id ?? null,
        report_template_code: existingProduct.report_template_code ?? null,
        active: existingProduct.active ?? true,
        image_path: existingProduct.image_path ?? null,
      }
      : null,
    newData: {
      product_code: effectiveProductCode,
      name: body.name ?? existingTranslation?.product_name ?? "",
      description: body.description ?? existingProduct?.description ?? "",
      brand_id: body.brandId ?? existingProduct?.brand_id ?? null,
      report_template_code: body.templateCode ?? existingProduct?.report_template_code ?? null,
      active:
        body.status !== undefined
          ? body.status === "Aktif"
          : existingProduct?.active ?? true,
      image_path: body.imagePath ?? existingProduct?.image_path ?? null,
    },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  request: Request,
  { params }: { params: { productCode: string } }
) {
  const guard = await ensureAdmin(request);
  if (!guard.ok) return guard.response;

  const body = (await request.json().catch(() => null)) as
    | { productCode?: string | null }
    | null;

  const effectiveProductCode =
    params.productCode && params.productCode !== "undefined"
      ? params.productCode
      : body?.productCode ?? "";

  if (!effectiveProductCode || effectiveProductCode === "undefined") {
    return NextResponse.json({ error: "Missing product code" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: existingProduct } = await admin
    .from("products")
    .select("product_code, brand_id, report_template_code, active, image_path, description")
    .eq("product_code", effectiveProductCode)
    .single();
  const { data: existingTranslation } = await admin
    .from("product_translations")
    .select("product_name, lang")
    .eq("product_code", effectiveProductCode)
    .eq("lang", DEFAULT_LANG)
    .single();
  const { error } = await admin
    .from("products")
    .update({ active: false })
    .eq("product_code", effectiveProductCode);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await insertAuditLog(admin, {
    action: "DELETE",
    tableName: "products",
    recordId: effectiveProductCode,
    actorId: guard.userId,
    oldData: existingProduct
      ? {
        product_code: existingProduct.product_code,
        name: existingTranslation?.product_name ?? "",
        description: existingProduct.description ?? "",
        brand_id: existingProduct.brand_id ?? null,
        report_template_code: existingProduct.report_template_code ?? null,
        active: existingProduct.active ?? true,
        image_path: existingProduct.image_path ?? null,
      }
      : null,
    newData: {
      product_code: effectiveProductCode,
      active: false,
    },
  });

  return NextResponse.json({ ok: true, softDeleted: true });
}
