import { createSupabaseBrowserClient } from "@/services/supabase/client";

export type Brand = {
  id: string;
  name: string;
  code: string;
  status: "Aktif" | "Pasif";
  logoPath?: string | null;
  isDefault?: boolean;
  brandSerialRules?: {
    format?: string;
  } | null;
};

export type BrandPayload = {
  name: string;
  code: string;
  status: Brand["status"];
  logoPath?: string | null;
  isDefault?: boolean;
  brandSerialRules?: Brand["brandSerialRules"];
};

const LOGO_BUCKET = "brand_logos";

const translateStorageError = (message: string) => {
  if (message.toLowerCase().includes("bucket not found")) {
    return "Bucket bulunamadı. Lütfen storage bucket adını kontrol edin.";
  }
  if (message.toLowerCase().includes("row-level security")) {
    return "Storage erişim yetkiniz yok. (RLS)";
  }
  if (message.toLowerCase().includes("not authorized")) {
    return "Bu işlem için yetkiniz yok.";
  }
  return message;
};

const isValidBrandId = (value?: string | null) =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );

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

export async function getBrands() {
  const authHeaders = await getAuthHeaders();
  const response = await fetch("/api/admin/brands", {
    cache: "no-store",
    headers: { ...authHeaders },
  });
  const payload = await handleResponse(response);
  return payload.brands as Brand[];
}

export function getBrandLogoUrl(path?: string | null) {
  if (!path) return "";
  const supabase = createSupabaseBrowserClient();
  const { data } = supabase.storage.from(LOGO_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

export async function getBrandLogoSignedUrl(path?: string | null, expiresIn = 3600) {
  if (!path) return "";
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.storage
    .from(LOGO_BUCKET)
    .createSignedUrl(path, expiresIn);
  if (error) {
    throw new Error(translateStorageError(error.message));
  }
  return data.signedUrl ?? "";
}

export async function uploadBrandLogo(brandId: string, file: File) {
  if (!isValidBrandId(brandId)) {
    throw new Error("Geçersiz marka kimliği");
  }
  const supabase = createSupabaseBrowserClient();
  const extension = file.name.split(".").pop()?.toLowerCase() || "png";
  const path = `${brandId}/logo.${extension}`;
  const { error } = await supabase.storage
    .from(LOGO_BUCKET)
    .upload(path, file, { upsert: true, contentType: file.type });
  if (error) {
    throw new Error(translateStorageError(error.message));
  }
  return path;
}

export async function createBrand(payload: BrandPayload) {
  const authHeaders = await getAuthHeaders();
  const response = await fetch("/api/admin/brands", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders },
    body: JSON.stringify(payload),
  });
  return handleResponse(response);
}

export async function updateBrand(brandId: string, payload: Partial<BrandPayload>) {
  if (!isValidBrandId(brandId)) {
    throw new Error("Geçersiz marka kimliği");
  }
  const authHeaders = await getAuthHeaders();
  const response = await fetch(`/api/admin/brands/${brandId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders },
    body: JSON.stringify({ ...payload, brandId }),
  });
  return handleResponse(response);
}

export async function deleteBrand(brandId: string) {
  if (!isValidBrandId(brandId)) {
    throw new Error("Geçersiz marka kimliği");
  }
  const authHeaders = await getAuthHeaders();
  const response = await fetch(`/api/admin/brands/${brandId}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json", ...authHeaders },
    body: JSON.stringify({ brandId }),
  });
  return handleResponse(response);
}
