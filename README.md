# PROJE TALİMAT DOSYASI – SEZGİN TEST REPORTS

Bu doküman, projede çalışan AI ajanı için bağlam koruyucu, tek referans belgedir.
Bu dosya okunmadan KESİNLİKLE kod yazılmayacaktır.

---

## 1. GENEL KURAL

- Kod yazma izni kullanıcıdan “DEVAM” gelmeden YOKTUR
- Ajan yalnızca istenen adımı yapar, fazlasını yapmaz
- Her adım bittikten sonra DURUR ve onay bekler

---

## 2. TEMEL MİMARİ AKIŞ (DEĞİŞMEZ)

UI → Features → Services → Data Access

- UI katmanı data layer’a ASLA erişmez
- UI yalnızca features ile konuşur
- Tüm iş mantığı features içindedir
- Supabase erişimi sadece services katmanındadır

---

## 3. MODÜLER YAPI (ZORUNLU)

ui/  
→ Paylaşılan görsel bileşenler (form, tablo, layout)

features/  
→ İş modülleri  
- serial-query  
- products  
- production-items  
- report-templates  
- users  
- logs  

services/  
→ Supabase erişimi, auth, storage, audit log

lib/  
→ Ortak yardımcılar (validation, formatter, constants)

i18n/  
→ Dil sözlükleri ve yardımcılar

app/  
→ Routing ve page kabukları  
→ İş mantığı YOK

---

## 4. i18n STRATEJİSİ (KESİN)

- Route-based i18n kullanılır
- URL yapısı:
	/tr
	/en
	/de

- String-key yaklaşımı kullanılır
- Çeviri dosyaları JSON veya TS olabilir
- UI text’leri HARDCODE edilmez

---

## 5. GÜVENLİK & RLS (BAŞTAN VARSAYIM)

- Tüm veri erişimi role-aware tasarlanır
- “Sonra RLS ekleriz” YOK
- Mimari en baştan RLS uyumlu kurulur
- En sonda sadece policy sertleştirme yapılır

---

## 6. KULLANICI ROLLERİ (ÖZET)

- visitor (anon)
- admin
- editor (ileride)

Yetki kontrolü:
- UI → sadece görünüm
- Features → yetki kararı
- Services → RLS uyumlu sorgu

---

## 7. GELİŞTİRME AŞAMALARI (SIRASI DEĞİŞMEZ)

A) Temel iskelet  
- Modül yapısı  
- i18n çekirdeği  
- Ortak UI altyapısı

B) Ziyaretçi akışı  
- Seri no sorgu  
- Rapor görüntüleme  
- Rapor indirme  
- Talep mail/log kaydı

C) Yetkili paneli  
- Ürün / seri / test yönetimi  
- Rapor şablonları

D) Kullanıcı & rol yönetimi  
- Audit loglar

E) Güvenlik sertleştirme  
- RLS denetimi  
- Production ayarları

---

## 8. GIT KURALI

- Her anlamlı adım ayrı commit
- Çalışan sürüm bozulmaz
- Geri dönüş her zaman mümkün olmalı

---

## 9. ÖNEMLİ SON KURAL

AI ajanı:
- Varsayım yapmaz
- Kendi karar almaz
- “Bence şöyle yapalım” demez

Sadece isteneni yapar ve DURUR.
