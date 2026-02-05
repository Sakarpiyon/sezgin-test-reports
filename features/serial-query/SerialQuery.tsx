"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/client";
import type { SerialReport } from "@/services/serialQueryService";
import { SerialQueryForm } from "./SerialQueryForm";
import { SerialResult } from "./SerialResult";
import { getBrandLogoUrl } from "@/services/brands/brandsService";
import { locales } from "@/i18n";

type BrandOption = {
  id: string;
  name: string;
  code: string;
  isDefault?: boolean;
  serialRuleFormat?: string | null;
  logoPath?: string | null;
};

type SerialQueryProps = {
  brandCode?: string | null;
};

export function SerialQuery({ brandCode }: SerialQueryProps) {
  const params = useParams();
  const router = useRouter();
  const routeBrandCode =
    typeof params?.brandCode === "string"
      ? params.brandCode
      : Array.isArray(params?.brandCode)
        ? params?.brandCode[0]
        : null;
  const routeLocale =
    typeof params?.locale === "string"
      ? params.locale
      : Array.isArray(params?.locale)
        ? params?.locale[0]
        : null;
  const resolvedBrandCode = brandCode ?? routeBrandCode ?? null;
  const { t, locale } = useI18n();
  const activeLocale = routeLocale ?? locale;
  const [result, setResult] = useState<SerialReport | null | undefined>(
    undefined
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetSignal, setResetSignal] = useState(0);
  const [pdfAction, setPdfAction] = useState<"view" | "download" | "email" | null>(
    null
  );
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [brandMode, setBrandMode] = useState<"default_only" | "all">(
    "default_only"
  );
  const [brands, setBrands] = useState<BrandOption[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<string>("");
  const [defaultBrandId, setDefaultBrandId] = useState<string | null>(null);

  const languageOptions = useMemo(
    () =>
      locales.map((value) => {
        if (value === "tr") return { value, label: "Türkçe (TR)", flag: "🇹🇷" };
        if (value === "en") return { value, label: "English (EN)", flag: "🇬🇧" };
        if (value === "de") return { value, label: "Deutsch (DE)", flag: "🇩🇪" };
        return { value, label: value.toUpperCase(), flag: "" };
      }),
    []
  );

  useEffect(() => {
    let isMounted = true;
    void (async () => {
      try {
        const configUrl = resolvedBrandCode
          ? `/api/serial-query/config?brandCode=${encodeURIComponent(resolvedBrandCode)}`
          : "/api/serial-query/config";
        const response = await fetch(configUrl, {
          cache: "no-store",
        });
        const payload = (await response.json().catch(() => null)) as
          | {
              mode?: "default_only" | "all";
              brands?: BrandOption[];
              defaultBrandId?: string | null;
            }
          | null;

        if (!isMounted) return;
        const resolvedMode = payload?.mode === "all" ? "all" : "default_only";
        setBrandMode(resolvedMode);
        const nextBrands = payload?.brands ?? [];
        setBrands(nextBrands);
        const nextDefaultId =
          payload?.defaultBrandId ??
          nextBrands.find((brand) => brand.isDefault)?.id ??
          null;
        setDefaultBrandId(nextDefaultId);
        if (resolvedBrandCode) {
          setSelectedBrandId(nextBrands[0]?.id ?? "");
        } else if (payload?.mode === "default_only") {
          setSelectedBrandId(nextDefaultId ?? "");
        }
      } catch {
        if (isMounted) {
          setBrandMode("default_only");
        }
      }
    })();
    return () => {
      isMounted = false;
    };
  }, []);

  const isBrandLocked = Boolean(resolvedBrandCode);
  const isBrandRequired = brandMode === "all" && !isBrandLocked;
  const activeBrandId = isBrandLocked
    ? selectedBrandId || ""
    : brandMode === "all"
      ? selectedBrandId || (isBrandRequired ? "" : defaultBrandId || "")
      : defaultBrandId;

  const activeSerialRuleFormat = useMemo(() => {
    if (!brands.length) return null;
    const matched = brands.find((brand) => brand.id === activeBrandId);
    if (matched?.serialRuleFormat) return matched.serialRuleFormat;
    const fallback = brands.find((brand) => brand.isDefault) ?? brands[0];
    return fallback?.serialRuleFormat ?? null;
  }, [activeBrandId, brands]);

  const serialRuleExample = useMemo(() => {
    if (!activeSerialRuleFormat) return null;
    return activeSerialRuleFormat.replace(/#/g, "0");
  }, [activeSerialRuleFormat]);

  const activeBrand = useMemo(() => {
    if (!brands.length) return null;
    return brands.find((brand) => brand.id === activeBrandId) ?? brands[0] ?? null;
  }, [activeBrandId, brands]);

  const headerBrand = useMemo(() => {
    if (!brands.length) return null;
    if (resolvedBrandCode) {
      return activeBrand;
    }
    return (
      brands.find((brand) => brand.isDefault) ??
      brands.find((brand) => brand.id === defaultBrandId) ??
      brands[0] ??
      null
    );
  }, [activeBrand, brands, defaultBrandId, resolvedBrandCode]);

  const headerBrandLogo = useMemo(() => {
    if (!headerBrand?.logoPath) return "";
    return getBrandLogoUrl(headerBrand.logoPath);
  }, [headerBrand]);

    const handleSubmit = async (serial: string) => {
    setIsLoading(true);
    setResult(undefined);
    setError(null);
    try {
        const response = await fetch("/api/serial-query", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
        body: JSON.stringify({
          serial,
          locale,
          brandId: activeBrandId || undefined,
          forceBrand: !!resolvedBrandCode,
        }),
        });

        if (!response.ok) {
            setResult(null);
            setError(t("serial.error.generic"));
            return;
        }

        const payload = (await response.json().catch(() => null)) as
            | { data?: SerialReport | null }
            | null;
        const data = payload?.data ?? null;

        setResult(data ?? null);
        if (data) {
            setResetSignal((prev) => prev + 1);
        }
    } catch {
      setResult(null);
        setError(t("serial.error.generic"));
    } finally {
      setIsLoading(false);
    }
  };

  const buildReportPdfMarkup = (data: SerialReport) => {
    return `
<style>
  * { box-sizing: border-box; font-family: Arial, sans-serif; }
  .page { width: 210mm; min-height: 297mm; padding: 16mm; color: #111; }
  .title { font-size: 18px; font-weight: 700; text-align: center; }
  .subtitle { text-align: center; font-size: 11px; color: #555; margin-top: 4px; }
  .card { border: 1px solid #111; margin-top: 16px; padding: 12px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .label { font-size: 11px; color: #666; text-transform: uppercase; letter-spacing: 0.4px; }
  .value { margin-top: 4px; font-weight: 600; font-size: 12px; }
  .footer { margin-top: 24px; font-size: 10px; color: #666; text-align: right; }
</style>
<div class="page">
  <div class="title">${t("serial.pdf.title")}</div>
  <div class="subtitle">${t("serial.pdf.subtitle")}</div>
  <div class="card">
    <div class="grid">
      <div>
        <div class="label">${t("serial.pdf.serial")}</div>
        <div class="value">${data.serial}</div>
      </div>
      <div>
        <div class="label">${t("serial.pdf.production_date")}</div>
        <div class="value">${data.productionDate || "-"}</div>
      </div>
      <div>
        <div class="label">${t("serial.pdf.product")}</div>
        <div class="value">${data.productCode} - ${data.productName}</div>
      </div>
      <div>
        <div class="label">${t("serial.pdf.valid_until")}</div>
        <div class="value">${data.validUntil || "-"}</div>
      </div>
    </div>
  </div>
  <div class="footer">${t("serial.pdf.footer")}</div>
</div>
    `.trim();
  };

  const createPdfBlob = async (data: SerialReport) => {
    const html2pdfModule = await import("html2pdf.js");
    const html2pdf = (html2pdfModule as { default: any }).default;
    const container = document.createElement("div");
    container.innerHTML = buildReportPdfMarkup(data);

    const pdf = await html2pdf()
      .from(container)
      .set({
        margin: [10, 10, 10, 10],
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
      })
      .toPdf()
      .get("pdf");

    return pdf.output("blob");
  };

  const handleViewPdf = async () => {
    if (!result) return;
    setPdfAction("view");
    setPdfError(null);
    try {
      const blob = await createPdfBlob(result);
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener,noreferrer");
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : t("serial.pdf.error.view"));
    } finally {
      setPdfAction(null);
    }
  };

  const handleDownloadPdf = async () => {
    if (!result) return;
    setPdfAction("download");
    setPdfError(null);
    try {
      const html2pdfModule = await import("html2pdf.js");
      const html2pdf = (html2pdfModule as { default: any }).default;
      const container = document.createElement("div");
      container.innerHTML = buildReportPdfMarkup(result);
      const filename = `test-raporu-${result.serial}.pdf`;
      await html2pdf()
        .from(container)
        .set({
          margin: [10, 10, 10, 10],
          filename,
          html2canvas: { scale: 2, useCORS: true },
          jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        })
        .save();
    } catch (err) {
      setPdfError(
        err instanceof Error ? err.message : t("serial.pdf.error.download")
      );
    } finally {
      setPdfAction(null);
    }
  };

  const handleEmailPdf = async () => {
    if (!result) return;
    setPdfAction("email");
    setPdfError(null);
    try {
      const blob = await createPdfBlob(result);
      const filename = `test-raporu-${result.serial}.pdf`;
      const file = new File([blob], filename, { type: "application/pdf" });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: t("serial.pdf.share_title"),
          text: t("serial.pdf.share_text").replace("{serial}", result.serial),
          files: [file],
        });
        return;
      }

      await handleDownloadPdf();
      const subject = encodeURIComponent(t("serial.pdf.email_subject"));
      const body = encodeURIComponent(
        t("serial.pdf.email_body").replace("{serial}", result.serial)
      );
      window.location.href = `mailto:?subject=${subject}&body=${body}`;
    } catch (err) {
      setPdfError(
        err instanceof Error ? err.message : t("serial.pdf.error.email")
      );
    } finally {
      setPdfAction(null);
    }
  };

  const handleLocaleChange = (nextLocale: string) => {
    if (!nextLocale || nextLocale === activeLocale) return;
    const path = `/${nextLocale}/serial-query${resolvedBrandCode ? `/${resolvedBrandCode}` : ""
      }`;
    router.push(path);
  };

  return (
    <section className="bg-gradient-to-b from-zinc-50 via-white to-white px-4 py-10 dark:from-zinc-950 dark:via-zinc-950 dark:to-zinc-950">
      <div className="mx-auto w-full max-w-2xl">
        <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="space-y-4">
            <div className="flex items-center justify-end">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                  {t("serial.language.label")}
                </span>
                <select
                  value={activeLocale}
                  onChange={(event) => handleLocaleChange(event.target.value)}
                  className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm text-zinc-700 shadow-sm outline-none transition focus:border-zinc-400 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:focus:border-zinc-600 dark:focus:ring-zinc-800"
                >
                  {languageOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.flag} {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-[1.2fr_1.8fr]">
              <div className="flex items-center gap-3 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950">
                {headerBrandLogo ? (
                  <img
                    src={headerBrandLogo}
                    alt={headerBrand?.name ?? "Marka"}
                    className="h-10 w-10 rounded-md object-contain"
                  />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-md border border-zinc-200 bg-white text-xs font-semibold text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                    {headerBrand?.code ?? "-"}
                  </div>
                )}
                <div>
                  <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {headerBrand?.name ?? ""}
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    {headerBrand?.code ?? ""}
                  </div>
                </div>
              </div>
              <div className="flex items-center rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-sm font-semibold text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
                {t("serial.header.title")}
              </div>
            </div>
            <p className="text-sm text-zinc-600 dark:text-zinc-300">
              {t("serial.header.description")}
            </p>
          </div>

          <div className="mt-6">
            <SerialQueryForm
              onSubmit={handleSubmit}
              placeholder={t("serial.input.placeholder")}
              submitLabel={t("serial.submit")}
              isLoading={isLoading}
              resetSignal={resetSignal}
              brandMode={brandMode}
              brands={brands}
              selectedBrandId={selectedBrandId}
              onBrandChange={setSelectedBrandId}
              serialRuleFormat={activeSerialRuleFormat}
              serialRuleExample={serialRuleExample}
              hideBrandSelect={!!resolvedBrandCode}
              brandRequired={isBrandRequired}
            />
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-200">
              {error}
            </div>
          )}

          <SerialResult
            result={result}
            notFoundLabel={t("serial.not_found")}
            titleLabel={t("serial.result.title")}
            productNameLabel={t("serial.result.product_name")}
            productCodeLabel={t("serial.result.product_code")}
            productionDateLabel={t("serial.result.production_date")}
            validUntilLabel={t("serial.result.valid_until")}
            expiredWarningLabel={t("serial.result.expired_warning")}
          />

          {result && (
            <div className="mt-6 space-y-3">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleViewPdf}
                  disabled={!!pdfAction}
                  className="inline-flex items-center justify-center rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-800 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-900"
                >
                  {pdfAction === "view"
                    ? t("serial.pdf.preparing")
                    : t("serial.pdf.view")}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={!!pdfAction}
                  className="inline-flex items-center justify-center rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-800 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-900"
                >
                  {pdfAction === "download"
                    ? t("serial.pdf.downloading")
                    : t("serial.pdf.download")}
                </button>
                <button
                  type="button"
                  onClick={handleEmailPdf}
                  disabled={!!pdfAction}
                  className="inline-flex items-center justify-center rounded-xl bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100"
                >
                  {pdfAction === "email"
                    ? t("serial.pdf.sending")
                    : t("serial.pdf.email")}
                </button>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {t("serial.pdf.note")}
              </p>
              {pdfError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-200">
                  {pdfError}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
