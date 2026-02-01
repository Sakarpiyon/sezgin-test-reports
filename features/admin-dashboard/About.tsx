"use client";

import { useEffect, useState } from "react";
import { getAboutContent } from "@/services/about/aboutService";

export function About() {
  const [content, setContent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const data = await getAboutContent();
        setContent(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Yükleme başarısız");
      }
    })();
  }, []);

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-xl font-semibold">Uygulama Hakkında</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Uygulama ve sürüm bilgileri.
        </p>
      </header>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-900/30 dark:text-red-200">
          {error}
        </div>
      ) : (
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-sm text-zinc-700 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
          {content ?? "Uygulama bilgileri hazırlanıyor."}
        </div>
      )}
    </section>
  );
}
