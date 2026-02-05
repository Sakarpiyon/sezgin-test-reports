"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { logout } from "@/services/auth/authService";
import { getBrandLogoUrl, getBrands } from "@/services/brands/brandsService";

type SidebarItem = {
  id: AdminSection;
  label: string;
};

export type AdminSection =
  | "overview"
  | "users"
  | "brands"
  | "products"
  | "serials"
  | "logs"
  | "report-templates"
  | "statistics"
  | "settings"
  | "help"
  | "about";

const items: SidebarItem[] = [
  { id: "overview", label: "Genel Durum" },
  { id: "users", label: "Kullanıcı Yönetimi" },
  { id: "brands", label: "Marka Yönetimi" },
  { id: "products", label: "Ürün Yönetimi" },
  { id: "report-templates", label: "Şablon Yönetimi" },
  { id: "serials", label: "Test Raporu Üretimi" },
  { id: "statistics", label: "İstatistik Raporları" },
  { id: "logs", label: "Log Yönetimi" },
  { id: "settings", label: "Ayarlar" },
  { id: "help", label: "Yardım" },
  { id: "about", label: "Uygulama Hakkında" },
];

type SidebarProps = {
  activeSection: AdminSection;
  onSelect: (section: AdminSection) => void;
  role?: "admin" | "test_officer";
};

export function Sidebar({ activeSection, onSelect, role }: SidebarProps) {
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark" | "soft">("light");
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [defaultBrandLogoUrl, setDefaultBrandLogoUrl] = useState<string>("");

  useEffect(() => {
    const stored = localStorage.getItem("admin-theme");
    const initial = stored === "dark" || stored === "soft" ? stored : "light";
    setTheme(initial);
    document.documentElement.classList.toggle("dark", initial === "dark");
    document.documentElement.classList.toggle("soft", initial === "soft");
  }, []);

  useEffect(() => {
    const stored = localStorage.getItem("admin-sidebar-collapsed");
    setIsCollapsed(stored === "true");
  }, []);

  useEffect(() => {
    let isActive = true;
    const loadDefaultBrand = async () => {
      try {
        const brands = await getBrands();
        const defaultBrand = brands.find((brand) => brand.isDefault) ?? brands[0];
        const logoUrl = defaultBrand?.logoPath
          ? getBrandLogoUrl(defaultBrand.logoPath)
          : "";
        if (isActive) setDefaultBrandLogoUrl(logoUrl);
      } catch {
        if (isActive) setDefaultBrandLogoUrl("");
      }
    };

    loadDefaultBrand();
    return () => {
      isActive = false;
    };
  }, []);

  const setThemeMode = (mode: "light" | "dark" | "soft") => {
    setTheme(mode);
    localStorage.setItem("admin-theme", mode);
    document.documentElement.classList.toggle("dark", mode === "dark");
    document.documentElement.classList.toggle("soft", mode === "soft");
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    await logout();
    setIsLoggingOut(false);
    router.push("/admin/login");
  };

  const toggleSidebar = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("admin-sidebar-collapsed", String(next));
      return next;
    });
  };

  const shortLabel = (label: string) =>
    label
      .split(" ")
      .map((part) => part[0])
      .join("")
      .slice(0, 3)
      .toUpperCase();

  return (
    <aside
      className={`w-full rounded-3xl border border-zinc-200/80 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 ${
        isCollapsed ? "lg:w-20" : "lg:w-72"
      }`}
    >
      <div className="mb-6 flex flex-col gap-4">
        <div className="flex w-full items-center justify-between">
          <div className="h-8 w-8" />
          <button
            type="button"
            onClick={toggleSidebar}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            title={isCollapsed ? "Genişlet" : "Daralt"}
          >
            <svg
              aria-hidden="true"
              className={`h-4 w-4 transition-transform ${isCollapsed ? "rotate-180" : ""}`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>
        </div>
        <div className="flex flex-col items-center gap-2 text-center">
          {defaultBrandLogoUrl ? (
            <img
              src={defaultBrandLogoUrl}
              alt="Varsayılan marka logosu"
              className={`rounded-2xl border border-zinc-200 bg-white object-contain p-2 shadow-sm dark:border-zinc-700 dark:bg-zinc-900 ${isCollapsed
                  ? "h-10 w-10"
                  : "w-full max-w-[300px] h-auto"
                }`}
            />
          ) : (
            <div
              className={`flex items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-zinc-50 text-xs font-semibold text-zinc-400 dark:border-zinc-700 dark:bg-zinc-950 ${isCollapsed
                  ? "h-10 w-10"
                  : "w-full max-w-[300px] h-24"
                }`}
            >
              TR
            </div>
          )}
          {!isCollapsed && (
            <div className="space-y-0.5 text-base font-semibold text-zinc-900 dark:text-zinc-100">
              <div>Test Raporları</div>
              <div className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
                Yönetim Paneli
              </div>
            </div>
          )}
        </div>
      </div>
      <nav className="space-y-1">
        {items
          .filter((item) => {
            if (role !== "test_officer") return true;
            return (
              item.id === "overview" ||
              item.id === "products" ||
              item.id === "report-templates" ||
              item.id === "serials"
            );
          })
          .map((item) => {
          const isActive = item.id === activeSection;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className={`flex w-full items-center rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                isActive
                  ? "border border-zinc-200 bg-zinc-100 text-zinc-900 shadow-sm dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                  : "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
              } ${isCollapsed ? "justify-center" : "justify-between"}`}
              title={item.label}
            >
              {isCollapsed ? shortLabel(item.label) : item.label}
            </button>
          );
        })}
      </nav>
      {!isCollapsed && (
        <div className="mt-6 rounded-2xl border border-zinc-200/80 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">
            Tema
          </div>
          <div className="mt-3 grid grid-cols-3 gap-1 rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900">
            <button
              type="button"
              onClick={() => setThemeMode("light")}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                theme === "light"
                  ? "bg-zinc-200 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
                  : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
              }`}
            >
              Light
            </button>
            <button
              type="button"
              onClick={() => setThemeMode("soft")}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                theme === "soft"
                  ? "bg-zinc-200 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
                  : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
              }`}
            >
              Soft
            </button>
            <button
              type="button"
              onClick={() => setThemeMode("dark")}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                theme === "dark"
                  ? "bg-zinc-200 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
                  : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
              }`}
            >
              Dark
            </button>
          </div>
        </div>
      )}
      <div className="mt-6 border-t border-zinc-200/80 pt-4">
        <button
          type="button"
          onClick={handleLogout}
          disabled={isLoggingOut}
          className="flex w-full items-center justify-center rounded-xl border border-zinc-200 px-3 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-70 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          {isLoggingOut ? "Çıkış Yapılıyor..." : isCollapsed ? "Çıkış" : "Çıkış Yap"}
        </button>
      </div>
    </aside>
  );
}
