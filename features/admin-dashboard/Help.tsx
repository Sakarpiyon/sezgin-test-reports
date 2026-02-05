"use client";

const sections = [
  {
    title: "Uygulama ne işe yarar?",
    body: [
      "Test Report Query; marka, ürün ve test raporu süreçlerini tek panelde yönetmenizi sağlar.",
      "Ziyaretçi seri numarası sorgulaması ile rapor doğrulama yapılır, admin paneli ile üretim ve rapor şablonları yönetilir.",
    ],
  },
  {
    title: "Marka Yönetimi",
    body: [
      "Marka ekleme, güncelleme ve pasife alma işlemleri bu bölümden yapılır.",
      "Marka logo ve seri numarası formatı (ör. ##/######) tanımlanabilir.",
      "Varsayılan marka belirlenerek ziyaretçi sorgu ekranında ön seçim yapılır.",
    ],
  },
  {
    title: "Ürün Yönetimi",
    body: [
      "Ürün kodu, marka, açıklama ve görsel bilgileri burada yönetilir.",
      "Ürünler aktif/pasif yapılabilir ve rapor şablonu ataması yapılabilir.",
    ],
  },
  {
    title: "Test Raporu Şablonları",
    body: [
      "Şablon kodu, adı, açıklaması ve sabit şablon içeriği tanımlanır.",
      "Ürün/marka atamaları yapılır ve geçerlilik tarihi (effective_from) ile versiyonlama desteklenir.",
    ],
  },
  {
    title: "Kullanıcı Yönetimi",
    body: [
      "Kullanıcı ekleme, rol atama (admin/test yetkilisi) ve pasife alma yapılır.",
      "Yetkili kullanıcılar markalara bağlanabilir.",
    ],
  },
  {
    title: "Seri Numarası Üretimi",
    body: [
      "Seri üretimi tekli veya toplu aralıklarla yapılır.",
      "Seriler üretim tarihi ve ürün bilgisi ile kaydedilir, çakışma kontrolü yapılır.",
    ],
  },
  {
    title: "Ziyaretçi Sorgu",
    body: [
      "Ziyaretçiler seri numarası ile test raporu doğrular.",
      "Dil seçimi ile arayüz ve rapor dili değişir.",
      "Marka görünürlüğü ayarı (default_only/all) ile marka seçimi kontrol edilir.",
    ],
  },
  {
    title: "İstatistik Raporları",
    body: [
      "Görüntüleme Raporu: Ziyaretçi sorgu kayıtları (başarılı/başarısız/tümü).",
      "Seri Üretim Raporu: tarih, kullanıcı, ürün ve marka bazlı üretim listesi.",
      "Dashboard kartları üzerinden hızlı filtreli listeleme yapılır.",
    ],
  },
  {
    title: "Loglar",
    body: [
      "Admin işlemleri audit log tablosuna yazılır (kullanıcı/marka/ürün/şablon/seri üretimi).",
      "Log Yönetimi ekranında filtreleme ve Excel dışa aktarma yapılabilir.",
    ],
  },
  {
    title: "Listeler ve Filtreler",
    body: [
      "Tüm yönetim ekranlarında arama ve sıralama bulunur.",
      "Filtrelerle sonuçlar daraltılabilir ve Excel’e aktarılabilir.",
    ],
  },
];

export function Help() {
  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-xl font-semibold">Yardım</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Panel kullanımına dair kapsamlı rehber.
        </p>
      </header>

      <div className="space-y-3">
        {sections.map((section) => (
          <details
            key={section.title}
            className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm open:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:open:bg-zinc-950"
          >
            <summary className="cursor-pointer text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {section.title}
            </summary>
            <div className="mt-3 space-y-2 text-sm text-zinc-600 dark:text-zinc-300">
              {section.body.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
