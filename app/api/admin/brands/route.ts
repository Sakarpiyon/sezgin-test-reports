import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/services/supabase/server";
import { createSupabaseAdminClient } from "@/services/supabase/admin";
import { insertAuditLog } from "@/services/logs/auditLogService";

type BrandPayload = {
  name: string;
  code: string;
  status: "Aktif" | "Pasif";
  logoPath?: string | null;
  isDefault?: boolean;
  brandSerialRules?: {
    format?: string;
  } | null;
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

export async function GET(request: Request) {
  const guard = await ensureAdmin(request);
  if (!guard.ok) return guard.response;

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("brands")
    .select("id, name, code, status, logo_path, default, brand_serial_rules")
    .order("name", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const brands = (data ?? []).map((brand) => ({
    id: brand.id,
    name: brand.name,
    code: brand.code,
    status: brand.status,
    logoPath: brand.logo_path ?? null,
    isDefault: brand.default ?? false,
    brandSerialRules: brand.brand_serial_rules ?? null,
  }));

  return NextResponse.json({ brands });
}

export async function POST(request: Request) {
  const guard = await ensureAdmin(request);
  if (!guard.ok) return guard.response;

  const body = (await request.json().catch(() => null)) as BrandPayload | null;
  if (!body?.name || !body?.code || !body?.status) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  if (body.isDefault) {
    await admin.from("brands").update({ default: false }).neq("id", "");
  }

  const { data, error } = await admin
    .from("brands")
    .insert({
      name: body.name,
      code: body.code,
      status: body.status,
      logo_path: body.logoPath ?? null,
      default: body.isDefault ?? false,
      brand_serial_rules: body.brandSerialRules ?? null,
    })
    .select("id")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await insertAuditLog(admin, {
    action: "CREATE",
    tableName: "brands",
    recordId: data?.id ?? null,
    actorId: guard.userId,
    newData: {
      id: data?.id ?? null,
      name: body.name,
      code: body.code,
      status: body.status,
      logoPath: body.logoPath ?? null,
      isDefault: body.isDefault ?? false,
      brandSerialRules: body.brandSerialRules ?? null,
    },
  });

  return NextResponse.json({ id: data?.id });
}
