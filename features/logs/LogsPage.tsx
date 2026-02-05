"use client";

import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import {
  LogsFilters,
  type LogsFiltersValue,
  type LogsUserOption,
} from "@/features/logs/LogsFilters";
import { LogsTable } from "@/features/logs/LogsTable";
import { LogsDetailModal } from "@/features/logs/LogsDetailModal";
import { getAdminLogs } from "@/services/logs/adminLogsService";

export type LogActionType = "CREATE" | "UPDATE" | "DELETE" | "LOGIN" | "QUERY";

export type LogItem = {
  id: string;
  date: string;
  user: string;
  action: LogActionType;
  summary?: string;
  target: string;
  detail: string;
};

const PAGE_SIZE = 20;

export function LogsPage() {
  const [filters, setFilters] = useState<LogsFiltersValue>({
    startDate: "",
    endDate: "",
    user: "",
    action: "",
  });
  const [appliedFilters, setAppliedFilters] =
    useState<LogsFiltersValue>(filters);
  const [page, setPage] = useState(1);
  const [logs, setLogs] = useState<LogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [users, setUsers] = useState<LogsUserOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedLog, setSelectedLog] = useState<LogItem | null>(null);

  useEffect(() => {
    let isMounted = true;
    void (async () => {
      try {
        setIsLoading(true);
        setError(null);
        const response = await getAdminLogs({
          page,
          pageSize: PAGE_SIZE,
          action: appliedFilters.action || undefined,
          actorId: appliedFilters.user || undefined,
          startDate: appliedFilters.startDate || undefined,
          endDate: appliedFilters.endDate || undefined,
        });
        if (!isMounted) return;
        setLogs(response.logs);
        setTotal(response.total);
        setUsers(response.users);
      } catch (err) {
        if (!isMounted) return;
        setError(err instanceof Error ? err.message : "Loglar alınamadı");
      } finally {
        if (isMounted) setIsLoading(false);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, [appliedFilters, page]);

  const actions = useMemo<LogActionType[]>(() => {
    return ["CREATE", "UPDATE", "DELETE"];
  }, []);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageLogs = logs;

  const handleFiltersChange = (next: LogsFiltersValue) => {
    setFilters(next);
  };

  const handleList = () => {
    setAppliedFilters(filters);
    setPage(1);
  };

  const handleExport = async () => {
    try {
      setIsExporting(true);
      const pageSize = 200;
      let currentPage = 1;
      let allLogs: LogItem[] = [];
      let totalCount = 0;

      do {
        const response = await getAdminLogs({
          page: currentPage,
          pageSize,
          action: appliedFilters.action || undefined,
          actorId: appliedFilters.user || undefined,
          startDate: appliedFilters.startDate || undefined,
          endDate: appliedFilters.endDate || undefined,
        });
        allLogs = allLogs.concat(response.logs);
        totalCount = response.total;
        currentPage += 1;
      } while (allLogs.length < totalCount && currentPage < 50);

      const rows = allLogs.map((log) => ({
        Tarih: log.date,
        Kullanıcı: log.user,
        Aksiyon: log.summary ?? log.action,
        Hedef: log.target,
        Detay: log.detail,
      }));
      const worksheet = XLSX.utils.json_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Loglar");
      const date = new Date().toISOString().slice(0, 10);
      XLSX.writeFile(workbook, `loglar-${date}.xlsx`);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold">Loglar</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Sistem aktiviteleri ve kullanıcı işlemleri.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            disabled={isExporting}
            className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-70"
          >
            Excel'e Listele
          </button>
          <button
            type="button"
            onClick={handleList}
            className="inline-flex items-center justify-center rounded-lg bg-zinc-800 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
          >
            Listele
          </button>
        </div>
      </header>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-200">
          {error}
        </div>
      )}

      <LogsFilters
        value={filters}
        users={users}
        actions={actions}
        onChange={handleFiltersChange}
      />

      <LogsTable
        logs={isLoading ? [] : pageLogs}
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setPage}
        onRowClick={setSelectedLog}
        isLoading={isLoading}
      />

      <LogsDetailModal log={selectedLog} onClose={() => setSelectedLog(null)} />
    </section>
  );
}
