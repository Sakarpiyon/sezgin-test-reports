"use client";

import { useEffect, useState } from "react";
import {
  getProductionTotals,
  type ProductionTotals,
} from "@/services/serials/productionReportsService";
import { getViewTotals, type ViewTotals } from "@/services/logs/viewReportsService";
import {
  getDashboardOverview,
  type DashboardOverview,
} from "@/services/dashboard/overviewService";

type OverviewProps = {
  onOpenRecentViews?: () => void;
  onOpenRecentProductions?: () => void;
  onOpenReportTemplates?: () => void;
  onOpenUsers?: () => void;
  onOpenProducts?: () => void;
  onOpenQueryStats?: () => void;
};

export function Overview({
  onOpenRecentViews,
  onOpenRecentProductions,
  onOpenReportTemplates,
  onOpenUsers,
  onOpenProducts,
  onOpenQueryStats,
}: OverviewProps) {
  const [totals, setTotals] = useState<ProductionTotals | null>(null);
  const [totalsLoading, setTotalsLoading] = useState(true);
  const [totalsError, setTotalsError] = useState<string | null>(null);
  const [viewTotals, setViewTotals] = useState<ViewTotals | null>(null);
  const [viewTotalsLoading, setViewTotalsLoading] = useState(true);
  const [viewTotalsError, setViewTotalsError] = useState<string | null>(null);
  const [overviewData, setOverviewData] = useState<DashboardOverview | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    void (async () => {
      try {
        setTotalsLoading(true);
        setViewTotalsLoading(true);
        setTotalsError(null);
        setViewTotalsError(null);
        setOverviewLoading(true);
        setOverviewError(null);
        const [productionResult, viewResult, overviewResult] = await Promise.allSettled([
          getProductionTotals(),
          getViewTotals(),
          getDashboardOverview("tr"),
        ]);

        if (!isMounted) return;

        if (productionResult.status === "fulfilled") {
          setTotals(productionResult.value);
        } else {
          setTotalsError("Veri alınamadı");
        }

        if (viewResult.status === "fulfilled") {
          setViewTotals(viewResult.value);
        } else {
          setViewTotalsError("Veri alınamadı");
        }

        if (overviewResult.status === "fulfilled") {
          setOverviewData(overviewResult.value);
        } else {
          setOverviewError("Veri alınamadı");
        }
      } finally {
        if (isMounted) {
          setTotalsLoading(false);
          setViewTotalsLoading(false);
          setOverviewLoading(false);
        }
      }
    })();
    return () => {
      isMounted = false;
    };
  }, []);

  const formatDateTime = (value?: string | null) =>
    value ? new Date(value).toLocaleString("tr-TR") : "-";
  const now = new Date();
  const currentYear = now.getFullYear();
  const rawMonth = now.toLocaleString("tr-TR", { month: "long" });
  const currentMonth = rawMonth
    ? `${rawMonth.charAt(0).toUpperCase()}${rawMonth.slice(1)}`
    : "";
  const formatNumber = (value?: number | null) =>
    new Intl.NumberFormat("tr-TR").format(value ?? 0);
  const successQueries =
    overviewData?.totals?.queriesSuccess ?? viewTotals?.total ?? 0;
  const failedQueries = overviewData?.totals?.queriesFailed ?? 0;

  return (
    <section className="space-y-8">
      <header className="space-y-1">
              <h1 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
                  Genel Bakış
              </h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-300">
          Son işlemler, en çok sorgulananlar ve günlük trendler.
        </p>
      </header>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="rounded-t-2xl bg-sky-100 px-4 py-2 text-center text-xs font-semibold uppercase tracking-wide text-sky-700 dark:bg-sky-900/30 dark:text-sky-200 min-h-[44px] flex items-center justify-center leading-tight">
            Toplam Kayıtlı Seri Numarası
          </div>
          <div className="p-4">
            <div className="flex items-center justify-center gap-2 text-center text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
            {totalsLoading ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-700 dark:border-zinc-700 dark:border-t-zinc-200" />
                <span className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
                  Yükleniyor
                </span>
              </>
            ) : totalsError ? (
              <span className="text-sm font-medium text-red-500">
                Hata
              </span>
            ) : (
              <span>{formatNumber(totals?.total)}</span>
            )}
            </div>
          </div>
        </div>
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="rounded-t-2xl bg-emerald-100 px-4 py-2 text-center text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-200 min-h-[44px] flex items-center justify-center leading-tight">
            {currentYear} Yılı Kaydedilen Seri Numarası
          </div>
          <div className="p-4">
            <div className="flex items-center justify-center gap-2 text-center text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
            {totalsLoading ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-700 dark:border-zinc-700 dark:border-t-zinc-200" />
                <span className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
                  Yükleniyor
                </span>
              </>
            ) : totalsError ? (
              <span className="text-sm font-medium text-red-500">
                Hata
              </span>
            ) : (
              <span>{formatNumber(totals?.year)}</span>
            )}
            </div>
          </div>
        </div>
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="rounded-t-2xl bg-indigo-100 px-4 py-2 text-center text-xs font-semibold uppercase tracking-wide text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-200 min-h-[44px] flex items-center justify-center leading-tight">
            {currentMonth} Ayı Kaydedilen Seri Numarası
          </div>
          <div className="p-4">
            <div className="flex items-center justify-center gap-2 text-center text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
            {totalsLoading ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-700 dark:border-zinc-700 dark:border-t-zinc-200" />
                <span className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
                  Yükleniyor
                </span>
              </>
            ) : totalsError ? (
              <span className="text-sm font-medium text-red-500">
                Hata
              </span>
            ) : (
              <span>{formatNumber(totals?.month)}</span>
            )}
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="rounded-t-2xl bg-amber-100 px-4 py-2 text-center text-xs font-semibold uppercase tracking-wide text-amber-700 dark:bg-amber-900/30 dark:text-amber-200 min-h-[44px] flex items-center justify-center leading-tight">
            Toplam Görüntülenen Seri Numarası
          </div>
          <div className="p-4">
            <div className="flex items-center justify-center gap-2 text-center text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
            {viewTotalsLoading ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-700 dark:border-zinc-700 dark:border-t-zinc-200" />
                <span className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
                  Yükleniyor
                </span>
              </>
            ) : viewTotalsError ? (
              <span className="text-sm font-medium text-red-500">Hata</span>
            ) : (
              <span>{formatNumber(viewTotals?.total)}</span>
            )}
            </div>
          </div>
        </div>
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="rounded-t-2xl bg-rose-100 px-4 py-2 text-center text-xs font-semibold uppercase tracking-wide text-rose-700 dark:bg-rose-900/30 dark:text-rose-200 min-h-[44px] flex items-center justify-center leading-tight">
            {currentYear} Yılı Görüntülenen Seri Numarası
          </div>
          <div className="p-4">
            <div className="flex items-center justify-center gap-2 text-center text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
            {viewTotalsLoading ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-700 dark:border-zinc-700 dark:border-t-zinc-200" />
                <span className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
                  Yükleniyor
                </span>
              </>
            ) : viewTotalsError ? (
              <span className="text-sm font-medium text-red-500">Hata</span>
            ) : (
              <span>{formatNumber(viewTotals?.year)}</span>
            )}
            </div>
          </div>
        </div>
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="rounded-t-2xl bg-teal-100 px-4 py-2 text-center text-xs font-semibold uppercase tracking-wide text-teal-700 dark:bg-teal-900/30 dark:text-teal-200 min-h-[44px] flex items-center justify-center leading-tight">
            {currentMonth} Ayı Görüntülenen Seri Numarası
          </div>
          <div className="p-4">
            <div className="flex items-center justify-center gap-2 text-center text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
            {viewTotalsLoading ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-700 dark:border-zinc-700 dark:border-t-zinc-200" />
                <span className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
                  Yükleniyor
                </span>
              </>
            ) : viewTotalsError ? (
              <span className="text-sm font-medium text-red-500">Hata</span>
            ) : (
              <span>{formatNumber(viewTotals?.month)}</span>
            )}
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={onOpenReportTemplates}
          className="overflow-hidden rounded-2xl border border-zinc-200 bg-white text-left shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700 dark:hover:bg-zinc-900/70"
        >
          <div className="rounded-t-2xl bg-violet-100 px-4 py-2 text-center text-xs font-semibold uppercase tracking-wide text-violet-700 dark:bg-violet-900/30 dark:text-violet-200 min-h-[44px] flex items-center justify-center leading-tight">
            Kayıtlı Test Raporu
          </div>
          <div className="p-4 text-center text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
            {overviewLoading ? "-" : formatNumber(overviewData?.totals?.reports)}
          </div>
        </button>
        <button
          type="button"
          onClick={onOpenUsers}
          className="overflow-hidden rounded-2xl border border-zinc-200 bg-white text-left shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700 dark:hover:bg-zinc-900/70"
        >
          <div className="rounded-t-2xl bg-cyan-100 px-4 py-2 text-center text-xs font-semibold uppercase tracking-wide text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-200 min-h-[44px] flex items-center justify-center leading-tight">
            Kayıtlı Kullanıcılar
          </div>
          <div className="p-4 text-center text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
            {overviewLoading ? "-" : formatNumber(overviewData?.totals?.users)}
          </div>
        </button>
        <button
          type="button"
          onClick={onOpenProducts}
          className="overflow-hidden rounded-2xl border border-zinc-200 bg-white text-left shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700 dark:hover:bg-zinc-900/70"
        >
          <div className="rounded-t-2xl bg-lime-100 px-4 py-2 text-center text-xs font-semibold uppercase tracking-wide text-lime-700 dark:bg-lime-900/30 dark:text-lime-200 min-h-[44px] flex items-center justify-center leading-tight">
            Kayıtlı Ürünler
          </div>
          <div className="p-4 text-center text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
            {overviewLoading ? "-" : formatNumber(overviewData?.totals?.products)}
          </div>
        </button>
        <button
          type="button"
          onClick={onOpenQueryStats}
          className="overflow-hidden rounded-2xl border border-zinc-200 bg-white text-left shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700 dark:hover:bg-zinc-900/70"
        >
          <div className="rounded-t-2xl bg-orange-100 px-4 py-2 text-center text-xs font-semibold uppercase tracking-wide text-orange-700 dark:bg-orange-900/30 dark:text-orange-200 min-h-[44px] flex items-center justify-center leading-tight">
            Sorgulama Sayısı (Geçersiz / Geçerli)
          </div>
          <div className="p-4 text-center text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
            {overviewLoading
              ? "-"
              : overviewError
                ? "Hata"
                : `${formatNumber(failedQueries)} / ${formatNumber(successQueries)}`}
          </div>
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <button
          type="button"
          onClick={onOpenRecentViews}
          className="overflow-hidden rounded-2xl border border-zinc-200 bg-white text-left shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700 dark:hover:bg-zinc-900/70"
        >
          <div className="rounded-t-2xl bg-blue-100 px-4 py-2 text-center text-xs font-semibold uppercase tracking-wide text-blue-700 dark:bg-blue-900/30 dark:text-blue-200 min-h-[44px] flex items-center justify-center leading-tight">
            Son Aramalar
          </div>
          <div className="p-4">
          {overviewLoading ? (
            <div className="mt-4 flex items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-700 dark:border-zinc-700 dark:border-t-zinc-200" />
              Yükleniyor
            </div>
          ) : overviewError ? (
            <div className="mt-4 text-sm text-red-500">Hata</div>
          ) : overviewData?.recentQueries?.length ? (
            <ul className="mt-3 space-y-2 text-sm text-zinc-700 dark:text-zinc-200">
              {overviewData.recentQueries.map((item) => (
                <li key={`${item.serial}-${item.createdAt ?? ""}`} className="flex items-center justify-between">
                  <div className="min-w-0">
                    <div className="truncate font-medium">
                      {item.productCode ? `${item.productCode}${item.productName ? ` - ${item.productName}` : ""}` : "-"}
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">
                      {item.serial}
                    </div>
                  </div>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                        {formatDateTime(item.createdAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-4 text-sm text-zinc-500 dark:text-zinc-400">
                  Kayıt bulunamadı.
                  </div>
          )}
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenRecentProductions}
          className="overflow-hidden rounded-2xl border border-zinc-200 bg-white text-left shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700 dark:hover:bg-zinc-900/70"
        >
          <div className="rounded-t-2xl bg-fuchsia-100 px-4 py-2 text-center text-xs font-semibold uppercase tracking-wide text-fuchsia-700 dark:bg-fuchsia-900/30 dark:text-fuchsia-200 min-h-[44px] flex items-center justify-center leading-tight">
            Son Kaydedilmiş Seriler
          </div>
          <div className="p-4">
          {overviewLoading ? (
            <div className="mt-4 flex items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-700 dark:border-zinc-700 dark:border-t-zinc-200" />
              Yükleniyor
            </div>
          ) : overviewError ? (
            <div className="mt-4 text-sm text-red-500">Hata</div>
          ) : overviewData?.recentProductions?.length ? (
                <ul className="mt-3 space-y-2 text-sm text-zinc-700 dark:text-zinc-200">
                  {overviewData.recentProductions.map((item) => (
                    <li key={`${item.serialNo}-${item.createdAt ?? ""}`} className="flex items-center justify-between">
                      <div className="min-w-0">
                        <div className="truncate font-medium">
                          {item.productCode ? `${item.productCode}${item.productName ? ` - ${item.productName}` : ""}` : "-"}
                        </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">
                      {item.serialNo}
                    </div>
                  </div>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    {formatDateTime(item.createdAt || item.productionDate)}
                  </span>
                </li>
              ))}
                </ul>
              ) : (
                <div className="mt-4 text-sm text-zinc-500 dark:text-zinc-400">
                  Kayıt bulunamadı.
                  </div>
          )}
          </div>
        </button>

        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="rounded-t-2xl bg-green-100 px-4 py-2 text-center text-xs font-semibold uppercase tracking-wide text-green-700 dark:bg-green-900/30 dark:text-green-200 min-h-[44px] flex items-center justify-center leading-tight">
            En Çok Aranan Ürünler
          </div>
          <div className="p-4">
          {overviewLoading ? (
            <div className="mt-4 flex items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-700 dark:border-zinc-700 dark:border-t-zinc-200" />
              Yükleniyor
            </div>
          ) : overviewError ? (
            <div className="mt-4 text-sm text-red-500">Hata</div>
          ) : overviewData?.mostSearchedProducts?.length ? (
            <ul className="mt-3 space-y-2 text-sm text-zinc-700 dark:text-zinc-200">
              {overviewData.mostSearchedProducts.map((item) => (
                <li key={item.productCode} className="flex items-center justify-between">
                  <div className="min-w-0">
                    <div className="truncate font-medium">
                      {item.productCode}
                      {item.productName ? ` - ${item.productName}` : ""}
                    </div>
                  </div>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    {formatNumber(item.total)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-4 text-sm text-zinc-500 dark:text-zinc-400">
              Kayıt bulunamadı.
            </div>
          )}
          </div>
        </div>
      </div>
    </section>
  );
}
