"use client";

import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { Sidebar, type AdminSection } from "@/features/admin-dashboard/Sidebar";
import { Overview } from "@/features/admin-dashboard/Overview";
import { Users } from "@/features/admin-dashboard/Users";
import { Brands } from "@/features/admin-dashboard/Brands";
import { Products } from "@/features/admin-dashboard/Products";
import { ReportTemplates } from "@/features/admin-dashboard/ReportTemplates";
import { Serials } from "@/features/admin-dashboard/Serials";
import { Logs } from "@/features/admin-dashboard/Logs";
import {
  StatisticsReports,
  type StatisticsPreset,
} from "@/features/admin-dashboard/StatisticsReports";
import { Settings } from "@/features/admin-dashboard/Settings";
import { Help } from "./Help";
import { About } from "./About";

const DEFAULT_SECTION: AdminSection = "overview";

export function AdminDashboard() {
  const [activeSection, setActiveSection] = useState<AdminSection>(
    DEFAULT_SECTION
  );
  const [statisticsPreset, setStatisticsPreset] = useState<StatisticsPreset | null>(
    null
  );
  const [role, setRole] = useState<"admin" | "test_officer">("admin");
  const [isHydrated, setIsHydrated] = useState(false);

  useLayoutEffect(() => {
    if (typeof window === "undefined") return;
    const stored = window.localStorage.getItem("admin-section") as
      | AdminSection
      | null;
    if (stored) {
      setActiveSection(stored);
    }
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem("admin-section", activeSection);
  }, [activeSection]);

  useEffect(() => {
    let isMounted = true;
    void (async () => {
      const response = await fetch("/api/admin/me", { cache: "no-store" });
      const payload = await response.json().catch(() => null);
      if (!isMounted) return;
      if (payload?.user?.role === "test_officer") {
        setRole("test_officer");
      } else {
        setRole("admin");
      }
    })();
    return () => {
      isMounted = false;
    };
  }, []);

  const allowedSections = useMemo<AdminSection[]>(() => {
    if (role === "test_officer") {
      return ["overview", "products", "report-templates", "serials"];
    }
    return [
      "overview",
      "users",
      "brands",
      "products",
      "report-templates",
      "serials",
      "statistics",
      "logs",
      "settings",
      "help",
      "about",
    ];
  }, [role]);

  useEffect(() => {
    if (!allowedSections.includes(activeSection)) {
      setActiveSection("overview");
    }
  }, [activeSection, allowedSections]);

  if (!isHydrated) {
    return null;
  }

  return (
      <div className="min-h-screen bg-zinc-100 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 lg:flex-row">
        <Sidebar
          activeSection={activeSection}
          onSelect={setActiveSection}
          role={role}
        />
              <main className="flex-1 rounded-3xl border border-zinc-200/80 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          {activeSection === "overview" && (
            <Overview
              onOpenRecentViews={() => {
                setStatisticsPreset({ mode: "recent-views" });
                setActiveSection("statistics");
              }}
              onOpenRecentProductions={() => {
                setStatisticsPreset({ mode: "recent-productions" });
                setActiveSection("statistics");
              }}
              onOpenReportTemplates={() => setActiveSection("report-templates")}
              onOpenUsers={() => setActiveSection("users")}
              onOpenProducts={() => setActiveSection("products")}
              onOpenQueryStats={() => {
                setStatisticsPreset({ mode: "recent-views-all" });
                setActiveSection("statistics");
              }}
            />
          )}
          {activeSection === "users" && <Users />}
          {activeSection === "brands" && <Brands />}
          {activeSection === "products" && <Products />}
          {activeSection === "report-templates" && <ReportTemplates />}
          {activeSection === "serials" && <Serials />}
          {activeSection === "logs" && <Logs />}
          {activeSection === "statistics" && (
            <StatisticsReports
              preset={statisticsPreset}
              onPresetApplied={() => setStatisticsPreset(null)}
            />
          )}
          {activeSection === "help" && <Help />}
          {activeSection === "about" && <About />}
          {activeSection === "settings" && <Settings />}
        </main>
      </div>
    </div>
  );
}
