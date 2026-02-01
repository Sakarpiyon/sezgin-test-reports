"use client";

import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { getProducts, type Product } from "@/services/products/productsService";
import {
    getReportTemplateOptions,
    type ReportTemplateOption,
} from "@/services/report-templates/reportTemplatesService";
import {
    createSerialBatch,
    getNextSerialNumber,
    getSerialRangeStats,
    getSerials,
    updateSerial,
    type SerialRecord,
} from "@/services/serials/serialsService";

type EntryRow = {
    id: string;
  productCode: string;
    quantity: number;
    startNumber: number | null;
    endNumber: number | null;
    manualStart: boolean;
    manualEnd: boolean;
};

type EditState = {
    serialNo: string;
  productionDate: string;
    productCode: string;
    templateCode: string | null;
};

const buildRowId = () => `row-${Date.now()}-${Math.random().toString(16).slice(2)}`;

const todayString = () => new Date().toISOString().slice(0, 10);

export function Serials() {
    const [products, setProducts] = useState<Product[]>([]);
    const [templates, setTemplates] = useState<ReportTemplateOption[]>([]);
    const [records, setRecords] = useState<SerialRecord[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [formError, setFormError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [mode, setMode] = useState<"single" | "batch">("single");
    const [productionDate, setProductionDate] = useState(todayString());
    const [yearPrefix, setYearPrefix] = useState(new Date().getFullYear().toString().slice(-2));
    const [baseNextNumber, setBaseNextNumber] = useState<number | null>(null);
    const [rows, setRows] = useState<EntryRow[]>([]);
    const [search, setSearch] = useState("");
    const [productFilter, setProductFilter] = useState("all");
    const [dateFrom, setDateFrom] = useState("");
    const [dateTo, setDateTo] = useState("");
    const [prefixFilter, setPrefixFilter] = useState("");
    const [rangeStart, setRangeStart] = useState<string>("");
    const [rangeEnd, setRangeEnd] = useState<string>("");
    const [rangeMin, setRangeMin] = useState<number | null>(null);
    const [rangeMax, setRangeMax] = useState<number | null>(null);
    const [editing, setEditing] = useState<EditState | null>(null);

    useEffect(() => {
        let isMounted = true;
        void (async () => {
            try {
                const [productsData, templatesData, recordsData] = await Promise.all([
                    getProducts(),
                    getReportTemplateOptions(),
                    getSerials({}),
                ]);
                if (!isMounted) return;
                setProducts(productsData);
                setTemplates(templatesData);
                setRecords(recordsData);
                if (!rows.length) {
                    setRows([
                        {
                  id: buildRowId(),
                  productCode: productsData[0]?.code ?? "",
                  quantity: 1,
                  startNumber: null,
                  endNumber: null,
                  manualStart: false,
                  manualEnd: false,
              },
          ]);
              }
          } catch (err) {
              if (!isMounted) return;
              setError(err instanceof Error ? err.message : "Yükleme başarısız");
          } finally {
              if (!isMounted) return;
              setIsLoading(false);
          }
      })();
      return () => {
          isMounted = false;
      };
  }, []);

    useEffect(() => {
        let isMounted = true;
        void (async () => {
            if (!yearPrefix) return;
            try {
                const result = await getNextSerialNumber(yearPrefix);
                if (!isMounted) return;
                setBaseNextNumber(result.nextNumber);
            } catch (err) {
                if (!isMounted) return;
                setError(err instanceof Error ? err.message : "Seri numarası alınamadı");
            }
        })();
        return () => {
            isMounted = false;
        };
  }, [yearPrefix]);

    useEffect(() => {
        if (!rows.length) return;
        if (!baseNextNumber) return;
        setRows((prev) => recalculateRows(prev, baseNextNumber));
    }, [baseNextNumber]);

    const recalculateRows = (input: EntryRow[], startFrom: number) => {
        let cursor = startFrom;
        return input.map((row) => {
            const nextRow = { ...row };
            if (!row.manualStart) {
                nextRow.startNumber = cursor;
            }
            const startNumber = nextRow.startNumber ?? cursor;
            if (!row.manualEnd) {
                nextRow.endNumber = Math.max(startNumber, startNumber + Math.max(row.quantity, 1) - 1);
            }
            const endNumber = nextRow.endNumber ?? startNumber;
            cursor = endNumber + 1;
            return nextRow;
        });
    };

    const templateLabel = (code?: string | null) =>
        templates.find((template) => template.code === code)?.name ?? code ?? "-";

    const productLabel = (code: string) =>
        products.find((product) => product.code === code)?.name ?? code;

    const refreshRecords = async () => {
        const filters = {
            search,
            productCode: productFilter === "all" ? undefined : productFilter,
            dateFrom: dateFrom || undefined,
            dateTo: dateTo || undefined,
            prefix: prefixFilter || undefined,
            startNumber: rangeStart ? Number(rangeStart) : undefined,
            endNumber: rangeEnd ? Number(rangeEnd) : undefined,
        };
        const data = await getSerials(filters);
        setRecords(data);
    };

    const refreshRangeStats = async () => {
        try {
            const stats = await getSerialRangeStats(prefixFilter || undefined);
            setRangeMin(stats.minNumber ?? null);
            setRangeMax(stats.maxNumber ?? null);
        } catch {
            setRangeMin(null);
            setRangeMax(null);
        }
    };

    useEffect(() => {
        if (isLoading) return;
        void refreshRecords();
    }, [search, productFilter, dateFrom, dateTo, prefixFilter, rangeStart, rangeEnd]);

    useEffect(() => {
        if (isLoading) return;
        void refreshRangeStats();
    }, [isLoading, prefixFilter]);

    const handleDateKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === " ") {
            event.preventDefault();
            setProductionDate(todayString());
            setYearPrefix(new Date().getFullYear().toString().slice(-2));
        }
  };

    const updateRow = (rowId: string, updater: (row: EntryRow) => EntryRow) => {
        setRows((prev) => {
            const next = prev.map((row) => (row.id === rowId ? updater(row) : row));
            return baseNextNumber ? recalculateRows(next, baseNextNumber) : next;
    });
  };

    const addRow = () => {
        setRows((prev) => {
            const next = [
                ...prev,
                {
                    id: buildRowId(),
                    productCode: products[0]?.code ?? "",
                    quantity: 1,
                    startNumber: null,
                    endNumber: null,
                    manualStart: false,
                    manualEnd: false,
                },
            ];
            return baseNextNumber ? recalculateRows(next, baseNextNumber) : next;
        });
  };

    const removeRow = (rowId: string) => {
        setRows((prev) => {
            const next = prev.filter((row) => row.id !== rowId);
            return baseNextNumber && next.length ? recalculateRows(next, baseNextNumber) : next;
        });
    };

    const handleSave = async () => {
        setFormError(null);
        if (!productionDate || !yearPrefix) {
            setFormError("Tarih ve yıl ön eki zorunlu.");
            return;
        }
      if (!rows.length) {
          setFormError("En az bir satır ekleyin.");
      return;
    }

      const invalid = rows.find(
          (row) =>
              !row.productCode ||
              !row.quantity ||
              !row.startNumber ||
              !row.endNumber
    );
      if (invalid) {
          setFormError("Tüm satırlarda ürün, adet ve seri aralığı zorunlu.");
      return;
    }

      setConfirmOpen(true);
  };

    const confirmSave = async () => {
        setIsSaving(true);
        setFormError(null);
        try {
            const payload = {
                productionDate,
                yearPrefix,
                rows: rows.map((row) => ({
                    productCode: row.productCode,
                    quantity: row.quantity,
                    startNumber: row.startNumber ?? 0,
                    endNumber: row.endNumber ?? 0,
                })),
            };
            await createSerialBatch(payload);
            await refreshRecords();
            const nextResult = await getNextSerialNumber(yearPrefix);
            setBaseNextNumber(nextResult.nextNumber);
            setRows((prev) => recalculateRows(prev, nextResult.nextNumber));
            setConfirmOpen(false);
        } catch (err) {
            const message = err instanceof Error ? err.message : "Kayıt başarısız";
            const details = (err as Error & { details?: unknown }).details;
            if (Array.isArray(details) && details.length) {
                setFormError(`${message} Çakışan seri(ler): ${details.slice(0, 5).join(", ")}${details.length > 5 ? "..." : ""}`);
            } else {
                setFormError(message);
            }
        } finally {
            setIsSaving(false);
        }
  };

    const totalCount = rows.reduce((sum, row) => sum + Math.max(row.quantity || 0, 0), 0);

    const visibleRecords = useMemo(() => records, [records]);

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
                  <h1 className="text-xl font-semibold">Test Raporları Yönetimi</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
                      Seri numaralarını güvenli şekilde ardışık oluşturun ve test raporu atayın.
          </p>
        </div>
              <div className="inline-flex rounded-lg border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900">
                  <button
                      type="button"
                      onClick={() => setMode("single")}
                      className={`rounded-md px-3 py-1.5 text-sm font-semibold ${mode === "single"
                              ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900"
                              : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                          }`}
                  >
                      Tekli Giriş
                  </button>
                  <button
                      type="button"
                      onClick={() => setMode("batch")}
                      className={`rounded-md px-3 py-1.5 text-sm font-semibold ${mode === "batch"
                              ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900"
                              : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                          }`}
                  >
                      Toplu Giriş
                  </button>
              </div>
      </header>

          {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-200">
                  {error}
              </div>
          )}

          <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
              <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-1">
                      <label className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                          Kayıt Tarihi
                      </label>
                      <input
                          type="date"
                          value={productionDate}
                          onChange={(event) => {
                              const value = event.target.value;
                              setProductionDate(value);
                              if (value) {
                                  setYearPrefix(value.slice(2, 4));
                              }
                          }}
                          onKeyDown={handleDateKeyDown}
                          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                      />
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          Boşluk tuşu: bugünün tarihi
                      </p>
                  </div>
                  <div className="space-y-1">
                      <label className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                          Yıl Ön Eki
                      </label>
                      <input
                          value={yearPrefix}
                          onChange={(event) => setYearPrefix(event.target.value.replace(/\D/g, "").slice(0, 2))}
                          placeholder="26"
                          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                      />
                  </div>
                  <div className="rounded-lg border border-dashed border-zinc-200 bg-zinc-50 px-4 py-2 text-sm text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
                      Son seri: {baseNextNumber ? `${yearPrefix}/${baseNextNumber - 1}` : "-"}
                      <br />
                      Yeni seri başlangıcı: {baseNextNumber ? `${yearPrefix}/${baseNextNumber}` : "-"}
                  </div>
              </div>

              <div className="mt-6 space-y-4">
                  {rows.map((row, index) => (
                      <div
                          key={row.id}
                          className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-950"
                      >
                          <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="text-sm font-semibold text-zinc-700 dark:text-zinc-200">
                                  Satır {index + 1}
                              </div>
                              <div className="flex items-center gap-2">
                                  {mode === "batch" && rows.length > 1 && (
                                      <button
                                          type="button"
                                          onClick={() => removeRow(row.id)}
                                          className="rounded-md border border-red-200 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:text-red-300 dark:hover:bg-red-900/30"
                                      >
                                          Satırı Sil
                                      </button>
                                  )}
                              </div>
                          </div>
                          <div className="mt-4 grid gap-3 md:grid-cols-6">
                              <div className="space-y-1 md:col-span-2">
                                  <label className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                                      Ürün
                                  </label>
                                  <select
                                      value={row.productCode}
                                      onChange={(event) => {
                                          const value = event.target.value;
                                          updateRow(row.id, (prev) => {
                                              return {
                                                  ...prev,
                                                  productCode: value,
                                              };
                                          });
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
                                  <label className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                                      Adet
                                  </label>
                                  <input
                                      type="number"
                                      min={1}
                                      value={row.quantity}
                                      onChange={(event) =>
                                          updateRow(row.id, (prev) => ({
                                              ...prev,
                                              quantity: Math.max(1, Number(event.target.value) || 1),
                                          }))
                                      }
                                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                                  />
                              </div>
                              <div className="space-y-1">
                                  <label className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                                      Başlangıç
                                  </label>
                                  <input
                                      type="number"
                                      value={row.startNumber ?? ""}
                                      onChange={(event) =>
                                          updateRow(row.id, (prev) => ({
                                              ...prev,
                                              startNumber: Number(event.target.value) || null,
                                              manualStart: true,
                                          }))
                                      }
                                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-amber-300 dark:focus:ring-amber-900/40"
                                  />
                                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                      {row.startNumber ? `${yearPrefix}/${row.startNumber}` : "-"}
                                  </p>
                              </div>
                              <div className="space-y-1">
                                  <label className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                                      Bitiş
                                  </label>
                                  <input
                                      type="number"
                                      value={row.endNumber ?? ""}
                                      onChange={(event) =>
                                          updateRow(row.id, (prev) => ({
                                              ...prev,
                                              endNumber: Number(event.target.value) || null,
                                              manualEnd: true,
                                          }))
                                      }
                                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-amber-300 dark:focus:ring-amber-900/40"
                                  />
                                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                      {row.endNumber ? `${yearPrefix}/${row.endNumber}` : "-"}
                                  </p>
                              </div>
                          </div>
                      </div>
                  ))}

                  {mode === "batch" && (
                      <button
                          type="button"
                          onClick={addRow}
                          className="inline-flex items-center justify-center rounded-lg border border-zinc-200 px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                      >
                          Satır Ekle
                      </button>
                  )}
              </div>

              {formError && (
                  <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-200">
                      {formError}
                  </div>
              )}

              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                  <div className="text-sm text-zinc-500 dark:text-zinc-400">
                      Toplam üretim: <span className="font-semibold">{totalCount}</span> adet
                  </div>
                  <button
                      type="button"
                      onClick={handleSave}
                      className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
                  >
                      Kaydet
                  </button>
              </div>
          </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <div className="grid gap-2 lg:grid-cols-[1.2fr_0.9fr_1fr]">
                    <div className="space-y-1">
                        <label className="text-[11px] font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                            Seri aralığı
                        </label>
                        <div className="grid grid-cols-[44px_1fr_1fr] gap-2">
                            <input
                                value={prefixFilter}
                                onChange={(event) => setPrefixFilter(event.target.value.replace(/\D/g, "").slice(0, 2))}
                                placeholder="26"
                                className="w-11 rounded-lg border border-zinc-300 bg-white px-2 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                            />
                            <input
                                value={rangeStart}
                                onChange={(event) => {
                                    const value = event.target.value.replace(/\D/g, "");
                                    if (!value) {
                                        setRangeStart("");
                                        setRangeEnd("");
                                        return;
                                    }
                                    const maxDigits = rangeMax != null ? `${rangeMax}`.length : null;
                                    if (maxDigits != null && value.length > maxDigits) {
                                        return;
                                    }
                                    const nextNumber = Number(value);
                                    const minText = rangeMin != null ? `${rangeMin}` : "";
                                    const maxText = rangeMax != null ? `${rangeMax}` : "";
                                    if (rangeMax != null && nextNumber > rangeMax) {
                                        setRangeStart(maxText);
                                        setRangeEnd(maxText);
                                        return;
                                    }
                                    if (
                                        rangeMin != null &&
                                        nextNumber < rangeMin &&
                                        value.length >= minText.length
                                    ) {
                                        setRangeStart(minText);
                                        setRangeEnd(minText);
                                        return;
                                    }
                                    setRangeStart(value);
                                    setRangeEnd(value);
                                }}
                                onBlur={() => {
                                    if (!rangeStart) return;
                                    let nextValue = Number(rangeStart);
                                    if (rangeMin != null && nextValue < rangeMin) nextValue = rangeMin;
                                    if (rangeMax != null && nextValue > rangeMax) nextValue = rangeMax;
                                    setRangeStart(`${nextValue}`);
                                    setRangeEnd((prev) => {
                                        if (!prev) return `${nextValue}`;
                                        const endValue = Number(prev);
                                        if (endValue < nextValue) return `${nextValue}`;
                                        return prev;
                                    });
                                }}
                                placeholder={rangeMin != null ? `${rangeMin}` : "493018"}
                                className="min-w-0 rounded-lg border border-zinc-300 bg-white px-2 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                                inputMode="numeric"
                            />
                            <input
                                value={rangeEnd}
                                onChange={(event) => {
                                    const value = event.target.value.replace(/\D/g, "");
                                    if (!value) {
                                        setRangeEnd("");
                                        return;
                                    }
                                    const maxDigits = rangeMax != null ? `${rangeMax}`.length : null;
                                    if (maxDigits != null && value.length > maxDigits) {
                                        return;
                                    }
                                    const nextNumber = Number(value);
                                    const startNumber = Number(rangeStart || 0);
                                    const startText = startNumber ? `${startNumber}` : "";
                                    const maxText = rangeMax != null ? `${rangeMax}` : "";
                                    if (rangeMax != null && nextNumber > rangeMax) {
                                        setRangeEnd(maxText);
                                        return;
                                    }
                                    if (
                                        startNumber &&
                                        nextNumber < startNumber &&
                                        value.length >= startText.length
                                    ) {
                                        setRangeEnd(startText);
                                        return;
                                    }
                                    setRangeEnd(value);
                                }}
                                onBlur={() => {
                                    if (!rangeEnd) return;
                                    let nextValue = Number(rangeEnd);
                                    const startNumber = Number(rangeStart || 0);
                                    if (rangeMin != null && nextValue < rangeMin) nextValue = rangeMin;
                                    if (rangeMax != null && nextValue > rangeMax) nextValue = rangeMax;
                                    if (startNumber && nextValue < startNumber) nextValue = startNumber;
                                    setRangeEnd(`${nextValue}`);
                                }}
                                placeholder={rangeMax != null ? `${rangeMax}` : "493077"}
                                className="min-w-0 rounded-lg border border-zinc-300 bg-white px-2 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                                inputMode="numeric"
                            />
                        </div>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            {rangeMin != null && rangeMax != null
                                ? `${rangeMin} - ${rangeMax} aralığında giriş yapın.`
                                : "Seri aralığı otomatik doldurulur."}
                        </p>
                    </div>
                    <div className="space-y-1">
                        <label className="text-[11px] font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                            Ürün
                        </label>
                        <select
                            value={productFilter}
                            onChange={(event) => setProductFilter(event.target.value)}
                            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                        >
                            <option value="all">Tümü</option>
                            {products.map((product) => (
                                <option key={product.code} value={product.code}>
                                    {product.code}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="space-y-1">
                        <label className="text-[11px] font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                            Tarih aralığı
                        </label>
                        <div className="flex gap-2">
                            <input
                                type="date"
                                value={dateFrom}
                                onChange={(event) => setDateFrom(event.target.value)}
                                className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-2 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                            />
                            <input
                                type="date"
                                value={dateTo}
                                onChange={(event) => setDateTo(event.target.value)}
                                className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-2 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                            />
                        </div>
                    </div>
                </div>
            </div>

      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
            <thead className="bg-zinc-50 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
              <tr>
                <th className="px-4 py-3">Seri Numarası</th>
                              <th className="px-4 py-3">Ürün</th>
                              <th className="px-4 py-3">Şablon</th>
                              <th className="px-4 py-3">Üretim Tarihi</th>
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
                              visibleRecords.map((record) => (
                                  <tr key={record.serialNo} className="hover:bg-zinc-50 dark:hover:bg-zinc-950">
                                      <td className="px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                            {record.serialNo}
                        </td>
                        <td className="px-4 py-3 text-zinc-700 dark:text-zinc-200">
                            {record.productCode} - {record.productName || productLabel(record.productCode)}
                        </td>
                        <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">
                            {templateLabel(record.reportTemplateCode)}
                        </td>
                        <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">
                            {record.productionDate}
                        </td>
                        <td className="px-4 py-3">
                            <button
                                type="button"
                                onClick={() =>
                                    setEditing({
                                        serialNo: record.serialNo,
                                        productionDate: record.productionDate,
                                        productCode: record.productCode,
                                        templateCode: record.reportTemplateCode,
                                    })
                                }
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
                        </td>
                    </tr>
                ))
                          )}
                          {!isLoading && !visibleRecords.length && (
                              <tr>
                                  <td className="px-4 py-6 text-sm text-zinc-500" colSpan={5}>
                                      Kayıt bulunamadı.
                                  </td>
                              </tr>
                          )}
                      </tbody>
                  </table>
              </div>
          </div>

          {confirmOpen && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
                  <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-900">
                      <h2 className="text-lg font-semibold">Kayıtları onayla</h2>
                      <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
                          {totalCount} adet seri kaydı oluşturulacak. Onaylıyor musunuz?
                      </p>
                      <div className="mt-6 flex justify-end gap-3">
                          <button
                              type="button"
                              onClick={() => setConfirmOpen(false)}
                              className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                          >
                              Vazgeç
                          </button>
                          <button
                              type="button"
                              onClick={confirmSave}
                              disabled={isSaving}
                              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-70 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
                          >
                              {isSaving ? "Kaydediliyor..." : "Onayla"}
                          </button>
                      </div>
                  </div>
              </div>
          )}

          {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-900">
            <div className="flex items-start justify-between">
              <div>
                              <h2 className="text-lg font-semibold">Seri Güncelle</h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                                  {editing.serialNo}
                </p>
              </div>
              <button
                type="button"
                              onClick={() => setEditing(null)}
                className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
              >
                ✕
              </button>
                      </div>
            <div className="mt-6 grid gap-4">
              <div className="space-y-1">
                              <label className="text-sm font-medium">Üretim Tarihi</label>
                <input
                                  type="date"
                                  value={editing.productionDate}
                  onChange={(event) =>
                      setEditing((prev) => (prev ? { ...prev, productionDate: event.target.value } : prev))
                  }
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Ürün</label>
                <select
                                  value={editing.productCode}
                                  onChange={(event) =>
                                      setEditing((prev) => (prev ? { ...prev, productCode: event.target.value } : prev))
                                  }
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
                              <label className="text-sm font-medium">Şablon</label>
                              <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
                                  {templateLabel(editing.templateCode)}
                              </div>
              </div>
            </div>
                      <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                              onClick={() => setEditing(null)}
                className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Vazgeç
              </button>
              <button
                type="button"
                              onClick={async () => {
                                  if (!editing) return;
                                  try {
                                      await updateSerial(editing.serialNo, {
                                          productionDate: editing.productionDate,
                                          productCode: editing.productCode,
                                      });
                                      await refreshRecords();
                                      setEditing(null);
                                  } catch (err) {
                                      setError(err instanceof Error ? err.message : "Güncelleme başarısız");
                                  }
                              }}
                className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
              >
                              Kaydet
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
