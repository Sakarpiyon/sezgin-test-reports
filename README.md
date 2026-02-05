# Test Report Query

Kurumsal test raporu yönetimi için Next.js tabanlı bir uygulama. Ziyaretçi seri no sorgu akışı ve admin paneli içerir. i18n route-based yaklaşımı kullanır.

## Özellikler

- Route-based i18n: /tr, /en, /de
- Ziyaretçi seri no sorgu akışı
- Admin paneli: kullanıcılar, ürünler, seri/test sonuçları, rapor şablonları, loglar
- Supabase auth + role/aktif kontrolü
- Light/Dark tema seçimi (sidebar)
- Admin paneli: daraltılabilir sidebar, ikon aksiyonları + tooltip, özel silme onay modali
- Sidebar başlığı: varsayılan marka logosu ve ortalanmış panel adı (logo max 300px, responsive)
- Marka yönetimi: arama (ad/kod) ve A-Z / Z-A sıralama
- Tema: Light / Soft / Dark (Soft daha yumuşak arka plan)
- Marka logoları: yükleme, önizleme, modal tam boy görüntü
- Ürün yönetimi: veritabanı bağlantısı, görsel yükleme ve filtreleme
- Excel dışa aktarma: Ürünler ve Kullanıcılar
- Varsayılan marka seçimi (tek marka)
- Admin menü başlıkları güncellendi (Yardım + Uygulama Hakkında)
- Admin ekran yenilemede kaldığın sekme korunur
- Şablon-ürün eşleştirme: geçerlilik tarihi ile zaman bazlı atama
- Seri yönetimi: tekli/toplu seri üretimi, çakışma kontrolü, ardışık numara önerisi
- Seri sorgu: üretim tarihinden +3 yıl geçerlilik bilgisi
- Marka seri kuralı: marka bazlı format (örn: ##/######) ve otomatik maskeleme
- Marka bazlı ziyaretçi sorgu sayfası: /tr/serial-query/[brandCode]
- Ayarlar: ziyaretçi sorguda marka seçimi görünürlüğü (all / default_only)
- İstatistik raporları: Seri Üretim Raporu + Görüntüleme Raporu
- Dashboard: son aramalar, son kaydedilmiş seriler, en çok aranan ürünler
- Ziyaretçi sorgu logları: başarılı/başarısız kayıt

## Teknoloji

- Next.js App Router
- TypeScript
- Tailwind CSS
- Supabase (auth + data)

## Kurulum

1) Bağımlılıkları yükleyin
- npm install

2) Ortam değişkenlerini ayarlayın
- .env.local içine aşağıdakileri ekleyin

NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...

3) Geliştirme sunucusunu başlatın
- npm run dev

## Admin erişimi

Admin paneli, Supabase auth oturumu üzerinden çalışır ve sunucuda role/aktif kontrolü yapar. Kontrol edilen tablo:

- public.user_profiles
  - user_id (uuid)
  - role (admin | test_officer)
  - active (true)

Not: role alanı için veritabanında check constraint varsa test_officer değerini de ekleyin.
Örnek SQL (Supabase SQL Editor):
ALTER TABLE public.user_profiles DROP CONSTRAINT IF EXISTS user_profiles_role_check;
ALTER TABLE public.user_profiles ADD CONSTRAINT user_profiles_role_check CHECK (role in ('admin','test_officer'));

Geliştirme amaçlı geçici allowlist için .env.local içine aşağıdakini ekleyebilirsiniz:

ADMIN_EMAILS=admin@firma.com,another@firma.com

## Notlar

- Supabase anahtarı değiştiğinde dev server yeniden başlatılmalıdır.
- Tema tercihi tarayıcı localStorage içinde saklanır.
- Tailwind v4 varsayılanı `media` olduğu için `dark:` sınıflarının butonla çalışması adına `app/globals.css` içine class-based dark variant eklendi. Bu sayede `html.dark` sınıfı ile tema değişir.

## Rapor Şablonları (Sabit Şablon Düzenleme)

- Sabit şablonlar `fixed_template_key` ile seçilir ve düzenlenebilir içerik `fixed_template_data` alanında saklanır.
- Admin panelinde “Sabit Şablon” sekmesinden düzenlenir:
  - Test tablosu başlıkları ve satırları ekle/sil.
  - Satırları sürükle-bırak ile yeniden sırala.
  - Satır bazında N/K togglesi ile Normal/Kalın yazı stili seç.
  - Uygunluk testleri satırlarında da ekle/sil, sürükle-bırak ve Normal/Kalın seçimi bulunur.
  - İmza alanları (isim + görsel) düzenlenir ve görseller `templates` storage bucket’ına yüklenir.
- Ön izleme “Sabit Şablon Önizleme” kartında HTML olarak gösterilir.
- Çıktı akışı iki seçeneklidir:
  - HTML tabanlı yazdırma (tarayıcı Print/PDF)
  - Doğrudan PDF üretimi (html2pdf.js)
- Değişiklikler kaydedildiğinde sabit şablon verisi DB’de kalıcıdır ve seri rapor çıktılarında kullanılır.

