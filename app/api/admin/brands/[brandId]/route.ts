import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/services/supabase/server";
import { createSupabaseAdminClient } from "@/services/supabase/admin";
import { insertAuditLog } from "@/services/logs/auditLogService";

type BrandUpdatePayload = {
  name?: string;
  code?: string;
  status?: "Aktif" | "Pasif";
  logoPath?: string | null;
  isDefault?: boolean;
  brandSerialRules?: {
    format?: string;
  } | null;
  brandId?: string | null;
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
  { params }: { params: { brandId: string } }
) {
  const guard = await ensureAdmin(request);
  if (!guard.ok) return guard.response;

  const body = (await request.json().catch(() => null)) as BrandUpdatePayload | null;
  if (!body) {
    return NextResponse.json({ error: "Missing body" }, { status: 400 });
  }

  const effectiveBrandId =
    params.brandId && params.brandId !== "undefined"
      ? params.brandId
      : body.brandId ?? "";

  if (!effectiveBrandId || effectiveBrandId === "undefined") {
    return NextResponse.json({ error: "Missing brand id" }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};
  if (body.name !== undefined) updates.name = body.name;
  if (body.code !== undefined) updates.code = body.code;
  if (body.status !== undefined) updates.status = body.status;
  if (body.logoPath !== undefined) updates.logo_path = body.logoPath;
  if (body.isDefault !== undefined) updates.default = body.isDefault;
  if (body.brandSerialRules !== undefined) {
    updates.brand_serial_rules = body.brandSerialRules;
  }

  if (!Object.keys(updates).length) {
    return NextResponse.json({ ok: true });
  }

  const admin = createSupabaseAdminClient();
  const { data: existingBrand } = await admin
    .from("brands")
    .select("id, name, code, status, logo_path, default, brand_serial_rules")
    .eq("id", effectiveBrandId)
    .single();

  if (body.isDefault) {
    await admin
      .from("brands")
      .update({ default: false })
      .neq("id", effectiveBrandId);
  }
  const { error } = await admin
    .from("brands")
    .update(updates)
    .eq("id", effectiveBrandId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await insertAuditLog(admin, {
    action: "UPDATE",
    tableName: "brands",
    recordId: effectiveBrandId,
    actorId: guard.userId,
    oldData: existingBrand
      ? {
        id: existingBrand.id,
        name: existingBrand.name,
        code: existingBrand.code,
        status: existingBrand.status,
        logoPath: existingBrand.logo_path ?? null,
        isDefault: existingBrand.default ?? false,
        brandSerialRules: existingBrand.brand_serial_rules ?? null,
      }
      : null,
    newData: {
      id: effectiveBrandId,
      name: body.name ?? existingBrand?.name ?? null,
      code: body.code ?? existingBrand?.code ?? null,
      status: body.status ?? existingBrand?.status ?? null,
      logoPath: body.logoPath ?? existingBrand?.logo_path ?? null,
      isDefault: body.isDefault ?? existingBrand?.default ?? false,
      brandSerialRules: body.brandSerialRules ?? existingBrand?.brand_serial_rules ?? null,
    },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  request: Request,
  { params }: { params: { brandId: string } }
) {
  const guard = await ensureAdmin(request);
  if (!guard.ok) return guard.response;

  const body = (await request.json().catch(() => null)) as { brandId?: string | null } | null;
  const effectiveBrandId =
    params.brandId && params.brandId !== "undefined"
      ? params.brandId
      : body?.brandId ?? "";

  if (!effectiveBrandId || effectiveBrandId === "undefined") {
    return NextResponse.json({ error: "Missing brand id" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: existingBrand } = await admin
    .from("brands")
    .select("id, name, code, status, logo_path, default, brand_serial_rules")
    .eq("id", effectiveBrandId)
    .single();
  const { error } = await admin
    .from("brands")
    .delete()
    .eq("id", effectiveBrandId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await insertAuditLog(admin, {
    action: "DELETE",
    tableName: "brands",
    recordId: effectiveBrandId,
    actorId: guard.userId,
    oldData: existingBrand
      ? {
        id: existingBrand.id,
        name: existingBrand.name,
        code: existingBrand.code,
        status: existingBrand.status,
        logoPath: existingBrand.logo_path ?? null,
        isDefault: existingBrand.default ?? false,
        brandSerialRules: existingBrand.brand_serial_rules ?? null,
      }
      : null,
  });

  return NextResponse.json({ ok: true });
}
