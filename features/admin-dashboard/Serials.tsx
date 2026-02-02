"use client";

import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { getProducts, type Product } from "@/services/products/productsService";
import {
    getReportTemplates,
    type FixedTemplateData,
    type ReportTemplate,
    type ReportTemplateLocale,
    type ReportTemplateSectionContent,
    type ReportTemplateTranslations,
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

const replaceTemplateTokens = (html: string, values: Record<string, string>) => {
    return Object.entries(values).reduce((content, [token, value]) => {
        if (!content) return content;
        return content.split(token).join(value);
    }, html);
};

const buildSectionHtml = (
    content: ReportTemplateSectionContent | undefined,
    tokens: Record<string, string>
) => {
    const parts = [content?.title, content?.body, content?.result]
        .map((section) => (section ? replaceTemplateTokens(section, tokens) : ""))
        .filter((section) => section.trim().length > 0);
    if (!parts.length) return "";
    return parts.join('<div style="height:12px;"></div>');
};

const isReport01Template = (fixedTemplateKey?: string | null) =>
    (fixedTemplateKey ?? "") === "report-01";

const DEFAULT_REPORT01_DATA: FixedTemplateData = {
    title: "ALÇAK GERİLİM AKIM TRANSFORMATÖRÜ TEST RAPORU",
    subtitle: "(LOW VOLTAGE CURRENT TRANSFORMER TEST REPORT)",
    serialLabel: "Seri No (Serial No)",
    productLabel: "Ürün",
    dateLabel: "Tarih (Date)",
    rightInfo: {
        line1Left: "125 / 5A",
        line1Right: "Cl 0.5 / 1.5 VA",
        line2Left: "25% ⇒ 2.5 VA",
        line2Right: "100% ⇒ 1.5 VA",
        line3Left: "",
        line3Right: "",
    },
    testTable: {
        headers: [
            "Akım",
            "Akım Yanlılığı (%)",
            "Faz Kayması/Dakika",
            "Akım Yanlılığı (%)",
            "Faz Kayması/Dakika",
            "Akım Yanlılığı (%)",
            "Faz Kayması/Dakika",
        ],
        rows: [
            ["5", "+0.10", "50", "-1.12", "63", "1.5", "90"],
            ["20", "+0.35", "43", "-0.60", "38", "0.75", "45"],
            ["100", "+0.50", "25", "-0.30", "10", "0.5", "30"],
            ["120", "+0.50", "22", "-0.30", "10", "0.5", "30"],
        ],
    },
    testTableRowWeights: ["normal", "normal", "normal", "normal"],
    conformityTitle: "UYGUNLUK TESTLERİ / CONFORMITY TESTS",
    conformityRows: [
        {
            text: "Bağlantı ucu işaretlemelerinin doğrulanması",
            subtext: "Verification of terminal markings",
            result: "OK",
        },
        {
            text: "Primer sargı şebeke frekanslı dayanım testi",
            subtext: "Power-frequency withstand tests on primary windings",
            result: "OK",
        },
        {
            text: "Sekonder sargı şebeke frekanslı dayanım testi",
            subtext: "Power-frequency withstand tests on secondary windings",
            result: "OK",
        },
        {
            text: "Sarımlar arası aşırı gerilim testi",
            subtext: "Inter-turn overvoltage test",
            result: "OK",
        },
        {
            text: "Hataların belirlenmesi",
            subtext: "Determination of errors",
            result: "OK",
        },
    ],
    conformityRowWeights: ["normal", "normal", "normal", "normal", "normal"],
    signatures: {
        leftTitle: "Deneyleri Yapan İmza",
        leftSubtitle: "(Testing Personnel Signature)",
        leftName: "",
        leftImageUrl: "",
        rightTitle: "Kontrol İmza",
        rightSubtitle: "(Controlling Personnel Signature)",
        rightName: "",
        rightImageUrl: "",
    },
};

const buildReport01HtmlFromData = (
    data: FixedTemplateData,
    tokens: Record<string, string>
) => {
    const safe = (value: string) => value || "";
    const renderHeaders = data.testTable.headers
        .map((header) => `<th style=\"border:1px solid #000; padding:6px;\">${safe(header)}</th>`)
        .join("");
    const renderRows = data.testTable.rows
        .map((row, rowIndex) => {
            const rowWeight = data.testTableRowWeights?.[rowIndex] ?? "normal";
            const cells = row
                .map(
                    (cell) =>
                        `<td style=\"border:1px solid #000; padding:6px; text-align:center; font-weight:${rowWeight};\">${safe(
                            cell
                        )}</td>`
                )
                .join("");
            return `<tr>${cells}</tr>`;
        })
        .join("");
    const conformityRows = data.conformityRows
        .map(
            (row, rowIndex) => {
                const rowWeight = data.conformityRowWeights?.[rowIndex] ?? "normal";
                return `
<tr>
    <td style=\"border:1px solid #000; padding:6px; font-weight:${rowWeight};\">
        ${safe(row.text)}
        ${row.subtext ? `<div style=\"font-size:10px;\">${safe(row.subtext)}</div>` : ""}
    </td>
    <td style=\"border:1px solid #000; padding:6px; width:60px; text-align:center; font-weight:${rowWeight};\">${safe(
                row.result
            )}</td>
</tr>`;
            }
        )
        .join("");

    const html = `
<div style="text-align:center; font-weight:700; font-size:14px;">${safe(data.title)}</div>
<div style="text-align:center; font-size:11px;">${safe(data.subtitle)}</div>
<div style="height:8px;"></div>
<table style="width:100%; border-collapse:collapse; font-size:11px;">
    <tr>
        <td style="border:1px solid #000; padding:6px; width:55%;">
            <div>${safe(data.serialLabel)}</div>
            <div style="margin-top:4px; border:1px solid #000; height:22px; padding:2px 6px; font-weight:600;">
                {{serialNo}}
            </div>
            <div style="margin-top:6px; font-size:10px;">${safe(data.productLabel)}: {{productCode}} - {{productName}}</div>
        </td>
        <td style="border:1px solid #000; padding:6px; width:45%;">
            <div style="display:flex; justify-content:space-between;">
                <div>${safe(data.rightInfo.line1Left)}</div>
                <div>${safe(data.rightInfo.line1Right)}</div>
            </div>
            <div style="display:flex; justify-content:space-between; margin-top:6px; font-size:10px;">
                <div>${safe(data.rightInfo.line2Left)}</div>
                <div>${safe(data.rightInfo.line2Right)}</div>
            </div>
            <div style="margin-top:6px; font-size:10px;">${safe(data.dateLabel)}: {{reportDate}}</div>
        </td>
    </tr>
</table>
<div style="height:10px;"></div>
<table style="width:100%; border-collapse:collapse; font-size:11px;">
    <tr>${renderHeaders}</tr>
    ${renderRows}
</table>
<div style="height:12px;"></div>
<div style="font-weight:700; font-size:12px;">${safe(data.conformityTitle)}</div>
<table style="width:100%; border-collapse:collapse; font-size:11px; margin-top:6px;">
    ${conformityRows}
</table>
<div style="height:16px;"></div>
<table style="width:100%; border-collapse:collapse; font-size:11px;">
    <tr>
        <td style="padding:6px; text-align:left; width:50%;">
            ${safe(data.signatures.leftTitle)}<br/>
            <span style="font-size:10px;">${safe(data.signatures.leftSubtitle)}</span>
            <div style="margin-top:6px;">${safe(data.signatures.leftName)}</div>
            <img src="${safe(data.signatures.leftImageUrl)}" alt="Testçi İmza" style="height:60px; margin-top:6px;" />
        </td>
        <td style="padding:6px; text-align:right; width:50%;">
            ${safe(data.signatures.rightTitle)}<br/>
            <span style="font-size:10px;">${safe(data.signatures.rightSubtitle)}</span>
            <div style="margin-top:6px;">${safe(data.signatures.rightName)}</div>
            <img src="${safe(data.signatures.rightImageUrl)}" alt="Onay İmza" style="height:60px; margin-top:6px;" />
        </td>
    </tr>
</table>
        `.trim();
    return replaceTemplateTokens(html, tokens);
};

const buildReport01Html = (data: FixedTemplateData, tokens: Record<string, string>) =>
    buildReport01HtmlFromData(data, tokens);

const buildReport01DocumentHtml = (tokens: Record<string, string>, title: string) => `
<!doctype html>
<html lang="tr">
    <head>
        <meta charset="utf-8" />
        <title>${title}</title>
        <style>
            * { box-sizing: border-box; }
            body { margin: 0; padding: 0; font-family: Arial, sans-serif; color: #111; }
            .page { width: 210mm; min-height: 297mm; padding: 16mm; margin: 0 auto; background: #fff; }
            @page { size: A4; margin: 12mm; }
            @media print { body { background: #fff; } }
        </style>
    </head>
    <body>
        <div class="page">${buildReport01Html(tokens)}</div>
    </body>
</html>
`.trim();

export function Serials() {
    const [products, setProducts] = useState<Product[]>([]);
    const [templates, setTemplates] = useState<ReportTemplate[]>([]);
    const [assignedProductCodes, setAssignedProductCodes] = useState<Set<string>>(new Set());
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
    const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("active");
    const [editing, setEditing] = useState<EditState | null>(null);
    const [confirmAction, setConfirmAction] = useState<{
        serialNo: string;
        action: "deactivate" | "delete" | "activate";
    } | null>(null);
    const [previewRecord, setPreviewRecord] = useState<SerialRecord | null>(null);
    const [reportLocale, setReportLocale] = useState<ReportTemplateLocale>("tr");
    const [confirmError, setConfirmError] = useState<string | null>(null);
    const [isConfirming, setIsConfirming] = useState(false);
    const [pageSize, setPageSize] = useState(25);
    const [currentPage, setCurrentPage] = useState(1);

    const assignedProducts = useMemo(
        () => products.filter((product) => assignedProductCodes.has(product.code)),
        [products, assignedProductCodes]
    );
    const unassignedProducts = useMemo(
        () => products.filter((product) => !assignedProductCodes.has(product.code)),
        [products, assignedProductCodes]
    );
    const hasAssignedProducts = assignedProducts.length > 0;

    useEffect(() => {
        let isMounted = true;
        void (async () => {
            try {
                const [productsData, recordsData, templateDetails] = await Promise.all([
                    getProducts(),
                    getSerials({}),
                    getReportTemplates(),
                ]);
                if (!isMounted) return;
                setProducts(productsData);
                setTemplates(templateDetails);
                setRecords(recordsData);
                const nextAssignedCodes = new Set<string>();
                templateDetails.forEach((template) => {
                    template.productCodes.forEach((code) => nextAssignedCodes.add(code));
                });
                setAssignedProductCodes(nextAssignedCodes);
                if (!rows.length) {
                    const eligibleProducts = productsData.filter((product) => nextAssignedCodes.has(product.code));
                    const initialProductCode = eligibleProducts[0]?.code ?? "";
                    setRows([
                        {
                  id: buildRowId(),
                            productCode: initialProductCode,
                  quantity: 1,
                  startNumber: null,
                  endNumber: null,
                  manualStart: false,
                  manualEnd: false,
              },
          ]);
                } else if (productsData.length) {
                    const eligibleProducts = productsData.filter((product) => nextAssignedCodes.has(product.code));
                    if (eligibleProducts.length) {
                        const fallbackCode = eligibleProducts[0].code;
                        setRows((prev) =>
                            prev.map((row) =>
                                eligibleProducts.some((product) => product.code === row.productCode)
                                    ? row
                                    : { ...row, productCode: fallbackCode }
                            )
                        );
                    } else {
                        setRows((prev) =>
                            prev.map((row) => ({
                                ...row,
                                productCode: "",
                            }))
                        );
                    }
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

    const templateFixedKey = (code?: string | null) =>
        templates.find((template) => template.code === code)?.fixedTemplateKey ?? null;

    const templateFixedData = (code?: string | null) =>
        templates.find((template) => template.code === code)?.fixedTemplateData ?? null;

    const templateTranslations = (code?: string | null): ReportTemplateTranslations =>
        templates.find((template) => template.code === code)?.translations ?? {};

    const productLabel = (code: string) =>
        products.find((product) => product.code === code)?.name ?? code;

    const openReportPreview = (record: SerialRecord) => {
        if (!record.reportTemplateCode) {
            setError("Bu kayıt için atanmış şablon bulunamadı.");
            return;
        }
        setReportLocale("tr");
        setPreviewRecord(record);
    };

    const handlePrintReport = (record: SerialRecord) => {
        const translations = templateTranslations(record.reportTemplateCode);
        const templateName = templateLabel(record.reportTemplateCode);
        const productName = record.productName || productLabel(record.productCode);
        const productDescription =
            products.find((product) => product.code === record.productCode)?.description ?? "";
        const fixedKey = templateFixedKey(record.reportTemplateCode);
        const fixedData = templateFixedData(record.reportTemplateCode) ?? DEFAULT_REPORT01_DATA;
        const tokens = {
            "{{reportTitle}}": templateName || "Test Raporu",
            "{{serialNo}}": record.serialNo,
            "{{productCode}}": record.productCode,
            "{{productName}}": productName,
            "{{productDescription}}": productDescription,
            "{{reportDate}}": record.productionDate,
            "{{testerName}}": "",
            "{{approverName}}": "",
            "{{testerSignatureUrl}}": "",
            "{{approverSignatureUrl}}": "",
            "{{logoUrl}}": "",
        };
        const report01 = isReport01Template(fixedKey);
        const sectionHtml = report01
            ? buildReport01Html(fixedData, tokens)
            : buildSectionHtml(translations[reportLocale], tokens);
        const html = report01
            ? buildReport01DocumentHtml(tokens, `Test Raporu - ${record.serialNo}`)
            : `
<!doctype html>
<html lang="tr">
    <head>
        <meta charset="utf-8" />
        <title>Test Raporu - ${record.serialNo}</title>
        <style>
            * { box-sizing: border-box; }
            body { font-family: "Inter", Arial, sans-serif; color: #111827; padding: 32px; }
            h1 { font-size: 20px; margin: 0 0 8px; }
            .muted { color: #6b7280; font-size: 12px; }
            .card { border: 1px solid #e5e7eb; border-radius: 12px; padding: 16px; margin-top: 16px; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
            .label { font-size: 11px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.06em; }
            .value { font-size: 14px; font-weight: 600; margin-top: 4px; }
            .rich { font-size: 12px; font-weight: 400; }
            table { width: 100%; border-collapse: collapse; }
            td, th { border: 1px solid #111827; padding: 6px; }
            .footer { margin-top: 24px; font-size: 11px; color: #6b7280; }
            @media print { body { padding: 0; } .card { border: none; } }
        </style>
    </head>
    <body>
        <h1>Test Raporu</h1>
        <div class="muted">Şablon: ${templateName}</div>
        <div class="card">
            <div class="grid">
                <div>
                    <div class="label">Seri Numarası</div>
                    <div class="value">${record.serialNo}</div>
                </div>
                <div>
                    <div class="label">Üretim Tarihi</div>
                    <div class="value">${record.productionDate}</div>
                </div>
                <div>
                    <div class="label">Ürün</div>
                    <div class="value">${record.productCode} - ${productName}</div>
                </div>
                <div>
                    <div class="label">Şablon Kodu</div>
                    <div class="value">${record.reportTemplateCode ?? "-"}</div>
                </div>
            </div>
        </div>
        <div class="card">
            <div class="label">Rapor Metni</div>
            <div class="rich">${sectionHtml || "-"}</div>
        </div>
        <div class="footer">Bu çıktı test raporu önizlemesidir.</div>
    </body>
</html>`;
        const reportWindow = window.open("", "_blank", "noopener,noreferrer");
        if (!reportWindow) {
            setError("Rapor penceresi açılamadı.");
            return;
        }
        reportWindow.document.open();
        reportWindow.document.write(html);
        reportWindow.document.close();
        reportWindow.focus();
        reportWindow.print();
    };

    const refreshRecords = async () => {
        const filters = {
            search,
            productCode: productFilter === "all" ? undefined : productFilter,
            dateFrom: dateFrom || undefined,
            dateTo: dateTo || undefined,
            prefix: prefixFilter || undefined,
            startNumber: rangeStart ? Number(rangeStart) : undefined,
            endNumber: rangeEnd ? Number(rangeEnd) : undefined,
            status: statusFilter,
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
    }, [search, productFilter, dateFrom, dateTo, prefixFilter, rangeStart, rangeEnd, statusFilter]);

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
                    productCode: assignedProducts[0]?.code ?? "",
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
        if (!hasAssignedProducts) {
            setFormError(
                "Şablon atanmış ürün bulunamadı. Test raporu üretimi için önce Şablon Yönetimi ekranından ürünlere şablon atayın."
            );
            return;
        }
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

    const totalPages = Math.max(1, Math.ceil(records.length / pageSize));
    const visibleRecords = useMemo(() => {
        const start = (currentPage - 1) * pageSize;
        return records.slice(start, start + pageSize);
    }, [records, currentPage, pageSize]);

    useEffect(() => {
        setCurrentPage(1);
    }, [records, pageSize]);

    useEffect(() => {
        setCurrentPage((prev) => Math.min(prev, totalPages));
    }, [totalPages]);

    const paginationControls = (
        <div className="flex flex-col gap-3 border-t border-zinc-200 px-4 py-3 text-xs text-zinc-600 dark:border-zinc-800 dark:text-zinc-300 sm:flex-row sm:items-center sm:justify-between">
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
                <span className="text-zinc-500 dark:text-zinc-400">Toplam {records.length}</span>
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
    );

    return (
    <section className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
                    <h1 className="text-xl font-semibold">Test Raporu Üretimi</h1>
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

            {unassignedProducts.length > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/40 dark:bg-amber-900/20 dark:text-amber-200">
                    Rapor şablonu atanmamış {unassignedProducts.length} ürün var. Şablon Yönetimi ekranından ürünlere şablon atayabilirsiniz. Bu ekranda yalnızca şablonu olan ürünler seçilebilir.
                </div>
            )}

            {!hasAssignedProducts && !isLoading && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-200">
                    Şablon atanmış ürün bulunamadı. Test raporu üretimi için önce Şablon Yönetimi ekranından ürünlere şablon atayın.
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
                                      disabled={!hasAssignedProducts}
                                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                                  >
                                      {!hasAssignedProducts && (
                                          <option value="">Şablon atanmış ürün yok</option>
                                      )}
                                      {assignedProducts.map((product) => (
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
                            disabled={!hasAssignedProducts}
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
                        disabled={!hasAssignedProducts}
                      className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
                  >
                      Kaydet
                  </button>
              </div>
          </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <div className="grid gap-2 lg:grid-cols-4">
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
                    <div className="space-y-1">
                        <label className="text-[11px] font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                            Kayıt durumu
                        </label>
                        <select
                            value={statusFilter}
                            onChange={(event) => setStatusFilter(event.target.value as "all" | "active" | "inactive")}
                            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                        >
                            <option value="all">Tüm Kayıtlar</option>
                            <option value="active">Aktif Kayıtlar</option>
                            <option value="inactive">Pasif Kayıtlar</option>
                        </select>
                    </div>
                </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                {paginationControls}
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
                                          <div className="flex items-center gap-2">
                                              <button
                                                  type="button"
                                                  onClick={() => openReportPreview(record)}
                                                  title="Raporu Görüntüle"
                                                  aria-label="Raporu Görüntüle"
                                                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-indigo-200 text-indigo-700 hover:bg-indigo-50 dark:border-indigo-900/60 dark:text-indigo-200 dark:hover:bg-indigo-900/20"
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
                                                      <circle cx="12" cy="12" r="3" />
                                                      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                                                  </svg>
                                              </button>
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
                                              {record.isActive ? (
                                                  <>
                                                      <button
                                                          type="button"
                                                          onClick={() => {
                                                              setConfirmError(null);
                                                              setConfirmAction({
                                                                  serialNo: record.serialNo,
                                                                  action: "deactivate",
                                                              });
                                                          }}
                                                          title="Pasife Al"
                                                          aria-label="Pasife Al"
                                                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-amber-200 text-amber-700 hover:bg-amber-50 dark:border-amber-900/60 dark:text-amber-200 dark:hover:bg-amber-900/20"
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
                                                              setConfirmAction({
                                                                  serialNo: record.serialNo,
                                                                  action: "delete",
                                                              });
                                                          }}
                                                          title="Sil"
                                                          aria-label="Sil"
                                                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-red-200 text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:text-red-300 dark:hover:bg-red-900/20"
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
                                                          </svg>
                                                      </button>
                                                  </>
                                              ) : (
                                                  <button
                                                      type="button"
                                                      onClick={() => {
                                                          setConfirmError(null);
                                                          setConfirmAction({
                                                              serialNo: record.serialNo,
                                                              action: "activate",
                                                          });
                                                      }}
                                                      title="Aktife Al"
                                                      aria-label="Aktife Al"
                                                      className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900/60 dark:text-emerald-200 dark:hover:bg-emerald-900/20"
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
                {paginationControls}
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

            {confirmAction && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
                    <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-900">
                        <h2 className="text-lg font-semibold">
                            {confirmAction.action === "activate"
                                ? "Kaydı aktife al"
                                : confirmAction.action === "delete"
                                    ? "Kaydı sil"
                                    : "Kaydı pasife al"}
                        </h2>
                        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
                            {confirmAction.serialNo} için işlem uygulanacak. {confirmAction.action === "activate"
                                ? "Kayıt aktife alınacaktır."
                                : "Kayıt pasife alınacaktır."}
                        </p>
                        {confirmError && (
                            <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-200">
                                {confirmError}
                            </div>
                        )}
                        <div className="mt-6 flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => setConfirmAction(null)}
                                className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                            >
                                Vazgeç
                            </button>
                            <button
                                type="button"
                                onClick={async () => {
                                    try {
                                        setIsConfirming(true);
                                        await updateSerial(confirmAction.serialNo, {
                                            isActive: confirmAction.action === "activate",
                                        });
                                        await refreshRecords();
                                        setConfirmAction(null);
                                    } catch (err) {
                                        const message = err instanceof Error ? err.message : "İşlem başarısız";
                                        setConfirmError(message);
                                        setError(message);
                                    } finally {
                                        setIsConfirming(false);
                                    }
                                }}
                                disabled={isConfirming}
                                className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-70 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
                            >
                                {isConfirming ? "İşleniyor..." : "Onayla"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {previewRecord && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
                    <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-900">
                        <div className="flex items-start justify-between">
                            <div>
                                <h2 className="text-lg font-semibold">Test Raporu</h2>
                                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                                    Şablon: {templateLabel(previewRecord.reportTemplateCode)}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPreviewRecord(null)}
                                className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                            >
                                ✕
                            </button>
                        </div>
                        <div className="mt-6 grid gap-4 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200">
                            <div className="grid gap-2 sm:grid-cols-2">
                                <div>
                                    <div className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                                        Seri Numarası
                                    </div>
                                    <div className="mt-1 font-semibold">{previewRecord.serialNo}</div>
                                </div>
                                <div>
                                    <div className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                                        Üretim Tarihi
                                    </div>
                                    <div className="mt-1 font-semibold">{previewRecord.productionDate}</div>
                                </div>
                                <div>
                                    <div className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                                        Ürün
                                    </div>
                                    <div className="mt-1 font-semibold">
                                        {previewRecord.productCode} - {previewRecord.productName || productLabel(previewRecord.productCode)}
                                    </div>
                                </div>
                                <div>
                                    <div className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                                        Şablon Kodu
                                    </div>
                                    <div className="mt-1 font-semibold">{previewRecord.reportTemplateCode}</div>
                                </div>
                            </div>
                        </div>
                        <div className="mt-4 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                                    Zenginleştirilmiş Metin
                                </div>
                                <select
                                    value={reportLocale}
                                    onChange={(event) =>
                                        setReportLocale(event.target.value as ReportTemplateLocale)
                                    }
                                    className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                                >
                                    <option value="tr">TR</option>
                                    <option value="en">EN</option>
                                    <option value="de">DE</option>
                                </select>
                            </div>
                            <div className="rounded-2xl border border-zinc-200 bg-white p-4 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
                                <div
                                    className="prose prose-sm max-w-none dark:prose-invert"
                                    dangerouslySetInnerHTML={{
                                        __html:
                                            (isReport01Template(
                                                templateFixedKey(previewRecord.reportTemplateCode)
                                            )
                                                ? buildReport01Html(
                                                    templateFixedData(previewRecord.reportTemplateCode) ??
                                                    DEFAULT_REPORT01_DATA,
                                                    {
                                                        "{{reportTitle}}":
                                                            templateLabel(previewRecord.reportTemplateCode) ||
                                                            "Test Raporu",
                                                        "{{serialNo}}": previewRecord.serialNo,
                                                        "{{productCode}}": previewRecord.productCode,
                                                        "{{productName}}":
                                                            previewRecord.productName ||
                                                            productLabel(previewRecord.productCode),
                                                        "{{productDescription}}":
                                                            products.find(
                                                                (product) =>
                                                                    product.code === previewRecord.productCode
                                                            )?.description ?? "",
                                                        "{{reportDate}}": previewRecord.productionDate,
                                                        "{{testerName}}": "",
                                                        "{{approverName}}": "",
                                                        "{{testerSignatureUrl}}": "",
                                                        "{{approverSignatureUrl}}": "",
                                                        "{{logoUrl}}": "",
                                                    }
                                                )
                                                : buildSectionHtml(
                                                    templateTranslations(previewRecord.reportTemplateCode)[
                                                    reportLocale
                                                    ],
                                                    {
                                                        "{{reportTitle}}":
                                                            templateLabel(previewRecord.reportTemplateCode) ||
                                                            "Test Raporu",
                                                        "{{serialNo}}": previewRecord.serialNo,
                                                        "{{productCode}}": previewRecord.productCode,
                                                        "{{productName}}":
                                                            previewRecord.productName ||
                                                            productLabel(previewRecord.productCode),
                                                        "{{productDescription}}":
                                                            products.find(
                                                                (product) =>
                                                                    product.code ===
                                                                    previewRecord.productCode
                                                            )?.description ?? "",
                                                        "{{reportDate}}": previewRecord.productionDate,
                                                        "{{testerName}}": "",
                                                        "{{approverName}}": "",
                                                        "{{testerSignatureUrl}}": "",
                                                        "{{approverSignatureUrl}}": "",
                                                        "{{logoUrl}}": "",
                                                    }
                                                )) || "<span>Bu dil için metin bulunamadı.</span>",
                                    }}
                                />
                            </div>
                        </div>
                        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                            <button
                                type="button"
                                onClick={() => setPreviewRecord(null)}
                                className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                            >
                                Kapat
                            </button>
                            <button
                                type="button"
                                onClick={() => handlePrintReport(previewRecord)}
                                className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
                            >
                                PDF/Yazdır
                            </button>
                        </div>
                    </div>
                </div>
            )}
    </section>
  );
}
