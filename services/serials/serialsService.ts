import { createSupabaseBrowserClient } from "@/services/supabase/client";

export type SerialRecord = {
  serialNo: string;
  serialPrefix: string | null;
  serialNumber: number | null;
  productionDate: string;
  productCode: string;
  productName: string;
  reportTemplateCode: string | null;
  manualOverride: boolean;
  overrideNote: string | null;
  isActive: boolean;
  createdBy: string | null;
  updatedBy: string | null;
  deactivatedBy: string | null;
  deactivatedAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
};

export type SerialFilters = {
  search?: string;
  productCode?: string;
  dateFrom?: string;
  dateTo?: string;
  prefix?: string;
  startNumber?: number | null;
  endNumber?: number | null;
  status?: "all" | "active" | "inactive";
  lang?: string;
};

export type SerialBatchRow = {
  productCode: string;
  quantity: number;
  startNumber: number;
  endNumber: number;
};

export type SerialBatchPayload = {
  productionDate: string;
  yearPrefix: string;
  rows: SerialBatchRow[];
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
    const error = new Error(message);
    (error as Error & { details?: unknown }).details = payload?.details;
    throw error;
  }
  return payload;
}

async function getAuthHeaders() {
  const supabase = createSupabaseBrowserClient();
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function getSerials(filters: SerialFilters = {}) {
  const authHeaders = await getAuthHeaders();
  const params = new URLSearchParams();
  if (filters.search) params.set("search", filters.search);
  if (filters.productCode) params.set("productCode", filters.productCode);
  if (filters.dateFrom) params.set("dateFrom", filters.dateFrom);
  if (filters.dateTo) params.set("dateTo", filters.dateTo);
  if (filters.prefix) params.set("prefix", filters.prefix);
  if (filters.startNumber != null) params.set("startNumber", `${filters.startNumber}`);
  if (filters.endNumber != null) params.set("endNumber", `${filters.endNumber}`);
  if (filters.status) params.set("status", filters.status);
  if (filters.lang) params.set("lang", filters.lang);

  const response = await fetch(`/api/admin/serials?${params.toString()}`, {
    cache: "no-store",
    headers: { ...authHeaders },
  });
  const payload = await handleResponse(response);
  return payload.records as SerialRecord[];
}

export async function getNextSerialNumber(prefix: string) {
  const authHeaders = await getAuthHeaders();
  const params = new URLSearchParams({ prefix });
  const response = await fetch(`/api/admin/serials/next?${params.toString()}`, {
    cache: "no-store",
    headers: { ...authHeaders },
  });
  const payload = await handleResponse(response);
  return payload as { nextNumber: number; lastNumber: number | null };
}

export async function getSerialRangeStats(prefix?: string) {
  const authHeaders = await getAuthHeaders();
  const params = new URLSearchParams();
  if (prefix) params.set("prefix", prefix);
  const response = await fetch(`/api/admin/serials/stats?${params.toString()}`, {
    cache: "no-store",
    headers: { ...authHeaders },
  });
  const payload = await handleResponse(response);
  return payload as { minNumber: number | null; maxNumber: number | null };
}

export async function createSerialBatch(payload: SerialBatchPayload) {
  const authHeaders = await getAuthHeaders();
  const response = await fetch("/api/admin/serials", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders },
    body: JSON.stringify(payload),
  });
  return handleResponse(response);
}

export async function updateSerial(
  serialNo: string,
  payload: { productionDate?: string; productCode?: string; isActive?: boolean }
) {
  if (!serialNo) {
    throw new Error("Geçersiz seri numarası");
  }
  const authHeaders = await getAuthHeaders();
  const response = await fetch("/api/admin/serials", {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders },
    body: JSON.stringify({ serialNo, ...payload }),
  });
  return handleResponse(response);
}
