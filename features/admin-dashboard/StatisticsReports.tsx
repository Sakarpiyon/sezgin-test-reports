"use client";

import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { getBrands, type Brand } from "@/services/brands/brandsService";
import { getProducts, type Product } from "@/services/products/productsService";
import { getUsers, type AdminUser } from "@/services/users/usersService";
import {
  getProductionReports,
  type ProductionReportItem,
} from "@/services/serials/productionReportsService";
import {
  getViewReports,
  type ViewReportItem,
} from "@/services/logs/viewReportsService";

export type StatisticsPreset = {
  mode: "recent-views" | "recent-views-all" | "recent-productions";
};

type StatisticsReportsProps = {
  preset?: StatisticsPreset | null;
  onPresetApplied?: () => void;
};

export function StatisticsReports({
  preset,
  onPresetApplied,
}: StatisticsReportsProps) {
  const [activeTab, setActiveTab] = useState<"production" | "views">("views");
  const [brandOptions, setBrandOptions] = useState<Brand[]>([]);
  const [productOptions, setProductOptions] = useState<Product[]>([]);
  const [userOptions, setUserOptions] = useState<AdminUser[]>([]);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [productFilter, setProductFilter] = useState("all");
  const [brandFilter, setBrandFilter] = useState("all");
  const [userFilter, setUserFilter] = useState("all");
  const [reportItems, setReportItems] = useState<ProductionReportItem[]>([]);
  const [reportTotal, setReportTotal] = useState<number>(0);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [viewDateFrom, setViewDateFrom] = useState("");
  const [viewDateTo, setViewDateTo] = useState("");
  const [viewSerial, setViewSerial] = useState("");
  const [viewLocale, setViewLocale] = useState("all");
  const [viewStatus, setViewStatus] = useState<"success" | "failed" | "all">(
    "success"
  );
  const [viewProductFilter, setViewProductFilter] = useState("all");
  const [viewBrandFilter, setViewBrandFilter] = useState("all");
  const [viewItems, setViewItems] = useState<ViewReportItem[]>([]);
  const [viewTotal, setViewTotal] = useState<number>(0);
  const [viewLoading, setViewLoading] = useState(false);
  const [viewError, setViewError] = useState<string | null>(null);
  const [viewPage, setViewPage] = useState(1);
  const [viewPageSize, setViewPageSize] = useState(25);

  useEffect(() => {
    let isMounted = true;
    void (async () => {
      const [products, brands, adminUsers] = await Promise.all([
        getProducts(),
        getBrands(),
        getUsers(),
      ]);
      if (!isMounted) return;
      setProductOptions(products);
      setBrandOptions(brands);
      setUserOptions(adminUsers);
    })();
    return () => {
      isMounted = false;
    };
  }, []);

  const brandMap = useMemo(
    () => new Map(brandOptions.map((brand) => [brand.id, brand.name])),
    [brandOptions]
  );

  const userMap = useMemo(
    () =>
      new Map(
        userOptions.map((user) => [user.id, user.name || user.email])
      ),
    [userOptions]
  );

  const productMap = useMemo(
    () => new Map(productOptions.map((product) => [product.code, product.name])),
    [productOptions]
  );

  const totalPages = Math.max(1, Math.ceil(reportTotal / pageSize));
  const viewTotalPages = Math.max(1, Math.ceil(viewTotal / viewPageSize));

  const loadProductionReports = async (
    nextPage = page,
    overrides?: Partial<{
      dateFrom: string;
      dateTo: string;
      productFilter: string;
      brandFilter: string;
      userFilter: string;
      pageSize: number;
    }>
  ) => {
    try {
      setReportLoading(true);
      setReportError(null);
      const safePage = Math.max(1, nextPage);
      const effectiveDateFrom = overrides?.dateFrom ?? dateFrom;
      const effectiveDateTo = overrides?.dateTo ?? dateTo;
      const effectiveProductFilter = overrides?.productFilter ?? productFilter;
      const effectiveBrandFilter = overrides?.brandFilter ?? brandFilter;
      const effectiveUserFilter = overrides?.userFilter ?? userFilter;
      const effectivePageSize = overrides?.pageSize ?? pageSize;
      const offset = (safePage - 1) * effectivePageSize;
      const response = await getProductionReports({
        dateFrom: effectiveDateFrom || undefined,
        dateTo: effectiveDateTo || undefined,
        productCode:
          effectiveProductFilter === "all" ? undefined : effectiveProductFilter,
        brandId: effectiveBrandFilter === "all" ? undefined : effectiveBrandFilter,
        userId: effectiveUserFilter === "all" ? undefined : effectiveUserFilter,
        limit: effectivePageSize,
        offset,
      });
      setReportItems(response.items);
      setReportTotal(response.total);
      setPage(safePage);
      if (overrides?.pageSize) {
        setPageSize(overrides.pageSize);
      }
      if (overrides) {
        if (overrides.dateFrom !== undefined) setDateFrom(overrides.dateFrom);
        if (overrides.dateTo !== undefined) setDateTo(overrides.dateTo);
        if (overrides.productFilter !== undefined)
          setProductFilter(overrides.productFilter);
        if (overrides.brandFilter !== undefined)
          setBrandFilter(overrides.brandFilter);
        if (overrides.userFilter !== undefined)
          setUserFilter(overrides.userFilter);
      }
    } catch (err) {
      setReportError(err instanceof Error ? err.message : "Rapor alınamadı");
    } finally {
      setReportLoading(false);
    }
  };

  const loadViewReports = async (
    nextPage = viewPage,
    overrides?: Partial<{
      viewDateFrom: string;
      viewDateTo: string;
      viewSerial: string;
      viewLocale: string;
      viewStatus: "success" | "failed" | "all";
      viewProductFilter: string;
      viewBrandFilter: string;
      viewPageSize: number;
    }>
  ) => {
    try {
      setViewLoading(true);
      setViewError(null);
      const safePage = Math.max(1, nextPage);
      const effectiveDateFrom = overrides?.viewDateFrom ?? viewDateFrom;
      const effectiveDateTo = overrides?.viewDateTo ?? viewDateTo;
      const effectiveSerial = overrides?.viewSerial ?? viewSerial;
      const effectiveLocale = overrides?.viewLocale ?? viewLocale;
      const effectiveStatus = overrides?.viewStatus ?? viewStatus;
      const effectiveProductFilter =
        overrides?.viewProductFilter ?? viewProductFilter;
      const effectiveBrandFilter = overrides?.viewBrandFilter ?? viewBrandFilter;
      const effectivePageSize = overrides?.viewPageSize ?? viewPageSize;
      const offset = (safePage - 1) * effectivePageSize;
      const filters = {
        dateFrom: effectiveDateFrom || undefined,
        dateTo: effectiveDateTo || undefined,
        serial: effectiveSerial || undefined,
        locale: effectiveLocale === "all" ? undefined : effectiveLocale,
        status: effectiveStatus,
        productCode:
          effectiveProductFilter === "all" ? undefined : effectiveProductFilter,
        brandId:
          effectiveBrandFilter === "all" ? undefined : effectiveBrandFilter,
      };
      const response = await getViewReports({
        ...filters,
        limit: effectivePageSize,
        offset,
      });
      setViewItems(response.items);
      setViewTotal(response.total);
      setViewPage(safePage);
      if (overrides?.viewPageSize) {
        setViewPageSize(overrides.viewPageSize);
      }
      if (overrides) {
        if (overrides.viewDateFrom !== undefined)
          setViewDateFrom(overrides.viewDateFrom);
        if (overrides.viewDateTo !== undefined)
          setViewDateTo(overrides.viewDateTo);
        if (overrides.viewSerial !== undefined)
          setViewSerial(overrides.viewSerial);
        if (overrides.viewLocale !== undefined)
          setViewLocale(overrides.viewLocale);
        if (overrides.viewStatus !== undefined)
          setViewStatus(overrides.viewStatus);
        if (overrides.viewProductFilter !== undefined)
          setViewProductFilter(overrides.viewProductFilter);
        if (overrides.viewBrandFilter !== undefined)
          setViewBrandFilter(overrides.viewBrandFilter);
      }
    } catch (err) {
      setViewError(err instanceof Error ? err.message : "Rapor alınamadı");
    } finally {
      setViewLoading(false);
    }
  };

  useEffect(() => {
    if (!preset) return;
    if (preset.mode === "recent-views") {
      setActiveTab("views");
      setViewPage(1);
      void loadViewReports(1, {
        viewDateFrom: "",
        viewDateTo: "",
        viewSerial: "",
        viewLocale: "all",
        viewStatus: "success",
        viewProductFilter: "all",
        viewBrandFilter: "all",
        viewPageSize: 25,
      });
    }
    if (preset.mode === "recent-views-all") {
      setActiveTab("views");
      setViewPage(1);
      void loadViewReports(1, {
        viewDateFrom: "",
        viewDateTo: "",
        viewSerial: "",
        viewLocale: "all",
        viewStatus: "all",
        viewProductFilter: "all",
        viewBrandFilter: "all",
        viewPageSize: 25,
      });
    }
    if (preset.mode === "recent-productions") {
      setActiveTab("production");
      setPage(1);
      void loadProductionReports(1, {
        dateFrom: "",
        dateTo: "",
        productFilter: "all",
        brandFilter: "all",
        userFilter: "all",
        pageSize: 25,
      });
    }
    onPresetApplied?.();
  }, [loadProductionReports, loadViewReports, onPresetApplied, preset]);

  const handleExportProductionReports = () => {
    const rows = reportItems.map((row) => ({
      "Seri No": row.serialNo,
      "Üretim Tarihi": row.productionDate ?? "",
      "Ürün Kodu": row.productCode ?? "",
      "Ürün Adı": row.productName ?? "",
      "Marka": row.brandId ? brandMap.get(row.brandId) ?? row.brandId : "",
      "Kullanıcı": row.createdBy
        ? userMap.get(row.createdBy) ?? row.createdBy
        : "",
      "Oluşturma": row.createdAt ?? "",
    }));
    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "SeriUretim");
    const date = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(workbook, `seri-uretim-raporu-${date}.xlsx`);
  };

  const handleExportViewReports = () => {
    const rows = viewItems.map((row) => ({
      Seri: row.serial,
      Dil: row.locale,
      "Ürün Kodu": row.productCode ?? "",
      "Ürün Adı": row.productName ?? "",
      Marka: row.brandName ?? row.brandId ?? "",
      "Görüntülenme": row.createdAt ?? "",
    }));
    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Goruntuleme");
    const date = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(workbook, `goruntuleme-raporu-${date}.xlsx`);
  };

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-xl font-semibold">İstatistik Raporları</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Kullanım ve sorgu istatistiklerinin özet görünümü.
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-800">
        <div className="inline-flex rounded-full bg-zinc-100 p-1 text-sm dark:bg-zinc-800">
          <button
            type="button"
            onClick={() => setActiveTab("production")}
            className={`px-4 py-1.5 text-xs font-semibold transition ${activeTab === "production"
                ? "rounded-full bg-white text-zinc-900 shadow-sm dark:bg-zinc-900 dark:text-zinc-100"
                : "rounded-full text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white"
              }`}
          >
            Seri Üretim Raporu
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("views")}
            className={`px-4 py-1.5 text-xs font-semibold transition ${activeTab === "views"
                ? "rounded-full bg-white text-zinc-900 shadow-sm dark:bg-zinc-900 dark:text-zinc-100"
                : "rounded-full text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white"
              }`}
          >
            Görüntüleme Raporu
          </button>
        </div>
      </div>

      {activeTab === "production" && (
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Seri Üretim Raporu
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Tarih, kullanıcı, ürün ve marka bazlı üretim listesi.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportProductionReports}
                className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
              >
                Excel'e Aktar
              </button>
              <button
                type="button"
                onClick={() => loadProductionReports(1)}
                className="inline-flex items-center justify-center rounded-lg bg-zinc-800 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
              >
                Listele
              </button>
            </div>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                Başlangıç
              </label>
              <input
                type="date"
                value={dateFrom}
                onChange={(event) => setDateFrom(event.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                Bitiş
              </label>
              <input
                type="date"
                value={dateTo}
                onChange={(event) => setDateTo(event.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                Kullanıcı
              </label>
              <select
                value={userFilter}
                onChange={(event) => setUserFilter(event.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
              >
                <option value="all">Tümü</option>
                {userOptions.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name || user.email}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                Ürün
              </label>
              <select
                value={productFilter}
                onChange={(event) => setProductFilter(event.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
              >
                <option value="all">Tümü</option>
                {productOptions.map((product) => (
                  <option key={product.code} value={product.code}>
                    {product.code} - {product.name}
                  </option>
                ))}
              </select>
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
                {brandOptions.map((brand) => (
                  <option key={brand.id} value={brand.id}>
                    {brand.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-4 text-xs text-zinc-500 dark:text-zinc-400">
            Toplam: {reportTotal}
          </div>

          {reportError && (
            <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-200">
              {reportError}
            </div>
          )}

          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
              <thead className="bg-zinc-50 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
                <tr>
                  <th className="px-3 py-2">Seri No</th>
                  <th className="px-3 py-2">Tarih</th>
                  <th className="px-3 py-2">Ürün</th>
                  <th className="px-3 py-2">Marka</th>
                  <th className="px-3 py-2">Kullanıcı</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {reportLoading ? (
                  <tr>
                    <td className="px-3 py-4 text-sm text-zinc-500" colSpan={5}>
                      Yükleniyor...
                    </td>
                  </tr>
                ) : reportItems.length ? (
                  reportItems.map((row) => (
                    <tr key={`${row.serialNo}-${row.createdAt ?? ""}`}>
                      <td className="px-3 py-2 font-medium text-zinc-900 dark:text-zinc-100">
                        {row.serialNo}
                      </td>
                      <td className="px-3 py-2 text-zinc-600 dark:text-zinc-300">
                        {row.productionDate ?? "-"}
                      </td>
                      <td className="px-3 py-2 text-zinc-600 dark:text-zinc-300">
                        {row.productCode} {row.productName ? `- ${row.productName}` : ""}
                      </td>
                      <td className="px-3 py-2 text-zinc-600 dark:text-zinc-300">
                        {row.brandId ? brandMap.get(row.brandId) ?? row.brandId : "-"}
                      </td>
                      <td className="px-3 py-2 text-zinc-600 dark:text-zinc-300">
                        {row.createdBy ? userMap.get(row.createdBy) ?? row.createdBy : "-"}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="px-3 py-4 text-sm text-zinc-500" colSpan={5}>
                      Kayıt bulunamadı.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-zinc-600 dark:text-zinc-300">
            <div className="flex items-center gap-2">
              <span>Sayfa</span>
              <strong className="text-zinc-900 dark:text-zinc-100">{page}</strong>
              <span>/ {totalPages}</span>
          </div>
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                Satır
              </label>
              <select
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));
                  setPage(1);
                }}
                className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-950"
              >
                {[10, 25, 50, 100].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
              ))}
              </select>
              <button
                type="button"
                onClick={() => loadProductionReports(page - 1)}
                disabled={page <= 1 || reportLoading}
                className="rounded-md border border-zinc-200 px-3 py-1 text-sm font-medium text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Önceki
              </button>
              <button
                type="button"
                onClick={() => loadProductionReports(page + 1)}
                disabled={page >= totalPages || reportLoading}
                className="rounded-md border border-zinc-200 px-3 py-1 text-sm font-medium text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Sonraki
              </button>
            </div>
          </div>
      </div>
      )}

      {activeTab === "views" && (
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Görüntüleme Raporu
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Seri görüntüleme kayıtları (ziyaretçi sorguları).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportViewReports}
                className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
              >
                Excel'e Aktar
              </button>
              <button
                type="button"
                onClick={() => loadViewReports(1)}
                className="inline-flex items-center justify-center rounded-lg bg-zinc-800 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
              >
                Listele
              </button>
            </div>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-3 lg:grid-cols-7">
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                Başlangıç
              </label>
              <input
                type="date"
                value={viewDateFrom}
                onChange={(event) => setViewDateFrom(event.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                Bitiş
              </label>
              <input
                type="date"
                value={viewDateTo}
                onChange={(event) => setViewDateTo(event.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                Seri No
              </label>
              <input
                type="text"
                value={viewSerial}
                onChange={(event) => setViewSerial(event.target.value)}
                placeholder="TR-0001"
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                Dil
              </label>
              <select
                value={viewLocale}
                onChange={(event) => setViewLocale(event.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
              >
                <option value="all">Tümü</option>
                <option value="tr">TR</option>
                <option value="en">EN</option>
                <option value="de">DE</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                Durum
              </label>
              <select
                value={viewStatus}
                onChange={(event) =>
                  setViewStatus(event.target.value as "success" | "failed" | "all")
                }
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
              >
                <option value="success">Başarılı</option>
                <option value="failed">Başarısız</option>
                <option value="all">Tümü</option>
              </select>
          </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                Ürün
              </label>
              <select
                value={viewProductFilter}
                onChange={(event) => setViewProductFilter(event.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
              >
                <option value="all">Tümü</option>
                {productOptions.map((product) => (
                  <option key={product.code} value={product.code}>
                    {product.code} - {product.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                Marka
              </label>
              <select
                value={viewBrandFilter}
                onChange={(event) => setViewBrandFilter(event.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
              >
                <option value="all">Tümü</option>
                {brandOptions.map((brand) => (
                  <option key={brand.id} value={brand.id}>
                    {brand.name}
                  </option>
              ))}
              </select>
          </div>
        </div>

          <div className="mt-4 text-xs text-zinc-500 dark:text-zinc-400">
            Toplam: {viewTotal}
          </div>

          {viewError && (
            <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-200">
              {viewError}
            </div>
          )}

          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
              <thead className="bg-zinc-50 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
                <tr>
                  <th className="px-3 py-2">Seri No</th>
                  <th className="px-3 py-2">Dil</th>
                  <th className="px-3 py-2">Ürün</th>
                  <th className="px-3 py-2">Marka</th>
                  <th className="px-3 py-2">Tarih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {viewLoading ? (
                  <tr>
                    <td className="px-3 py-4 text-sm text-zinc-500" colSpan={5}>
                      Yükleniyor...
                    </td>
                  </tr>
                ) : viewItems.length ? (
                  viewItems.map((row) => (
                    <tr key={`${row.serial}-${row.createdAt ?? ""}`}>
                      <td className="px-3 py-2 font-medium text-zinc-900 dark:text-zinc-100">
                        {row.serial}
                      </td>
                      <td className="px-3 py-2 text-zinc-600 dark:text-zinc-300">
                        {row.locale.toUpperCase()}
                      </td>
                      <td className="px-3 py-2 text-zinc-600 dark:text-zinc-300">
                        {row.productCode ? `${row.productCode}${row.productName ? ` - ${row.productName}` : ""}` : "-"}
                      </td>
                      <td className="px-3 py-2 text-zinc-600 dark:text-zinc-300">
                        {row.brandName ?? row.brandId ?? "-"}
                      </td>
                      <td className="px-3 py-2 text-zinc-600 dark:text-zinc-300">
                        {row.createdAt ?? "-"}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="px-3 py-4 text-sm text-zinc-500" colSpan={5}>
                      Kayıt bulunamadı.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-zinc-600 dark:text-zinc-300">
            <div className="flex items-center gap-2">
              <span>Sayfa</span>
              <strong className="text-zinc-900 dark:text-zinc-100">{viewPage}</strong>
              <span>/ {viewTotalPages}</span>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                Satır
              </label>
              <select
                value={viewPageSize}
                onChange={(event) => {
                  setViewPageSize(Number(event.target.value));
                  setViewPage(1);
                }}
                className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-950"
              >
                {[10, 25, 50, 100].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
              ))}
              </select>
              <button
                type="button"
                onClick={() => loadViewReports(viewPage - 1)}
                disabled={viewPage <= 1 || viewLoading}
                className="rounded-md border border-zinc-200 px-3 py-1 text-sm font-medium text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Önceki
              </button>
              <button
                type="button"
                onClick={() => loadViewReports(viewPage + 1)}
                disabled={viewPage >= viewTotalPages || viewLoading}
                className="rounded-md border border-zinc-200 px-3 py-1 text-sm font-medium text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Sonraki
              </button>
          </div>
        </div>
      </div>
      )}
    </section>
  );
}
