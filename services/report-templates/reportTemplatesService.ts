import { createSupabaseBrowserClient } from "@/services/supabase/client";

export type ReportTemplateStatus = "Aktif" | "Pasif";

export type ReportTemplateLocale = "tr" | "en" | "de";

export type FixedTemplateRow = string[];

export type FixedTemplateRowWeight = "normal" | "bold";

export type FixedTemplateData = {
    title: string;
    subtitle: string;
    serialLabel: string;
    productLabel: string;
    dateLabel: string;
    rightInfo: {
        line1Left: string;
        line1Right: string;
        line2Left: string;
        line2Right: string;
        line3Left: string;
        line3Right: string;
    };
    testTable: {
        headers: string[];
        rows: FixedTemplateRow[];
    };
    testTableRowWeights?: FixedTemplateRowWeight[];
    conformityTitle: string;
    conformityRows: {
        text: string;
        subtext?: string;
        result: string;
    }[];
    conformityRowWeights?: FixedTemplateRowWeight[];
    signatures: {
        leftTitle: string;
        leftSubtitle: string;
        leftName: string;
        leftImageUrl: string;
        rightTitle: string;
        rightSubtitle: string;
        rightName: string;
        rightImageUrl: string;
    };
};

export type ReportTemplateSectionContent = {
    title?: string;
    body?: string;
    result?: string;
};

export type ReportTemplateTranslations = Partial<
    Record<ReportTemplateLocale, ReportTemplateSectionContent>
>;

export type ReportTemplate = {
    id: string;
    code: string;
    name: string;
    description: string;
    fixedTemplateKey: string | null;
    fixedTemplateData?: FixedTemplateData | null;
    status: ReportTemplateStatus;
    brandIds: string[];
    productCodes: string[];
    productEffectiveFrom: string | null;
    primaryBrandId: string | null;
    primaryProductCode: string | null;
    translations?: ReportTemplateTranslations;
};

export type ReportTemplateOption = {
  id: string;
  code: string;
  name: string;
  brandId: string | null;
  status: ReportTemplateStatus;
};

export type ReportTemplatePayload = {
    code: string;
    name: string;
    description: string;
    fixedTemplateKey?: string | null;
    fixedTemplateData?: FixedTemplateData | null;
    status: ReportTemplateStatus;
    brandIds: string[];
    productCodes: string[];
    productEffectiveFrom?: string | null;
    primaryBrandId: string | null;
    primaryProductCode: string | null;
    translations?: ReportTemplateTranslations;
};

async function handleResponse(response: Response) {
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const rawMessage = payload?.error ?? "Beklenmeyen hata";
    const message = rawMessage
      .toLowerCase()
      .includes("row-level security")
      ? "Yetkiniz olmadığı için işlem yapılamadı. (RLS)"
      : rawMessage;
    throw new Error(message);
  }
  return payload;
}

async function getAuthHeaders() {
  const supabase = createSupabaseBrowserClient();
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function getReportTemplates() {
  const authHeaders = await getAuthHeaders();
  const response = await fetch("/api/admin/report-templates", {
    cache: "no-store",
    headers: { ...authHeaders },
  });
  const payload = await handleResponse(response);
    return payload.templates as ReportTemplate[];
}

export async function getReportTemplateOptions() {
    const templates = await getReportTemplates();
    return templates.map((template) => ({
        id: template.id,
        code: template.code,
        name: template.name,
        brandId: null,
        status: template.status,
    })) as ReportTemplateOption[];
}

export async function createReportTemplate(payload: ReportTemplatePayload) {
    const authHeaders = await getAuthHeaders();
    const response = await fetch("/api/admin/report-templates", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify(payload),
    });
    return handleResponse(response);
}

export async function updateReportTemplate(
    templateCode: string,
    payload: Partial<ReportTemplatePayload>
) {
    if (!templateCode) {
        throw new Error("Geçersiz şablon kodu");
    }
    const authHeaders = await getAuthHeaders();
    const response = await fetch(`/api/admin/report-templates/${templateCode}`,
        {
            method: "PATCH",
            headers: { "Content-Type": "application/json", ...authHeaders },
            body: JSON.stringify({ ...payload, templateCode }),
        }
    );
    return handleResponse(response);
}

export async function deleteReportTemplate(templateCode: string) {
    if (!templateCode) {
        throw new Error("Geçersiz şablon kodu");
    }
    const authHeaders = await getAuthHeaders();
    const response = await fetch(`/api/admin/report-templates/${templateCode}`,
        {
            method: "DELETE",
            headers: { "Content-Type": "application/json", ...authHeaders },
            body: JSON.stringify({ templateCode }),
        }
    );
    return handleResponse(response);
}
