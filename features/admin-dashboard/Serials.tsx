"use client";

import { useMemo, useState } from "react";

type SerialStatus = "Aktif" | "Pasif";

type ProductOption = {
  code: string;
  name: string;
  templateCode: string;
};

type TemplateOption = {
  code: string;
  name: string;
};

type SerialRecord = {
  id: string;
  serial: string;
  productCode: string;
  productName: string;
  templateCode: string;
  productionDate: string;
  status: SerialStatus;
};

const templates: TemplateOption[] = [
  { code: "REP-01", name: "Standart Test Raporu" },
  { code: "REP-02", name: "Detaylı Test Raporu" },
  { code: "REP-03", name: "Hızlı Doğrulama Raporu" },
];

const products: ProductOption[] = [
  {
    code: "A500-05",
    name: "Sezgin A500 Zayıf Akım Trafosu",
    templateCode: "REP-01",
  },
  {
    code: "B400-03",
    name: "Sezgin B400 Test Ünitesi",
    templateCode: "REP-02",
  },
  {
    code: "C200-10",
    name: "Sezgin C200 Ölçüm Modülü",
    templateCode: "REP-03",
  },
];

const initialSerials: SerialRecord[] = [
  {
    id: "sr-1",
    serial: "TR-0001",
    productCode: "A500-05",
    productName: "Sezgin A500 Zayıf Akım Trafosu",
    templateCode: "REP-01",
    productionDate: "2026-01-15",
    status: "Aktif",
  },
  {
    id: "sr-2",
    serial: "TR-0002",
    productCode: "B400-03",
    productName: "Sezgin B400 Test Ünitesi",
    templateCode: "REP-02",
    productionDate: "2026-01-20",
    status: "Pasif",
  },
  {
    id: "sr-3",
    serial: "TR-0003",
    productCode: "C200-10",
    productName: "Sezgin C200 Ölçüm Modülü",
    templateCode: "REP-03",
    productionDate: "2026-01-22",
    status: "Aktif",
  },
  {
    id: "sr-4",
    serial: "TR-0004",
    productCode: "A500-05",
    productName: "Sezgin A500 Zayıf Akım Trafosu",
    templateCode: "REP-01",
    productionDate: "2026-01-24",
    status: "Pasif",
  },
  {
    id: "sr-5",
    serial: "TR-0005",
    productCode: "B400-03",
    productName: "Sezgin B400 Test Ünitesi",
    templateCode: "REP-02",
    productionDate: "2026-01-26",
    status: "Aktif",
  },
];

type SerialFormState = {
  serial: string;
  productCode: string;
  templateCode: string;
  productionDate: string;
  status: SerialStatus;
};

const defaultFormState: SerialFormState = {
  serial: "",
  productCode: products[0]?.code ?? "",
  templateCode: templates[0]?.code ?? "",
  productionDate: "",
  status: "Aktif",
};

