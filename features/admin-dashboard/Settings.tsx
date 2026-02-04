"use client";

import { useEffect, useState } from "react";
import {
  getSerialQueryBrandVisibility,
  updateSerialQueryBrandVisibility,
  type SerialQueryBrandVisibilityMode,
} from "@/services/settings/appSettingsService";

export function Settings() {
  const [mode, setMode] = useState<SerialQueryBrandVisibilityMode>(
    "default_only"
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    void (async () => {
      try {
        const payload = await getSerialQueryBrandVisibility();
        if (!isMounted) return;
        setMode(payload.mode);
      } catch (err) {
        if (isMounted) {
          setError(err instanceof Error ? err.message : "Yükleme başarısız");
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleSave = async () => {
    setError(null);
    setSuccess(null);
    setIsSaving(true);
    try {
      const payload = await updateSerialQueryBrandVisibility(mode);
      setMode(payload.mode);
      setSuccess("Ayarlar kaydedildi.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kaydetme başarısız");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-xl font-semibold">Ayarlar</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Seri sorgulama ekranı davranışlarını yönetin.
        </p>
      </header>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-900/30 dark:text-red-200">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-900/20 dark:text-emerald-200">
          {success}
        </div>
      )}

      <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Seri Sorgulama Marka Görünürlüğü
            </h2>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Son kullanıcıya marka seçimi açılıp açılmayacağını belirler.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-zinc-200 px-4 py-3 text-sm shadow-sm transition hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700">
              <input
                type="radio"
                name="brand-visibility"
                value="default_only"
                checked={mode === "default_only"}
                onChange={() => setMode("default_only")}
                disabled={isLoading}
                className="mt-1 h-4 w-4 border-zinc-300 text-zinc-900 focus:ring-zinc-400 dark:border-zinc-700 dark:bg-zinc-950 dark:checked:bg-zinc-100"
              />
              <div>
                <div className="font-medium text-zinc-900 dark:text-zinc-100">
                  Sadece varsayılan marka
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Marka seçimi görünmez, varsayılan marka kuralı uygulanır.
                </p>
              </div>
            </label>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-zinc-200 px-4 py-3 text-sm shadow-sm transition hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700">
              <input
                type="radio"
                name="brand-visibility"
                value="all"
                checked={mode === "all"}
                onChange={() => setMode("all")}
                disabled={isLoading}
                className="mt-1 h-4 w-4 border-zinc-300 text-zinc-900 focus:ring-zinc-400 dark:border-zinc-700 dark:bg-zinc-950 dark:checked:bg-zinc-100"
              />
              <div>
                <div className="font-medium text-zinc-900 dark:text-zinc-100">
                  Tüm markalar
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Marka seçimi görünür, seçilen markaya göre kural uygulanır.
                </p>
              </div>
            </label>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving || isLoading}
              className="inline-flex items-center justify-center rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-70 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100"
            >
              {isSaving ? "Kaydediliyor..." : "Kaydet"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
