"use client";

import type { SerialReport } from "@/services/serialQueryService";

type SerialResultProps = {
  result: SerialReport | null | undefined;
  notFoundLabel: string;
  titleLabel: string;
  productNameLabel: string;
  productCodeLabel: string;
  productionDateLabel: string;
};

export function SerialResult({
  result,
  notFoundLabel,
  titleLabel,
  productNameLabel,
  productCodeLabel,
  productionDateLabel,
}: SerialResultProps) {
  if (result === undefined) {
    return null;
  }

  if (result === null) {
    return <p style={{ marginTop: 16 }}>{notFoundLabel}</p>;
  }

  return (
    <div style={{ marginTop: 16 }}>
      <h2>{titleLabel}</h2>
      <dl style={{ display: "grid", gridTemplateColumns: "160px 1fr", gap: 8 }}>
        <dt>{productNameLabel}</dt>
        <dd>{result.productName}</dd>
        <dt>{productCodeLabel}</dt>
        <dd>{result.productCode}</dd>
        <dt>{productionDateLabel}</dt>
        <dd>{result.productionDate}</dd>
      </dl>
    </div>
  );
}
