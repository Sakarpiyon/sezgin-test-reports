"use client";

import type { LogActionType } from "./LogsPage";

export type LogsFiltersValue = {
  startDate: string;
  endDate: string;
  user: string;
  action: "" | LogActionType;
};

export type LogsUserOption = {
  id: string;
  label: string;
};

type LogsFiltersProps = {
  value: LogsFiltersValue;
  users: LogsUserOption[];
  actions: LogActionType[];
  onChange: (value: LogsFiltersValue) => void;
};

export function LogsFilters({ value, users, actions, onChange }: LogsFiltersProps) {
  return (
    <div className="grid gap-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 md:grid-cols-2 xl:grid-cols-4">
      <div className="space-y-1">
        <label className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
          Başlangıç Tarihi
        </label>
        <input
          type="date"
          value={value.startDate}
          onChange={(event) =>
            onChange({ ...value, startDate: event.target.value })
          }
          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
        />
      </div>
      <div className="space-y-1">
        <label className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
          Bitiş Tarihi
        </label>
        <input
          type="date"
          value={value.endDate}
          onChange={(event) =>
            onChange({ ...value, endDate: event.target.value })
          }
          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
        />
      </div>
      <div className="space-y-1">
        <label className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
          Kullanıcı
        </label>
        <select
          value={value.user}
          onChange={(event) => onChange({ ...value, user: event.target.value })}
          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
        >
          <option value="">Tümü</option>
          {users.map((user) => (
            <option key={user.id} value={user.id}>
              {user.label}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <label className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
          Aksiyon Tipi
        </label>
        <select
          value={value.action}
          onChange={(event) =>
            onChange({ ...value, action: event.target.value as LogsFiltersValue["action"] })
          }
          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
        >
          <option value="">Tümü</option>
          {actions.map((action) => (
            <option key={action} value={action}>
              {action}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
