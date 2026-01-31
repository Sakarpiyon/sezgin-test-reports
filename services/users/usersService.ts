import { createSupabaseBrowserClient } from "@/services/supabase/client";

export type UserRole = "admin" | "test_officer";
export type UserStatus = "Aktif" | "Pasif";

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  companyName: string;
  phone: string;
  brandIds: string[];
  createdAt?: string;
};

export type AdminUserPayload = {
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  companyName?: string;
  phone?: string;
  brandIds?: string[];
  password?: string;
  userId?: string;
};

async function handleResponse(response: Response) {
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message = payload?.error ?? "Beklenmeyen hata";
    throw new Error(message);
  }
  return payload;
}

const isValidUserId = (value?: string | null) =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );

async function getAuthHeaders() {
  const supabase = createSupabaseBrowserClient();
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function getUsers() {
  const authHeaders = await getAuthHeaders();
  const response = await fetch("/api/admin/users", {
    cache: "no-store",
    headers: { ...authHeaders },
  });
  const payload = await handleResponse(response);
  return payload.users as AdminUser[];
}

export async function createUser(payload: AdminUserPayload) {
  const authHeaders = await getAuthHeaders();
  const response = await fetch("/api/admin/users", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders },
    body: JSON.stringify(payload),
  });
  return handleResponse(response);
}

export async function updateUser(userId: string, payload: Partial<AdminUserPayload>) {
  if (!isValidUserId(userId)) {
    throw new Error("Geçersiz kullanıcı kimliği");
  }
  const authHeaders = await getAuthHeaders();
  const response = await fetch(`/api/admin/users/${userId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders },
    body: JSON.stringify({ ...payload, userId }),
  });
  return handleResponse(response);
}

export async function deleteUser(userId: string) {
  if (!isValidUserId(userId)) {
    throw new Error("Geçersiz kullanıcı kimliği");
  }
  const authHeaders = await getAuthHeaders();
  const response = await fetch(`/api/admin/users/${userId}`, {
    method: "DELETE",
    headers: { ...authHeaders },
  },
  );
  return handleResponse(response);
}
