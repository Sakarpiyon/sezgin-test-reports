import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/services/supabase/server";
import { createSupabaseAdminClient } from "@/services/supabase/admin";
import { insertAuditLog } from "@/services/logs/auditLogService";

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
    .from("report_templates")
      .select("id, template_code, active, name, description, fixed_template_key, fixed_template_data")
    .order("template_code", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

    const templateCodes = (data ?? []).map((template) => template.template_code);

    const [brandAssignments, productAssignments, templateTranslations] = await Promise.all([
        templateCodes.length
            ? admin
                .from("brand_report_templates")
                .select("template_code, brand_id, is_primary")
                .in("template_code", templateCodes)
            : Promise.resolve({ data: [], error: null }),
        templateCodes.length
            ? admin
                .from("product_report_templates")
                .select("template_code, product_code, is_primary, effective_from")
                .in("template_code", templateCodes)
            : Promise.resolve({ data: [], error: null }),
        templateCodes.length
            ? admin
                .from("report_template_translations")
                .select("template_code, lang, rich_text")
                .in("template_code", templateCodes)
            : Promise.resolve({ data: [], error: null }),
    ]);

    if (brandAssignments.error || productAssignments.error || templateTranslations.error) {
        const message =
            brandAssignments.error?.message ??
            productAssignments.error?.message ??
            templateTranslations.error?.message ??
            "Beklenmeyen hata";
        return NextResponse.json({ error: message }, { status: 500 });
    }

    const brandMap = new Map<
        string,
        { ids: string[]; primaryId: string | null }
    >();
    for (const row of brandAssignments.data ?? []) {
        const current = brandMap.get(row.template_code) ?? {
            ids: [],
            primaryId: null,
        };
        current.ids.push(row.brand_id);
        if (row.is_primary) {
            current.primaryId = row.brand_id;
        }
        brandMap.set(row.template_code, current);
    }

    const productMap = new Map<
        string,
        { codes: string[]; primaryCode: string | null; effectiveFrom: string | null }
    >();
    const latestProductMap = new Map<string, Map<string, string>>();

    for (const row of productAssignments.data ?? []) {
        const templateEntry = latestProductMap.get(row.template_code) ??
            new Map<string, string>();
        const existingDate = templateEntry.get(row.product_code);
        const nextDate = row.effective_from ?? "";
        if (!existingDate || nextDate > existingDate) {
            templateEntry.set(row.product_code, nextDate);
        }
        latestProductMap.set(row.template_code, templateEntry);
    }

    for (const [templateCode, productDates] of latestProductMap.entries()) {
        const current = productMap.get(templateCode) ?? {
            codes: [],
            primaryCode: null,
            effectiveFrom: null,
        };
        current.codes = Array.from(productDates.keys());
        let effectiveFrom: string | null = null;
        if (current.primaryCode) {
            effectiveFrom = productDates.get(current.primaryCode) ?? null;
        } else {
            for (const date of productDates.values()) {
                if (!effectiveFrom || date > effectiveFrom) {
                    effectiveFrom = date;
                }
            }
        }
        current.effectiveFrom = effectiveFrom;
        productMap.set(templateCode, current);
    }

    const parseTranslation = (value: string | null) => {
        if (!value) return { title: "", body: "", result: "" };
        try {
            const parsed = JSON.parse(value) as {
                title?: string;
                body?: string;
                result?: string;
            };
            if (parsed && (parsed.title !== undefined || parsed.body !== undefined || parsed.result !== undefined)) {
                return {
                    title: parsed.title ?? "",
                    body: parsed.body ?? "",
                    result: parsed.result ?? "",
                };
            }
        } catch {
            // ignore JSON parse errors
        }
        return { title: "", body: value, result: "" };
    };

    const translationMap = new Map<string, Record<string, { title: string; body: string; result: string }>>();
    for (const row of templateTranslations.data ?? []) {
        const current = translationMap.get(row.template_code) ?? {};
        if (row.lang) {
            current[row.lang] = parseTranslation(row.rich_text ?? "");
        }
        translationMap.set(row.template_code, current);
    }

    const templates = (data ?? []).map((template) => {
        const brandInfo = brandMap.get(template.template_code) ?? {
            ids: [],
            primaryId: null,
        };
        const productInfo = productMap.get(template.template_code) ?? {
            codes: [],
            primaryCode: null,
            effectiveFrom: null,
        };
        return {
            id: template.id,
            code: template.template_code,
            name: template.name ?? template.template_code,
            description: template.description ?? "",
            fixedTemplateKey: template.fixed_template_key ?? null,
            fixedTemplateData: template.fixed_template_data ?? null,
            status: template.active ? "Aktif" : "Pasif",
            brandIds: brandInfo.ids,
            productCodes: productInfo.codes,
            primaryBrandId: brandInfo.primaryId,
            primaryProductCode: productInfo.primaryCode,
          productEffectiveFrom: productInfo.effectiveFrom,
            translations: translationMap.get(template.template_code) ?? {},
        };
    });

    return NextResponse.json({ templates });
}

export async function POST(request: Request) {
    const guard = await ensureAdmin(request);
    if (!guard.ok) return guard.response;

    const body = await request.json().catch(() => null);
    const code = typeof body?.code === "string" ? body.code.trim() : "";
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const description =
        typeof body?.description === "string" ? body.description.trim() : "";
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

    if (!code) {
        return NextResponse.json({ error: "Şablon kodu zorunlu" }, { status: 400 });
    }

    const admin = createSupabaseAdminClient();
    const { error } = await admin.from("report_templates").insert({
        template_code: code,
        active: status === "Aktif",
        name: name || code,
        description,
        fixed_template_key: fixedTemplateKey || null,
        fixed_template_data: fixedTemplateData,
    });

    if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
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
            template_code: code,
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
            template_code: code,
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
            template_code: code,
            lang,
            template_name: name || code,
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
        action: "CREATE",
        tableName: "report_templates",
        recordId: code,
        actorId: guard.userId,
        newData: {
            template_code: code,
            name: name || code,
            description,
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
