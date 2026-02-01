"use client";

import { useEffect, useState } from "react";
import { getHelpContent } from "@/services/help/helpService";

export function Help() {
  const [content, setContent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const data = await getHelpContent();
        setContent(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Yükleme başarısız");
      }
    })();
  }, []);

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-xl font-semibold">Yardım</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Panel kullanımına dair kısa rehber.
        </p>
      </header>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-900/30 dark:text-red-200">
          {error}
        </div>
      ) : (
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-sm text-zinc-700 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
          {content ?? "Yardım içeriği hazırlanıyor."}
        </div>
      )}
    </section>
  );
}
