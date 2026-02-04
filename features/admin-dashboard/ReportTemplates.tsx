"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { EditorContent, type Editor, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableHeader } from "@tiptap/extension-table-header";
import { TableCell } from "@tiptap/extension-table-cell";
import { createSupabaseBrowserClient } from "@/services/supabase/client";
import { getBrands, type Brand } from "@/services/brands/brandsService";
import { getProducts, type Product } from "@/services/products/productsService";
import {
    createReportTemplate,
    deleteReportTemplate,
    getReportTemplates,
    updateReportTemplate,
    type ReportTemplate,
    type FixedTemplateData,
    type ReportTemplateLocale,
    type ReportTemplateSectionContent,
    type ReportTemplateTranslations,
    type ReportTemplateStatus,
} from "@/services/report-templates/reportTemplatesService";

type TemplateFormState = {
  code: string;
  name: string;
  description: string;
    fixedTemplateKey: string | null;
    fixedTemplateData: FixedTemplateData | null;
    status: ReportTemplateStatus;
    brandIds: string[];
    productCodes: string[];
    productEffectiveFrom: string;
    primaryBrandId: string | null;
    primaryProductCode: string | null;
    translations: ReportTemplateTranslations;
};

const defaultFormState: TemplateFormState = {
    code: "",
    name: "",
    description: "",
    fixedTemplateKey: null,
    fixedTemplateData: null,
    status: "Aktif",
    brandIds: [],
    productCodes: [],
    productEffectiveFrom: "",
    primaryBrandId: null,
    primaryProductCode: null,
    translations: {
        tr: { title: "", body: "", result: "" },
        en: { title: "", body: "", result: "" },
        de: { title: "", body: "", result: "" },
    },
};

const LOCALES: ReportTemplateLocale[] = ["tr", "en", "de"];
const FIXED_TEMPLATES = [
    { key: "report-01", label: "Rapor 01 (Alçak Gerilim Akım Trafosu)" },
];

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
const SECTION_TABS = [
    { key: "title", label: "Başlık" },
    { key: "body", label: "Gövde" },
    { key: "result", label: "Sonuç" },
] as const;

const normalizeSectionContent = (
    value: ReportTemplateSectionContent | string | undefined
): ReportTemplateSectionContent => {
    if (typeof value === "string") {
        return { title: "", body: value, result: "" };
    }
    return {
        title: value?.title ?? "",
        body: value?.body ?? "",
        result: value?.result ?? "",
    };
};

const isRichTextEmpty = (html: string) => {
    if (!html) return true;
    const text = html
        .replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;/g, " ")
        .trim();
    return text.length === 0;
};

const REPORT_TOKENS = [
    { label: "Rapor Başlığı", value: "{{reportTitle}}" },
    { label: "Seri No", value: "{{serialNo}}" },
    { label: "Ürün Kodu", value: "{{productCode}}" },
    { label: "Ürün Adı", value: "{{productName}}" },
    { label: "Ürün Açıklaması", value: "{{productDescription}}" },
    { label: "Rapor Tarihi", value: "{{reportDate}}" },
    { label: "Testi Yapan", value: "{{testerName}}" },
    { label: "Onaylayan", value: "{{approverName}}" },
    { label: "Testçi İmza URL", value: "{{testerSignatureUrl}}" },
    { label: "Onay İmza URL", value: "{{approverSignatureUrl}}" },
    { label: "Logo URL", value: "{{logoUrl}}" },
];

