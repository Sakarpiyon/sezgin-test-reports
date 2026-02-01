import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/services/supabase/admin";
import { createSupabaseServerClient } from "@/services/supabase/server";

async function hasColumn(admin: ReturnType<typeof createSupabaseAdminClient>, columnName: string) {
  const { data } = await admin
    .from("information_schema.columns")
    .select("column_name")
    .eq("table_schema", "public")
    .eq("table_name", "production_items")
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

  return { ok: true } as const;
}

export async function GET(request: Request) {
  const guard = await ensureAdmin(request);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const prefix = searchParams.get("prefix")?.trim() ?? "";

  if (!prefix) {
    return NextResponse.json({ error: "prefix zorunlu" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const [hasSerialNumber, hasSerialPrefix] = await Promise.all([
    hasColumn(admin, "serial_number"),
    hasColumn(admin, "serial_prefix"),
  ]);

  let lastNumber: number | null = null;

  if (hasSerialNumber) {
    const { data, error } = await admin
      .from("production_items")
      .select("serial_number")
      .eq("serial_prefix", prefix)
      .order("serial_number", { ascending: false })
      .limit(1);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    lastNumber = data?.[0]?.serial_number ?? null;
  } else {
    let query = admin
      .from("production_items")
      .select("serial_no");

    query = hasSerialPrefix
      ? query.eq("serial_prefix", prefix)
      : query.ilike("serial_no", `${prefix}/%`);

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    for (const row of data ?? []) {
      const parsed = parseSerialNo(row.serial_no);
      if (parsed.prefix !== prefix || parsed.number == null) continue;
      lastNumber = Math.max(lastNumber ?? 0, parsed.number);
    }
  }

  const nextNumber = lastNumber ? lastNumber + 1 : 1;

  return NextResponse.json({ nextNumber, lastNumber, hasSerialNumber });
}
