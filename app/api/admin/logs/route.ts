import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/services/supabase/admin";
import { createSupabaseServerClient } from "@/services/supabase/server";

const DEFAULT_PAGE_SIZE = 20;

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

const buildTarget = (log: {
  table_name: string;
  record_id: string | null;
  old_data: any;
  new_data: any;
}) => {
  const table = log.table_name;
  const newData = log.new_data ?? {};
  const oldData = log.old_data ?? {};
  switch (table) {
    case "user_profiles":
      return newData.email || oldData.email || log.record_id || "Kullanıcı";
    case "brands":
      return newData.name || oldData.name || log.record_id || "Marka";
    case "products":
      return newData.product_code || oldData.product_code || log.record_id || "Ürün";
    case "report_templates":
      return (
        newData.template_code ||
        oldData.template_code ||
        log.record_id ||
        "Şablon"
      );
    case "production_items":
      return newData.serial_no || oldData.serial_no || log.record_id || "Seri";
    default:
      return log.record_id || table;
  }
};

const normalizeAction = (action: string) => {
  if (action === "INSERT") return "CREATE";
  return action;
};

const isEmptyObject = (value: any) => {
  if (!value) return true;
  return Object.keys(value).length === 0;
};

const getEffectiveAction = (log: {
  action: string;
  old_data: any;
  new_data: any;
}) => {
  const normalized = normalizeAction(log.action);
  if (normalized === "UPDATE" && isEmptyObject(log.old_data) && log.new_data) {
    return "CREATE";
  }
  return normalized;
};

const buildDetail = (log: {
  action: string;
  table_name: string;
  new_data: any;
}) => {
  const action = getEffectiveAction(log);
  const newData = log.new_data ?? {};
  if (log.table_name === "production_items" && newData.count) {
    return `Toplu seri üretimi (${newData.count} kayıt)`;
  }
  if (newData.active === false) {
    return "Pasife alındı.";
  }
  if (action === "CREATE") return "Oluşturuldu.";
  if (action === "DELETE") return "Silindi.";
  return "Güncellendi.";
};

const hasChanged = (oldData: any, newData: any, field: string) => {
  const oldValue = oldData?.[field] ?? null;
  const newValue = newData?.[field] ?? null;
  return JSON.stringify(oldValue) !== JSON.stringify(newValue);
};

