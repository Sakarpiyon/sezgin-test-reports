import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/services/supabase/server";
import { createSupabaseAdminClient } from "@/services/supabase/admin";
import { insertAuditLog } from "@/services/logs/auditLogService";

type AdminUserPayload = {
  name: string;
  email: string;
  role: "admin" | "test_officer";
  active: boolean;
  companyName?: string | null;
  phone?: string | null;
  brandIds?: string[] | null;
  password?: string | null;
};

const isValidUserId = (value?: string | null) =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );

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
  const { data: authUsers, error } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 200,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const userIds = authUsers.users
    .map((user) => user.id)
    .filter((id): id is string => isValidUserId(id));
  const { data: profiles } = await admin
    .from("user_profiles")
    .select("user_id, role, active, company_name, phone, brand_ids")
    .in("user_id", userIds);

  const profileMap = new Map(
    (profiles ?? []).map((profile) => [profile.user_id, profile])
  );

  const missingProfileIds = userIds.filter((id) => !profileMap.has(id));
  if (missingProfileIds.length) {
    await admin.from("user_profiles").upsert(
      missingProfileIds.map((id) => ({
        user_id: id,
        role: "test_officer",
        active: false,
        company_name: null,
        phone: null,
        brand_ids: [],
      }))
    );
  }

  const users = authUsers.users
    .filter((user) => isValidUserId(user.id))
    .map((user) => {
    const profile = profileMap.get(user.id);
    return {
      id: user.id,
      email: user.email ?? "",
      name: (user.user_metadata?.full_name as string) ?? "",
      role: (profile?.role as string) ?? "test_officer",
      active: profile?.active ?? false,
      companyName: profile?.company_name ?? "",
      phone: profile?.phone ?? "",
      brandIds: (profile?.brand_ids as string[]) ?? [],
      createdAt: user.created_at,
    };
  });

  return NextResponse.json({ users });
}

export async function POST(request: Request) {
  const guard = await ensureAdmin(request);
  if (!guard.ok) return guard.response;

  const body = (await request.json().catch(() => null)) as AdminUserPayload | null;
  if (!body?.email || !body?.name || !body?.role) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const created = body.password
    ? await admin.auth.admin.createUser({
        email: body.email,
        password: body.password,
        email_confirm: true,
        user_metadata: {
          full_name: body.name,
        },
      })
    : await admin.auth.admin.inviteUserByEmail(body.email, {
        data: { full_name: body.name },
      });

  if (created.error || !created.data?.user) {
    return NextResponse.json(
      { error: created.error?.message ?? "Create failed" },
      { status: 500 }
    );
  }

  const { error: profileError } = await admin.from("user_profiles").upsert({
    user_id: created.data.user.id,
    role: body.role,
    active: body.active,
    company_name: body.companyName ?? null,
    phone: body.phone ?? null,
    brand_ids: body.brandIds ?? [],
  });

  if (profileError) {
    const message = profileError.message.includes("user_profiles_role_check")
      ? "Rol veritabanında tanımlı değil. user_profiles.role check constraint'ine test_officer ekleyin."
      : profileError.message;
    return NextResponse.json({ error: message }, { status: 500 });
  }

  await insertAuditLog(admin, {
    action: "CREATE",
    tableName: "user_profiles",
    recordId: created.data.user.id,
    actorId: guard.userId,
    newData: {
      id: created.data.user.id,
      name: body.name,
      email: body.email,
      role: body.role,
      active: body.active,
      companyName: body.companyName ?? null,
      phone: body.phone ?? null,
      brandIds: body.brandIds ?? [],
    },
  });

  return NextResponse.json({ id: created.data.user.id });
}
