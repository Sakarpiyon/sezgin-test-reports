"use client";

import { useEffect, useMemo, useState } from "react";
import { getBrands, type Brand } from "@/services/brands/brandsService";
import { getProducts, type Product } from "@/services/products/productsService";
import {
    createReportTemplate,
    deleteReportTemplate,
    getReportTemplates,
    updateReportTemplate,
    type ReportTemplate,
    type ReportTemplateStatus,
} from "@/services/report-templates/reportTemplatesService";

type TemplateFormState = {
  code: string;
  name: string;
  description: string;
    status: ReportTemplateStatus;
    brandIds: string[];
    productCodes: string[];
    productEffectiveFrom: string;
    primaryBrandId: string | null;
    primaryProductCode: string | null;
};

const defaultFormState: TemplateFormState = {
  code: "",
  name: "",
  description: "",
  status: "Aktif",
    brandIds: [],
    productCodes: [],
    productEffectiveFrom: "",
    primaryBrandId: null,
    primaryProductCode: null,
};

export function ReportTemplates() {
    const [templates, setTemplates] = useState<ReportTemplate[]>([]);
    const [brands, setBrands] = useState<Brand[]>([]);
    const [products, setProducts] = useState<Product[]>([]);
    const [isLoaded, setIsLoaded] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
    const [editingCode, setEditingCode] = useState<string | null>(null);
  const [form, setForm] = useState<TemplateFormState>(defaultFormState);
    const [brandSearch, setBrandSearch] = useState("");
    const [productSearch, setProductSearch] = useState("");
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState<"all" | ReportTemplateStatus>(
        "all"
    );
    const [sortKey, setSortKey] = useState<"code" | "name">("name");
    const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
    const [deleteTarget, setDeleteTarget] = useState<ReportTemplate | null>(null);
    const [formError, setFormError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    const isEditing = useMemo(() => editingCode !== null, [editingCode]);

    useEffect(() => {
        if (isLoaded) return;
        void (async () => {
            try {
                const [templatesData, brandsData, productsData] = await Promise.all([
                    getReportTemplates(),
                    getBrands(),
                    getProducts(),
                ]);
                setTemplates(templatesData);
                setBrands(brandsData);
                setProducts(productsData);
            } catch (err) {
                setError(err instanceof Error ? err.message : "Yükleme başarısız");
            } finally {
                setIsLoaded(true);
                setIsLoading(false);
            }
        })();
    }, [isLoaded]);

    const refreshTemplates = async () => {
        const data = await getReportTemplates();
        setTemplates(data);
    };

  const openForCreate = () => {
      setEditingCode(null);
    setForm(defaultFormState);
      setBrandSearch("");
      setProductSearch("");
      setFormError(null);
    setIsOpen(true);
  };

  const openForEdit = (template: ReportTemplate) => {
      setEditingCode(template.code);
    setForm({
      code: template.code,
        name: template.name ?? template.code,
        description: template.description ?? "",
      status: template.status,
        brandIds: template.brandIds ?? [],
        productCodes: template.productCodes ?? [],
                productEffectiveFrom: template.productEffectiveFrom ?? "",
        primaryBrandId: template.primaryBrandId ?? null,
        primaryProductCode: template.primaryProductCode ?? null,
    });
      setBrandSearch("");
      setProductSearch("");
      setFormError(null);
    setIsOpen(true);
  };

  const closeModal = () => {
    setIsOpen(false);
      setEditingCode(null);
    setForm(defaultFormState);
        setBrandSearch("");
        setProductSearch("");
        setFormError(null);
    };

    const updatePrimaryBrandId = (nextIds: string[], current?: string | null) => {
        if (current && nextIds.includes(current)) return current;
        if (nextIds.length === 1) return nextIds[0];
        return nextIds.length ? nextIds[0] : null;
    };

    const updatePrimaryProductCode = (
        nextCodes: string[],
        current?: string | null
    ) => {
        if (current && nextCodes.includes(current)) return current;
        if (nextCodes.length === 1) return nextCodes[0];
        return nextCodes.length ? nextCodes[0] : null;
    };

    const toggleBrand = (brandId: string) => {
        setForm((prev) => {
            const set = new Set(prev.brandIds);
            if (set.has(brandId)) {
                set.delete(brandId);
            } else {
                set.add(brandId);
            }
            const nextIds = Array.from(set);
            return {
                ...prev,
                brandIds: nextIds,
                primaryBrandId: updatePrimaryBrandId(nextIds, prev.primaryBrandId),
            };
        });
    };

    const toggleProduct = (productCode: string) => {
        setForm((prev) => {
            const set = new Set(prev.productCodes);
            if (set.has(productCode)) {
                set.delete(productCode);
            } else {
                set.add(productCode);
            }
            const nextCodes = Array.from(set);
            return {
                ...prev,
                productCodes: nextCodes,
                primaryProductCode: updatePrimaryProductCode(
                    nextCodes,
                    prev.primaryProductCode
                ),
            };
        });
    };

    const handleSave = async () => {
        const code = form.code.trim();
        if (!code) {
            setFormError("Şablon kodu zorunlu.");
      return;
    }
        const name = form.name.trim() || code;

        if (form.productCodes.length && !form.productEffectiveFrom) {
            setFormError("Ürün ataması için geçerlilik tarihi zorunlu.");
            return;
        }

        setIsSaving(true);
        setFormError(null);
        try {
            if (isEditing && editingCode) {
                await updateReportTemplate(editingCode, {
                    name,
                    description: form.description,
                    status: form.status,
                    brandIds: form.brandIds,
                    productCodes: form.productCodes,
                    productEffectiveFrom: form.productEffectiveFrom || null,
                    primaryBrandId: form.primaryBrandId,
                    primaryProductCode: form.primaryProductCode,
                });
            } else {
                await createReportTemplate({
                    code,
                    name,
                    description: form.description,
                    status: form.status,
                    brandIds: form.brandIds,
                    productCodes: form.productCodes,
                    productEffectiveFrom: form.productEffectiveFrom || null,
                    primaryBrandId: form.primaryBrandId,
                    primaryProductCode: form.primaryProductCode,
                });
            }
            await refreshTemplates();
            closeModal();
        } catch (err) {
            setFormError(err instanceof Error ? err.message : "İşlem başarısız");
        } finally {
            setIsSaving(false);
        }
  };

  const handleDelete = (template: ReportTemplate) => {
        setDeleteTarget(template);
    };

    const confirmDelete = async () => {
        if (!deleteTarget) return;
        try {
            await deleteReportTemplate(deleteTarget.code);
            await refreshTemplates();
            setDeleteTarget(null);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Silme başarısız");
            setDeleteTarget(null);
        }
  };

    const toggleStatus = async (template: ReportTemplate) => {
        try {
            await updateReportTemplate(template.code, {
                status: template.status === "Aktif" ? "Pasif" : "Aktif",
            });
            await refreshTemplates();
        } catch (err) {
            setError(err instanceof Error ? err.message : "Durum güncellenemedi");
        }
    };

    const filteredBrands = useMemo(() => {
        const query = brandSearch.trim().toLowerCase();
        if (!query) return brands;
        return brands.filter((brand) =>
            `${brand.name} ${brand.code}`.toLowerCase().includes(query)
        );
    }, [brands, brandSearch]);

    const filteredProducts = useMemo(() => {
        const query = productSearch.trim().toLowerCase();
        if (!query) return products;
        return products.filter((product) =>
            `${product.name} ${product.code}`.toLowerCase().includes(query)
        );
    }, [products, productSearch]);

    const visibleTemplates = useMemo(() => {
        const normalized = search.trim().toLowerCase();
        const filtered = templates.filter((template) => {
            const matchesSearch =
                !normalized ||
                `${template.code} ${template.name ?? ""} ${template.description ?? ""}`
                    .toLowerCase()
                    .includes(normalized);
            const matchesStatus =
                statusFilter === "all" || template.status === statusFilter;
            return matchesSearch && matchesStatus;
        });

        return [...filtered].sort((first, second) => {
            const firstValue = (sortKey === "code" ? first.code : first.name ?? "").trim();
            const secondValue = (sortKey === "code" ? second.code : second.name ?? "").trim();
            const order = firstValue.localeCompare(secondValue, "tr", { sensitivity: "base" });
            return sortDirection === "asc" ? order : -order;
        });
    }, [search, sortDirection, sortKey, statusFilter, templates]);

    const handleSort = (key: "code" | "name") => {
        if (sortKey === key) {
            setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
            return;
        }
        setSortKey(key);
        setSortDirection("asc");
    };

    const sortIndicator = (key: "code" | "name") =>
        sortKey === key ? (sortDirection === "asc" ? "↑" : "↓") : "";

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold">Test Rapor Şablonları</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
                      Şablonları markalara ve ürünlere atayın.
          </p>
        </div>
        <button
          type="button"
          onClick={openForCreate}
                  className="inline-flex items-center justify-center rounded-lg bg-zinc-800 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
        >
          Yeni Şablon
        </button>
      </header>

          {isLoading && (
              <div className="rounded-xl border border-dashed border-zinc-200 bg-white p-8 text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                  Şablonlar yükleniyor...
              </div>
          )}

          {error && !isLoading && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
                  {error}
              </div>
          )}

          <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
              <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                      <label className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                          Arama
                      </label>
                      <input
                          value={search}
                          onChange={(event) => setSearch(event.target.value)}
                          placeholder="Şablon adı, kodu veya açıklama"
                          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                      />
                  </div>
                  <div className="space-y-1">
                      <label className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                          Durum
                      </label>
                      <select
                          value={statusFilter}
                          onChange={(event) =>
                              setStatusFilter(event.target.value as "all" | ReportTemplateStatus)
                          }
                          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                      >
                          <option value="all">Tümü</option>
                          <option value="Aktif">Aktif</option>
                          <option value="Pasif">Pasif</option>
                      </select>
                  </div>
              </div>
          </div>

          {!isLoading && (
              <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
                          <thead className="bg-zinc-50 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
                              <tr>
                                  <th className="px-4 py-3">
                                      <button
                                          type="button"
                                          onClick={() => handleSort("code")}
                                          className="inline-flex items-center gap-2"
                                      >
                                          Şablon Kodu {sortIndicator("code")}
                                      </button>
                                  </th>
                                  <th className="px-4 py-3">
                                      <button
                                          type="button"
                                          onClick={() => handleSort("name")}
                                          className="inline-flex items-center gap-2"
                                      >
                                          Şablon Adı {sortIndicator("name")}
                                      </button>
                                  </th>
                                  <th className="px-4 py-3">Açıklama</th>
                                  <th className="px-4 py-3">Markalar</th>
                                  <th className="px-4 py-3">Ürünler</th>
                                  <th className="px-4 py-3">Durum</th>
                                  <th className="px-4 py-3">İşlemler</th>
                              </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                              {isLoading ? (
                                  <tr>
                                      <td className="px-4 py-6 text-sm text-zinc-500" colSpan={7}>
                                          Yükleniyor...
                                      </td>
                                  </tr>
                              ) : (
                                  visibleTemplates.map((template) => (
                                      <tr
                                          key={template.code}
                                          className="hover:bg-zinc-50 dark:hover:bg-zinc-950"
                                      >
                                          <td className="px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                                              {template.code}
                                          </td>
                                          <td className="px-4 py-3 text-zinc-700 dark:text-zinc-200">
                                              {template.name}
                                          </td>
                                          <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">
                                              {template.description || "-"}
                                          </td>
                                          <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">
                                              {template.brandIds.length} marka
                                          </td>
                                          <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">
                                              {template.productCodes.length} ürün
                                          </td>
                                          <td className="px-4 py-3">
                                              <button
                                                  type="button"
                                                  onClick={() => toggleStatus(template)}
                                                  className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${template.status === "Aktif"
                                                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200"
                                                      : "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-200"
                                                      }`}
                                              >
                                                  {template.status}
                                              </button>
                                          </td>
                                          <td className="px-4 py-3">
                                              <div className="flex flex-wrap gap-2">
                                                  <button
                                                      type="button"
                                                      onClick={() => openForEdit(template)}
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
                                                  <button
                                                      type="button"
                                                      onClick={() => handleDelete(template)}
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
                                  ))
                              )}
                              {!isLoading && !visibleTemplates.length && (
                                  <tr>
                                      <td
                                          colSpan={7}
                                          className="px-4 py-6 text-center text-sm text-zinc-500 dark:text-zinc-400"
                                      >
                                          Henüz şablon yok.
                                      </td>
                                  </tr>
                              )}
                          </tbody>
                      </table>
                  </div>
              </div>
          )}

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
                  <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-900">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-semibold">
                  {isEditing ? "Şablon Düzenle" : "Yeni Şablon"}
                </h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                                  Şablon bilgilerini ve atamalarını güncelleyin.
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
                <label className="text-sm font-medium">Şablon Kodu</label>
                <input
                  value={form.code}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, code: event.target.value }))
                  }
                  placeholder="REP-01"
                                  disabled={isEditing}
                                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 disabled:cursor-not-allowed disabled:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800 dark:disabled:bg-zinc-900"
                />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Şablon Adı</label>
                <input
                  value={form.name}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, name: event.target.value }))
                  }
                  placeholder="Standart Test Raporu"
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Açıklama</label>
                <textarea
                  value={form.description}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, description: event.target.value }))
                  }
                  placeholder="Kısa açıklama"
                  rows={3}
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                />
              </div>
                          <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                  <label className="text-sm font-medium">Markalar</label>
                                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                                      {form.brandIds.length} seçili
                                  </span>
                              </div>
                              <input
                                  value={brandSearch}
                                  onChange={(event) => setBrandSearch(event.target.value)}
                                  placeholder="Marka ara"
                                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                              />
                              <div className="max-h-40 space-y-2 overflow-y-auto rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm dark:border-zinc-800 dark:bg-zinc-950">
                                  {filteredBrands.map((brand) => (
                                      <label key={brand.id} className="flex items-center gap-2">
                                          <input
                                              type="checkbox"
                                              checked={form.brandIds.includes(brand.id)}
                                              onChange={() => toggleBrand(brand.id)}
                                              className="h-4 w-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:ring-zinc-800"
                                          />
                                          <span className="text-zinc-700 dark:text-zinc-200">
                                              {brand.name}
                                          </span>
                                          <span className="text-xs text-zinc-500 dark:text-zinc-400">
                                              {brand.code}
                                          </span>
                                      </label>
                                  ))}
                                  {!filteredBrands.length && (
                                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                          Marka bulunamadı.
                                      </p>
                                  )}
                              </div>
                              <div className="space-y-1">
                                  <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                                      Varsayılan marka (opsiyonel)
                                  </label>
                                  <select
                                      value={form.primaryBrandId ?? ""}
                                      onChange={(event) =>
                                          setForm((prev) => ({
                                              ...prev,
                                              primaryBrandId: event.target.value || null,
                                          }))
                                      }
                                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                                  >
                                      <option value="">Seçilmedi</option>
                                      {form.brandIds.map((brandId) => {
                                          const brand = brands.find((item) => item.id === brandId);
                                          return (
                                              <option key={brandId} value={brandId}>
                                                  {brand?.name ?? brandId}
                                              </option>
                                          );
                                      })}
                                  </select>
                              </div>
                          </div>
                          <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                  <label className="text-sm font-medium">Ürünler</label>
                                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                                      {form.productCodes.length} seçili
                                  </span>
                              </div>
                              <input
                                  value={productSearch}
                                  onChange={(event) => setProductSearch(event.target.value)}
                                  placeholder="Ürün ara"
                                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                              />
                              <div className="max-h-40 space-y-2 overflow-y-auto rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm dark:border-zinc-800 dark:bg-zinc-950">
                                  {filteredProducts.map((product) => (
                                      <label
                                          key={product.code}
                                          className="flex items-center gap-2"
                                      >
                                          <input
                                              type="checkbox"
                                              checked={form.productCodes.includes(product.code)}
                                              onChange={() => toggleProduct(product.code)}
                                              className="h-4 w-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:ring-zinc-800"
                                          />
                                          <span className="text-zinc-700 dark:text-zinc-200">
                                              {product.name}
                                          </span>
                                          <span className="text-xs text-zinc-500 dark:text-zinc-400">
                                              {product.code}
                                          </span>
                                      </label>
                                  ))}
                                  {!filteredProducts.length && (
                                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                          Ürün bulunamadı.
                                      </p>
                                  )}
                              </div>
                              <div className="space-y-1">
                                  <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                                      Varsayılan ürün (opsiyonel)
                                  </label>
                                  <select
                                      value={form.primaryProductCode ?? ""}
                                      onChange={(event) =>
                                          setForm((prev) => ({
                                              ...prev,
                                              primaryProductCode: event.target.value || null,
                                          }))
                                      }
                                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                                  >
                                      <option value="">Seçilmedi</option>
                                      {form.productCodes.map((productCode) => {
                                          const product = products.find(
                                              (item) => item.code === productCode
                                          );
                                          return (
                                              <option key={productCode} value={productCode}>
                                                  {product?.name ?? productCode}
                                              </option>
                                          );
                                      })}
                                  </select>
                              </div>
                              <div className="space-y-1">
                                  <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                                      Ürün şablon geçerlilik tarihi
                                  </label>
                                  <input
                                      type="date"
                                      value={form.productEffectiveFrom}
                                      onChange={(event) =>
                                          setForm((prev) => ({
                                              ...prev,
                                              productEffectiveFrom: event.target.value,
                                          }))
                                      }
                                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                                  />
                                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                      Bu tarihten itibaren seçili ürünler bu şablonu kullanır.
                                  </p>
                              </div>
                          </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Durum</label>
                <select
                  value={form.status}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                        status: event.target.value as ReportTemplateStatus,
                    }))
                  }
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Pasif">Pasif</option>
                </select>
              </div>
            </div>

                      {formError && (
                          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
                              {formError}
                          </div>
                      )}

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
                              disabled={isSaving}
                              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-70 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
                          >
                              {isSaving ? "Kaydediliyor..." : isEditing ? "Kaydet" : "Ekle"}
                          </button>
                      </div>
                  </div>
              </div>
          )}

          {deleteTarget && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
                  <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-900">
                      <h2 className="text-lg font-semibold">Şablon silinsin mi?</h2>
                      <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
                          {deleteTarget.name} şablonunu silmek istediğinize emin misiniz?
                      </p>
                      <div className="mt-6 flex justify-end gap-3">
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
    </section>
  );
}
