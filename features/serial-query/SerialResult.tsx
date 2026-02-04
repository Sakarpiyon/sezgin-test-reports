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
    return (
      <div className="mt-4 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
        {notFoundLabel}
      </div>
    );
  }

  return (
    <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 text-sm text-zinc-800 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
      <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
        {titleLabel}
      </h2>
      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-zinc-100 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
          <dt className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
            {productNameLabel}
          </dt>
          <dd className="mt-1 text-sm font-medium text-zinc-900 dark:text-zinc-100">
            {result.productName}
          </dd>
        </div>
        <div className="rounded-xl border border-zinc-100 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
          <dt className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
            {productCodeLabel}
          </dt>
          <dd className="mt-1 text-sm font-medium text-zinc-900 dark:text-zinc-100">
            {result.productCode}
          </dd>
        </div>
        <div className="rounded-xl border border-zinc-100 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
          <dt className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
            {productionDateLabel}
          </dt>
          <dd className="mt-1 text-sm font-medium text-zinc-900 dark:text-zinc-100">
            {result.productionDate || "-"}
          </dd>
        </div>
        <div className="rounded-xl border border-zinc-100 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
          <dt className="text-xs font-semibold uppercase text-zinc-500 dark:text-zinc-400">
            {validUntilLabel}
          </dt>
          <dd className="mt-1 text-sm font-medium text-zinc-900 dark:text-zinc-100">
            {result.validUntil || "-"}
          </dd>
        </div>
      </dl>
      {result.isExpired && (
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:border-amber-900/40 dark:bg-amber-900/20 dark:text-amber-200">
          {expiredWarningLabel}
        </p>
      )}
    </div>
  );
}
