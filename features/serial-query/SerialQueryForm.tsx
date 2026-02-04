"use client";

import { useEffect, useState } from "react";

type SerialQueryFormProps = {
  onSubmit: (serial: string) => void;
  placeholder: string;
  submitLabel: string;
  isLoading: boolean;
  resetSignal: number;
  brandMode?: "default_only" | "all";
  brands?: Array<{
    id: string;
    name: string;
    code: string;
    serialRuleFormat?: string | null;
  }>;
  selectedBrandId?: string;
  onBrandChange?: (brandId: string) => void;
  serialRuleFormat?: string | null;
  serialRuleExample?: string | null;
  hideBrandSelect?: boolean;
  brandRequired?: boolean;
};

export function SerialQueryForm({
  onSubmit,
  placeholder,
  submitLabel,
  isLoading,
  resetSignal,
  brandMode,
  brands = [],
  selectedBrandId,
  onBrandChange,
  serialRuleFormat,
  serialRuleExample,
  hideBrandSelect,
  brandRequired,
}: SerialQueryFormProps) {
  const [serial, setSerial] = useState("");
  const [serialError, setSerialError] = useState<string | null>(null);
  const [brandError, setBrandError] = useState<string | null>(null);

    useEffect(() => {
        setSerial("");
        setSerialError(null);
      setBrandError(null);
    }, [resetSignal]);

  const sanitizeSerialInput = (value: string) => {
    const upper = value.toUpperCase().replace(/\s+/g, "");
    if (!serialRuleFormat) {
      return { value: upper, error: null as string | null };
    }

    const digits = upper.replace(/\D/g, "");
    const formatChars = serialRuleFormat.split("");
    const maxDigits = formatChars.filter((char) => char === "#").length;
    const allowedLiterals = new Set(
      formatChars.filter((char) => char !== "#").map((char) => char.toUpperCase())
    );
    let digitIndex = 0;
    let output = "";

    for (const char of serialRuleFormat) {
      if (char === "#") {
        if (digitIndex >= digits.length) break;
        output += digits[digitIndex] ?? "";
        digitIndex += 1;
      } else {
        if (digitIndex > 0 || output.length > 0) {
          output += char;
        }
      }
    }

    let error: string | null = null;
    const invalidChars = Array.from(upper).filter(
      (char) => !/\d/.test(char) && !allowedLiterals.has(char)
    );
    if (invalidChars.length > 0) {
      error = "Ürün üzerinde yazılı seri numarasına uygun karakterleri giriniz.";
    } else if (digits.length > maxDigits) {
      error = "Basamak sonuna geldiniz.";
    }

    return { value: output, error };
  };

  const isSerialValid = (value: string) => {
    if (!serialRuleFormat) return value.trim().length > 0;
    const escaped = serialRuleFormat.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&");
    const regex = new RegExp(
      `^${escaped.replace(/#+/g, (match) => `\\d{${match.length}}`)}$`,
      "i"
    );
    return regex.test(value.trim());
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (brandRequired && !selectedBrandId) {
          setBrandError("Lütfen marka seçin.");
          return;
        }
        const { value: normalized } = sanitizeSerialInput(serial);
        if (!normalized || !isSerialValid(normalized)) {
          setSerialError("Seri numarası formatı geçersiz.");
          return;
        }
        setBrandError(null);
        setSerialError(null);
        onSubmit(normalized);
        setSerial("");
      }}
      className="space-y-4"
    >
      {brandMode === "all" && !hideBrandSelect && brands.length > 0 && onBrandChange && (
        <div className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Marka Seçimi
          </label>
          <select
            value={selectedBrandId ?? ""}
            onChange={(event) => {
              onBrandChange(event.target.value);
              setBrandError(null);
            }}
            className="w-full rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-900 outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-600 dark:focus:ring-zinc-900"
          >
            <option value="">
              {brandRequired ? "Marka seçin" : "Varsayılan marka"}
            </option>
            {brands.map((brand) => (
              <option key={brand.id} value={brand.id}>
                {brand.name} ({brand.code})
              </option>
            ))}
          </select>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {brandRequired
              ? "Sorgu için marka seçimi zorunludur."
              : "Marka seçmezseniz varsayılan kural uygulanır."}
          </p>
          {brandError && (
            <p className="text-xs text-red-500">{brandError}</p>
          )}
        </div>
      )}
      <div className="space-y-2">
        <label className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
          Seri Numarası
        </label>
        <input
          value={serial}
          onChange={(event) => {
            const next = sanitizeSerialInput(event.target.value);
            setSerial(next.value);
            setSerialError(next.error);
          }}
          placeholder={placeholder}
          className="w-full rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-900 outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-600 dark:focus:ring-zinc-900"
        />
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {serialRuleExample ? `Örnek: ${serialRuleExample}` : "Örnek: TR-2025/000123"}
        </p>
        {serialError && (
          <p className="text-xs text-red-500">{serialError}</p>
        )}
      </div>

      <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
        <div className="flex items-center gap-3">
          <span className="h-5 w-5 rounded border border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900" />
          <div>
            <div className="font-medium text-zinc-600 dark:text-zinc-300">
              reCAPTCHA (placeholder)
            </div>
            <div className="text-xs text-zinc-400">
              Bu alan şimdilik örnek amaçlıdır.
            </div>
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={isLoading}
        className="w-full rounded-xl bg-zinc-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100"
      >
        {isLoading ? "Sorgulanıyor..." : submitLabel}
      </button>
    </form>
  );
}
