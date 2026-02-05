"use client";

export function About() {
  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-xl font-semibold">Uygulama Hakkında</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Uygulama ve sürüm bilgileri.
        </p>
      </header>

      <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-sm text-zinc-700 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
        <div className="space-y-3">
          <p>
            Test Report Query, kurumsal test raporu yönetimini merkezileştiren
            bir platformdur. Ziyaretçi seri numarası sorgulama akışı, marka ve
            ürün yönetimi, şablon kurgusu, seri üretimi ve detaylı log takibi
            gibi süreçleri tek panelde toplar.
          </p>
          <ul className="list-disc space-y-1 pl-5 text-zinc-600 dark:text-zinc-300">
            <li>Marka/ürün/şablon yönetimi ve atamaları</li>
            <li>Seri numarası üretimi ve rapor doğrulama</li>
            <li>Görüntüleme ve üretim istatistikleri</li>
            <li>Audit log ile işlem izlenebilirliği</li>
            <li>Çoklu dil destekli ziyaretçi sorgu ekranı</li>
          </ul>
          <div className="pt-2 text-xs text-zinc-500 dark:text-zinc-400">
            Sürüm: 1.0.0
          </div>
          <div className="text-xs text-zinc-500 dark:text-zinc-400">
            Geliştirici: Oğuz GÜLAY ·{" "}
            <a
              href="https://www.linkedin.com/in/sakarpiyon/"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-zinc-700 underline-offset-2 hover:underline dark:text-zinc-200"
            >
              LinkedIn
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
