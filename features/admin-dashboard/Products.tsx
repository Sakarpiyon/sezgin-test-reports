"use client";

import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { getBrands, type Brand } from "@/services/brands/brandsService";
import {
    createProduct,
    deleteProduct,
    getProductImageUrl,
    getProducts,
    updateProduct,
    uploadProductImage,
    type Product,
    type ProductStatus,
} from "@/services/products/productsService";
import {
    getReportTemplateOptions,
    type ReportTemplateOption,
} from "@/services/report-templates/reportTemplatesService";

const PRODUCT_PLACEHOLDER_SRC = "/placeholder-product.png";

type ProductFormState = {
  code: string;
  name: string;
  description: string;
  brandId: string;
  templateCode: string;
  status: ProductStatus;
};

const getDefaultTemplateCode = (templates: ReportTemplateOption[]) =>
    templates.find((template) => template.status === "Aktif")?.code ?? "";

const getDefaultBrandId = (brands: Brand[]) =>
    brands.find((brand) => brand.isDefault)?.id ?? brands[0]?.id ?? "";

const buildDefaultFormState = (
    brands: Brand[],
    templates: ReportTemplateOption[]
): ProductFormState => {
    const brandId = getDefaultBrandId(brands);
    return {
        code: "",
        name: "",
        description: "",
      brandId,
        templateCode: brandId ? getDefaultTemplateCode(templates) : "",
      status: "Aktif",
  };
};

