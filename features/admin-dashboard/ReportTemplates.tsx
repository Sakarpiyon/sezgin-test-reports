"use client";

import { useMemo, useState } from "react";

type TemplateStatus = "Aktif" | "Pasif";

type ReportTemplate = {
  id: string;
  code: string;
  name: string;
  description: string;
  status: TemplateStatus;
};

const initialTemplates: ReportTemplate[] = [
  {
    id: "rep-1",
    code: "REP-01",
    name: "Standart Test Raporu",
    description: "Genel amaçlı rapor şablonu",
    status: "Aktif",
  },
  {
    id: "rep-2",
    code: "REP-02",
    name: "Detaylı Test Raporu",
    description: "Genişletilmiş test çıktısı",
    status: "Pasif",
  },
  {
    id: "rep-3",
    code: "REP-03",
    name: "Hızlı Doğrulama Raporu",
    description: "Özet doğrulama raporu",
    status: "Aktif",
  },
];

type TemplateFormState = {
  code: string;
  name: string;
  description: string;
  status: TemplateStatus;
};

const defaultFormState: TemplateFormState = {
  code: "",
  name: "",
  description: "",
  status: "Aktif",
};

export function ReportTemplates() {
  const [templates, setTemplates] = useState<ReportTemplate[]>(initialTemplates);
  const [isOpen, setIsOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<TemplateFormState>(defaultFormState);

  const isEditing = useMemo(() => editingId !== null, [editingId]);

  const openForCreate = () => {
    setEditingId(null);
    setForm(defaultFormState);
    setIsOpen(true);
  };

  const openForEdit = (template: ReportTemplate) => {
    setEditingId(template.id);
    setForm({
      code: template.code,
      name: template.name,
      description: template.description,
      status: template.status,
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
      setTemplates((prev) =>
        prev.map((item) =>
          item.id === editingId ? { ...item, ...form } : item
        )
      );
      closeModal();
      return;
    }

    const newTemplate: ReportTemplate = {
      id: `rep-${Date.now()}`,
      code: form.code,
      name: form.name,
      description: form.description,
      status: form.status,
    };
    setTemplates((prev) => [newTemplate, ...prev]);
    closeModal();
  };

  const handleDelete = (template: ReportTemplate) => {
    const confirmed = window.confirm(
      `${template.name} şablonunu silmek istiyor musunuz?`
    );
    if (!confirmed) {
      return;
    }
    setTemplates((prev) => prev.filter((item) => item.id !== template.id));
  };

  const toggleStatus = (template: ReportTemplate) => {
    setTemplates((prev) =>
      prev.map((item) =>
        item.id === template.id
          ? {
              ...item,
              status: item.status === "Aktif" ? "Pasif" : "Aktif",
            }
          : item
      )
    );
  };

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold">Test Rapor Şablonları</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Şablon meta bilgilerini yönetin.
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

      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
            <thead className="bg-zinc-50 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
              <tr>
                <th className="px-4 py-3">Şablon Kodu</th>
                <th className="px-4 py-3">Şablon Adı</th>
                <th className="px-4 py-3">Açıklama</th>
                <th className="px-4 py-3">Durum</th>
                <th className="px-4 py-3">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {templates.map((template) => (
                <tr
                  key={template.id}
                  className="hover:bg-zinc-50 dark:hover:bg-zinc-950"
                >
                  <td className="px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                    {template.code}
                  </td>
                  <td className="px-4 py-3 text-zinc-700 dark:text-zinc-200">
                    {template.name}
                  </td>
                  <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">
                    {template.description}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleStatus(template)}
                      className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${
                        template.status === "Aktif"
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
                        className="rounded-md border border-zinc-200 px-3 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                      >
                        Düzenle
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(template)}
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
                  {isEditing ? "Şablon Düzenle" : "Yeni Şablon"}
                </h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  Şablon bilgilerini güncelleyin.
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
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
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
              <div className="space-y-1">
                <label className="text-sm font-medium">Durum</label>
                <select
                  value={form.status}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      status: event.target.value as TemplateStatus,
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
