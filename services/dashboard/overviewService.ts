import { createSupabaseBrowserClient } from "@/services/supabase/client";

export type RecentQueryItem = {
  serial: string;
  productCode: string | null;
  productName: string;
  createdAt: string | null;
};

export type RecentProductionItem = {
  serialNo: string;
  productCode: string | null;
  productName: string;
  productionDate: string | null;
  createdAt: string | null;
};

export type MostSearchedProductItem = {
  productCode: string;
  productName: string;
  total: number;
};

export type DashboardOverview = {
  recentQueries: RecentQueryItem[];
  recentProductions: RecentProductionItem[];
  mostSearchedProducts: MostSearchedProductItem[];
  totals: {
    reports: number;
    users: number;
    products: number;
    queries: number;
    queriesSuccess: number;
    queriesFailed: number;
  };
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

export async function getDashboardOverview(lang = "tr") {
  const authHeaders = await getAuthHeaders();
  const params = new URLSearchParams();
  if (lang) params.set("lang", lang);

  const response = await fetch(
    `/api/admin/dashboard/overview?${params.toString()}`,
    {
      cache: "no-store",
      headers: { ...authHeaders },
    }
  );

  const payload = await handleResponse(response);
  return payload as DashboardOverview;
}
