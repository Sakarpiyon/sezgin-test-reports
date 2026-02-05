"use client";

import type { LogItem } from "./LogsPage";

type LogsDetailModalProps = {
  log: LogItem | null;
  onClose: () => void;
};

export function LogsDetailModal({ log, onClose }: LogsDetailModalProps) {
  if (!log) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-900">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-lg font-semibold">Log Detayı</h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Seçilen log kaydının ayrıntıları.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
          >
            ✕
          </button>
        </div>

        <div className="mt-6 space-y-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-zinc-500 dark:text-zinc-400">Tarih</span>
            <span className="font-medium text-zinc-900 dark:text-zinc-100">
              {log.date}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-zinc-500 dark:text-zinc-400">Kullanıcı</span>
            <span className="font-medium text-zinc-900 dark:text-zinc-100">
              {log.user}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-zinc-500 dark:text-zinc-400">Aksiyon</span>
            <span className="font-medium text-zinc-900 dark:text-zinc-100">
              {log.summary ?? log.action}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-zinc-500 dark:text-zinc-400">Hedef</span>
            <span className="font-medium text-zinc-900 dark:text-zinc-100">
              {log.target}
            </span>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200">
            {log.detail}
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
                      className="rounded-lg bg-zinc-800 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
}
