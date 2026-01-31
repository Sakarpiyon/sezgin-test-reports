"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { logout } from "@/services/auth/authService";

type SidebarItem = {
  id: AdminSection;
  label: string;
};

export type AdminSection =
  | "overview"
  | "users"
  | "products"
  | "serials"
  | "logs"
  | "report-templates";

const items: SidebarItem[] = [
  { id: "overview", label: "Genel Bakış" },
  { id: "users", label: "Kullanıcılar" },
  { id: "products", label: "Ürünler" },
  { id: "report-templates", label: "Test Rapor Şablonları" },
  { id: "serials", label: "Seri & Test Sonuçları" },
  { id: "logs", label: "Loglar" },
];

type SidebarProps = {
  activeSection: AdminSection;
  onSelect: (section: AdminSection) => void;
};

export function Sidebar({ activeSection, onSelect }: SidebarProps) {
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const stored = localStorage.getItem("admin-theme");
    const initial = stored === "dark" ? "dark" : "light";
    setTheme(initial);
    document.documentElement.classList.toggle("dark", initial === "dark");
  }, []);

  const setThemeMode = (mode: "light" | "dark") => {
    setTheme(mode);
    localStorage.setItem("admin-theme", mode);
    document.documentElement.classList.toggle("dark", mode === "dark");
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    await logout();
    setIsLoggingOut(false);
    router.push("/admin/login");
  };

  return (
    <aside className="w-full rounded-3xl border border-zinc-200/80 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 lg:w-72">
      <div className="mb-6">
              <div className="text-xs font-semibold uppercase tracking-[0.2em] text-red-600 dark:text-zinc-400">
          Admin Paneli
        </div>
        <div className="mt-2 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
          Sezgin Test Reports
        </div>
      </div>
      <nav className="space-y-1">
        {items.map((item) => {
          const isActive = item.id === activeSection;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                isActive
                  ? "border border-zinc-200 bg-zinc-100 text-zinc-900 shadow-sm dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                  : "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
      <div className="mt-6 rounded-2xl border border-zinc-200/80 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
              <div className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">
          Tema
        </div>
        <div className="mt-3 flex rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900">
          <button
            type="button"
            onClick={() => setThemeMode("light")}
            className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
              theme === "light"
                ? "bg-zinc-200 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
                : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            }`}
          >
            Light
          </button>
          <button
            type="button"
            onClick={() => setThemeMode("dark")}
            className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
              theme === "dark"
                ? "bg-zinc-200 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
                : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            }`}
          >
            Dark
          </button>
        </div>
      </div>
      <div className="mt-6 border-t border-zinc-200/80 pt-4">
        <button
          type="button"
          onClick={handleLogout}
          disabled={isLoggingOut}
          className="flex w-full items-center justify-center rounded-xl border border-zinc-200 px-3 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-70 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          {isLoggingOut ? "Çıkış Yapılıyor..." : "Çıkış Yap"}
        </button>
      </div>
    </aside>
  );
}
