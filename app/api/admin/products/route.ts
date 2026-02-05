import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/services/supabase/server";
import { createSupabaseAdminClient } from "@/services/supabase/admin";
import { insertAuditLog } from "@/services/logs/auditLogService";

const DEFAULT_LANG = "tr";

type ProductPayload = {
  code: string;
  name: string;
  description?: string;
  brandId: string;
  templateCode?: string | null;
  status: "Aktif" | "Pasif";
  imagePath?: string | null;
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
    .from("products")
    .select(
      "product_code, brand_id, report_template_code, active, image_path, description, product_translations ( product_name, lang )"
    )
    .order("product_code", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const productCodes = (data ?? []).map((product) => product.product_code);
  let assignmentMap = new Map<
    string,
    { templateCode: string; effectiveFrom: string | null; isPrimary: boolean }
  >();

  if (productCodes.length) {
    const { data: assignments, error: assignmentError } = await admin
      .from("product_report_templates")
      .select("product_code, template_code, is_primary, effective_from")
      .in("product_code", productCodes);

    if (assignmentError) {
      return NextResponse.json({ error: assignmentError.message }, { status: 500 });
    }

    (assignments ?? []).forEach((row) => {
      const current = assignmentMap.get(row.product_code);
      const nextDate = row.effective_from ?? "";
      if (!current) {
        assignmentMap.set(row.product_code, {
          templateCode: row.template_code,
          effectiveFrom: row.effective_from ?? null,
          isPrimary: row.is_primary ?? false,
        });
        return;
      }

      const currentDate = current.effectiveFrom ?? "";
      if (nextDate > currentDate) {
        assignmentMap.set(row.product_code, {
          templateCode: row.template_code,
          effectiveFrom: row.effective_from ?? null,
          isPrimary: row.is_primary ?? false,
        });
        return;
      }

      if (nextDate === currentDate && row.is_primary && !current.isPrimary) {
        assignmentMap.set(row.product_code, {
          templateCode: row.template_code,
          effectiveFrom: row.effective_from ?? null,
          isPrimary: true,
        });
      }
    });
  }

  const products = (data ?? []).map((product) => {
    const translation = (product.product_translations ?? []).find(
      (item) => item.lang === DEFAULT_LANG
    );
    const assignment = assignmentMap.get(product.product_code);

    return {
      code: product.product_code,
      name: translation?.product_name ?? "",
      description: product.description ?? "",
      brandId: product.brand_id,
      templateCode:
        assignment?.templateCode ?? product.report_template_code ?? null,
      status: product.active ? "Aktif" : "Pasif",
      imagePath: product.image_path ?? null,
    };
  });

  return NextResponse.json({ products });
}

export async function POST(request: Request) {
  const guard = await ensureAdmin(request);
  if (!guard.ok) return guard.response;

  const body = (await request.json().catch(() => null)) as ProductPayload | null;
  if (!body?.code || !body?.brandId || !body?.status) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("products").insert({
    product_code: body.code,
    brand_id: body.brandId,
    report_template_code: body.templateCode || null,
    active: body.status === "Aktif",
    description: body.description ?? "",
    image_path: body.imagePath ?? null,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (body.name) {
    const { error: translationError } = await admin
      .from("product_translations")
      .upsert(
        {
          product_code: body.code,
          lang: DEFAULT_LANG,
          product_name: body.name,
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
    action: "CREATE",
    tableName: "products",
    recordId: body.code,
    actorId: guard.userId,
    newData: {
      product_code: body.code,
      name: body.name ?? "",
      description: body.description ?? "",
      brand_id: body.brandId,
      report_template_code: body.templateCode ?? null,
      active: body.status === "Aktif",
      image_path: body.imagePath ?? null,
    },
  });

  return NextResponse.json({ code: body.code });
}