## UI Standartları (tüm yeni sayfalarda korunmalı)

- Arama ve sıralama (A-Z / Z-A veya sütun bazlı sort) varsayılan olarak sunulmalı.
- Uyarı / bilgi / onay mesajları tarayıcı alert/confirm yerine uygulama içi modal ile gösterilmeli.
- Aksiyon butonları ikon kullanmalı ve tooltip (title) ile açıklama vermeli.
- Kullanıcı şifre alanlarında güçlü şifre önerisi gösterilmeli; şifre görünürlüğü için göz ikonu bulunmalı.
- Şifre e-posta ile gönderme aksiyonu için ikon (mockup) bulunmalı.

## Marka Logosu

- Storage bucket: brand_logos (public)
- Dosya türleri: PNG, JPG, SVG
- Maksimum boyut: 5 MB
- PNG/JPG için genişlik limiti: 500px (aşıldığında otomatik optimize edilir)
- Logo tablo sütunu: brands.logo_path

## Ürün Görseli

- Storage bucket: products (public)
- Dosya türleri: PNG, JPG, SVG
- Maksimum boyut: 5 MB
- Görsel tablo sütunu: products.image_path
- Varsayılan placeholder: /placeholder-product.png

## Ürün Yapısı (DB)

- products
  - product_code (text)
  - brand_id (uuid)
  - report_template_code (text, nullable)
  - active (bool)
  - description (text)
  - image_path (text)
- product_translations
  - product_code (text)
  - lang (text)
  - product_name (text)

## Seri Yönetimi (DB)

- production_items
  - id (uuid)
  - serial_no (text)
  - serial_prefix (text)
  - serial_number (int)
  - production_date (date)
  - product_code (text)
  - report_template_code (text)
- product_report_templates
  - product_code (text)
  - template_code (text)
  - effective_from (date)
  - is_primary (bool)

Notlar:
- Seri aralığı filtrelerinde min/max değerler DB'den okunur.
- Şablon ataması üretim tarihine göre en güncel effective_from kaydına göre yapılır.
- Seri sorgu ekranı, raporun 3 yıllık geçerlilik süresini gösterir.

## Ziyaretçi Sorgu (Marka Kuralları)

- Marka bazlı seri formatı `brands.brand_serial_rules` içinde saklanır.
- Ziyaretçi sorgu sayfası marka kodu ile açılabilir: `/tr/serial-query/[brandCode]`.
- `serial_query_brand_visibility` ayarı ile marka seçimi görünürlüğü yönetilir:
  - `default_only`: Varsayılan marka görünür, seçim alanı kapalı.
  - `all`: Marka seçimi açık ve zorunlu.
- Ziyaretçi sorgu ekranında dil seçimi yapılabilir; arayüz ve rapor dili seçilen dile göre değişir.

## İstatistik Raporları

- Görüntüleme Raporu: başarılı/başarısız/tüm sorgu kayıtları, ürün/marka/dil filtreleri.
- Seri Üretim Raporu: tarih, kullanıcı, ürün, marka filtreleri.
- Dashboard kartlarından raporlar otomatik filtrelenerek açılır (son 25 kayıt).

## Log ve Kayıt Takibi

- Başarılı sorgular `public_query_logs` tablosuna yazılır.
- Başarısız sorgular `public_query_failed_logs` tablosuna yazılır.
- Dashboard “Sorgulama Sayısı” başarı/başarısız toplamlarından gelir.
- “En Çok Aranan Ürünler” listesi sorgu logları üzerinden hesaplanır.
- Admin CRUD işlemleri (kullanıcı/marka/ürün/şablon/seri üretimi) `audit_logs` tablosuna yazılır.
- `audit_log_trigger` tetikleyicisi ile `brands`, `products`, `report_templates`, `production_items`, `user_profiles` tabloları otomatik loglanır.

## Yeni / Güncellenen Tablolar (DB)

- public_query_logs
  - serial (text)
  - locale (text)
  - created_at (timestamp)
- public_query_failed_logs
  - serial (text)
  - locale (text)
  - created_at (timestamp)
- app_settings
  - key (text)
  - value (text/json)
- brands
  - brand_serial_rules (jsonb) -> { format: "##/######" }
- audit_logs
  - action (text)
  - table_name (text)
  - record_id (text)
  - old_data (jsonb)
  - new_data (jsonb)
  - actor_id (uuid)

## Excel Dışa Aktarma

- Ürünler: liste/filtre sonucu indirilir.
- Kullanıcılar: liste/filtre sonucu indirilir.
- Dosya adı formatı: urunler-YYYY-MM-DD.xlsx, kullanicilar-YYYY-MM-DD.xlsx

## Admin Menü (kısa)

- Genel Durum
- Kullanıcı Yönetimi
- Marka Yönetimi
- Ürün Yönetimi
- Şablon Yönetimi
- Test Raporları Yönetimi
- İstatistik Raporları
- Log Yönetimi
- Yardım
- Uygulama Hakkında

## Storage RLS (özet)

- products bucket için okuma public, yazma/güncelleme/silme admin.
- brand_logos bucket için okuma public, yazma/güncelleme/silme admin.
