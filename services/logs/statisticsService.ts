export type UsageStat = {
  id: string;
  title: string;
  value: string;
  change: string;
};

export type UsageByDay = {
  id: string;
  date: string;
  queries: number;
};

export type UsageByUser = {
  id: string;
  name: string;
  email: string;
  queries: number;
};

export async function getUsageStats() {
  return {
    summary: [
      { id: "stat-1", title: "Toplam Sorgu", value: "12.482", change: "+12%" },
      { id: "stat-2", title: "Aktif Kullanıcı", value: "64", change: "+4%" },
      { id: "stat-3", title: "Başarılı Rapor", value: "9.731", change: "+9%" },
    ] satisfies UsageStat[],
    daily: [
      { id: "day-1", date: "2026-01-27", queries: 412 },
      { id: "day-2", date: "2026-01-28", queries: 395 },
      { id: "day-3", date: "2026-01-29", queries: 446 },
      { id: "day-4", date: "2026-01-30", queries: 378 },
      { id: "day-5", date: "2026-01-31", queries: 421 },
    ] satisfies UsageByDay[],
    users: [
      {
        id: "usr-1",
        name: "Ayşe Demir",
        email: "ayse@firma.com",
        queries: 1420,
      },
      {
        id: "usr-2",
        name: "Mehmet Kaya",
        email: "mehmet@firma.com",
        queries: 1183,
      },
      {
        id: "usr-3",
        name: "Elif Yılmaz",
        email: "elif@firma.com",
        queries: 976,
      },
    ] satisfies UsageByUser[],
  };
}
