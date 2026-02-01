"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n/client";
import type { SerialReport } from "@/services/serialQueryService";
import { SerialQueryForm } from "./SerialQueryForm";
import { SerialResult } from "./SerialResult";

export function SerialQuery() {
    const { t, locale } = useI18n();
  const [result, setResult] = useState<SerialReport | null | undefined>(
    undefined
  );
  const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [resetSignal, setResetSignal] = useState(0);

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
            body: JSON.stringify({ serial, locale }),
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

  return (
      <section className="mx-auto w-full max-w-xl p-6">
          <h1 className="mb-4 text-xl font-semibold text-zinc-900">
              {t("serial.title")}
          </h1>
      <SerialQueryForm
        onSubmit={handleSubmit}
        placeholder={t("serial.input.placeholder")}
        submitLabel={t("serial.submit")}
        isLoading={isLoading}
              resetSignal={resetSignal}
      />
          {error && (
              <p className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {error}
              </p>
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
    </section>
  );
}
