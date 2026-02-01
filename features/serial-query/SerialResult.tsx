"use client";

import type { SerialReport } from "@/services/serialQueryService";

type SerialResultProps = {
  result: SerialReport | null | undefined;
  notFoundLabel: string;
  titleLabel: string;
  productNameLabel: string;
  productCodeLabel: string;
  productionDateLabel: string;
    validUntilLabel: string;
    expiredWarningLabel: string;
};

export function SerialResult({
  result,
  notFoundLabel,
  titleLabel,
  productNameLabel,
  productCodeLabel,
  productionDateLabel,
    validUntilLabel,
    expiredWarningLabel,
}: SerialResultProps) {
  if (result === undefined) {
    return null;
  }

  if (result === null) {
      return <p className="mt-4 text-sm text-zinc-600">{notFoundLabel}</p>;
  }

  return (
      <div className="mt-4 rounded-lg border border-zinc-200 bg-white p-4 text-sm text-zinc-800">
          <h2 className="text-base font-semibold text-zinc-900">{titleLabel}</h2>
          <dl className="mt-3 grid grid-cols-[160px_1fr] gap-x-4 gap-y-2">
              <dt className="font-medium text-zinc-600">{productNameLabel}</dt>
              <dd className="text-zinc-900">{result.productName}</dd>
              <dt className="font-medium text-zinc-600">{productCodeLabel}</dt>
              <dd className="text-zinc-900">{result.productCode}</dd>
              <dt className="font-medium text-zinc-600">{productionDateLabel}</dt>
              <dd className="text-zinc-900">{result.productionDate || "-"}</dd>
              <dt className="font-medium text-zinc-600">{validUntilLabel}</dt>
              <dd className="text-zinc-900">{result.validUntil || "-"}</dd>
      </dl>
          {result.isExpired && (
              <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
                  {expiredWarningLabel}
              </p>
          )}
    </div>
  );
}
