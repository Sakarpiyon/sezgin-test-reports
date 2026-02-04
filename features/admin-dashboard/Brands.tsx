"use client";

import { useEffect, useMemo, useState } from "react";
import type { Brand } from "@/services/brands/brandsService";
import {
  createBrand,
  deleteBrand,
  getBrandLogoUrl,
  getBrands,
  updateBrand,
  uploadBrandLogo,
} from "@/services/brands/brandsService";

type BrandFormState = {
  name: string;
  code: string;
  status: Brand["status"];
  isDefault: boolean;
  serialRuleFormat: string;
};

const defaultFormState: BrandFormState = {
  name: "",
  code: "",
  status: "Aktif",
  isDefault: false,
  serialRuleFormat: "",
};

export function Brands() {
  const [brands, setBrands] = useState<Brand[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<BrandFormState>(defaultFormState);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">(
    "all"
  );
  const [sortKey, setSortKey] = useState<"name" | "code" | "status">("name");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [deleteTarget, setDeleteTarget] = useState<Brand | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [logoInfo, setLogoInfo] = useState<string | null>(null);
  const [logoUrls, setLogoUrls] = useState<Record<string, string>>({});
  const [previewLogoUrl, setPreviewLogoUrl] = useState<string | null>(null);

  const isValidBrandId = (value?: string | null) =>
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value
    );

  useEffect(() => {
    if (isLoaded) return;
    void (async () => {
      try {
        const data = await getBrands();
        setBrands(data);
        const entries = data.map((brand) => [
          brand.id,
          brand.logoPath ? getBrandLogoUrl(brand.logoPath) : "",
        ] as const);
        setLogoUrls(Object.fromEntries(entries));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Yükleme başarısız");
      } finally {
        setIsLoaded(true);
        setIsLoading(false);
      }
    })();
  }, [isLoaded]);

  const isEditing = useMemo(() => editingId !== null, [editingId]);

  const openForCreate = () => {
    setEditingId(null);
    setForm(defaultFormState);
    setLogoFile(null);
    setLogoPreview(null);
    setLogoError(null);
    setLogoInfo(null);
    setIsOpen(true);
  };

  const openForEdit = (brand: Brand) => {
    if (!isValidBrandId(brand.id)) {
      setError("Geçersiz marka kimliği.");
      return;
    }
    setEditingId(brand.id);
    setForm({
      name: brand.name,
      code: brand.code,
      status: brand.status,
      isDefault: brand.isDefault ?? false,
      serialRuleFormat: brand.brandSerialRules?.format ?? "",
    });
    setLogoFile(null);
    setLogoPreview(brand.logoPath ? logoUrls[brand.id] ?? null : null);
    setLogoError(null);
    setLogoInfo(null);
    setIsOpen(true);
  };

  const closeModal = () => {
    setIsOpen(false);
    setEditingId(null);
    setForm(defaultFormState);
    setLogoFile(null);
    setLogoPreview(null);
    setLogoError(null);
    setLogoInfo(null);
  };

  const validateLogoFile = async (file: File) => {
    const allowed = ["image/png", "image/jpeg", "image/svg+xml"];
    if (!allowed.includes(file.type)) {
      return "Sadece PNG, JPG veya SVG yükleyin.";
    }
    if (file.size > 5 * 1024 * 1024) {
      return "Dosya boyutu 5 MB sınırını geçemez.";
    }
    if (file.type === "image/svg+xml") {
      return null;
    }
    return null;
  };

  const resizeImageToWidth = async (file: File, maxWidth: number) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    const { width, height } = await new Promise<{ width: number; height: number }>(
      (resolve, reject) => {
        img.onload = () => resolve({ width: img.width, height: img.height });
        img.onerror = () => reject(new Error("Logo okunamadı"));
        img.src = url;
      }
    ).finally(() => URL.revokeObjectURL(url));

    if (width <= maxWidth) {
      return file;
    }

    const ratio = maxWidth / width;
    const canvas = document.createElement("canvas");
    canvas.width = maxWidth;
    canvas.height = Math.round(height * ratio);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Logo işlenemedi");
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => (result ? resolve(result) : reject(new Error("Logo işlenemedi"))),
        file.type,
        0.92
      );
    });

    return new File([blob], file.name, { type: file.type });
  };

  const handleLogoChange = async (file: File | null) => {
    if (!file) {
      setLogoFile(null);
      setLogoPreview(null);
      setLogoError(null);
      setLogoInfo(null);
      return;
    }
    const validationError = await validateLogoFile(file).catch(
      () => "Logo doğrulanamadı."
    );
    if (validationError) {
      setLogoError(validationError);
      setLogoFile(null);
      setLogoPreview(null);
      setLogoInfo(null);
      return;
    }
    setLogoError(null);
    let nextFile = file;
    try {
      if (file.type !== "image/svg+xml") {
        const optimized = await resizeImageToWidth(file, 500);
        if (optimized !== file) {
          nextFile = optimized;
          setLogoInfo(
            "Dosyanız 500 pikselden geniş olduğu için optimize edilmiştir."
          );
        } else {
          setLogoInfo(null);
        }
      } else {
        setLogoInfo(null);
      }
    } catch {
      setLogoInfo(null);
    }
    setLogoFile(nextFile);
    setLogoPreview(URL.createObjectURL(nextFile));
  };

  const reloadBrands = async () => {
    const data = await getBrands();
    setBrands(data);
    const entries = data.map((brand) => [
      brand.id,
      brand.logoPath ? getBrandLogoUrl(brand.logoPath) : "",
    ] as const);
    setLogoUrls(Object.fromEntries(entries));
  };

  const handleSave = async () => {
    setError(null);
    try {
      if (isEditing && editingId) {
        await updateBrand(editingId, {
          name: form.name,
          code: form.code,
          status: form.status,
          isDefault: form.isDefault,
          brandSerialRules: form.serialRuleFormat
            ? { format: form.serialRuleFormat }
            : null,
        });
        if (logoFile) {
          const path = await uploadBrandLogo(editingId, logoFile);
          await updateBrand(editingId, { logoPath: path });
        }
      } else {
        const created = await createBrand({
          name: form.name,
          code: form.code,
          status: form.status,
          isDefault: form.isDefault,
          brandSerialRules: form.serialRuleFormat
            ? { format: form.serialRuleFormat }
            : null,
        });
        const createdId = created?.id as string | undefined;
        if (createdId && logoFile) {
          const path = await uploadBrandLogo(createdId, logoFile);
          await updateBrand(createdId, { logoPath: path });
        } else if (!createdId && logoFile) {
          setError("Logo yüklemek için marka kaydı oluşturulamadı.");
        }
      }
      await reloadBrands();
      closeModal();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kaydetme başarısız");
    }
  };

  const handleDelete = (brand: Brand) => {
    if (brand.status === "Aktif") {
      setError("Aktif marka silinemez. Silmek için önce pasife alın.");
      return;
    }
    setDeleteTarget(brand);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    if (deleteTarget.status === "Aktif") {
      setError("Aktif marka silinemez. Silmek için önce pasife alın.");
      setDeleteTarget(null);
      return;
    }
    if (!isValidBrandId(deleteTarget.id)) {
      setError("Geçersiz marka kimliği.");
      return;
    }
    try {
      await deleteBrand(deleteTarget.id);
      await reloadBrands();
      setDeleteTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Silme başarısız");
    }
  };

  const toggleStatus = async (brand: Brand) => {
    if (!isValidBrandId(brand.id)) {
      setError("Geçersiz marka kimliği.");
      return;
    }
    try {
      await updateBrand(brand.id, {
        status: brand.status === "Aktif" ? "Pasif" : "Aktif",
      });
      await reloadBrands();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Güncelleme başarısız");
    }
  };

  const setDefaultBrand = async (brand: Brand) => {
    if (!isValidBrandId(brand.id)) {
      setError("Geçersiz marka kimliği.");
      return;
    }
    try {
      await updateBrand(brand.id, { isDefault: true });
      await reloadBrands();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Güncelleme başarısız");
    }
  };

  const handleSort = (key: "name" | "code" | "status") => {
    if (key === sortKey) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(key);
    setSortDirection("asc");
  };

  const sortIndicator = (key: "name" | "code" | "status") =>
    sortKey === key ? (sortDirection === "asc" ? "↑" : "↓") : "";

  const visibleBrands = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    const filtered = brands.filter((brand) => {
      if (
        statusFilter !== "all" &&
        brand.status !== (statusFilter === "active" ? "Aktif" : "Pasif")
      ) {
        return false;
      }
      if (!normalized) return true;
      return (
        brand.name.toLowerCase().includes(normalized) ||
        brand.code.toLowerCase().includes(normalized)
      );
    });

    return [...filtered].sort((first, second) => {
      const firstValue = String(first[sortKey] ?? "").toLowerCase();
      const secondValue = String(second[sortKey] ?? "").toLowerCase();
      if (firstValue === secondValue) return 0;
      const order = firstValue > secondValue ? 1 : -1;
      return sortDirection === "asc" ? order : -order;
    });
  }, [brands, search, statusFilter, sortDirection, sortKey]);

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold">Marka Yönetimi</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Markaları ve durumlarını yönetin.
          </p>
        </div>
        <button
          type="button"
          onClick={openForCreate}
          className="inline-flex items-center justify-center rounded-lg bg-zinc-800 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
        >
          Yeni Marka
        </button>
      </header>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-900/30 dark:text-red-200">
          {error}
        </div>
      )}

      <div className="grid gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:grid-cols-[1.5fr_1fr]">
        <div className="space-y-1">
          <label className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Arama (Marka adı / Kod)
          </label>
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Örn: A Markası, A"
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Kayıt Durumu
          </label>
          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value as "all" | "active" | "inactive")
            }
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
          >
            <option value="all">Tüm Kayıtlar</option>
            <option value="active">Aktif Kayıtlar</option>
            <option value="inactive">Pasif Kayıtlar</option>
          </select>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
            <thead className="bg-zinc-50 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
              <tr>
                <th className="px-4 py-3">Logo</th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort("name")}
                    className="inline-flex items-center gap-2"
                  >
                    Marka Adı {sortIndicator("name")}
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort("code")}
                    className="inline-flex items-center gap-2"
                  >
                    Kod {sortIndicator("code")}
                  </button>
                </th>
                <th className="px-4 py-3">Varsayılan</th>
                <th className="px-4 py-3">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {isLoading ? (
                <tr>
                  <td className="px-4 py-6 text-sm text-zinc-500" colSpan={5}>
                    Yükleniyor...
                  </td>
                </tr>
              ) : (
                visibleBrands.map((brand) => (
                <tr key={brand.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-950">
                  <td className="px-4 py-3">
                    {brand.logoPath ? (
                      <button
                        type="button"
                        onClick={() => setPreviewLogoUrl(logoUrls[brand.id] || "")}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 bg-white p-1 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:bg-zinc-900"
                        title="Logoyu büyüt"
                        aria-label="Logoyu büyüt"
                      >
                        <img
                          src={logoUrls[brand.id] || ""}
                          alt={`${brand.name} logo`}
                          className="h-6 w-6 object-contain"
                        />
                      </button>
                    ) : (
                      <span className="text-xs text-zinc-400">-</span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                    {brand.name}
                  </td>
                  <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">
                    {brand.code}
                  </td>
                  <td className="px-4 py-3">
                    {brand.isDefault ? (
                      <span className="inline-flex rounded-full bg-blue-100 px-2 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-900/40 dark:text-blue-200">
                        Varsayılan
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDefaultBrand(brand)}
                        className="rounded-md border border-zinc-200 px-2 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                      >
                        Varsayılan Yap
                      </button>
                    )}
                  </td>
                    <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => openForEdit(brand)}
                        title="Düzenle"
                        aria-label="Düzenle"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                      >
                        <svg
                          aria-hidden="true"
                          className="h-3.5 w-3.5"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M12 20h9" />
                          <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                        </svg>
                      </button>
                        {brand.status === "Aktif" ? (
                          <button
                            type="button"
                            onClick={() => toggleStatus(brand)}
                            title="Pasife Al"
                            aria-label="Pasife Al"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-amber-200 text-amber-700 hover:bg-amber-50 dark:border-amber-900/60 dark:text-amber-200 dark:hover:bg-amber-900/30"
                          >
                            <svg
                              aria-hidden="true"
                              className="h-3.5 w-3.5"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <rect x="6" y="4" width="4" height="16" />
                              <rect x="14" y="4" width="4" height="16" />
                            </svg>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => toggleStatus(brand)}
                            title="Aktife Al"
                            aria-label="Aktife Al"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900/60 dark:text-emerald-200 dark:hover:bg-emerald-900/30"
                          >
                            <svg
                              aria-hidden="true"
                              className="h-3.5 w-3.5"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <polygon points="5 3 19 12 5 21 5 3" />
                            </svg>
                          </button>
                        )}
                      <button
                        type="button"
                        onClick={() => handleDelete(brand)}
                        title="Sil"
                        aria-label="Sil"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-red-200 text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:text-red-300 dark:hover:bg-red-900/30"
                      >
                        <svg
                          aria-hidden="true"
                          className="h-3.5 w-3.5"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M3 6h18" />
                          <path d="M8 6V4h8v2" />
                          <path d="M19 6l-1 14H6L5 6" />
                          <path d="M10 11v6" />
                          <path d="M14 11v6" />
                        </svg>
                      </button>
                    </div>
                  </td>
                </tr>
              )))}
            </tbody>
          </table>
        </div>
      </div>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-900">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-semibold">
                  {isEditing ? "Marka Düzenle" : "Yeni Marka"}
                </h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  Marka bilgilerini güncelleyin.
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
              >
                ✕
              </button>
            </div>

            <div className="mt-6 grid gap-4">
              <div className="space-y-1">
                <label className="text-sm font-medium">Marka Adı</label>
                <input
                  value={form.name}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, name: event.target.value }))
                  }
                  placeholder="A Markası"
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Kod</label>
                <input
                  value={form.code}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, code: event.target.value }))
                  }
                  placeholder="A"
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Durum</label>
                <select
                  value={form.status}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      status: event.target.value as Brand["status"],
                    }))
                  }
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Pasif">Pasif</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="brand-default"
                  type="checkbox"
                  checked={form.isDefault}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      isDefault: event.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-400 dark:border-zinc-700 dark:bg-zinc-950 dark:checked:bg-zinc-100"
                />
                <label htmlFor="brand-default" className="text-sm font-medium">
                  Varsayılan marka
                </label>
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Marka Seri Kuralı</label>
                <input
                  value={form.serialRuleFormat}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      serialRuleFormat: event.target.value,
                    }))
                  }
                  placeholder="Örn: ##/######"
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                />
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Örn: yıl için ##, ayraç /, seri için ######
                </p>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Logo</label>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml"
                  onChange={(event) =>
                    handleLogoChange(event.target.files?.[0] ?? null)
                  }
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-600 outline-none file:mr-3 file:rounded-md file:border-0 file:bg-zinc-200 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-zinc-700 hover:file:bg-zinc-300 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300 dark:file:bg-zinc-800 dark:file:text-zinc-200 dark:hover:file:bg-zinc-700"
                />
                <div className="text-xs text-zinc-500 dark:text-zinc-400">
                  PNG/JPG/SVG, maksimum 5MB, genişlik ≤ 500px (SVG hariç).
                </div>
                {logoError && (
                  <div className="text-xs text-red-600 dark:text-red-300">
                    {logoError}
                  </div>
                )}
                {logoInfo && (
                  <div className="text-xs text-emerald-600 dark:text-emerald-300">
                    {logoInfo}
                  </div>
                )}
                {logoPreview && (
                  <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
                    <img
                      src={logoPreview}
                      alt="Logo önizleme"
                      className="h-16 w-16 rounded-md object-contain"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="rounded-lg bg-zinc-800 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
              >
                {isEditing ? "Kaydet" : "Ekle"}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-900">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-semibold">Marka Sil</h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  {deleteTarget.name} markasını silmek istiyor musunuz?
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
              >
                ✕
              </button>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500"
              >
                Sil
              </button>
            </div>
          </div>
        </div>
      )}

      {previewLogoUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4"
          onClick={() => setPreviewLogoUrl(null)}
        >
          <div
            className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-900"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-semibold">Logo Önizleme</h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  Tam boyut görünüm.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewLogoUrl(null)}
                className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
              >
                ✕
              </button>
            </div>
            <div className="mt-4 flex items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 p-6 dark:border-zinc-800 dark:bg-zinc-950">
              <img
                src={previewLogoUrl}
                alt="Logo önizleme"
                className="max-h-[70vh] w-auto max-w-full object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