const buildSummary = (log: {
  action: string;
  table_name: string;
  old_data: any;
  new_data: any;
}) => {
  const action = getEffectiveAction(log);
  const table = log.table_name;
  const oldData = log.old_data ?? {};
  const newData = log.new_data ?? {};

  if (action === "CREATE") {
    switch (table) {
      case "user_profiles":
        return "Kullanıcı oluşturuldu";
      case "brands":
        return "Marka oluşturuldu";
      case "products":
        return "Ürün oluşturuldu";
      case "report_templates":
        return "Şablon oluşturuldu";
      case "production_items":
        return newData.count
          ? "Toplu seri üretimi"
          : "Seri oluşturuldu";
      default:
        return "Kayıt oluşturuldu";
    }
  }

  if (action === "DELETE") {
    if (newData.active === false) {
      return "Pasife alındı";
    }
    switch (table) {
      case "user_profiles":
        return "Kullanıcı silindi";
      case "brands":
        return "Marka silindi";
      case "products":
        return "Ürün silindi";
      case "report_templates":
        return "Şablon silindi";
      default:
        return "Kayıt silindi";
    }
  }

  if (action === "UPDATE") {
    if (hasChanged(oldData, newData, "active")) {
      return newData.active ? "Aktifleştirildi" : "Pasife alındı";
    }

    switch (table) {
      case "brands":
        if (hasChanged(oldData, newData, "logoPath")) return "Logo güncellendi";
        if (hasChanged(oldData, newData, "name")) return "Ad değiştirildi";
        if (hasChanged(oldData, newData, "code")) return "Kod değiştirildi";
        if (hasChanged(oldData, newData, "brandSerialRules"))
          return "Seri kuralı güncellendi";
        return "Marka güncellendi";
      case "products":
        if (hasChanged(oldData, newData, "image_path"))
          return "Görsel güncellendi";
        if (hasChanged(oldData, newData, "name")) return "Ad değiştirildi";
        if (hasChanged(oldData, newData, "description"))
          return "Açıklama güncellendi";
        if (hasChanged(oldData, newData, "brand_id"))
          return "Marka değiştirildi";
        if (hasChanged(oldData, newData, "report_template_code"))
          return "Şablon atandı";
        return "Ürün güncellendi";
      case "report_templates":
        if (hasChanged(oldData, newData, "name")) return "Ad değiştirildi";
        if (hasChanged(oldData, newData, "description"))
          return "Açıklama güncellendi";
        if (hasChanged(oldData, newData, "fixed_template_key") || hasChanged(oldData, newData, "fixed_template_data"))
          return "Rapor güncellendi";
        if (hasChanged(oldData, newData, "brandIds") || hasChanged(oldData, newData, "productCodes"))
          return "Şablon atandı";
        return "Şablon güncellendi";
      case "user_profiles":
        if (hasChanged(oldData, newData, "role")) return "Rol değiştirildi";
        if (hasChanged(oldData, newData, "brandIds"))
          return "Marka yetkisi güncellendi";
        if (hasChanged(oldData, newData, "phone") || hasChanged(oldData, newData, "companyName"))
          return "İletişim güncellendi";
        if (hasChanged(oldData, newData, "name") || hasChanged(oldData, newData, "email"))
          return "Profil güncellendi";
        return "Kullanıcı güncellendi";
      case "production_items":
        if (hasChanged(oldData, newData, "production_date"))
          return "Üretim tarihi güncellendi";
        if (hasChanged(oldData, newData, "product_code"))
          return "Ürün değiştirildi";
        if (hasChanged(oldData, newData, "report_template_code"))
          return "Şablon güncellendi";
        return "Seri güncellendi";
      default:
        return "Güncellendi";
    }
  }

  return action;
};

export async function GET(request: Request) {
  const guard = await ensureAdmin(request);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const page = Math.max(1, Number(searchParams.get("page") ?? 1));
  const pageSize = Math.max(
    1,
    Math.min(500, Number(searchParams.get("pageSize") ?? DEFAULT_PAGE_SIZE))
  );
  const action = searchParams.get("action") ?? "";
  const actorId = searchParams.get("actorId") ?? "";
  const startDate = searchParams.get("startDate") ?? "";
  const endDate = searchParams.get("endDate") ?? "";

  const admin = createSupabaseAdminClient();

  let query = admin
    .from("audit_logs")
    .select(
      "id, action, table_name, record_id, old_data, new_data, created_at, actor_id",
      { count: "exact" }
    )
    .order("created_at", { ascending: false });

  if (action === "CREATE") {
    query = query.in("action", ["CREATE", "INSERT", "UPDATE"]);
  } else if (action) {
    query = query.eq("action", action);
  }
  if (actorId) query = query.eq("actor_id", actorId);
  if (startDate) query = query.gte("created_at", startDate);
  if (endDate) query = query.lte("created_at", endDate);

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const { data, error, count } = await query.range(from, to);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const logs = data ?? [];
  const actorIds = Array.from(
    new Set(logs.map((log) => log.actor_id).filter(Boolean))
  ) as string[];

  const actorMap = new Map<string, string>();
  for (const id of actorIds) {
    const { data: userData } = await admin.auth.admin.getUserById(id);
    const user = userData?.user;
    const name =
      (user?.user_metadata?.full_name as string) || user?.email || id;
    actorMap.set(id, name);
  }

  let responseLogs = logs.map((log) => ({
    id: log.id,
    date: log.created_at,
    user: log.actor_id ? actorMap.get(log.actor_id) ?? log.actor_id : "-",
    action: getEffectiveAction(log),
    summary: buildSummary(log),
    target: buildTarget(log),
    detail: buildDetail(log),
  }));

  if (action) {
    responseLogs = responseLogs.filter((log) => log.action === action);
  }

  const users = Array.from(actorMap.entries()).map(([id, label]) => ({
    id,
    label,
  }));

  return NextResponse.json({ logs: responseLogs, total: count ?? 0, users });
}
