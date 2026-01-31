"use client";

import { useEffect, useMemo, useState } from "react";
import { getBrands, type Brand } from "@/services/brands/brandsService";

type ProductStatus = "Aktif" | "Pasif";

type ReportTemplate = {
  id: string;
  code: string;
  name: string;
};

type Product = {
  id: string;
  code: string;
  name: string;
  description: string;
  brandId: string;
  templateCode: string;
  status: ProductStatus;
};

const templates: ReportTemplate[] = [
  { id: "rep-1", code: "REP-01", name: "Standart Test Raporu" },
  { id: "rep-2", code: "REP-02", name: "Detaylı Test Raporu" },
  { id: "rep-3", code: "REP-03", name: "Hızlı Doğrulama Raporu" },
];

const initialProducts: Product[] = [
  {
    id: "prd-1",
    code: "A500-05",
    name: "Sezgin A500 Zayıf Akım Trafosu",
    description: "Düşük akım test sistemi",
    brandId: "br-1",
    templateCode: "REP-01",
    status: "Aktif",
  },
  {
    id: "prd-2",
    code: "B400-03",
    name: "Sezgin B400 Test Ünitesi",
    description: "Taşınabilir test ünitesi",
    brandId: "br-2",
    templateCode: "REP-02",
    status: "Pasif",
  },
  {
    id: "prd-3",
    code: "C200-10",
    name: "Sezgin C200 Ölçüm Modülü",
    description: "Ölçüm ve doğrulama modülü",
    brandId: "br-1",
    templateCode: "REP-03",
    status: "Aktif",
  },
];

type ProductFormState = {
  code: string;
  name: string;
  description: string;
  brandId: string;
  templateCode: string;
  status: ProductStatus;
};

const defaultFormState: ProductFormState = {
  code: "",
  name: "",
  description: "",
  brandId: "br-1",
  templateCode: templates[0]?.code ?? "",
  status: "Aktif",
};

export function Products() {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductFormState>(defaultFormState);

  useEffect(() => {
    void getBrands().then((data) => setBrands(data));
  }, []);

  const isEditing = useMemo(() => editingId !== null, [editingId]);

  const openForCreate = () => {
    setEditingId(null);
    setForm(defaultFormState);
    setIsOpen(true);
  };

  const openForEdit = (product: Product) => {
    setEditingId(product.id);
    setForm({
      code: product.code,
      name: product.name,
      description: product.description,
      brandId: product.brandId,
      templateCode: product.templateCode,
      status: product.status,
    });
    setIsOpen(true);
  };

  const closeModal = () => {
    setIsOpen(false);
    setEditingId(null);
    setForm(defaultFormState);
  };

  const handleSave = () => {
    if (isEditing && editingId) {
      setProducts((prev) =>
        prev.map((item) =>
          item.id === editingId ? { ...item, ...form } : item
        )
      );
      closeModal();
      return;
    }

    const newProduct: Product = {
      id: `prd-${Date.now()}`,
      code: form.code,
      name: form.name,
      description: form.description,
      brandId: form.brandId,
      templateCode: form.templateCode,
      status: form.status,
    };
    setProducts((prev) => [newProduct, ...prev]);
    closeModal();
  };

  const handleDelete = (product: Product) => {
    const confirmed = window.confirm(
      `${product.name} ürününü silmek istiyor musunuz?`
    );
    if (!confirmed) {
      return;
    }
    setProducts((prev) => prev.filter((item) => item.id !== product.id));
  };

  const toggleStatus = (product: Product) => {
    setProducts((prev) =>
      prev.map((item) =>
        item.id === product.id
          ? {
              ...item,
              status: item.status === "Aktif" ? "Pasif" : "Aktif",
            }
          : item
      )
    );
  };

  const templateLabel = (code: string) =>
    templates.find((template) => template.code === code)?.name ?? code;

  const brandLabel = (id: string) =>
    brands.find((brand) => brand.id === id)?.name ?? id;

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold">Ürünler</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Ürünleri ve bağlı şablonları yönetin.
          </p>
        </div>
        <button
          type="button"
          onClick={openForCreate}
                  className="inline-flex items-center justify-center rounded-lg bg-zinc-800 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
        >
          Yeni Ürün
        </button>
      </header>

      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
            <thead className="bg-zinc-50 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
              <tr>
                <th className="px-4 py-3">Ürün Kodu</th>
                <th className="px-4 py-3">Ürün Adı</th>
                <th className="px-4 py-3">Açıklama</th>
                <th className="px-4 py-3">Marka</th>
                <th className="px-4 py-3">Test Rapor Şablonu</th>
                <th className="px-4 py-3">Durum</th>
                <th className="px-4 py-3">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {products.map((product) => (
                <tr
                  key={product.id}
                  className="hover:bg-zinc-50 dark:hover:bg-zinc-950"
                >
                  <td className="px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                    {product.code}
                  </td>
                  <td className="px-4 py-3 text-zinc-700 dark:text-zinc-200">
                    {product.name}
                  </td>
                  <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">
                    {product.description}
                  </td>
                  <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">
                    {brandLabel(product.brandId)}
                  </td>
                  <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">
                    {templateLabel(product.templateCode)}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleStatus(product)}
                      className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${
                        product.status === "Aktif"
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200"
                          : "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-200"
                      }`}
                    >
                      {product.status}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => openForEdit(product)}
                        className="rounded-md border border-zinc-200 px-3 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                      >
                        Düzenle
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(product)}
                        className="rounded-md border border-red-200 px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:text-red-300 dark:hover:bg-red-900/30"
                      >
                        Sil
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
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
              <div className="space-y-1">
                <label className="text-sm font-medium">Ürün Kodu</label>
                <input
                  value={form.code}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, code: event.target.value }))
                  }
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
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-sm font-medium">Marka</label>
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
                    {brands.map((brand) => (
                      <option key={brand.id} value={brand.id}>
                        {brand.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium">Test Rapor Şablonu</label>
                  <select
                    value={form.templateCode}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        templateCode: event.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                  >
                    {templates.map((template) => (
                      <option key={template.id} value={template.code}>
                        {template.code} - {template.name}
                      </option>
                    ))}
                  </select>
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
                className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
              >
                {isEditing ? "Kaydet" : "Ekle"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