export function Serials() {
  const [records, setRecords] = useState<SerialRecord[]>(initialSerials);
  const [isOpen, setIsOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<SerialFormState>(defaultFormState);

  const isEditing = useMemo(() => editingId !== null, [editingId]);

  const openForCreate = () => {
    setEditingId(null);
    setForm(defaultFormState);
    setIsOpen(true);
  };

  const openForEdit = (record: SerialRecord) => {
    setEditingId(record.id);
    setForm({
      serial: record.serial,
      productCode: record.productCode,
      templateCode: record.templateCode,
      productionDate: record.productionDate,
      status: record.status,
    });
    setIsOpen(true);
  };

  const closeModal = () => {
    setIsOpen(false);
    setEditingId(null);
    setForm(defaultFormState);
  };

  const handleSave = () => {
    const selectedProduct = products.find(
      (product) => product.code === form.productCode
    );
    const productName = selectedProduct?.name ?? "";

    if (isEditing && editingId) {
      setRecords((prev) =>
        prev.map((item) =>
          item.id === editingId
            ? {
                ...item,
                serial: form.serial,
                productCode: form.productCode,
                productName,
                templateCode: form.templateCode,
                productionDate: form.productionDate,
                status: form.status,
              }
            : item
        )
      );
      closeModal();
      return;
    }

    const newRecord: SerialRecord = {
      id: `sr-${Date.now()}`,
      serial: form.serial,
      productCode: form.productCode,
      productName,
      templateCode: form.templateCode,
      productionDate: form.productionDate,
      status: form.status,
    };
    setRecords((prev) => [newRecord, ...prev]);
    closeModal();
  };

  const handleDelete = (record: SerialRecord) => {
    const confirmed = window.confirm(
      `${record.serial} seri kaydını silmek istiyor musunuz?`
    );
    if (!confirmed) {
      return;
    }
    setRecords((prev) => prev.filter((item) => item.id !== record.id));
  };

  const toggleStatus = (record: SerialRecord) => {
    setRecords((prev) =>
      prev.map((item) =>
        item.id === record.id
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

  const syncTemplateForProduct = (productCode: string) => {
    const selectedProduct = products.find(
      (product) => product.code === productCode
    );
    if (selectedProduct) {
      setForm((prev) => ({
        ...prev,
        templateCode: selectedProduct.templateCode,
      }));
    }
  };

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold">Seri & Test Sonuçları</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Seri numaraları ve test meta bilgilerini yönetin.
          </p>
        </div>
        <button
          type="button"
          onClick={openForCreate}
                  className="inline-flex items-center justify-center rounded-lg bg-zinc-800 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
        >
          Yeni Seri
        </button>
      </header>

      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
            <thead className="bg-zinc-50 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
              <tr>
                <th className="px-4 py-3">Seri Numarası</th>
                <th className="px-4 py-3">Ürün Kodu</th>
                <th className="px-4 py-3">Ürün Adı</th>
                <th className="px-4 py-3">Test Rapor Şablonu</th>
                <th className="px-4 py-3">Üretim Tarihi</th>
                <th className="px-4 py-3">Durum</th>
                <th className="px-4 py-3">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {records.map((record) => (
                <tr
                  key={record.id}
                  className="hover:bg-zinc-50 dark:hover:bg-zinc-950"
                >
                  <td className="px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                    {record.serial}
                  </td>
                  <td className="px-4 py-3 text-zinc-700 dark:text-zinc-200">
                    {record.productCode}
                  </td>
                  <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">
                    {record.productName}
                  </td>
                  <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">
                    {templateLabel(record.templateCode)}
                  </td>
                  <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">
                    {record.productionDate}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleStatus(record)}
                      className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${
                        record.status === "Aktif"
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200"
                          : "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-200"
                      }`}
                    >
                      {record.status}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => openForEdit(record)}
                        className="rounded-md border border-zinc-200 px-3 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                      >
                        Düzenle
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(record)}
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
                  {isEditing ? "Seri Düzenle" : "Yeni Seri"}
                </h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  Seri ve test bilgilerini güncelleyin.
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
                <label className="text-sm font-medium">Seri Numarası</label>
                <input
                  value={form.serial}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, serial: event.target.value }))
                  }
                  placeholder="TR-0001"
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Ürün</label>
                <select
                  value={form.productCode}
                  onChange={(event) => {
                    const nextValue = event.target.value;
                    setForm((prev) => ({
                      ...prev,
                      productCode: nextValue,
                    }));
                    syncTemplateForProduct(nextValue);
                  }}
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                >
                  {products.map((product) => (
                    <option key={product.code} value={product.code}>
                      {product.code} - {product.name}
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
                    <option key={template.code} value={template.code}>
                      {template.code} - {template.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Üretim Tarihi</label>
                <input
                  type="date"
                  value={form.productionDate}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      productionDate: event.target.value,
                    }))
                  }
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
                      status: event.target.value as SerialStatus,
                    }))
                  }
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Pasif">Pasif</option>
                </select>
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
