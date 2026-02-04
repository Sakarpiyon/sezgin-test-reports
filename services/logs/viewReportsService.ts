import { createSupabaseBrowserClient } from "@/services/supabase/client";

export type ViewReportItem = {
  serial: string;
  locale: string;
  createdAt: string | null;
  productCode: string | null;
  productName: string;
  brandId: string | null;
  brandName: string | null;
};

export type ViewReportResponse = {
  total: number;
  items: ViewReportItem[];
};

export type ViewTotals = {
  total: number;
  year: number;
  month: number;
};

async function handleResponse(response: Response) {
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(payload?.error ?? "Beklenmeyen hata");
  }
  return payload;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const supabase = createSupabaseBrowserClient();
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export async function getViewReports(filters: {
  dateFrom?: string;
  dateTo?: string;
  serial?: string;
  locale?: string;
  status?: "success" | "failed" | "all";
  productCode?: string;
  brandId?: string;
  limit?: number;
  offset?: number;
} = {}) {
  const authHeaders = await getAuthHeaders();
  const params = new URLSearchParams();
  if (filters.dateFrom) params.set("dateFrom", filters.dateFrom);
  if (filters.dateTo) params.set("dateTo", filters.dateTo);
  if (filters.serial) params.set("serial", filters.serial);
  if (filters.locale) params.set("locale", filters.locale);
  if (filters.status) params.set("status", filters.status);
  if (filters.productCode) params.set("productCode", filters.productCode);
  if (filters.brandId) params.set("brandId", filters.brandId);
  if (typeof filters.limit === "number") params.set("limit", String(filters.limit));
  if (typeof filters.offset === "number") params.set("offset", String(filters.offset));

  const response = await fetch(
    `/api/admin/serials/view-reports?${params.toString()}`,
    {
      cache: "no-store",
      headers: { ...authHeaders },
    }
  );

  const payload = await handleResponse(response);
  return payload as ViewReportResponse;
}

export async function getViewTotals(filters: {
  dateFrom?: string;
  dateTo?: string;
  serial?: string;
  locale?: string;
  productCode?: string;
  brandId?: string;
} = {}) {
  const authHeaders = await getAuthHeaders();
  const params = new URLSearchParams();
  if (filters.dateFrom) params.set("dateFrom", filters.dateFrom);
  if (filters.dateTo) params.set("dateTo", filters.dateTo);
  if (filters.serial) params.set("serial", filters.serial);
  if (filters.locale) params.set("locale", filters.locale);
  if (filters.productCode) params.set("productCode", filters.productCode);
  if (filters.brandId) params.set("brandId", filters.brandId);

  const response = await fetch(
    `/api/admin/serials/view-totals?${params.toString()}`,
    {
      cache: "no-store",
      headers: { ...authHeaders },
    }
  );

  const payload = await handleResponse(response);
  return payload as ViewTotals;
}
