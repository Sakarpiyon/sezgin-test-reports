"use client";

import { useMemo, useState } from "react";
import { LogsFilters, type LogsFiltersValue } from "@/features/logs/LogsFilters";
import { LogsTable } from "@/features/logs/LogsTable";
import { LogsDetailModal } from "@/features/logs/LogsDetailModal";

export type LogActionType = "CREATE" | "UPDATE" | "DELETE" | "LOGIN" | "QUERY";

export type LogItem = {
  id: string;
  date: string;
  user: string;
  action: LogActionType;
  target: string;
  detail: string;
};

const mockLogs: LogItem[] = [
  {
    id: "log-1",
    date: "2026-01-28",
    user: "Ayşe Demir",
    action: "CREATE",
    target: "Ürün A500-05",
    detail: "Yeni ürün kaydı oluşturuldu.",
  },
  {
    id: "log-2",
    date: "2026-01-28",
    user: "Mehmet Kaya",
    action: "UPDATE",
    target: "Seri TR-0002",
    detail: "Seri kaydı güncellendi.",
  },
  {
    id: "log-3",
    date: "2026-01-27",
    user: "Elif Yılmaz",
    action: "LOGIN",
    target: "Admin Panel",
    detail: "Kullanıcı giriş yaptı.",
  },
  {
    id: "log-4",
    date: "2026-01-26",
    user: "Ayşe Demir",
    action: "DELETE",
    target: "Şablon REP-02",
    detail: "Şablon pasife alındı ve silindi.",
  },
  {
    id: "log-5",
    date: "2026-01-25",
    user: "Mehmet Kaya",
    action: "QUERY",
    target: "Seri TR-0001",
    detail: "Seri raporu sorgulandı.",
  },
  {
    id: "log-6",
    date: "2026-01-24",
    user: "Elif Yılmaz",
    action: "UPDATE",
    target: "Ürün C200-10",
    detail: "Ürün açıklaması güncellendi.",
  },
  {
    id: "log-7",
    date: "2026-01-23",
    user: "Ayşe Demir",
    action: "CREATE",
    target: "Seri TR-0005",
    detail: "Yeni seri kaydı oluşturuldu.",
  },
];

const PAGE_SIZE = 5;

export function LogsPage() {
  const [filters, setFilters] = useState<LogsFiltersValue>({
    startDate: "",
    endDate: "",
    user: "",
    action: "",
  });
  const [page, setPage] = useState(1);
  const [selectedLog, setSelectedLog] = useState<LogItem | null>(null);

  const users = useMemo(() => {
    return Array.from(new Set(mockLogs.map((log) => log.user)));
  }, []);

  const actions = useMemo<LogActionType[]>(() => {
    return ["CREATE", "UPDATE", "DELETE", "LOGIN", "QUERY"];
  }, []);

  const filteredLogs = useMemo(() => {
    return mockLogs.filter((log) => {
      if (filters.user && log.user !== filters.user) {
        return false;
      }
      if (filters.action && log.action !== filters.action) {
        return false;
      }
      if (filters.startDate && log.date < filters.startDate) {
        return false;
      }
      if (filters.endDate && log.date > filters.endDate) {
        return false;
      }
      return true;
    });
  }, [filters]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageLogs = filteredLogs.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const handleFiltersChange = (next: LogsFiltersValue) => {
    setFilters(next);
    setPage(1);
  };

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-xl font-semibold">Loglar</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Sistem aktiviteleri ve kullanıcı işlemleri.
        </p>
      </header>

      <LogsFilters
        value={filters}
        users={users}
        actions={actions}
        onChange={handleFiltersChange}
      />

      <LogsTable
        logs={pageLogs}
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setPage}
        onRowClick={setSelectedLog}
      />

      <LogsDetailModal log={selectedLog} onClose={() => setSelectedLog(null)} />
    </section>
  );
}