const getReport01Data = (data: FixedTemplateData | null) =>
    data ?? DEFAULT_REPORT01_DATA;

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
        const [dragTestRowIndex, setDragTestRowIndex] = useState<number | null>(null);
        const [dragConformRowIndex, setDragConformRowIndex] = useState<number | null>(null);
    const [saveAsCode, setSaveAsCode] = useState("");
    const [saveAsName, setSaveAsName] = useState("");
    const [isFixedToolsOpen, setIsFixedToolsOpen] = useState(false);
    const [deleteFixedCode, setDeleteFixedCode] = useState("");
    const [selectedFixedTemplateCode, setSelectedFixedTemplateCode] = useState("");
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
    const [activeTab, setActiveTab] = useState<"general" | "fixed">("general");
    const [contentLocale, setContentLocale] = useState<ReportTemplateLocale>("tr");
    const [activeEditor, setActiveEditor] = useState<Editor | null>(null);
    const [imageUrl, setImageUrl] = useState("");
    const [isUploading, setIsUploading] = useState(false);
    const [uploadError, setUploadError] = useState<string | null>(null);
    const [openSections, setOpenSections] = useState<Set<string>>(
        new Set(["title"])
    );
    const [previewOpen, setPreviewOpen] = useState(false);
    const [previewLocale, setPreviewLocale] = useState<ReportTemplateLocale>("tr");
    const [outputTab, setOutputTab] = useState<"html" | "pdf">("html");
    const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
    const modalScrollRef = useRef<HTMLDivElement | null>(null);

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
      setSaveAsCode("");
      setSaveAsName("");
      setIsFixedToolsOpen(false);
      setDeleteFixedCode("");
      setSelectedFixedTemplateCode("");
      setBrandSearch("");
      setProductSearch("");
      setFormError(null);
      setActiveTab("general");
      setContentLocale("tr");
      setActiveEditor(null);
      setImageUrl("");
      setUploadError(null);
      setOpenSections(new Set(["title"]));
      setPreviewOpen(false);
      setPreviewLocale("tr");
      setOutputTab("html");
      setIsGeneratingPdf(false);
    setIsOpen(true);
  };

    const openForEdit = (template: ReportTemplate) => {
      setEditingCode(template.code);
    setForm({
      code: template.code,
        name: template.name ?? template.code,
        description: template.description ?? "",
                fixedTemplateKey: template.fixedTemplateKey ?? null,
                fixedTemplateData: template.fixedTemplateData ?? null,
      status: template.status,
        brandIds: template.brandIds ?? [],
        productCodes: template.productCodes ?? [],
                productEffectiveFrom: template.productEffectiveFrom ?? "",
        primaryBrandId: template.primaryBrandId ?? null,
        primaryProductCode: template.primaryProductCode ?? null,
        translations: {
            tr: normalizeSectionContent(template.translations?.tr),
            en: normalizeSectionContent(template.translations?.en),
            de: normalizeSectionContent(template.translations?.de),
        },
    });
        setSaveAsCode(`${template.code}-copy`);
        setSaveAsName(`${template.name ?? template.code} (Kopya)`);
        setIsFixedToolsOpen(false);
        setDeleteFixedCode("");
        setSelectedFixedTemplateCode(template.fixedTemplateKey ? template.code : "");
      setBrandSearch("");
      setProductSearch("");
      setFormError(null);
        setActiveTab("general");
        setContentLocale("tr");
        setActiveEditor(null);
        setImageUrl("");
        setUploadError(null);
        setOpenSections(new Set(["title"]));
        setPreviewOpen(false);
        setPreviewLocale("tr");
        setOutputTab("html");
        setIsGeneratingPdf(false);
    setIsOpen(true);
  };

    const openPreview = (template: ReportTemplate) => {
        setEditingCode(template.code);
        setForm({
            code: template.code,
            name: template.name ?? template.code,
            description: template.description ?? "",
            fixedTemplateKey: template.fixedTemplateKey ?? null,
            fixedTemplateData: template.fixedTemplateData ?? null,
            status: template.status,
            brandIds: template.brandIds ?? [],
            productCodes: template.productCodes ?? [],
            productEffectiveFrom: template.productEffectiveFrom ?? "",
            primaryBrandId: template.primaryBrandId ?? null,
            primaryProductCode: template.primaryProductCode ?? null,
            translations: {
                tr: normalizeSectionContent(template.translations?.tr),
                en: normalizeSectionContent(template.translations?.en),
                de: normalizeSectionContent(template.translations?.de),
            },
        });
        setPreviewLocale("tr");
        setPreviewOpen(true);
        setOutputTab("html");
        setIsGeneratingPdf(false);
        setIsOpen(false);
    };

  const closeModal = () => {
    setIsOpen(false);
      setEditingCode(null);
    setForm(defaultFormState);
      setSaveAsCode("");
      setSaveAsName("");
      setIsFixedToolsOpen(false);
      setDeleteFixedCode("");
      setSelectedFixedTemplateCode("");
        setBrandSearch("");
        setProductSearch("");
        setFormError(null);
        setActiveTab("general");
        setContentLocale("tr");
        setActiveEditor(null);
        setImageUrl("");
        setUploadError(null);
        setOpenSections(new Set(["title"]));
        setPreviewOpen(false);
        setPreviewLocale("tr");
        setOutputTab("html");
        setIsGeneratingPdf(false);
    };

    const toggleSection = (key: string) => {
        setOpenSections((prev) => {
            const next = new Set(prev);
            if (next.has(key)) {
                next.delete(key);
            } else {
                next.add(key);
            }
            return next;
        });
    };

    const insertToken = (token: string) => {
        if (!activeEditor) {
            setFormError("Önce bir içerik alanına tıklayın.");
            return;
        }
        activeEditor.chain().focus().insertContent(token).run();
    };

    const insertBlock = (html: string) => {
        if (!activeEditor) {
            setFormError("Önce bir içerik alanına tıklayın.");
            return;
        }
        activeEditor.chain().focus().insertContent(html).run();
    };

    const insertImageUrl = () => {
        if (!activeEditor) {
            setFormError("Önce bir içerik alanına tıklayın.");
            return;
        }
        const trimmed = imageUrl.trim();
        if (!trimmed) return;
        activeEditor.chain().focus().setImage({ src: trimmed }).run();
        setImageUrl("");
    };

    const handleUpload = async (file: File | null) => {
        if (!file) return;
        if (!activeEditor) {
            setFormError("Önce bir içerik alanına tıklayın.");
            return;
        }
        setUploadError(null);
        setIsUploading(true);
        try {
            const supabase = createSupabaseBrowserClient();
            const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
            const path = `reports / ${ Date.now() } -${ safeName } `;
            const { error: uploadError } = await supabase
                .storage
                .from("templates")
                .upload(path, file, { cacheControl: "3600", upsert: true });
            if (uploadError) {
                throw new Error(uploadError.message);
            }
            const { data } = supabase.storage.from("templates").getPublicUrl(path);
            const publicUrl = data?.publicUrl;
            if (!publicUrl) {
                throw new Error("Görsel URL alınamadı.");
            }
            activeEditor.chain().focus().setImage({ src: publicUrl }).run();
        } catch (err) {
            setUploadError(err instanceof Error ? err.message : "Görsel yüklenemedi");
        } finally {
            setIsUploading(false);
        }
    };

    const sampleTokenValues = {
        "{{reportTitle}}": form.name || form.code || "Test Raporu",
        "{{serialNo}}": "SR-000123",
        "{{productCode}}": "PRD-001",
        "{{productName}}": "Örnek Ürün",
        "{{productDescription}}": "Örnek ürün açıklaması",
        "{{reportDate}}": new Date().toISOString().slice(0, 10),
        "{{testerName}}": "Test Personeli",
        "{{approverName}}": "Kontrol Personeli",
        "{{testerSignatureUrl}}": "",
        "{{approverSignatureUrl}}": "",
        "{{logoUrl}}": "",
    };

    const replaceTokens = (content: string, values: Record<string, string>) =>
        Object.entries(values).reduce((acc, [token, value]) => acc.split(token).join(value), content);

    const buildReport01HtmlFromData = (
        data: FixedTemplateData,
        tokens: Record<string, string>
    ) => {
        const safe = (value: string) => value || "";
        const renderHeaders = data.testTable.headers
            .map(
                (header) =>
                    `<th style="border:1px solid #000; padding:6px;">${safe(header)}</th>`
            )
            .join("");
        const renderRows = data.testTable.rows
            .map((row, rowIndex) => {
                const rowWeight = data.testTableRowWeights?.[rowIndex] ?? "normal";
                const cells = row
                    .map(
                        (cell) =>
                            `<td style="border:1px solid #000; padding:6px; text-align:center; font-weight:${rowWeight};">${safe(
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
    <td style="border:1px solid #000; padding:6px; font-weight:${rowWeight};">
        ${safe(row.text)}
        ${row.subtext ? `<div style="font-size:10px;">${safe(row.subtext)}</div>` : ""}
    </td>
    <td style="border:1px solid #000; padding:6px; width:60px; text-align:center; font-weight:${rowWeight};">${safe(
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
        return replaceTokens(html, tokens);
    };

    const renderPreviewHtml = (locale: ReportTemplateLocale) => {
        if (isReport01) return buildReport01ContentHtml();
        const sections = form.translations[locale] ?? { title: "", body: "", result: "" };
        const htmlParts = [sections.title, sections.body, sections.result]
            .map((content) => (content ? replaceTokens(content, sampleTokenValues) : ""))
            .filter((content) => content.trim().length > 0);
        return htmlParts.join('<div style="height:12px;"></div>');
    };

    const isReport01 = useMemo(() => {
        return (form.fixedTemplateKey ?? "") === "report-01";
    }, [form.fixedTemplateKey]);

    useEffect(() => {
        if (!isReport01) return;
        setForm((prev) => {
            let changed = false;
            const nextTranslations: ReportTemplateTranslations = { ...prev.translations };
            LOCALES.forEach((locale) => {
                const current = prev.translations[locale] ?? { title: "", body: "", result: "" };
                if (current.title !== "" || current.result !== "" || current.body !== "") {
                    changed = true;
                }
                nextTranslations[locale] = {
                    title: "",
                    body: "",
                    result: "",
                };
            });
            const desiredData = prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA;
            if (prev.fixedTemplateData !== desiredData) {
                changed = true;
            }
            if (!changed) return prev;
            return {
                ...prev,
                translations: nextTranslations,
                fixedTemplateData: desiredData,
            };
        });
    }, [isReport01]);

    useEffect(() => {
        if (activeTab !== "general" && activeTab !== "fixed") {
            setActiveTab("general");
        }
    }, [activeTab]);

    useEffect(() => {
        if (modalScrollRef.current) {
            modalScrollRef.current.scrollTop = 0;
        }
    }, [activeTab]);

    const buildReport01ContentHtml = () => {
        return buildReport01HtmlFromData(getReport01Data(form.fixedTemplateData), sampleTokenValues);
    };

    const buildReportContentHtml = (locale: ReportTemplateLocale) => {
        if (isReport01) return buildReport01ContentHtml();
        return "";
    };

    const buildReportDocumentHtml = (locale: ReportTemplateLocale) => {
        const content = buildReportContentHtml(locale) || "<div>İçerik bulunamadı.</div>";
        return `
<!doctype html>
<html lang="tr">
    <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>${form.name || form.code || "Test Raporu"}</title>
        <style>
            * { box-sizing: border-box; }
            body { margin: 0; padding: 0; font-family: Arial, sans-serif; color: #111; }
            .page { width: 210mm; min-height: 297mm; padding: 16mm; margin: 0 auto; background: #fff; }
            .report-header { display: flex; gap: 16px; align-items: center; margin-bottom: 12px; }
            .logo-box { width: 70px; height: 70px; border: 1px solid #111; display:flex; align-items:center; justify-content:center; font-size:10px; }
            .report-title { flex: 1; text-align: center; }
            .report-title .title { font-weight: 700; font-size: 16px; }
            .report-title .subtitle { font-size: 11px; margin-top: 2px; }
            .info-table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 12px; }
            .info-table td { border: 1px solid #111; padding: 6px; }
            .section-title { font-weight: 700; font-size: 12px; margin-top: 10px; }
            .result-box { border: 1px solid #111; padding: 8px; font-size: 12px; margin-top: 6px; }
            @page { size: A4; margin: 12mm; }
            @media print { body { background: #fff; } .page { box-shadow: none; } }
        </style>
    </head>
    <body>
        <div class="page">
            ${content}
        </div>
    </body>
</html>
`.trim();
    };

    const buildReportPdfMarkup = (locale: ReportTemplateLocale) => {
        const content = buildReportContentHtml(locale) || "<div>İçerik bulunamadı.</div>";
        return `
<style>
    * { box-sizing: border-box; }
    .page { width: 210mm; min-height: 297mm; padding: 16mm; margin: 0 auto; font-family: Arial, sans-serif; color: #111; }
    .report-header { display: flex; gap: 16px; align-items: center; margin-bottom: 12px; }
    .logo-box { width: 70px; height: 70px; border: 1px solid #111; display: flex; align-items: center; justify-content: center; font-size: 10px; }
    .report-title { flex: 1; text-align: center; }
    .report-title .title { font-weight: 700; font-size: 16px; }
    .report-title .subtitle { font-size: 11px; margin-top: 2px; }
    .info-table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 12px; }
    .info-table td { border: 1px solid #111; padding: 6px; }
    .section-title { font-weight: 700; font-size: 12px; margin-top: 10px; }
    .result-box { border: 1px solid #111; padding: 8px; font-size: 12px; margin-top: 6px; }
</style>
<div class="page">${content}</div>
`.trim();
    };

    const handleHtmlPrint = () => {
        const html = buildReportDocumentHtml(contentLocale);
        const reportWindow = window.open("", "_blank", "noopener,noreferrer");
        if (!reportWindow) {
            setFormError("Rapor penceresi açılamadı.");
            return;
        }
        reportWindow.document.open();
        reportWindow.document.write(html);
        reportWindow.document.close();
        reportWindow.focus();
        reportWindow.onload = () => reportWindow.print();
    };

    const handleDirectPdf = async () => {
        setIsGeneratingPdf(true);
        try {
            const html2pdfModule = await import("html2pdf.js");
            const html2pdf = (html2pdfModule as { default: any }).default;
            const container = document.createElement("div");
            container.innerHTML = buildReportPdfMarkup(contentLocale);
            const filename = `report - ${ form.code || "template" }.pdf`;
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
            setFormError(err instanceof Error ? err.message : "PDF oluşturulamadı");
        } finally {
            setIsGeneratingPdf(false);
        }
        };

    const updatePrimaryBrandId = (nextIds: string[], current?: string | null) => {
        if (current && nextIds.includes(current)) return current;
        if (nextIds.length === 1) return nextIds[0];
        return nextIds.length ? nextIds[0] : null;
    };

    const handleSaveAsFixedTemplate = async () => {
        if (!saveAsCode.trim()) {
            setFormError("Yeni şablon kodu zorunlu.");
            return;
        }
        if (!saveAsName.trim()) {
            setFormError("Yeni şablon adı zorunlu.");
            return;
        }
        setIsSaving(true);
        setFormError(null);
        try {
            await createReportTemplate({
                code: saveAsCode.trim(),
                name: saveAsName.trim(),
                description: form.description ?? "",
                fixedTemplateKey: form.fixedTemplateKey ?? null,
                fixedTemplateData: form.fixedTemplateData ?? DEFAULT_REPORT01_DATA,
                status: form.status,
                brandIds: form.brandIds,
                productCodes: form.productCodes,
                productEffectiveFrom: form.productEffectiveFrom || null,
                primaryBrandId: form.primaryBrandId,
                primaryProductCode: form.primaryProductCode,
                translations: form.translations,
            });
            await refreshTemplates();
            setEditingCode(saveAsCode.trim());
            setForm((prev) => ({
                ...prev,
                code: saveAsCode.trim(),
                name: saveAsName.trim(),
            }));
            setSaveAsCode("");
            setSaveAsName("");
        } catch (err) {
            setFormError(err instanceof Error ? err.message : "Şablon kaydedilemedi");
        } finally {
            setIsSaving(false);
        }
    };

    const moveTestRow = (fromIndex: number, toIndex: number) => {
        if (fromIndex === toIndex) return;
        setForm((prev) => {
            const current = prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA;
            const rows = [...current.testTable.rows];
            const weights = [
                ...(current.testTableRowWeights ??
                    current.testTable.rows.map(() => "normal")),
            ];
            const [movedRow] = rows.splice(fromIndex, 1);
            rows.splice(toIndex, 0, movedRow);
            const [movedWeight] = weights.splice(fromIndex, 1);
            weights.splice(toIndex, 0, movedWeight);
            return {
                ...prev,
                fixedTemplateData: {
                    ...current,
                    testTable: {
                        ...current.testTable,
                        rows,
                    },
                    testTableRowWeights: weights,
                },
            };
        });
    };

    const moveConformRow = (fromIndex: number, toIndex: number) => {
        if (fromIndex === toIndex) return;
        setForm((prev) => {
            const current = prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA;
            const rows = [...current.conformityRows];
            const weights = [
                ...(current.conformityRowWeights ??
                    current.conformityRows.map(() => "normal")),
            ];
            const [movedRow] = rows.splice(fromIndex, 1);
            rows.splice(toIndex, 0, movedRow);
            const [movedWeight] = weights.splice(fromIndex, 1);
            weights.splice(toIndex, 0, movedWeight);
            return {
                ...prev,
                fixedTemplateData: {
                    ...current,
                    conformityRows: rows,
                    conformityRowWeights: weights,
                },
            };
        });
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
                    fixedTemplateKey: form.fixedTemplateKey,
                    fixedTemplateData: form.fixedTemplateData,
                    status: form.status,
                    brandIds: form.brandIds,
                    productCodes: form.productCodes,
                    productEffectiveFrom: form.productEffectiveFrom || null,
                    primaryBrandId: form.primaryBrandId,
                    primaryProductCode: form.primaryProductCode,
                    translations: form.translations,
                });
            } else {
                await createReportTemplate({
                    code,
                    name,
                    description: form.description,
                    fixedTemplateKey: form.fixedTemplateKey,
                    fixedTemplateData: form.fixedTemplateData,
                    status: form.status,
                    brandIds: form.brandIds,
                    productCodes: form.productCodes,
                    productEffectiveFrom: form.productEffectiveFrom || null,
                    primaryBrandId: form.primaryBrandId,
                    primaryProductCode: form.primaryProductCode,
                    translations: form.translations,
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
                                  <th className="px-4 py-3">İşlemler</th>
                              </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                              {isLoading ? (
                                  <tr>
                                      <td className="px-4 py-6 text-sm text-zinc-500" colSpan={6}>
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
                                              <div className="flex flex-wrap gap-2">
                                                  <button
                                                      type="button"
                                                      onClick={() => openPreview(template)}
                                                      title="Ön izleme"
                                                      aria-label="Ön izleme"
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
                                                          <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12Z" />
                                                          <circle cx="12" cy="12" r="3" />
                                                      </svg>
                                                  </button>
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
                                                  {template.status === "Aktif" ? (
                                                      <button
                                                          type="button"
                                                          onClick={() => toggleStatus(template)}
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
                                                  ) : (
                                                      <button
                                                          type="button"
                                                          onClick={() => toggleStatus(template)}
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
                                          colSpan={6}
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
              <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-4 py-8">
                  <div className="flex w-full max-w-4xl flex-col rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-900 max-h-[90vh] min-h-[70vh]">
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

                      <div ref={modalScrollRef} className="mt-6 flex-1 overflow-y-auto pr-2">
                                                    <div className="space-y-4">
                              <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-800">
                                  <div className="inline-flex rounded-full bg-zinc-100 p-1 text-sm dark:bg-zinc-800">
                                      <button
                                          type="button"
                                          onClick={() => setActiveTab("general")}
                                          className={`px-4 py-1.5 text-xs font-semibold transition ${activeTab === "general"
                                                  ? "rounded-full bg-white text-zinc-900 shadow-sm dark:bg-zinc-900 dark:text-zinc-100"
                                                  : "rounded-full text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white"
                                              }`}
                                      >
                                          Genel Bilgiler
                                      </button>
                                      <button
                                          type="button"
                                          onClick={() => setActiveTab("fixed")}
                                          className={`px-4 py-1.5 text-xs font-semibold transition ${activeTab === "fixed"
                                                  ? "rounded-full bg-white text-zinc-900 shadow-sm dark:bg-zinc-900 dark:text-zinc-100"
                                                  : "rounded-full text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white"
                                              }`}
                                      >
                                          Sabit Şablon
                                      </button>
                                  </div>
                              </div>

                          {activeTab === "general" && (
                              <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
                                  <div className="space-y-4">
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
                                              rows={4}
                                              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                                          />
                                      </div>
                                      <div className="grid gap-4 sm:grid-cols-2">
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
                                              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                                  Bu tarihten itibaren seçili ürünler bu şablonu kullanır.
                                              </p>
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
                                  </div>
                                  <div className="space-y-4">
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
                                          <div className="max-h-32 space-y-2 overflow-y-auto rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm dark:border-zinc-800 dark:bg-zinc-950">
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
                                          <div className="max-h-32 space-y-2 overflow-y-auto rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm dark:border-zinc-800 dark:bg-zinc-950">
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
                                      </div>
                                  </div>
                              </div>
                          )}

                          {activeTab === "fixed" && (
                              <div className="space-y-4">
                                  <div className="space-y-1">
                                          <label className="text-[11px] font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                                              Sabit Şablon
                                          </label>
                                      <select
                                              value={selectedFixedTemplateCode}
                                              onChange={(event) => {
                                                  const code = event.target.value;
                                                  if (!code) {
                                                      setSelectedFixedTemplateCode("");
                                                      setForm((prev) => ({
                                                          ...prev,
                                                      fixedTemplateKey: null,
                                                      fixedTemplateData: null,
                                                  }));
                                                  return;
                                              }
                                              const selected = templates.find(
                                                  (template) => template.code === code
                                              );
                                              if (!selected) return;
                                              setSelectedFixedTemplateCode(code);
                                              setForm((prev) => ({
                                                  ...prev,
                                                  fixedTemplateKey: selected.fixedTemplateKey ?? null,
                                                  fixedTemplateData: selected.fixedTemplateData ?? prev.fixedTemplateData,
                                              }));
                                          }}
                                          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                                      >
                                          <option value="">Seçilmedi</option>
                                              {templates
                                                  .filter((template) => template.fixedTemplateKey)
                                                  .map((template) => (
                                                      <option key={template.code} value={template.code}>
                                                          {template.name || template.code}
                                                      </option>
                                                  ))}
                                          </select>
                                      </div>
                                      <div className="rounded-2xl border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950">
                                          <button
                                              type="button"
                                              onClick={() => setIsFixedToolsOpen((prev) => !prev)}
                                              className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold text-zinc-900 dark:text-zinc-100"
                                          >
                                              Sabit Şablon Araçları
                                              <span className="text-zinc-400">
                                                  {isFixedToolsOpen ? "−" : "+"}
                                              </span>
                                          </button>
                                          {isFixedToolsOpen && (
                                              <div className="space-y-4 px-4 pb-4">
                                                  <div>
                                                      <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                                          Sabit Şablonu Yeni Kaydet
                                                      </div>
                                                      <div className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                                                          Mevcut düzenlemeyi yeni bir sabit şablon olarak kaydedin.
                                                      </div>
                                                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                                          <div className="space-y-1">
                                                              <label className="text-[11px] font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                                                                  Yeni Şablon Kodu
                                                              </label>
                                                              <input
                                                                  value={saveAsCode}
                                                                  onChange={(event) => setSaveAsCode(event.target.value)}
                                                                  placeholder="RAPOR-01-KOPYA"
                                                                  className="w-full rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                                                              />
                                                          </div>
                                                          <div className="space-y-1">
                                                              <label className="text-[11px] font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                                                                  Yeni Şablon Adı
                                                              </label>
                                                              <input
                                                                  value={saveAsName}
                                                                  onChange={(event) => setSaveAsName(event.target.value)}
                                                                  placeholder="Rapor 01 (Kopya)"
                                                                  className="w-full rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                                                              />
                                                          </div>
                                                      </div>
                                                      <div className="mt-3">
                                                          <button
                                                              type="button"
                                                              onClick={handleSaveAsFixedTemplate}
                                                              disabled={isSaving}
                                                              className="rounded-md border border-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                                                          >
                                                              Yeni Sabit Şablon Olarak Kaydet
                                                          </button>
                                                      </div>
                                                  </div>
                                                  <div className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
                                                      <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                                          Sabit Şablon Sil
                                                      </div>
                                                      <div className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                                                          Seçilen sabit şablon silinir. Bu işlem geri alınamaz.
                                                      </div>
                                                      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto]">
                                                          <select
                                                              value={deleteFixedCode}
                                                              onChange={(event) => setDeleteFixedCode(event.target.value)}
                                                              className="w-full rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                                                          >
                                                              <option value="">Şablon seçin</option>
                                                              {templates
                                                                  .filter((template) => template.fixedTemplateKey)
                                                                  .map((template) => (
                                                                      <option key={template.code} value={template.code}>
                                                                          {template.name || template.code}
                                                                      </option>
                                                                  ))}
                                                          </select>
                                                          <button
                                                              type="button"
                                                              disabled={!deleteFixedCode}
                                                              onClick={() => {
                                                                  const target = templates.find(
                                                                      (template) => template.code === deleteFixedCode
                                                                  );
                                                                  if (target) {
                                                                      setDeleteTarget(target);
                                                                  }
                                                              }}
                                                              className="rounded-md border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-red-900/60 dark:text-red-300 dark:hover:bg-red-900/30"
                                                          >
                                                              Sil
                                                          </button>
                                                      </div>
                                                  </div>
                                              </div>
                                          )}
                                  </div>
                                  {isReport01 && (
                                      <div className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-4 text-xs text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
                                          <div className="grid gap-3 sm:grid-cols-2">
                                              <div className="space-y-1">
                                                  <label className="text-[11px] font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                                                      Başlık
                                                  </label>
                                                  <input
                                                      value={form.fixedTemplateData?.title ?? DEFAULT_REPORT01_DATA.title}
                                                      onChange={(event) =>
                                                          setForm((prev) => ({
                                                              ...prev,
                                                              fixedTemplateData: {
                                                                  ...(prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA),
                                                                  title: event.target.value,
                                                              },
                                                          }))
                                                      }
                                                      className="w-full rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                                                  />
                                              </div>
                                              <div className="space-y-1">
                                                  <label className="text-[11px] font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                                                      Alt Başlık
                                                  </label>
                                                  <input
                                                      value={form.fixedTemplateData?.subtitle ?? DEFAULT_REPORT01_DATA.subtitle}
                                                      onChange={(event) =>
                                                          setForm((prev) => ({
                                                              ...prev,
                                                              fixedTemplateData: {
                                                                  ...(prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA),
                                                                  subtitle: event.target.value,
                                                              },
                                                          }))
                                                      }
                                                      className="w-full rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                                                  />
                                              </div>
                                          </div>

                                          <div className="grid gap-3 sm:grid-cols-3">
                                              <div className="space-y-1">
                                                  <label className="text-[11px] font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                                                      Seri Etiketi
                                                  </label>
                                                  <input
                                                      value={form.fixedTemplateData?.serialLabel ?? DEFAULT_REPORT01_DATA.serialLabel}
                                                      onChange={(event) =>
                                                          setForm((prev) => ({
                                                              ...prev,
                                                              fixedTemplateData: {
                                                                  ...(prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA),
                                                                  serialLabel: event.target.value,
                                                              },
                                                          }))
                                                      }
                                                      className="w-full rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                                                  />
                                              </div>
                                              <div className="space-y-1">
                                                  <label className="text-[11px] font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                                                      Ürün Etiketi
                                                  </label>
                                                  <input
                                                      value={form.fixedTemplateData?.productLabel ?? DEFAULT_REPORT01_DATA.productLabel}
                                                      onChange={(event) =>
                                                          setForm((prev) => ({
                                                              ...prev,
                                                              fixedTemplateData: {
                                                                  ...(prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA),
                                                                  productLabel: event.target.value,
                                                              },
                                                          }))
                                                      }
                                                      className="w-full rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                                                  />
                                              </div>
                                              <div className="space-y-1">
                                                  <label className="text-[11px] font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                                                      Tarih Etiketi
                                                  </label>
                                                  <input
                                                      value={form.fixedTemplateData?.dateLabel ?? DEFAULT_REPORT01_DATA.dateLabel}
                                                      onChange={(event) =>
                                                          setForm((prev) => ({
                                                              ...prev,
                                                              fixedTemplateData: {
                                                                  ...(prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA),
                                                                  dateLabel: event.target.value,
                                                              },
                                                          }))
                                                      }
                                                      className="w-full rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                                                  />
                                              </div>
                                          </div>

                                          <div className="grid gap-3 sm:grid-cols-2">
                                              <div className="space-y-1">
                                                  <label className="text-[11px] font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                                                      Sağ Üst Satır 1 (Sol)
                                                  </label>
                                                  <input
                                                      value={
                                                          form.fixedTemplateData?.rightInfo.line1Left ??
                                                          DEFAULT_REPORT01_DATA.rightInfo.line1Left
                                                      }
                                                      onChange={(event) =>
                                                          setForm((prev) => ({
                                                              ...prev,
                                                              fixedTemplateData: {
                                                                  ...(prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA),
                                                                  rightInfo: {
                                                                      ...(prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA).rightInfo,
                                                                      line1Left: event.target.value,
                                                                  },
                                                              },
                                                          }))
                                                      }
                                                      className="w-full rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                                                  />
                                              </div>
                                              <div className="space-y-1">
                                                  <label className="text-[11px] font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                                                      Sağ Üst Satır 1 (Sağ)
                                                  </label>
                                                  <input
                                                      value={
                                                          form.fixedTemplateData?.rightInfo.line1Right ??
                                                          DEFAULT_REPORT01_DATA.rightInfo.line1Right
                                                      }
                                                      onChange={(event) =>
                                                          setForm((prev) => ({
                                                              ...prev,
                                                              fixedTemplateData: {
                                                                  ...(prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA),
                                                                  rightInfo: {
                                                                      ...(prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA).rightInfo,
                                                                      line1Right: event.target.value,
                                                                  },
                                                              },
                                                          }))
                                                      }
                                                      className="w-full rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                                                  />
                                              </div>
                                          </div>

                                          <div className="grid gap-3 sm:grid-cols-2">
                                              <div className="space-y-1">
                                                  <label className="text-[11px] font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                                                      Sağ Üst Satır 2 (Sol)
                                                  </label>
                                                  <input
                                                      value={
                                                          form.fixedTemplateData?.rightInfo.line2Left ??
                                                          DEFAULT_REPORT01_DATA.rightInfo.line2Left
                                                      }
                                                      onChange={(event) =>
                                                          setForm((prev) => ({
                                                              ...prev,
                                                              fixedTemplateData: {
                                                                  ...(prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA),
                                                                  rightInfo: {
                                                                      ...(prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA).rightInfo,
                                                                      line2Left: event.target.value,
                                                                  },
                                                              },
                                                          }))
                                                      }
                                                      className="w-full rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                                                  />
                                              </div>
                                              <div className="space-y-1">
                                                  <label className="text-[11px] font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                                                      Sağ Üst Satır 2 (Sağ)
                                                  </label>
                                                  <input
                                                      value={
                                                          form.fixedTemplateData?.rightInfo.line2Right ??
                                                          DEFAULT_REPORT01_DATA.rightInfo.line2Right
                                                      }
                                                      onChange={(event) =>
                                                          setForm((prev) => ({
                                                              ...prev,
                                                              fixedTemplateData: {
                                                                  ...(prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA),
                                                                  rightInfo: {
                                                                      ...(prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA).rightInfo,
                                                                      line2Right: event.target.value,
                                                                  },
                                                              },
                                                          }))
                                                      }
                                                      className="w-full rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                                                  />
                                              </div>
                                          </div>

                                          <div className="space-y-2">
                                              <div className="flex items-center justify-between">
                                                  <div className="text-[11px] font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                                                      Test Tablosu Başlıkları
                                                  </div>
                                              </div>
                                              <div className="grid grid-cols-2 gap-1 sm:grid-cols-7">
                                                  {(form.fixedTemplateData ?? DEFAULT_REPORT01_DATA).testTable.headers.map(
                                                      (header, index) => (
                                                          <input
                                                              key={index}
                                                              value={header}
                                                              onChange={(event) =>
                                                                  setForm((prev) => {
                                                                      const current =
                                                                          prev.fixedTemplateData ??
                                                                          DEFAULT_REPORT01_DATA;
                                                                      const headers = [...current.testTable.headers];
                                                                      headers[index] = event.target.value;
                                                                      return {
                                                                          ...prev,
                                                                          fixedTemplateData: {
                                                                              ...current,
                                                                              testTable: {
                                                                                  ...current.testTable,
                                                                                  headers,
                                                                              },
                                                                          },
                                                                      };
                                                                  })
                                                              }
                                                              className="w-full min-w-0 rounded-md border border-zinc-200 bg-white px-1 py-1 text-[11px] dark:border-zinc-700 dark:bg-zinc-950"
                                                          />
                                                      )
                                                  )}
                                              </div>
                                          </div>

                                          <div className="space-y-2">
                                              <div className="flex items-center justify-between">
                                                  <div className="text-[11px] font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                                                      Test Tablosu Satırları
                                                  </div>
                                                  <button
                                                      type="button"
                                                      onClick={() =>
                                                          setForm((prev) => {
                                                              const current =
                                                                  prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA;
                                                              const weights =
                                                                  current.testTableRowWeights ??
                                                                  current.testTable.rows.map(() => "normal");
                                                              return {
                                                                  ...prev,
                                                                  fixedTemplateData: {
                                                                      ...current,
                                                                      testTable: {
                                                                          ...current.testTable,
                                                                          rows: [
                                                                              ...current.testTable.rows,
                                                                              new Array(
                                                                                  current.testTable.headers.length
                                                                              ).fill(""),
                                                                          ],
                                                                      },
                                                                      testTableRowWeights: [...weights, "normal"],
                                                                  },
                                                              };
                                                          })
                                                      }
                                                      className="rounded-md border border-zinc-200 px-2 py-1 text-[11px] text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                                                  >
                                                      Satır Ekle
                                                  </button>
                                              </div>
                                              <div className="space-y-2">
                                                  {(form.fixedTemplateData ?? DEFAULT_REPORT01_DATA).testTable.rows.map(
                                                      (row, rowIndex) => {
                                                          const rowWeight =
                                                              (
                                                                  form.fixedTemplateData
                                                                      ?.testTableRowWeights ??
                                                                  DEFAULT_REPORT01_DATA.testTableRowWeights ??
                                                                  []
                                                              )[rowIndex] ?? "normal";
                                                          return (
                                                              <div
                                                                  key={rowIndex}
                                                                  className="space-y-1"
                                                                  onDragOver={(event) => event.preventDefault()}
                                                                  onDrop={() => {
                                                                      if (dragTestRowIndex === null) return;
                                                                      moveTestRow(dragTestRowIndex, rowIndex);
                                                                      setDragTestRowIndex(null);
                                                                  }}
                                                              >
                                                                  <div className="flex items-center justify-between">
                                                                      <span className="text-[11px] text-zinc-500">
                                                                          Satır {rowIndex + 1}
                                                                      </span>
                                                                      <button
                                                                          type="button"
                                                                          onClick={() =>
                                                                              setForm((prev) => {
                                                                                  const current =
                                                                                      prev.fixedTemplateData ??
                                                                                      DEFAULT_REPORT01_DATA;
                                                                                  const rows =
                                                                                      current.testTable.rows.filter(
                                                                                          (_, index) =>
                                                                                              index !== rowIndex
                                                                                      );
                                                                                  const weights = (
                                                                                      current.testTableRowWeights ??
                                                                                      current.testTable.rows.map(() => "normal")
                                                                                  ).filter((_, index) => index !== rowIndex);
                                                                                  return {
                                                                                      ...prev,
                                                                                      fixedTemplateData: {
                                                                                          ...current,
                                                                                          testTable: {
                                                                                              ...current.testTable,
                                                                                              rows,
                                                                                          },
                                                                                          testTableRowWeights: weights,
                                                                                      },
                                                                                  };
                                                                              })
                                                                          }
                                                                          className="text-[11px] text-red-500 hover:text-red-600"
                                                                      >
                                                                          Sil
                                                                      </button>
                                                                  </div>
                                                                  <div className="grid grid-cols-2 gap-1 sm:grid-cols-[24px_40px_repeat(7,minmax(0,1fr))]">
                                                                      <button
                                                                          type="button"
                                                                          draggable
                                                                          onDragStart={() => setDragTestRowIndex(rowIndex)}
                                                                          onDragEnd={() => setDragTestRowIndex(null)}
                                                                          className="flex h-6 w-6 items-center justify-center rounded border border-zinc-200 text-[11px] text-zinc-500 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                                                                          title="Sürükleyerek taşı"
                                                                      >
                                                                          ≡
                                                                      </button>
                                                                      <button
                                                                          type="button"
                                                                          onClick={() =>
                                                                              setForm((prev) => {
                                                                                  const current =
                                                                                      prev.fixedTemplateData ??
                                                                                      DEFAULT_REPORT01_DATA;
                                                                                  const weights = [
                                                                                      ...(current.testTableRowWeights ??
                                                                                          current.testTable.rows.map(() => "normal")),
                                                                                  ];
                                                                                  weights[rowIndex] =
                                                                                      weights[rowIndex] === "bold"
                                                                                          ? "normal"
                                                                                          : "bold";
                                                                                  return {
                                                                                      ...prev,
                                                                                      fixedTemplateData: {
                                                                                          ...current,
                                                                                          testTableRowWeights: weights,
                                                                                      },
                                                                                  };
                                                                              })
                                                                          }
                                                                          className="relative flex h-6 w-10 items-center rounded-full border border-zinc-300 bg-zinc-100 text-[10px] font-semibold text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                                                                      >
                                                                          <span className="absolute left-1">N</span>
                                                                          <span className="absolute right-1">K</span>
                                                                          <span
                                                                              className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform dark:bg-zinc-200 ${
                                                                                  rowWeight === "bold"
                                                                                      ? "translate-x-5"
                                                                                      : "translate-x-0"
                                                                              }`}
                                                                          />
                                                                      </button>
                                                                      {row.map((cell, cellIndex) => (
                                                                          <input
                                                                              key={cellIndex}
                                                                              value={cell}
                                                                              onChange={(event) =>
                                                                                  setForm((prev) => {
                                                                                      const current =
                                                                                          prev.fixedTemplateData ??
                                                                                          DEFAULT_REPORT01_DATA;
                                                                                      const rows =
                                                                                          current.testTable.rows.map(
                                                                                              (innerRow, index) =>
                                                                                                  index === rowIndex
                                                                                                      ? innerRow.map(
                                                                                                            (innerCell, innerIndex) =>
                                                                                                                innerIndex === cellIndex
                                                                                                                    ? event.target.value
                                                                                                                    : innerCell
                                                                                                        )
                                                                                                      : innerRow
                                                                                          );
                                                                                      return {
                                                                                          ...prev,
                                                                                          fixedTemplateData: {
                                                                                              ...current,
                                                                                              testTable: {
                                                                                                  ...current.testTable,
                                                                                                  rows,
                                                                                              },
                                                                                          },
                                                                                      };
                                                                                  })
                                                                              }
                                                                              className={`w-full min-w-0 rounded-md border border-zinc-200 bg-white px-1 py-1 text-[11px] dark:border-zinc-700 dark:bg-zinc-950 ${
                                                                                  rowWeight === "bold" ? "font-semibold" : "font-normal"
                                                                              }`}
                                                                          />
                                                                      ))}
                                                                  </div>
                                                              </div>
                                                          );
                                                      }
                                                  )}
                                              </div>
                                          </div>

                                          <div className="space-y-2">
                                              <div className="flex items-center justify-between">
                                                  <div className="text-[11px] font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                                                      Uygunluk Testleri
                                                  </div>
                                                  <button
                                                      type="button"
                                                      onClick={() =>
                                                          setForm((prev) => {
                                                              const current =
                                                                  prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA;
                                                              const weights =
                                                                  current.conformityRowWeights ??
                                                                  current.conformityRows.map(() => "normal");
                                                              return {
                                                                  ...prev,
                                                                  fixedTemplateData: {
                                                                      ...current,
                                                                      conformityRows: [
                                                                          ...current.conformityRows,
                                                                          { text: "", subtext: "", result: "" },
                                                                      ],
                                                                      conformityRowWeights: [...weights, "normal"],
                                                                  },
                                                              };
                                                          })
                                                      }
                                                      className="rounded-md border border-zinc-200 px-2 py-1 text-[11px] text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                                                  >
                                                      Satır Ekle
                                                  </button>
                                              </div>
                                              <div className="space-y-2">
                                                  {(form.fixedTemplateData ?? DEFAULT_REPORT01_DATA).conformityRows.map(
                                                      (row, rowIndex) => {
                                                          const rowWeight =
                                                              (
                                                                  form.fixedTemplateData?.conformityRowWeights ??
                                                                  DEFAULT_REPORT01_DATA.conformityRowWeights ??
                                                                  []
                                                              )[rowIndex] ?? "normal";
                                                          return (
                                                              <div
                                                                  key={rowIndex}
                                                                  className="grid gap-2 sm:grid-cols-[110px_2fr_2fr_1fr_auto]"
                                                                  onDragOver={(event) => event.preventDefault()}
                                                                  onDrop={() => {
                                                                      if (dragConformRowIndex === null) return;
                                                                      moveConformRow(dragConformRowIndex, rowIndex);
                                                                      setDragConformRowIndex(null);
                                                                  }}
                                                              >
                                                                  <div className="flex items-center gap-2">
                                                                      <button
                                                                          type="button"
                                                                          draggable
                                                                          onDragStart={() =>
                                                                              setDragConformRowIndex(rowIndex)
                                                                          }
                                                                          onDragEnd={() => setDragConformRowIndex(null)}
                                                                          className="flex h-5 w-5 items-center justify-center rounded border border-zinc-200 text-[11px] text-zinc-500 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                                                                          title="Sürükleyerek taşı"
                                                                      >
                                                                          ≡
                                                                      </button>
                                                                      <button
                                                                          type="button"
                                                                          onClick={() =>
                                                                              setForm((prev) => {
                                                                                  const current =
                                                                                      prev.fixedTemplateData ??
                                                                                      DEFAULT_REPORT01_DATA;
                                                                                  const weights = [
                                                                                      ...(current.conformityRowWeights ??
                                                                                          current.conformityRows.map(() => "normal")),
                                                                                  ];
                                                                                  weights[rowIndex] =
                                                                                      weights[rowIndex] === "bold"
                                                                                          ? "normal"
                                                                                          : "bold";
                                                                                  return {
                                                                                      ...prev,
                                                                                      fixedTemplateData: {
                                                                                          ...current,
                                                                                          conformityRowWeights: weights,
                                                                                      },
                                                                                  };
                                                                              })
                                                                          }
                                                                          className="relative flex h-5 w-10 items-center rounded-full border border-zinc-300 bg-zinc-100 text-[10px] font-semibold text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                                                                      >
                                                                          <span className="absolute left-1">N</span>
                                                                          <span className="absolute right-1">K</span>
                                                                          <span
                                                                              className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform dark:bg-zinc-200 ${
                                                                                  rowWeight === "bold"
                                                                                      ? "translate-x-5"
                                                                                      : "translate-x-0"
                                                                              }`}
                                                                          />
                                                                      </button>
                                                                  </div>
                                                                  <input
                                                                      value={row.text}
                                                                      onChange={(event) =>
                                                                          setForm((prev) => {
                                                                              const current =
                                                                                  prev.fixedTemplateData ??
                                                                                  DEFAULT_REPORT01_DATA;
                                                                              const conformityRows =
                                                                                  current.conformityRows.map(
                                                                                      (item, index) =>
                                                                                          index === rowIndex
                                                                                              ? {
                                                                                                    ...item,
                                                                                                    text: event.target.value,
                                                                                                }
                                                                                              : item
                                                                                  );
                                                                              return {
                                                                                  ...prev,
                                                                                  fixedTemplateData: {
                                                                                      ...current,
                                                                                      conformityRows,
                                                                                  },
                                                                              };
                                                                          })
                                                                      }
                                                                      className={`w-full rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950 ${
                                                                          rowWeight === "bold"
                                                                              ? "font-semibold"
                                                                              : "font-normal"
                                                                      }`}
                                                                  />
                                                                  <input
                                                                      value={row.subtext ?? ""}
                                                                      onChange={(event) =>
                                                                          setForm((prev) => {
                                                                              const current =
                                                                                  prev.fixedTemplateData ??
                                                                                  DEFAULT_REPORT01_DATA;
                                                                              const conformityRows =
                                                                                  current.conformityRows.map(
                                                                                      (item, index) =>
                                                                                          index === rowIndex
                                                                                              ? {
                                                                                                    ...item,
                                                                                                    subtext: event.target.value,
                                                                                                }
                                                                                              : item
                                                                                  );
                                                                              return {
                                                                                  ...prev,
                                                                                  fixedTemplateData: {
                                                                                      ...current,
                                                                                      conformityRows,
                                                                                  },
                                                                              };
                                                                          })
                                                                      }
                                                                      className={`w-full rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950 ${
                                                                          rowWeight === "bold"
                                                                              ? "font-semibold"
                                                                              : "font-normal"
                                                                      }`}
                                                                  />
                                                                  <input
                                                                      value={row.result}
                                                                      onChange={(event) =>
                                                                          setForm((prev) => {
                                                                              const current =
                                                                                  prev.fixedTemplateData ??
                                                                                  DEFAULT_REPORT01_DATA;
                                                                              const conformityRows =
                                                                                  current.conformityRows.map(
                                                                                      (item, index) =>
                                                                                          index === rowIndex
                                                                                              ? {
                                                                                                    ...item,
                                                                                                    result: event.target.value,
                                                                                                }
                                                                                              : item
                                                                                  );
                                                                              return {
                                                                                  ...prev,
                                                                                  fixedTemplateData: {
                                                                                      ...current,
                                                                                      conformityRows,
                                                                                  },
                                                                              };
                                                                          })
                                                                      }
                                                                      className={`w-full rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950 ${
                                                                          rowWeight === "bold"
                                                                              ? "font-semibold"
                                                                              : "font-normal"
                                                                      }`}
                                                                  />
                                                                  <button
                                                                      type="button"
                                                                      onClick={() =>
                                                                          setForm((prev) => {
                                                                              const current =
                                                                                  prev.fixedTemplateData ??
                                                                                  DEFAULT_REPORT01_DATA;
                                                                              const conformityRows =
                                                                                  current.conformityRows.filter(
                                                                                      (_, index) => index !== rowIndex
                                                                                  );
                                                                              const weights = (
                                                                                  current.conformityRowWeights ??
                                                                                  current.conformityRows.map(() => "normal")
                                                                              ).filter((_, index) => index !== rowIndex);
                                                                              return {
                                                                                  ...prev,
                                                                                  fixedTemplateData: {
                                                                                      ...current,
                                                                                      conformityRows,
                                                                                      conformityRowWeights: weights,
                                                                                  },
                                                                              };
                                                                          })
                                                                      }
                                                                      className="text-[11px] text-red-500 hover:text-red-600"
                                                                  >
                                                                      Sil
                                                                  </button>
                                                              </div>
                                                          );
                                                      }
                                                  )}
                                              </div>
                                          </div>

                                          <div className="grid gap-4 sm:grid-cols-2">
                                              <div className="space-y-2">
                                                  <div className="text-[11px] font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                                                      Sol İmza
                                                  </div>
                                                  <input
                                                      value={
                                                          form.fixedTemplateData?.signatures.leftTitle ??
                                                          DEFAULT_REPORT01_DATA.signatures.leftTitle
                                                      }
                                                      onChange={(event) =>
                                                          setForm((prev) => ({
                                                              ...prev,
                                                              fixedTemplateData: {
                                                                  ...(prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA),
                                                                  signatures: {
                                                                      ...(prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA)
                                                                          .signatures,
                                                                      leftTitle: event.target.value,
                                                                  },
                                                              },
                                                          }))
                                                      }
                                                      className="w-full rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                                                  />
                                                  <input
                                                      value={
                                                          form.fixedTemplateData?.signatures.leftSubtitle ??
                                                          DEFAULT_REPORT01_DATA.signatures.leftSubtitle
                                                      }
                                                      onChange={(event) =>
                                                          setForm((prev) => ({
                                                              ...prev,
                                                              fixedTemplateData: {
                                                                  ...(prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA),
                                                                  signatures: {
                                                                      ...(prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA)
                                                                          .signatures,
                                                                      leftSubtitle: event.target.value,
                                                                  },
                                                              },
                                                          }))
                                                      }
                                                      className="w-full rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                                                  />
                                                  <input
                                                      value={
                                                          form.fixedTemplateData?.signatures.leftName ??
                                                          DEFAULT_REPORT01_DATA.signatures.leftName
                                                      }
                                                      onChange={(event) =>
                                                          setForm((prev) => ({
                                                              ...prev,
                                                              fixedTemplateData: {
                                                                  ...(prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA),
                                                                  signatures: {
                                                                      ...(prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA)
                                                                          .signatures,
                                                                      leftName: event.target.value,
                                                                  },
                                                              },
                                                          }))
                                                      }
                                                      placeholder="İmza adı"
                                                      className="w-full rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                                                  />
                                                  <div className="flex items-center gap-2">
                                                      <input
                                                          value={
                                                              form.fixedTemplateData?.signatures.leftImageUrl ??
                                                              DEFAULT_REPORT01_DATA.signatures.leftImageUrl
                                                          }
                                                          onChange={(event) =>
                                                              setForm((prev) => ({
                                                                  ...prev,
                                                                  fixedTemplateData: {
                                                                      ...(prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA),
                                                                      signatures: {
                                                                          ...(prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA)
                                                                              .signatures,
                                                                          leftImageUrl: event.target.value,
                                                                      },
                                                                  },
                                                              }))
                                                          }
                                                          placeholder="İmza URL"
                                                          className="w-full rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                                                      />
                                                      <label className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800">
                                                          Dosya Yükle
                                                          <input
                                                              type="file"
                                                              accept="image/png,image/jpeg,image/jpg,image/svg+xml"
                                                              className="hidden"
                                                              onChange={(event) => {
                                                                  const file = event.target.files?.[0] ?? null;
                                                                  void (async () => {
                                                                      if (!file) return;
                                                                      setUploadError(null);
                                                                      setIsUploading(true);
                                                                      try {
                                                                          const supabase =
                                                                              createSupabaseBrowserClient();
                                                                          const safeName = file.name.replace(
                                                                              /[^a-zA-Z0-9._-]/g,
                                                                              "-"
                                                                          );
                                                                          const path = `reports / ${ Date.now() } -${ safeName }`;
                                                                          const { error: uploadError } = await supabase
                                                                              .storage
                                                                              .from("templates")
                                                                              .upload(path, file, {
                                                                                  cacheControl: "3600",
                                                                                  upsert: true,
                                                                              });
                                                                          if (uploadError) {
                                                                              throw new Error(uploadError.message);
                                                                          }
                                                                          const { data } = supabase.storage
                                                                              .from("templates")
                                                                              .getPublicUrl(path);
                                                                          const publicUrl = data?.publicUrl;
                                                                          if (!publicUrl) {
                                                                              throw new Error("Görsel URL alınamadı.");
                                                                          }
                                                                          setForm((prev) => ({
                                                                              ...prev,
                                                                              fixedTemplateData: {
                                                                                  ...(prev.fixedTemplateData ??
                                                                                      DEFAULT_REPORT01_DATA),
                                                                                  signatures: {
                                                                                      ...(prev.fixedTemplateData ??
                                                                                          DEFAULT_REPORT01_DATA)
                                                                                          .signatures,
                                                                                      leftImageUrl: publicUrl,
                                                                                  },
                                                                              },
                                                                          }));
                                                                      } catch (err) {
                                                                          setUploadError(
                                                                              err instanceof Error
                                                                                  ? err.message
                                                                                  : "Görsel yüklenemedi"
                                                                          );
                                                                      } finally {
                                                                          setIsUploading(false);
                                                                      }
                                                                  })();
                                                                  event.currentTarget.value = "";
                                                              }}
                                                          />
                                                      </label>
                                                  </div>
                                              </div>
                                              <div className="space-y-2">
                                                  <div className="text-[11px] font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                                                      Sağ İmza
                                                  </div>
                                                  <input
                                                      value={
                                                          form.fixedTemplateData?.signatures.rightTitle ??
                                                          DEFAULT_REPORT01_DATA.signatures.rightTitle
                                                      }
                                                      onChange={(event) =>
                                                          setForm((prev) => ({
                                                              ...prev,
                                                              fixedTemplateData: {
                                                                  ...(prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA),
                                                                  signatures: {
                                                                      ...(prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA)
                                                                          .signatures,
                                                                      rightTitle: event.target.value,
                                                                  },
                                                              },
                                                          }))
                                                      }
                                                      className="w-full rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                                                  />
                                                  <input
                                                      value={
                                                          form.fixedTemplateData?.signatures.rightSubtitle ??
                                                          DEFAULT_REPORT01_DATA.signatures.rightSubtitle
                                                      }
                                                      onChange={(event) =>
                                                          setForm((prev) => ({
                                                              ...prev,
                                                              fixedTemplateData: {
                                                                  ...(prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA),
                                                                  signatures: {
                                                                      ...(prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA)
                                                                          .signatures,
                                                                      rightSubtitle: event.target.value,
                                                                  },
                                                              },
                                                          }))
                                                      }
                                                      className="w-full rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                                                  />
                                                  <input
                                                      value={
                                                          form.fixedTemplateData?.signatures.rightName ??
                                                          DEFAULT_REPORT01_DATA.signatures.rightName
                                                      }
                                                      onChange={(event) =>
                                                          setForm((prev) => ({
                                                              ...prev,
                                                              fixedTemplateData: {
                                                                  ...(prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA),
                                                                  signatures: {
                                                                      ...(prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA)
                                                                          .signatures,
                                                                      rightName: event.target.value,
                                                                  },
                                                              },
                                                          }))
                                                      }
                                                      placeholder="İmza adı"
                                                      className="w-full rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                                                  />
                                                  <div className="flex items-center gap-2">
                                                      <input
                                                          value={
                                                              form.fixedTemplateData?.signatures.rightImageUrl ??
                                                              DEFAULT_REPORT01_DATA.signatures.rightImageUrl
                                                          }
                                                          onChange={(event) =>
                                                              setForm((prev) => ({
                                                                  ...prev,
                                                                  fixedTemplateData: {
                                                                      ...(prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA),
                                                                      signatures: {
                                                                          ...(prev.fixedTemplateData ?? DEFAULT_REPORT01_DATA)
                                                                              .signatures,
                                                                          rightImageUrl: event.target.value,
                                                                      },
                                                                  },
                                                              }))
                                                          }
                                                          placeholder="İmza URL"
                                                          className="w-full rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                                                      />
                                                      <label className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800">
                                                          Dosya Yükle
                                                          <input
                                                              type="file"
                                                              accept="image/png,image/jpeg,image/jpg,image/svg+xml"
                                                              className="hidden"
                                                              onChange={(event) => {
                                                                  const file = event.target.files?.[0] ?? null;
                                                                  void (async () => {
                                                                      if (!file) return;
                                                                      setUploadError(null);
                                                                      setIsUploading(true);
                                                                      try {
                                                                          const supabase =
                                                                              createSupabaseBrowserClient();
                                                                          const safeName = file.name.replace(
                                                                              /[^a-zA-Z0-9._-]/g,
                                                                              "-"
                                                                          );
                                                                          const path = `reports / ${ Date.now() } -${ safeName } `;
                                                                          const { error: uploadError } = await supabase
                                                                              .storage
                                                                              .from("templates")
                                                                              .upload(path, file, {
                                                                                  cacheControl: "3600",
                                                                                  upsert: true,
                                                                              });
                                                                          if (uploadError) {
                                                                              throw new Error(uploadError.message);
                                                                          }
                                                                          const { data } = supabase.storage
                                                                              .from("templates")
                                                                              .getPublicUrl(path);
                                                                          const publicUrl = data?.publicUrl;
                                                                          if (!publicUrl) {
                                                                              throw new Error("Görsel URL alınamadı.");
                                                                          }
                                                                          setForm((prev) => ({
                                                                              ...prev,
                                                                              fixedTemplateData: {
                                                                                  ...(prev.fixedTemplateData ??
                                                                                      DEFAULT_REPORT01_DATA),
                                                                                  signatures: {
                                                                                      ...(prev.fixedTemplateData ??
                                                                                          DEFAULT_REPORT01_DATA)
                                                                                          .signatures,
                                                                                      rightImageUrl: publicUrl,
                                                                                  },
                                                                              },
                                                                          }));
                                                                      } catch (err) {
                                                                          setUploadError(
                                                                              err instanceof Error
                                                                                  ? err.message
                                                                                  : "Görsel yüklenemedi"
                                                                          );
                                                                      } finally {
                                                                          setIsUploading(false);
                                                                      }
                                                                  })();
                                                                  event.currentTarget.value = "";
                                                              }}
                                                          />
                                                      </label>
                                                  </div>
                                              </div>
                                          </div>
                                      </div>
                                  )}
                                  <div className="space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 text-xs dark:border-zinc-800 dark:bg-zinc-950">
                                      <div className="flex flex-wrap items-center justify-between gap-3">
                                          <div>
                                              <div className="text-sm font-medium">Sabit Şablon Önizleme</div>
                                              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                                  {isReport01
                                                      ? "Rapor çıktısı bu sabit şablonu kullanır."
                                                      : "Bu şablon için sabit içerik henüz tanımlı değil."}
                                              </div>
                                          </div>
                                          <div className="flex flex-wrap gap-2">
                                              {LOCALES.map((locale) => (
                                                  <button
                                                      key={locale}
                                                      type="button"
                                                      onClick={() => setContentLocale(locale)}
                                                      className={`rounded - full px - 3 py - 1 text - xs font - semibold uppercase tracking - wide ${
    contentLocale === locale
    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
    : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-200"
}`}
                                                  >
                                                      {locale.toUpperCase()}
                                                  </button>
                                              ))}
                                          </div>
                                      </div>
                                      <div className="rounded-2xl border border-zinc-200 bg-white p-4 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
                                          <div
                                              className="prose prose-sm max-w-none dark:prose-invert"
                                              dangerouslySetInnerHTML={{
                                                  __html: isReport01
                                                      ? buildReportContentHtml(contentLocale)
                                                      : "<span>Bu şablon için içerik tanımlanmadı.</span>",
                                              }}
                                          />
                                      </div>
                                  </div>
                              </div>
                          )}
                          </div>

                          {formError && (
                              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
                                  {formError}
                              </div>
                          )}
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
                              disabled={isSaving}
                              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-70 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
                          >
                              {isSaving ? "Kaydediliyor..." : isEditing ? "Kaydet" : "Ekle"}
                          </button>
                      </div>
                  </div>
              </div>
          )}

          {previewOpen && (
              <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 px-4">
                  <div className="w-full max-w-3xl rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-900">
                      <div className="flex items-start justify-between">
                          <div>
                              <h2 className="text-lg font-semibold">Rapor Ön İzleme</h2>
                              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                                  Şablon: {form.name || form.code || "-"}
                              </p>
                          </div>
                          <button
                              type="button"
                              onClick={() => setPreviewOpen(false)}
                              className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                          >
                              ✕
                          </button>
                      </div>
                      <div className="mt-4 flex flex-wrap items-center gap-2">
                          {LOCALES.map((locale) => (
                              <button
                                  key={locale}
                                  type="button"
                                  onClick={() => setPreviewLocale(locale)}
                                  className={`rounded - full px - 3 py - 1 text - xs font - semibold uppercase tracking - wide ${
    previewLocale === locale
    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
    : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-200"
}`}
                              >
                                  {locale.toUpperCase()}
                              </button>
                          ))}
                      </div>
                      <div className="mt-4 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200">
                          <div
                              className="prose prose-sm max-w-none dark:prose-invert"
                              dangerouslySetInnerHTML={{
                                  __html:
                                      renderPreviewHtml(previewLocale) ||
                                      "<span>İçerik bulunamadı.</span>",
                              }}
                          />
                      </div>
                      <div className="mt-4 text-xs text-zinc-500 dark:text-zinc-400">
                          Ön izleme örnek verilerle gösterilir. Gerçek kayıt çıktısı seri no ve ürün bilgileriyle değişir.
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
