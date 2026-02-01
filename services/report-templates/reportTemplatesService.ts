import { createSupabaseBrowserClient } from "@/services/supabase/client";

export type ReportTemplateStatus = "Aktif" | "Pasif";

export type ReportTemplateOption = {
  id: string;
  code: string;
  name: string;
  brandId: string | null;
  status: ReportTemplateStatus;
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
  return payload.templates as ReportTemplateOption[];
}
