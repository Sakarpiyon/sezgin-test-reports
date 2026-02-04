import { createSupabaseBrowserClient } from "@/services/supabase/client";

export type ProductionReportItem = {
  serialNo: string;
  productionDate: string | null;
  productCode: string | null;
  productName: string;
  brandId: string | null;
  reportTemplateCode: string | null;
  createdBy: string | null;
  createdAt: string | null;
};

export type ProductionReportResponse = {
  total: number;
  items: ProductionReportItem[];
};

export type ProductionTotals = {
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

export async function getProductionReports(filters: {
  dateFrom?: string;
  dateTo?: string;
  productCode?: string;
  brandId?: string;
  userId?: string;
  lang?: string;
  limit?: number;
  offset?: number;
} = {}) {
  const authHeaders = await getAuthHeaders();
  const params = new URLSearchParams();
  if (filters.dateFrom) params.set("dateFrom", filters.dateFrom);
  if (filters.dateTo) params.set("dateTo", filters.dateTo);
  if (filters.productCode) params.set("productCode", filters.productCode);
  if (filters.brandId) params.set("brandId", filters.brandId);
  if (filters.userId) params.set("userId", filters.userId);
  if (filters.lang) params.set("lang", filters.lang);
  if (typeof filters.limit === "number") params.set("limit", String(filters.limit));
  if (typeof filters.offset === "number") params.set("offset", String(filters.offset));

  const response = await fetch(
    `/api/admin/serials/production-reports?${params.toString()}`,
    {
      cache: "no-store",
      headers: { ...authHeaders },
    }
  );

  const payload = await handleResponse(response);
  return payload as ProductionReportResponse;
}

export async function getProductionTotals(filters: {
  productCode?: string;
  brandId?: string;
  userId?: string;
} = {}) {
  const authHeaders = await getAuthHeaders();
  const params = new URLSearchParams();
  if (filters.productCode) params.set("productCode", filters.productCode);
  if (filters.brandId) params.set("brandId", filters.brandId);
  if (filters.userId) params.set("userId", filters.userId);

  const response = await fetch(
    `/api/admin/serials/production-totals?${params.toString()}`,
    {
      cache: "no-store",
      headers: { ...authHeaders },
    }
  );

  const payload = await handleResponse(response);
  return payload as ProductionTotals;
}
