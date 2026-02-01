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

export async function GET(request: Request) {
  const guard = await ensureAdmin(request);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const prefix = searchParams.get("prefix")?.trim() ?? "";

  const admin = createSupabaseAdminClient();
  const [hasSerialNumber, hasSerialPrefix] = await Promise.all([
    hasColumn(admin, "production_items", "serial_number"),
    hasColumn(admin, "production_items", "serial_prefix"),
  ]);

  if (hasSerialNumber) {
    let minQuery = admin
      .from("production_items")
      .select("serial_number")
      .order("serial_number", { ascending: true })
      .limit(1);
    let maxQuery = admin
      .from("production_items")
      .select("serial_number")
      .order("serial_number", { ascending: false })
      .limit(1);

    if (prefix) {
      minQuery = hasSerialPrefix
        ? minQuery.eq("serial_prefix", prefix)
        : minQuery.ilike("serial_no", `${prefix}/%`);
      maxQuery = hasSerialPrefix
        ? maxQuery.eq("serial_prefix", prefix)
        : maxQuery.ilike("serial_no", `${prefix}/%`);
    }

    const [minResult, maxResult] = await Promise.all([minQuery, maxQuery]);

    if (minResult.error || maxResult.error) {
      const message = minResult.error?.message ?? maxResult.error?.message ?? "Hata";
      return NextResponse.json({ error: message }, { status: 500 });
    }

    return NextResponse.json({
      minNumber: minResult.data?.[0]?.serial_number ?? null,
      maxNumber: maxResult.data?.[0]?.serial_number ?? null,
    });
  }

  let query = admin.from("production_items").select("serial_no");
  query = prefix
    ? hasSerialPrefix
      ? query.eq("serial_prefix", prefix)
      : query.ilike("serial_no", `${prefix}/%`)
    : query;

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  let minNumber: number | null = null;
  let maxNumber: number | null = null;

  for (const row of data ?? []) {
    const parsed = parseSerialNo(row.serial_no);
    if (prefix && parsed.prefix !== prefix) continue;
    if (parsed.number == null) continue;
    minNumber = minNumber == null ? parsed.number : Math.min(minNumber, parsed.number);
    maxNumber = maxNumber == null ? parsed.number : Math.max(maxNumber, parsed.number);
  }

  return NextResponse.json({ minNumber, maxNumber });
}
