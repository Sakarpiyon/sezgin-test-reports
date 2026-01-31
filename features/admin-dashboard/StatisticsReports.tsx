"use client";

import { useEffect, useState } from "react";
import {
  getUsageStats,
  type UsageByDay,
  type UsageByUser,
  type UsageStat,
} from "@/services/logs/statisticsService";

export function StatisticsReports() {
  const [summary, setSummary] = useState<UsageStat[]>([]);
  const [daily, setDaily] = useState<UsageByDay[]>([]);
  const [users, setUsers] = useState<UsageByUser[]>([]);

  useEffect(() => {
    let isMounted = true;
    void (async () => {
      const data = await getUsageStats();
      if (!isMounted) return;
      setSummary(data.summary);
      setDaily(data.daily);
      setUsers(data.users);
    })();
    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-xl font-semibold">İstatistik Raporları</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Kullanım ve sorgu istatistiklerinin özet görünümü.
        </p>
      </header>

      <div className="grid gap-4 lg:grid-cols-3">
        {summary.map((item) => (
          <div
            key={item.id}
            className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              {item.title}
            </div>
            <div className="mt-3 text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
              {item.value}
            </div>
            <div className="mt-1 text-xs text-emerald-600 dark:text-emerald-300">
              {item.change}
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
            Günlük Sorgu Sayıları
          </div>
          <div className="mt-4 space-y-3 text-sm text-zinc-700 dark:text-zinc-200">
            {daily.map((row) => (
              <div key={row.id} className="flex items-center justify-between">
                <span>{row.date}</span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  {row.queries}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
            En Çok Sorgu Yapanlar
          </div>
          <div className="mt-4 space-y-3 text-sm text-zinc-700 dark:text-zinc-200">
            {users.map((row) => (
              <div key={row.id} className="flex items-center justify-between">
                <div>
                  <div className="font-medium">{row.name}</div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    {row.email}
                  </div>
                </div>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  {row.queries}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
