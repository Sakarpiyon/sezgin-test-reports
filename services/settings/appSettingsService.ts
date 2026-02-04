import { createSupabaseBrowserClient } from "@/services/supabase/client";

export type SerialQueryBrandVisibilityMode = "default_only" | "all";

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

export async function getSerialQueryBrandVisibility() {
  const authHeaders = await getAuthHeaders();
  const response = await fetch("/api/admin/settings?key=serial_query_brand_visibility", {
    cache: "no-store",
    headers: { ...authHeaders },
  });
  const payload = await handleResponse(response);
  return payload as { mode: SerialQueryBrandVisibilityMode };
}

export async function updateSerialQueryBrandVisibility(
  mode: SerialQueryBrandVisibilityMode
) {
  const authHeaders = await getAuthHeaders();
  const response = await fetch("/api/admin/settings", {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders },
    body: JSON.stringify({ key: "serial_query_brand_visibility", mode }),
  });
  const payload = await handleResponse(response);
  return payload as { mode: SerialQueryBrandVisibilityMode };
}