export function Products() {
    const placeholderUrl =
        typeof window === "undefined"
            ? PRODUCT_PLACEHOLDER_SRC
            : new URL(PRODUCT_PLACEHOLDER_SRC, window.location.origin).toString();
    const [products, setProducts] = useState<Product[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
    const [templates, setTemplates] = useState<ReportTemplateOption[]>([]);
    const [isLoaded, setIsLoaded] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
    const [editingCode, setEditingCode] = useState<string | null>(null);
    const [form, setForm] = useState<ProductFormState>(
        buildDefaultFormState([], [])
    );
    const [search, setSearch] = useState("");
    const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
    const [sortKey, setSortKey] = useState<
        "code" | "name" | "description" | "brand" | "template"
    >("code");
    const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">(
        "active"
    );
    const [brandFilter, setBrandFilter] = useState("all");
    const [templateFilter, setTemplateFilter] = useState<
        "all" | "assigned" | "unassigned"
    >("all");
    const [confirmAction, setConfirmAction] = useState<{
        product: Product;
        action: "deactivate" | "activate" | "delete";
    } | null>(null);
    const [confirmError, setConfirmError] = useState<string | null>(null);
    const [isConfirming, setIsConfirming] = useState(false);
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState<string | null>(null);
    const [imageError, setImageError] = useState<string | null>(null);
    const [imageInfo, setImageInfo] = useState<string | null>(null);
    const [imageUrls, setImageUrls] = useState<Record<string, string>>({});
    const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
    const [templateSearch, setTemplateSearch] = useState("");
    const [formError, setFormError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
      if (isLoaded) return;
      void (async () => {
          try {
              const [productsData, brandsData, templatesData] = await Promise.all([
                  getProducts(),
                  getBrands(),
                  getReportTemplateOptions(),
              ]);
              setProducts(productsData);
              setBrands(brandsData);
              setTemplates(templatesData);
              const entries = productsData.map((product) => [
                  product.code,
                  product.imagePath ? getProductImageUrl(product.imagePath) : "",
              ] as const);
              setImageUrls(Object.fromEntries(entries));
              setForm(buildDefaultFormState(brandsData, templatesData));
          } catch (err) {
              setError(err instanceof Error ? err.message : "Yükleme başarısız");
          } finally {
              setIsLoaded(true);
              setIsLoading(false);
          }
      })();
  }, [isLoaded]);

    const isEditing = useMemo(() => editingCode !== null, [editingCode]);

    const availableTemplates = useMemo(
        () => templates.filter((template) => template.status === "Aktif"),
        [templates]
    );

    const filteredTemplates = useMemo(() => {
        const query = templateSearch.trim().toLowerCase();
        if (!query) return availableTemplates;
        return availableTemplates.filter((template) =>
            `${template.code} ${template.name}`.toLowerCase().includes(query)
        );
    }, [availableTemplates, templateSearch]);

    useEffect(() => {
        if (!form.brandId) return;
        const nextTemplateCode = getDefaultTemplateCode(templates);
        if (
            nextTemplateCode &&
            !availableTemplates.some((template) => template.code === form.templateCode)
        ) {
            setForm((prev) => ({ ...prev, templateCode: nextTemplateCode }));
        }
    }, [availableTemplates, form.brandId, form.templateCode, templates]);

    useEffect(() => {
        if (form.brandId) return;
        const brandId = getDefaultBrandId(brands);
        if (!brandId) return;
        setForm((prev) => ({
            ...prev,
            brandId,
            templateCode: getDefaultTemplateCode(templates),
        }));
    }, [brands, form.brandId, templates]);

  const openForCreate = () => {
      setEditingCode(null);
      setForm(buildDefaultFormState(brands, templates));
      setTemplateSearch("");
      setFormError(null);
      setImageFile(null);
      setImagePreview(null);
      setImageError(null);
      setImageInfo(null);
    setIsOpen(true);
  };

  const openForEdit = (product: Product) => {
      setEditingCode(product.code);
    setForm({
      code: product.code,
      name: product.name,
      description: product.description,
      brandId: product.brandId,
            templateCode: product.templateCode ?? "",
      status: product.status,
    });
      setTemplateSearch("");
      setFormError(null);
      setImageFile(null);
      setImagePreview(product.imagePath ? imageUrls[product.code] ?? null : null);
      setImageError(null);
      setImageInfo(null);
    setIsOpen(true);
  };

  const closeModal = () => {
    setIsOpen(false);
      setEditingCode(null);
      setForm(buildDefaultFormState(brands, templates));
      setImageFile(null);
      setImagePreview(null);
      setImageError(null);
      setImageInfo(null);
      setTemplateSearch("");
      setFormError(null);
  };

    const validateImageFile = async (file: File) => {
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
                img.onerror = () => reject(new Error("Görsel okunamadı"));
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
            throw new Error("Görsel işlenemedi");
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const blob = await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(
                (result) => (result ? resolve(result) : reject(new Error("Görsel işlenemedi"))),
                file.type,
                0.92
      );
    });

        return new File([blob], file.name, { type: file.type });
    };

    const handleImageChange = async (file: File | null) => {
        if (!file) {
            setImageFile(null);
            setImagePreview(null);
            setImageError(null);
            setImageInfo(null);
      return;
    }
      const validationError = await validateImageFile(file).catch(
          () => "Görsel doğrulanamadı."
      );
      if (validationError) {
          setImageError(validationError);
          setImageFile(null);
          setImagePreview(null);
          setImageInfo(null);
          return;
      }
      setImageError(null);
      let nextFile = file;
      try {
          if (file.type !== "image/svg+xml") {
              const optimized = await resizeImageToWidth(file, 500);
              if (optimized !== file) {
                  nextFile = optimized;
                  setImageInfo(
                      "Dosyanız 500 pikselden geniş olduğu için optimize edilmiştir."
                  );
              } else {
                  setImageInfo(null);
              }
          } else {
              setImageInfo(null);
          }
      } catch {
          setImageInfo(null);
      }
      setImageFile(nextFile);
      setImagePreview(URL.createObjectURL(nextFile));
  };


    const reloadProducts = async () => {
        const data = await getProducts();
        setProducts(data);
        const entries = data.map((product) => [
            product.code,
            product.imagePath ? getProductImageUrl(product.imagePath) : "",
        ] as const);
        setImageUrls(Object.fromEntries(entries));
    };

    const handleSave = async () => {
        setFormError(null);
        if (!form.code.trim()) {
            setFormError("Ürün kodu zorunludur.");
            return;
        }
        if (!form.brandId) {
            setFormError("Marka zorunludur.");
            return;
        }
        if (templates.length > 0 && !form.templateCode) {
            setFormError("Test rapor şablonu zorunludur.");
            return;
        }

        setIsSaving(true);
        try {
            if (isEditing && editingCode) {
                await updateProduct(editingCode, {
                    name: form.name,
                    description: form.description,
                    brandId: form.brandId,
                    templateCode: form.templateCode || null,
                    status: form.status,
        });
            if (imageFile) {
                const path = await uploadProductImage(editingCode, imageFile);
                await updateProduct(editingCode, { imagePath: path });
            }
        } else {
                const created = await createProduct({
                code: form.code.trim(),
                name: form.name,
                description: form.description,
                brandId: form.brandId,
                    templateCode: form.templateCode || null,
                status: form.status,
            });
            const createdCode = (created?.code as string | undefined) ?? form.code;
            if (createdCode) {
                if (imageFile) {
                    const path = await uploadProductImage(createdCode, imageFile);
                    await updateProduct(createdCode, { imagePath: path });
                }
            }
        }
        await reloadProducts();
        closeModal();
    } catch (err) {
        setError(err instanceof Error ? err.message : "Kaydetme başarısız");
    } finally {
        setIsSaving(false);
    }
  };

    const handleConfirmAction = async () => {
        if (!confirmAction) return;
        try {
            setIsConfirming(true);
            const nextStatus = confirmAction.action === "activate" ? "Aktif" : "Pasif";
            await updateProduct(confirmAction.product.code, { status: nextStatus });
            await reloadProducts();
            setConfirmAction(null);
            setConfirmError(null);
        } catch (err) {
            const message = err instanceof Error ? err.message : "İşlem başarısız";
            setConfirmError(message);
            setError(message);
        } finally {
            setIsConfirming(false);
        }
    };

    const templateLabel = (code?: string | null) =>
        code
            ? templates.find((template) => template.code === code)?.name ?? code
            : "-";

  const brandLabel = (id: string) =>
    brands.find((brand) => brand.id === id)?.name ?? id;

    const filteredProducts = useMemo(() => {
        const query = search.trim().toLowerCase();
        return products
            .filter((product) => {
                if (
                    statusFilter !== "all" &&
                    product.status !== (statusFilter === "active" ? "Aktif" : "Pasif")
                ) {
                    return false;
                }
                if (brandFilter !== "all" && product.brandId !== brandFilter) {
                    return false;
                }
                if (templateFilter === "assigned" && !product.templateCode) {
                    return false;
                }
                if (templateFilter === "unassigned" && product.templateCode) {
                    return false;
                }
                if (!query) return true;
                const brand = brandLabel(product.brandId);
                const template = templateLabel(product.templateCode ?? undefined);
                return (
                    `${product.code} ${product.name} ${product.description} ${brand} ${template}`
                        .toLowerCase()
                        .includes(query)
                );
            })
            .sort((a, b) => {
                const getValue = (product: Product) => {
                    switch (sortKey) {
                        case "code":
                            return product.code || "";
                        case "name":
                            return product.name || "";
                        case "description":
                            return product.description || "";
                        case "brand":
                            return brandLabel(product.brandId) || "";
                        case "template":
                            return templateLabel(product.templateCode) || "";
                        default:
                            return product.code || "";
                    }
                };
                const left = getValue(a);
                const right = getValue(b);
                return sortDirection === "asc"
                    ? left.localeCompare(right, "tr")
                    : right.localeCompare(left, "tr");
            });
    }, [
        products,
        search,
        statusFilter,
        brandFilter,
        templateFilter,
        sortDirection,
        sortKey,
        brandLabel,
        templateLabel,
    ]);

    const [pageSize, setPageSize] = useState(25);
    const [currentPage, setCurrentPage] = useState(1);
    const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
    const visibleProducts = useMemo(() => {
        const start = (currentPage - 1) * pageSize;
        return filteredProducts.slice(start, start + pageSize);
    }, [filteredProducts, currentPage, pageSize]);

    useEffect(() => {
        setCurrentPage(1);
    }, [
        search,
        statusFilter,
        brandFilter,
        templateFilter,
        sortDirection,
        sortKey,
        pageSize,
        products,
    ]);

    const handleSort = (
        key: "code" | "name" | "description" | "brand" | "template"
    ) => {
        if (sortKey === key) {
            setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
            return;
        }
        setSortKey(key);
        setSortDirection("asc");
    };

    const sortIndicator = (key: typeof sortKey) => {
        if (sortKey !== key) return "";
        return sortDirection === "asc" ? "↑" : "↓";
    };

    useEffect(() => {
        setCurrentPage((prev) => Math.min(prev, totalPages));
    }, [totalPages]);

    const handleExportProducts = () => {
        const rows = filteredProducts.map((product) => ({
            "Ürün Kodu": product.code,
            "Ürün Adı": product.name,
            "Açıklama": product.description || "",
            "Marka": brandLabel(product.brandId),
            "Test Rapor Şablonu": templateLabel(product.templateCode),
            "Durum": product.status,
            "Görsel URL": product.imagePath ? imageUrls[product.code] || "" : "",
        }));
        const worksheet = XLSX.utils.json_to_sheet(rows);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Ürünler");
        const date = new Date().toISOString().slice(0, 10);
        XLSX.writeFile(workbook, `urunler-${date}.xlsx`);
    };

  return (
    <section className="space-y-6">
            <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold">Ürünler</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Ürünleri ve bağlı şablonları yönetin.
          </p>
        </div>
                <div className="flex flex-wrap items-center gap-3">
                    <button
                        type="button"
                        onClick={handleExportProducts}
                        className="inline-flex items-center justify-center rounded-lg border border-zinc-200 px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                        Excel'e İndir
                    </button>
                    <button
                        type="button"
                        onClick={openForCreate}
                        className="inline-flex items-center justify-center rounded-lg bg-zinc-800 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
                    >
                        Yeni Ürün
                    </button>
                </div>
      </header>

          {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-200">
                  {error}
              </div>
          )}

          <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="space-y-1">
                      <label className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                          Arama
                      </label>
                      <input
                          value={search}
                          onChange={(event) => setSearch(event.target.value)}
                          placeholder="Ürün adı, kodu veya marka"
                          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                      />
                  </div>
                  <div className="space-y-1">
                      <label className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                          Marka
                      </label>
                      <select
                          value={brandFilter}
                          onChange={(event) => setBrandFilter(event.target.value)}
                          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                      >
                          <option value="all">Tümü</option>
                          {brands.map((brand) => (
                              <option key={brand.id} value={brand.id}>
                                  {brand.name}
                              </option>
                          ))}
                      </select>
                  </div>
                  <div className="space-y-1">
                      <label className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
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
                  <div className="space-y-1">
                      <label className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                          Test Rapor Şablonu
                      </label>
                      <select
                          value={templateFilter}
                          onChange={(event) =>
                              setTemplateFilter(
                                  event.target.value as "all" | "assigned" | "unassigned"
                              )
                          }
                          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                      >
                          <option value="all">Tümü</option>
                          <option value="unassigned">Boş Olanlar</option>
                          <option value="assigned">Atanmışlar</option>
                      </select>
                  </div>

              </div>
          </div>

      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex flex-col gap-3 border-b border-zinc-200 px-4 py-3 text-xs text-zinc-600 dark:border-zinc-800 dark:text-zinc-300 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                      <span>Satır:</span>
                      <select
                          value={pageSize}
                          onChange={(event) => setPageSize(Number(event.target.value))}
                          className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                      >
                          {[25, 50, 100, 250].map((size) => (
                              <option key={size} value={size}>
                                  {size}
                              </option>
                          ))}
                      </select>
                      <span className="text-zinc-500 dark:text-zinc-400">Toplam {filteredProducts.length}</span>
                  </div>
                  <div className="flex items-center gap-2">
                      <span>
                          Sayfa {currentPage} / {totalPages}
                      </span>
                      <button
                          type="button"
                          onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                          disabled={currentPage === 1}
                          className="rounded-md border border-zinc-200 px-3 py-1 text-xs font-medium text-zinc-700 disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-200"
                      >
                          Önceki
                      </button>
                      <button
                          type="button"
                          onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                          disabled={currentPage === totalPages}
                          className="rounded-md border border-zinc-200 px-3 py-1 text-xs font-medium text-zinc-700 disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-200"
                      >
                          Sonraki
                      </button>
                  </div>
              </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
            <thead className="bg-zinc-50 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
              <tr>
                              <th className="px-4 py-3">Görsel</th>
                              <th className="px-4 py-3">
                                  <button
                                      type="button"
                                      onClick={() => handleSort("code")}
                                      className="inline-flex items-center gap-2"
                                  >
                                      Ürün Kodu {sortIndicator("code")}
                                  </button>
                              </th>
                              <th className="px-4 py-3">
                                  <button
                                      type="button"
                                      onClick={() => handleSort("name")}
                                      className="inline-flex items-center gap-2"
                                  >
                                      Ürün Adı {sortIndicator("name")}
                                  </button>
                              </th>
                              <th className="px-4 py-3">
                                  <button
                                      type="button"
                                      onClick={() => handleSort("description")}
                                      className="inline-flex items-center gap-2"
                                  >
                                      Açıklama {sortIndicator("description")}
                                  </button>
                              </th>
                              <th className="px-4 py-3">
                                  <button
                                      type="button"
                                      onClick={() => handleSort("brand")}
                                      className="inline-flex items-center gap-2"
                                  >
                                      Marka {sortIndicator("brand")}
                                  </button>
                              </th>
                              <th className="px-4 py-3">
                                  <button
                                      type="button"
                                      onClick={() => handleSort("template")}
                                      className="inline-flex items-center gap-2"
                                  >
                                      Test Rapor Şablonu {sortIndicator("template")}
                                  </button>
                              </th>
                <th className="px-4 py-3">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                          {isLoading ? (
                              <tr>
                                  <td className="px-4 py-6 text-sm text-zinc-500" colSpan={8}>
                                      Yükleniyor...
                                  </td>
                              </tr>
                          ) : (
                              visibleProducts.map((product) => {
                                    const imageSrc = product.imagePath
                                        ? imageUrls[product.code] || placeholderUrl
                                        : placeholderUrl;
                                  return (
                                      <tr
                          key={product.code}
                          className="hover:bg-zinc-50 dark:hover:bg-zinc-950"
                      >
                          <td className="px-4 py-3">
                              <button
                                  type="button"
                                  onClick={() => setPreviewImageUrl(imageSrc)}
                                  className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-zinc-200 bg-white p-1 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:bg-zinc-900"
                                  title="Görseli büyüt"
                                  aria-label="Görseli büyüt"
                              >
                                  <img
                                      src={imageSrc}
                                      alt={`${product.name || product.code} görsel`}
                                      className="h-7 w-7 object-contain"
                                                        onError={(event) => {
                                                            if (event.currentTarget.src.includes("placeholder-product.png")) {
                                                                return;
                                                            }
                                                            event.currentTarget.src = placeholderUrl;
                                                        }}
                                  />
                              </button>
                          </td>
                          <td className="px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                              {product.code}
                          </td>
                          <td className="px-4 py-3 text-zinc-700 dark:text-zinc-200">
                              {product.name}
                          </td>
                          <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">
                              {product.description || "-"}
                          </td>
                          <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">
                              {brandLabel(product.brandId)}
                          </td>
                          <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">
                            {templateLabel(product.templateCode)}
                          </td>
                                          <td className="px-4 py-3">
                              <div className="flex flex-wrap gap-2">
                                  <button
                                      type="button"
                                      onClick={() => openForEdit(product)}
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
                                                  {product.status === "Aktif" ? (
                                                      <>
                                                          <button
                                                              type="button"
                                                              onClick={() => {
                                                                  setConfirmError(null);
                                                                  setConfirmAction({ product, action: "deactivate" });
                                                              }}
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
                                                          <button
                                                              type="button"
                                                              onClick={() => {
                                                                  setConfirmError(null);
                                                                  setConfirmAction({ product, action: "delete" });
                                                              }}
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
                                                      </>
                                                  ) : (
                                                      <button
                                                          type="button"
                                                          onClick={() => {
                                                              setConfirmError(null);
                                                              setConfirmAction({ product, action: "activate" });
                                                          }}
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
                              </div>
                          </td>
                      </tr>
                    );
                })
                          )}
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
                  {isEditing ? "Ürün Düzenle" : "Yeni Ürün"}
                </h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  Ürün bilgilerini güncelleyin.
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
                          {formError && (
                              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-200">
                                  {formError}
                              </div>
                          )}
              <div className="space-y-1">
                              <label className="text-sm font-medium">Ürün Kodu *</label>
                <input
                  value={form.code}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, code: event.target.value }))
                  }
                                  disabled={isEditing}
                  placeholder="A500-05"
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Ürün Adı</label>
                <input
                  value={form.name}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, name: event.target.value }))
                  }
                  placeholder="Sezgin A500 Zayıf Akım Trafosu"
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
                  placeholder="Ürün hakkında kısa açıklama"
                  rows={3}
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                />
              </div>
                          <div className="space-y-2">
                              <label className="text-sm font-medium">Ürün Görseli</label>
                              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                                  <div className="flex h-16 w-16 items-center justify-center rounded-lg border border-zinc-200 bg-white p-2 dark:border-zinc-800 dark:bg-zinc-950">
                                      <img
                                          src={
                                                imagePreview ||
                                                (isEditing
                                                    ? imageUrls[form.code] || placeholderUrl
                                                    : placeholderUrl)
                                          }
                                          alt="Ürün görseli"
                                          className="h-full w-full object-contain"
                                            onError={(event) => {
                                                if (event.currentTarget.src.includes("placeholder-product.png")) {
                                                    return;
                                                }
                                                event.currentTarget.src = placeholderUrl;
                                            }}
                                      />
                                  </div>
                                  <div className="flex-1">
                                      <input
                                          type="file"
                                          accept="image/png,image/jpeg,image/svg+xml"
                                          onChange={(event) =>
                                              handleImageChange(event.target.files?.[0] ?? null)
                                          }
                                          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-600 file:mr-4 file:rounded-md file:border-0 file:bg-zinc-100 file:px-3 file:py-1 file:text-sm file:font-semibold file:text-zinc-700 hover:file:bg-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300 dark:file:bg-zinc-800 dark:file:text-zinc-100"
                                      />
                                      <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                                          PNG, JPG veya SVG. Maksimum 5 MB.
                                      </p>
                                  </div>
                              </div>
                              {imageError && (
                                  <p className="text-xs text-red-600 dark:text-red-300">
                                      {imageError}
                                  </p>
                              )}
                              {imageInfo && (
                                  <p className="text-xs text-emerald-600 dark:text-emerald-300">
                                      {imageInfo}
                                  </p>
                              )}
                          </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                                  <label className="text-sm font-medium">Marka *</label>
                  <select
                    value={form.brandId}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        brandId: event.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                  >
                                      {brands.length === 0 ? (
                                          <option value="">Marka bulunamadı</option>
                                      ) : (
                                          brands.map((brand) => (
                                              <option key={brand.id} value={brand.id}>
                                                  {brand.name}
                                              </option>
                      ))
                                      )}
                  </select>
                </div>
                <div className="space-y-1">
                                  <label className="text-sm font-medium">
                                      Test Rapor Şablonu *
                                  </label>
                                  <input
                                      value={templateSearch}
                                      onChange={(event) => setTemplateSearch(event.target.value)}
                                      placeholder="Şablon ara"
                                        disabled={templates.length === 0}
                                      className="mb-2 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                                  />
                  <select
                    value={form.templateCode}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        templateCode: event.target.value,
                      }))
                    }
                                        disabled={templates.length === 0}
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                  >
                                        {templates.length === 0 ? (
                                            <option value="">Şablon bulunamadı</option>
                                        ) : filteredTemplates.length === 0 ? (
                                          <option value="">Şablon bulunamadı</option>
                                      ) : (
                                          filteredTemplates.map((template) => (
                                              <option key={template.id} value={template.code}>
                                                  {template.code} - {template.name}
                                              </option>
                      ))
                                      )}
                  </select>
                                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                        {templates.length === 0
                                            ? "Şablon ekledikten sonra seçebilirsiniz."
                                            : "Aktif şablonlar listelenir."}
                                    </p>
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium">Durum</label>
                  <select
                    value={form.status}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        status: event.target.value as ProductStatus,
                      }))
                    }
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Pasif">Pasif</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeModal}
                              disabled={isSaving}
                className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={handleSave}
                              disabled={isSaving}
                className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
              >
                              {isSaving ? "Kaydediliyor..." : isEditing ? "Kaydet" : "Ekle"}
                          </button>
                      </div>
                  </div>
              </div>
          )}

          {confirmAction && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
                  <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-900">
                      <div className="flex items-start justify-between">
                          <div>
                              <h2 className="text-lg font-semibold">
                                  {confirmAction.action === "activate"
                                      ? "Ürünü aktife al"
                                      : confirmAction.action === "delete"
                                          ? "Ürünü sil"
                                          : "Ürünü pasife al"}
                              </h2>
                              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                                  {confirmAction.product.name || confirmAction.product.code} ürünü için işlem uygulanacak. {confirmAction.action === "activate"
                                      ? "Ürün aktife alınacaktır."
                                      : "Ürün pasife alınacaktır."}
                              </p>
                          </div>
                          <button
                              type="button"
                              onClick={() => setConfirmAction(null)}
                              className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                          >
                              ✕
                          </button>
                      </div>
                      {confirmError && (
                          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-200">
                              {confirmError}
                          </div>
                      )}
                      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                          <button
                              type="button"
                              onClick={() => setConfirmAction(null)}
                              className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                          >
                              Vazgeç
                          </button>
                          <button
                              type="button"
                              onClick={handleConfirmAction}
                              disabled={isConfirming}
                              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-70 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
                          >
                              {isConfirming ? "İşleniyor..." : "Onayla"}
                          </button>
                      </div>
                  </div>
              </div>
          )}

            {previewImageUrl && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4"
                    onClick={() => setPreviewImageUrl(null)}
                >
                    <div
                        className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-900"
                        onClick={(event) => event.stopPropagation()}
                    >
                      <div className="flex items-start justify-between">
                          <div>
                              <h2 className="text-lg font-semibold">Ürün Görseli</h2>
                              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                                  Görsel önizlemesi.
                              </p>
                          </div>
                          <button
                              type="button"
                              onClick={() => setPreviewImageUrl(null)}
                              className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                          >
                              ✕
              </button>
            </div>
                      <div className="mt-6 flex justify-center">
                          <img
                              src={previewImageUrl}
                              alt="Ürün görseli"
                              className="max-h-[420px] w-full rounded-xl object-contain"
                                onError={(event) => {
                                      if (event.currentTarget.src.includes("placeholder-product.png")) {
                                        return;
                                    }
                                    event.currentTarget.src = placeholderUrl;
                                }}
                          />
                      </div>
          </div>
        </div>
      )}
    </section>
  );
}
