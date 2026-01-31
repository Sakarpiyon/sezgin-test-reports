"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { login } from "@/services/auth/authService";

export function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [healthStatus, setHealthStatus] = useState<
    "idle" | "ok" | "fail" | "loading"
  >("idle");
  const [healthDetail, setHealthDetail] = useState<string | null>(null);
  const [serverHealthStatus, setServerHealthStatus] = useState<
    "idle" | "ok" | "fail" | "loading"
  >("idle");
  const [serverHealthDetail, setServerHealthDetail] = useState<string | null>(
    null
  );

  const reason = searchParams.get("reason");
  const unauthorizedMessage =
    reason === "unauthorized"
      ? "Bu hesap yetkili değil veya pasif."
      : null;
  const unauthenticatedMessage =
    reason === "unauthenticated"
      ? "Oturum bulunamadı. Lütfen tekrar giriş yapın."
      : null;

  const debugEnabled = searchParams.get("debug") === "1";
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

  useEffect(() => {
    if (!debugEnabled) {
      return;
    }

    if (!supabaseUrl) {
      setHealthStatus("fail");
      setHealthDetail("Supabase URL eksik.");
      return;
    }

    const controller = new AbortController();
    setHealthStatus("loading");
    setHealthDetail(null);

    fetch(`${supabaseUrl.replace(/\/$/, "")}/auth/v1/health`, {
      method: "GET",
      headers: supabaseAnonKey
        ? {
            apikey: supabaseAnonKey,
            Authorization: `Bearer ${supabaseAnonKey}`,
          }
        : undefined,
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        setHealthStatus("ok");
        setHealthDetail("Supabase health OK");
      })
      .catch((err) => {
        setHealthStatus("fail");
        setHealthDetail(
          err instanceof Error ? err.message : "Supabase health başarısız"
        );
      });

    return () => {
      controller.abort();
    };
  }, [debugEnabled, supabaseUrl, supabaseAnonKey]);

  useEffect(() => {
    if (!debugEnabled) {
      return;
    }

    setServerHealthStatus("loading");
    setServerHealthDetail(null);

    fetch("/api/supabase-health")
      .then(async (response) => {
        const payload = await response.json().catch(() => null);
        if (!response.ok || !payload?.ok) {
          throw new Error(payload?.error ?? `HTTP ${response.status}`);
        }
        setServerHealthStatus("ok");
        setServerHealthDetail("Server health OK");
      })
      .catch((err) => {
        setServerHealthStatus("fail");
        setServerHealthDetail(
          err instanceof Error ? err.message : "Server health başarısız"
        );
      });
  }, [debugEnabled]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const { error: loginError } = await login(email, password);
      if (loginError) {
        const message =
          loginError.message === "Email not confirmed"
            ? "E-posta doğrulanmamış. Lütfen gelen kutunuzu kontrol edin."
            : loginError.message.includes("Failed to fetch")
              ? "Supabase'a erişilemiyor. URL/anahtar ve ağ bağlantısını kontrol edin."
            : `Giriş başarısız: ${loginError.message}`;
        setError(message);
        setIsLoading(false);
        return;
      }

      setIsLoading(false);
      router.replace("/admin");
      router.refresh();
    } catch {
      setError("Giriş başarısız. Lütfen tekrar deneyin.");
      setIsLoading(false);
    }
  };

  return (
    <section className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 text-sm font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
          LOGO
        </div>
        <div className="text-lg font-semibold">Firma Adı</div>
        <div className="text-sm text-zinc-500 dark:text-zinc-400">
          Test Raporları Yönetim Paneli
        </div>
      </div>

      <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
        <div className="space-y-1">
          <label className="text-sm font-medium">E-posta</label>
          <input
            type="email"
            placeholder="ornek@firma.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
          />
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium">Şifre</label>
          <input
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
          />
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="mt-2 w-full rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-70 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
        >
          {isLoading ? "Giriş yapılıyor..." : "Giriş Yap"}
        </button>

        {unauthorizedMessage && !error && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:border-amber-900/60 dark:bg-amber-900/30 dark:text-amber-200">
            {unauthorizedMessage}
          </p>
        )}

        {unauthenticatedMessage && !error && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:border-amber-900/60 dark:bg-amber-900/30 dark:text-amber-200">
            {unauthenticatedMessage}
          </p>
        )}

        {error && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-900/30 dark:text-red-200">
            {error}
          </p>
        )}

        {debugEnabled && (
          <div className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50 px-3 py-3 text-xs text-zinc-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300">
            <div>Debug:</div>
            <div>
              Supabase URL: {supabaseUrl || "(boş)"}
            </div>
            <div>
              Anon key: {supabaseAnonKey ? "(var)" : "(boş)"}
            </div>
            <div>
              Health: {healthStatus}
              {healthDetail ? ` - ${healthDetail}` : ""}
            </div>
            <div>
              Server health: {serverHealthStatus}
              {serverHealthDetail ? ` - ${serverHealthDetail}` : ""}
            </div>
          </div>
        )}

        <div className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50 px-3 py-3 text-xs text-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-400">
          reCAPTCHA alanı (placeholder)
        </div>

        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          E-posta doğrulama: Bu aşamada sadece bilgilendirme metni gösterilir.
        </p>
      </form>
    </section>
  );
}
