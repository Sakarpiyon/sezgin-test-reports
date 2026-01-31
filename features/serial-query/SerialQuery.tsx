"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n/client";
import { getSerialReport, type SerialReport } from "@/services/serialQueryService";
import { SerialQueryForm } from "./SerialQueryForm";
import { SerialResult } from "./SerialResult";

export function SerialQuery() {
  const { t } = useI18n();
  const [result, setResult] = useState<SerialReport | null | undefined>(
    undefined
  );
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (serial: string) => {
    setIsLoading(true);
    try {
      const data = await getSerialReport(serial);
      setResult(data);
    } catch {
      setResult(null);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section style={{ maxWidth: 560, margin: "0 auto", padding: 24 }}>
      <h1 style={{ marginBottom: 16 }}>{t("serial.title")}</h1>
      <SerialQueryForm
        onSubmit={handleSubmit}
        placeholder={t("serial.input.placeholder")}
        submitLabel={t("serial.submit")}
        isLoading={isLoading}
      />
      <SerialResult
        result={result}
        notFoundLabel={t("serial.not_found")}
        titleLabel={t("serial.result.title")}
        productNameLabel={t("serial.result.product_name")}
        productCodeLabel={t("serial.result.product_code")}
        productionDateLabel={t("serial.result.production_date")}
      />
    </section>
  );
}
