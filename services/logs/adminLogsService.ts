import { createSupabaseBrowserClient } from "@/services/supabase/client";

export type AdminLogItem = {
  id: string;
  date: string;
  user: string;
  action: "CREATE" | "UPDATE" | "DELETE" | "LOGIN" | "QUERY";
  summary?: string;
  target: string;
  detail: string;
};

export type AdminLogUserOption = {
  id: string;
  label: string;
};

type LogsResponse = {
  logs: AdminLogItem[];
  total: number;
  users: AdminLogUserOption[];
};

async function getAuthHeaders(): Promise<Record<string, string>> {
  const supabase = createSupabaseBrowserClient();
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export async function getAdminLogs(params: {
  page: number;
  pageSize: number;
  action?: string;
  actorId?: string;
  startDate?: string;
  endDate?: string;
}): Promise<LogsResponse> {
  const authHeaders = await getAuthHeaders();
  const search = new URLSearchParams();
  search.set("page", String(params.page));
  search.set("pageSize", String(params.pageSize));
  if (params.action) search.set("action", params.action);
  if (params.actorId) search.set("actorId", params.actorId);
  if (params.startDate) search.set("startDate", params.startDate);
  if (params.endDate) search.set("endDate", params.endDate);

  const response = await fetch(`/api/admin/logs?${search.toString()}`, {
    cache: "no-store",
    headers: { ...authHeaders },
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(payload?.error ?? "Loglar alınamadı");
  }

  return payload as LogsResponse;
}
