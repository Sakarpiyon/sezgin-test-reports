export function Overview() {
  return (
    <section className="space-y-8">
      <header className="space-y-1">
              <h1 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
                  Genel Bakış
              </h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-300">
          Son işlemler, en çok sorgulananlar ve günlük trendler.
        </p>
      </header>

      <div className="grid gap-4 lg:grid-cols-3">
              <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Son 10 Sorgu
          </div>
                  <ul className="mt-3 space-y-2 text-sm text-zinc-700 dark:text-zinc-200">
            <li className="flex items-center justify-between">
              <span>TR-0005</span>
                          <span className="text-xs text-zinc-500 dark:text-zinc-400">
                              2 dk önce
                          </span>
            </li>
            <li className="flex items-center justify-between">
              <span>TR-0004</span>
                          <span className="text-xs text-zinc-500 dark:text-zinc-400">
                              5 dk önce
                          </span>
            </li>
            <li className="flex items-center justify-between">
              <span>TR-0003</span>
                          <span className="text-xs text-zinc-500 dark:text-zinc-400">
                              12 dk önce
                          </span>
            </li>
                      <li className="text-xs text-zinc-500 dark:text-zinc-400">
                          +7 kayıt daha
                      </li>
          </ul>
        </div>
              <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Son 10 Seri Kaydı
          </div>
                  <ul className="mt-3 space-y-2 text-sm text-zinc-700 dark:text-zinc-200">
            <li className="flex items-center justify-between">
              <span>TR-0012</span>
                          <span className="text-xs text-zinc-500 dark:text-zinc-400">
                              Bugün
                          </span>
            </li>
            <li className="flex items-center justify-between">
              <span>TR-0011</span>
                          <span className="text-xs text-zinc-500 dark:text-zinc-400">
                              Bugün
                          </span>
            </li>
            <li className="flex items-center justify-between">
              <span>TR-0010</span>
                          <span className="text-xs text-zinc-500 dark:text-zinc-400">
                              Dün
                          </span>
            </li>
                      <li className="text-xs text-zinc-500 dark:text-zinc-400">
                          +7 kayıt daha
                      </li>
          </ul>
        </div>
              <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Son 10 Ürün
          </div>
                  <ul className="mt-3 space-y-2 text-sm text-zinc-700 dark:text-zinc-200">
            <li>
              <div className="font-medium">A500-05</div>
                          <div className="text-xs text-zinc-500 dark:text-zinc-400">
                              Sezgin A500 Trafosu
                          </div>
            </li>
            <li>
              <div className="font-medium">B400-03</div>
                          <div className="text-xs text-zinc-500 dark:text-zinc-400">
                              Sezgin B400 Test Ünitesi
                          </div>
            </li>
            <li>
              <div className="font-medium">C200-10</div>
                          <div className="text-xs text-zinc-500 dark:text-zinc-400">
                              Sezgin C200 Ölçüm
                          </div>
            </li>
                      <li className="text-xs text-zinc-500 dark:text-zinc-400">
                          +7 kayıt daha
                      </li>
          </ul>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            En Çok Sorgulanan 10 Ürün
          </div>
                  <div className="mt-4 space-y-3 text-sm text-zinc-700 dark:text-zinc-200">
            <div className="flex items-center justify-between">
              <span>A500-05 — Sezgin A500 Trafosu</span>
                          <span className="text-xs text-zinc-500 dark:text-zinc-400">
                              412
                          </span>
            </div>
            <div className="flex items-center justify-between">
              <span>B400-03 — Sezgin B400 Test Ünitesi</span>
                          <span className="text-xs text-zinc-500 dark:text-zinc-400">
                              268
                          </span>
            </div>
            <div className="flex items-center justify-between">
              <span>C200-10 — Sezgin C200 Ölçüm</span>
                          <span className="text-xs text-zinc-500 dark:text-zinc-400">
                              197
                          </span>
            </div>
                      <div className="text-xs text-zinc-500 dark:text-zinc-400">
                          +7 ürün daha
                      </div>
                  </div>
              </div>
              <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Son 30 Gün Sorgu Sayıları
          </div>
                  <div className="mt-4 flex h-40 items-center justify-center rounded-xl border border-dashed border-zinc-200 bg-zinc-50 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
            Grafik alanı (placeholder)
          </div>
        </div>
      </div>
    </section>
  );
}
