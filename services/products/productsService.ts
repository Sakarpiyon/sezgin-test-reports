import { createSupabaseBrowserClient } from "@/services/supabase/client";

export type ProductStatus = "Aktif" | "Pasif";

export type Product = {
  code: string;
  name: string;
  description: string;
  brandId: string;
  templateCode: string | null;
  status: ProductStatus;
  imagePath?: string | null;
};

export type ProductPayload = {
  code: string;
  name: string;
  description: string;
  brandId: string;
  templateCode?: string | null;
  status: ProductStatus;
  imagePath?: string | null;
};

const IMAGE_BUCKET = "products";

const translateStorageError = (message: string) => {
  const lower = message.toLowerCase();
  if (lower.includes("bucket not found")) {
    return "Bucket bulunamadı. Lütfen storage bucket adını kontrol edin.";
  }
  if (lower.includes("row-level security")) {
    return "Storage erişim yetkiniz yok. (RLS)";
  }
  if (lower.includes("not authorized")) {
    return "Bu işlem için yetkiniz yok.";
  }
  return message;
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

async function getAuthHeaders(): Promise<Record<string, string>> {
  const supabase = createSupabaseBrowserClient();
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function getProducts() {
  const authHeaders = await getAuthHeaders();
  const response = await fetch("/api/admin/products", {
    cache: "no-store",
    headers: { ...authHeaders },
  });
  const payload = await handleResponse(response);
  return payload.products as Product[];
}

export function getProductImageUrl(path?: string | null) {
  if (!path) return "";
  const supabase = createSupabaseBrowserClient();
  const { data } = supabase.storage.from(IMAGE_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

export async function uploadProductImage(productCode: string, file: File) {
  if (!productCode) {
    throw new Error("Geçersiz ürün kodu");
  }
  const supabase = createSupabaseBrowserClient();
  const extension = file.name.split(".").pop()?.toLowerCase() || "png";
  const path = `${productCode}/image.${extension}`;
  const { error } = await supabase.storage
    .from(IMAGE_BUCKET)
    .upload(path, file, { upsert: true, contentType: file.type });
  if (error) {
    throw new Error(translateStorageError(error.message));
  }
  return path;
}

export async function createProduct(payload: ProductPayload) {
  const authHeaders = await getAuthHeaders();
  const response = await fetch("/api/admin/products", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders },
    body: JSON.stringify(payload),
  });
  return handleResponse(response);
}

export async function updateProduct(
  productCode: string,
  payload: Partial<ProductPayload>
) {
  if (!productCode) {
    throw new Error("Geçersiz ürün kodu");
  }
  const authHeaders = await getAuthHeaders();
  const response = await fetch(`/api/admin/products/${productCode}` , {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders },
    body: JSON.stringify({ ...payload, productCode }),
  });
  return handleResponse(response);
}

export async function deleteProduct(productCode: string) {
  if (!productCode) {
    throw new Error("Geçersiz ürün kodu");
  }
  const authHeaders = await getAuthHeaders();
  const response = await fetch(`/api/admin/products/${productCode}` , {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders },
    body: JSON.stringify({ productCode, status: "Pasif" }),
  });
  return handleResponse(response);
}
