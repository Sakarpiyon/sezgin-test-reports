"use client";

import { useState } from "react";
import { Sidebar, type AdminSection } from "@/features/admin-dashboard/Sidebar";
import { Overview } from "@/features/admin-dashboard/Overview";
import { Users } from "@/features/admin-dashboard/Users";
import { Products } from "@/features/admin-dashboard/Products";
import { ReportTemplates } from "@/features/admin-dashboard/ReportTemplates";
import { Serials } from "@/features/admin-dashboard/Serials";
import { Logs } from "@/features/admin-dashboard/Logs";

const DEFAULT_SECTION: AdminSection = "overview";

export function AdminDashboard() {
  const [activeSection, setActiveSection] = useState<AdminSection>(
    DEFAULT_SECTION
  );

  return (
      <div className="min-h-screen bg-zinc-100 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 lg:flex-row">
        <Sidebar activeSection={activeSection} onSelect={setActiveSection} />
              <main className="flex-1 rounded-3xl border border-zinc-200/80 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          {activeSection === "overview" && <Overview />}
          {activeSection === "users" && <Users />}
          {activeSection === "products" && <Products />}
          {activeSection === "report-templates" && <ReportTemplates />}
          {activeSection === "serials" && <Serials />}
          {activeSection === "logs" && <Logs />}
        </main>
      </div>
    </div>
  );
}
