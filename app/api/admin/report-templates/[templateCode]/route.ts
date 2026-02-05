import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/services/supabase/admin";
import { createSupabaseServerClient } from "@/services/supabase/server";
import { insertAuditLog } from "@/services/logs/auditLogService";

const buildInList = (values: string[]) => {
  const escaped = values.map((value) => `"${value.replace(/"/g, "")}"`);
  return `(${escaped.join(",")})`;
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
  { params }: { params: { templateCode: string } }
) {
  const guard = await ensureAdmin(request);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const templateCode =
    params.templateCode || (typeof body?.templateCode === "string" ? body.templateCode : "");
  if (!templateCode) {
    return NextResponse.json({ error: "Şablon kodu zorunlu" }, { status: 400 });
  }

  const name = typeof body?.name === "string" ? body.name.trim() : undefined;
  const description =
    typeof body?.description === "string" ? body.description.trim() : undefined;
  const fixedTemplateKey =
    typeof body?.fixedTemplateKey === "string"
      ? body.fixedTemplateKey.trim()
      : null;
  const fixedTemplateData = body?.fixedTemplateData ?? null;
  const status = body?.status === "Pasif" ? "Pasif" : "Aktif";

  const brandIds = Array.isArray(body?.brandIds)
    ? body.brandIds.filter(
        (value: unknown) => typeof value === "string" && value.trim()
      )
    : [];
  const productCodes = Array.isArray(body?.productCodes)
    ? body.productCodes.filter(
        (value: unknown) => typeof value === "string" && value.trim()
      )
    : [];
  const productEffectiveFrom =
    typeof body?.productEffectiveFrom === "string"
      ? body.productEffectiveFrom
      : null;
  const primaryBrandId =
    typeof body?.primaryBrandId === "string" ? body.primaryBrandId : null;
  const primaryProductCode =
    typeof body?.primaryProductCode === "string" ? body.primaryProductCode : null;
  const translations = typeof body?.translations === "object" && body?.translations
    ? body.translations
    : {};

  const admin = createSupabaseAdminClient();
  const { data: existingTemplate } = await admin
    .from("report_templates")
    .select("template_code, active, name, description, fixed_template_key")
    .eq("template_code", templateCode)
    .single();

  const { error } = await admin
    .from("report_templates")
    .update({
      name,
      description,
      fixed_template_key: fixedTemplateKey || null,
      fixed_template_data: fixedTemplateData,
      active: status === "Aktif",
    })
    .eq("template_code", templateCode);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (brandIds.length) {
    const { error: brandDeleteError } = await admin
      .from("brand_report_templates")
      .delete()
      .eq("template_code", templateCode)
      .not("brand_id", "in", buildInList(brandIds));

    if (brandDeleteError) {
      return NextResponse.json({ error: brandDeleteError.message }, { status: 500 });
    }
  } else {
    const { error: brandDeleteError } = await admin
      .from("brand_report_templates")
      .delete()
      .eq("template_code", templateCode);

    if (brandDeleteError) {
      return NextResponse.json({ error: brandDeleteError.message }, { status: 500 });
    }
  }

  if (productCodes.length) {
    const { error: productDeleteError } = await admin
      .from("product_report_templates")
      .delete()
      .eq("template_code", templateCode)
      .not("product_code", "in", buildInList(productCodes));

    if (productDeleteError) {
      return NextResponse.json({ error: productDeleteError.message }, { status: 500 });
    }
  } else {
    const { error: productDeleteError } = await admin
      .from("product_report_templates")
      .delete()
      .eq("template_code", templateCode);

    if (productDeleteError) {
      return NextResponse.json({ error: productDeleteError.message }, { status: 500 });
    }
  }

  const uniqueBrandIds = Array.from(new Set(brandIds));
  const uniqueProductCodes = Array.from(new Set(productCodes));

  if (uniqueBrandIds.length) {
    if (primaryBrandId) {
      await admin
        .from("brand_report_templates")
        .update({ is_primary: false })
        .eq("brand_id", primaryBrandId);
    }
    const rows = uniqueBrandIds.map((brandId) => ({
      brand_id: brandId,
      template_code: templateCode,
      is_primary: primaryBrandId === brandId,
    }));
    const { error: brandError } = await admin
      .from("brand_report_templates")
      .upsert(rows, { onConflict: "brand_id,template_code" });
    if (brandError) {
      return NextResponse.json({ error: brandError.message }, { status: 500 });
    }
  }

  if (uniqueProductCodes.length) {
    if (primaryProductCode) {
      await admin
        .from("product_report_templates")
        .update({ is_primary: false })
        .eq("product_code", primaryProductCode);
    }
    const effectiveFrom = productEffectiveFrom || new Date().toISOString().slice(0, 10);
    const rows = uniqueProductCodes.map((productCode) => ({
      product_code: productCode,
      template_code: templateCode,
      effective_from: effectiveFrom,
      is_primary: primaryProductCode === productCode,
    }));
    const { error: productError } = await admin
      .from("product_report_templates")
      .upsert(rows, { onConflict: "product_code,template_code,effective_from" });
    if (productError) {
      return NextResponse.json({ error: productError.message }, { status: 500 });
    }
  }

  const translationRows = ["tr", "en", "de"].map((lang) => {
    const rawTranslation = translations?.[lang];
    const richText =
      typeof rawTranslation === "string"
        ? rawTranslation
        : rawTranslation && typeof rawTranslation === "object"
          ? JSON.stringify(rawTranslation)
          : "";
    return {
      template_code: templateCode,
      lang,
      template_name: name ?? templateCode,
      rich_text: richText,
    };
  });
  const { error: translationError } = await admin
    .from("report_template_translations")
    .upsert(translationRows, { onConflict: "template_code,lang" });
  if (translationError) {
    return NextResponse.json({ error: translationError.message }, { status: 500 });
  }

  await insertAuditLog(admin, {
    action: "UPDATE",
    tableName: "report_templates",
    recordId: templateCode,
    actorId: guard.userId,
    oldData: existingTemplate
      ? {
        template_code: existingTemplate.template_code,
        name: existingTemplate.name ?? existingTemplate.template_code,
        description: existingTemplate.description ?? "",
        fixed_template_key: existingTemplate.fixed_template_key ?? null,
        active: existingTemplate.active ?? true,
      }
      : null,
    newData: {
      template_code: templateCode,
      name: name ?? existingTemplate?.name ?? templateCode,
      description: description ?? existingTemplate?.description ?? "",
      fixed_template_key: fixedTemplateKey || null,
      active: status === "Aktif",
      brandIds: uniqueBrandIds,
      productCodes: uniqueProductCodes,
      primaryBrandId,
      primaryProductCode,
      productEffectiveFrom: productEffectiveFrom || null,
    },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  request: Request,
  { params }: { params: { templateCode: string } }
) {
  const guard = await ensureAdmin(request);
  if (!guard.ok) return guard.response;

  const templateCode = params.templateCode;
  const admin = createSupabaseAdminClient();
  const { data: existingTemplate } = await admin
    .from("report_templates")
    .select("template_code, active, name, description, fixed_template_key")
    .eq("template_code", templateCode)
    .single();
  const { error } = await admin
    .from("report_templates")
    .delete()
    .eq("template_code", templateCode);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await insertAuditLog(admin, {
    action: "DELETE",
    tableName: "report_templates",
    recordId: templateCode,
    actorId: guard.userId,
    oldData: existingTemplate
      ? {
        template_code: existingTemplate.template_code,
        name: existingTemplate.name ?? existingTemplate.template_code,
        description: existingTemplate.description ?? "",
        fixed_template_key: existingTemplate.fixed_template_key ?? null,
        active: existingTemplate.active ?? true,
      }
      : null,
  });

  return NextResponse.json({ ok: true });
}
