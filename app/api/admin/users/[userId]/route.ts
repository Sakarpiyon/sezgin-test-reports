import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/services/supabase/server";
import { createSupabaseAdminClient } from "@/services/supabase/admin";
import { insertAuditLog } from "@/services/logs/auditLogService";

type UpdatePayload = {
  name?: string;
  email?: string;
  role?: "admin" | "test_officer";
  active?: boolean;
  companyName?: string | null;
  phone?: string | null;
  brandIds?: string[] | null;
  password?: string | null;
  userId?: string | null;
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
  { params }: { params: { userId: string } }
) {
  const guard = await ensureAdmin(request);
  if (!guard.ok) return guard.response;

  const body = (await request.json().catch(() => null)) as UpdatePayload | null;
  if (!body) {
    return NextResponse.json({ error: "Missing body" }, { status: 400 });
  }

  const effectiveUserId =
    params.userId && params.userId !== "undefined"
      ? params.userId
      : body.userId ?? "";

  if (!effectiveUserId || effectiveUserId === "undefined") {
    return NextResponse.json({ error: "Missing user id" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: existingProfile } = await admin
    .from("user_profiles")
    .select("user_id, role, active, company_name, phone, brand_ids")
    .eq("user_id", effectiveUserId)
    .single();
  const updates: Record<string, unknown> = {};
  if (body.role !== undefined) updates.role = body.role;
  if (body.active !== undefined) updates.active = body.active;
  if (body.companyName !== undefined) updates.company_name = body.companyName;
  if (body.phone !== undefined) updates.phone = body.phone;
  if (body.brandIds !== undefined) updates.brand_ids = body.brandIds;

  if (Object.keys(updates).length) {
    const { error } = await admin
      .from("user_profiles")
      .update(updates)
      .eq("user_id", effectiveUserId);

    if (error) {
      const message = error.message.includes("user_profiles_role_check")
        ? "Rol veritabanında tanımlı değil. user_profiles.role check constraint'ine test_officer ekleyin."
        : error.message;
      return NextResponse.json({ error: message }, { status: 500 });
    }
  }

  if (body.name || body.email || body.password) {
    const { error } = await admin.auth.admin.updateUserById(effectiveUserId, {
      email: body.email,
      password: body.password ?? undefined,
      user_metadata: body.name ? { full_name: body.name } : undefined,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
  }

  await insertAuditLog(admin, {
    action: "UPDATE",
    tableName: "user_profiles",
    recordId: effectiveUserId,
    actorId: guard.userId,
    oldData: existingProfile
      ? {
        id: existingProfile.user_id,
        role: existingProfile.role,
        active: existingProfile.active,
        companyName: existingProfile.company_name ?? null,
        phone: existingProfile.phone ?? null,
        brandIds: existingProfile.brand_ids ?? [],
      }
      : null,
    newData: {
      id: effectiveUserId,
      role: body.role ?? existingProfile?.role ?? null,
      active: body.active ?? existingProfile?.active ?? null,
      companyName: body.companyName ?? existingProfile?.company_name ?? null,
      phone: body.phone ?? existingProfile?.phone ?? null,
      brandIds: body.brandIds ?? existingProfile?.brand_ids ?? [],
      name: body.name ?? undefined,
      email: body.email ?? undefined,
    },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: Request,
  { params }: { params: { userId: string } }
) {
  const guard = await ensureAdmin(_request);
  if (!guard.ok) return guard.response;

  if (!params.userId || params.userId === "undefined") {
    return NextResponse.json({ error: "Missing user id" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: existingProfile } = await admin
    .from("user_profiles")
    .select("user_id, role, active, company_name, phone, brand_ids")
    .eq("user_id", params.userId)
    .single();
  const { error } = await admin.auth.admin.deleteUser(params.userId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await insertAuditLog(admin, {
    action: "DELETE",
    tableName: "user_profiles",
    recordId: params.userId,
    actorId: guard.userId,
    oldData: existingProfile
      ? {
        id: existingProfile.user_id,
        role: existingProfile.role,
        active: existingProfile.active,
        companyName: existingProfile.company_name ?? null,
        phone: existingProfile.phone ?? null,
        brandIds: existingProfile.brand_ids ?? [],
      }
      : null,
  });

  return NextResponse.json({ ok: true });
}
