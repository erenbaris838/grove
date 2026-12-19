# Grove 🌱

**Odak saati / Focus timer** — Kronometre ya da Pomodoro ile çalış; her saatlik odaklanman bir ağaç büyütür ve gün boyunca küçük bir orman toplarsın.

## Özellikler

- Kronometre (tur kaydı, en hızlı / en yavaş tur, kopyalama)
- Pomodoro (odak, kısa mola, uzun mola; ayarlanabilir süreler, ses, bildirim, otomatik başlatma)
- Her 60 dakikalık çalışmada büyüyen ağaç (meşe, kiraz, çam, portakal, zeytin, akçaağaç)
- Bugünkü orman ve son 7 günün özeti
- Günlük hedef, 🔥 gün serisi ve tüm zamanların istatistikleri
- Günün ormanını Grove kartı olarak paylaşma
- İsteğe bağlı haftalık sıralama: madalyalar, ilk 25'in dışındaysan kendi sıran, takma ad değiştirme, hafta sonu geri sayımı
- Otomatik takma ad denetimi (`moderation.js`): küfür, hakaret ve yetkili taklidi 10 dilde yakalanır; rakamla yazılan (0r0spu), harfleri ayrılan (s.i.k.t.i.r), benzer harfli (cyka) ve Türkçe ekli (aposiken) yazımlar da dahil. Uygun olmayan adlar herkese gizlenir ve ağaç adıyla (ör. "Söğüt 368") değiştirilir; Firestore kuralları da aynı adları sunucuda reddeder. Firebase AI Logic (Gemini) açılırsa yeni takma adlar yapay zekâya da sorulur.
- Hazır Pomodoro süreleri (25/5, 50/10, 90/20) ve diğer pencerelerin üstünde duran mini sayaç (Chrome / Edge, bilgisayar)
- Verileri yedekleme (dışa / içe aktarma)
- 6 tema (Gündüz, Gece, Orman, Okyanus, Lavanta, Gün Batımı)
- 10 dil: English, Türkçe, Deutsch, Español, Français, Italiano, Português, Русский, 日本語, 简体中文
- Telefona ve bilgisayara uygulama olarak yüklenebilir (PWA), çevrimdışı çalışır
- Klavye kısayolları: `Boşluk` başlat/durdur · `L` tur · `R` sıfırla · `1`/`2` sekme · `T` açık/koyu · `F` tam ekran

## Gizlilik

Grove hiçbir kişisel veri toplamaz. Tüm veriler yalnızca tarayıcının yerel depolamasında (localStorage) tutulur. İsteğe bağlı sıralamaya katılırsan sadece takma adın, o haftaki odak süren ve ağaç sayın Firebase'de saklanır (bkz. `privacy.html`).

## Çalıştırma

Kurulum gerekmez. `index.html` dosyasını açman yeterli. Uygulama olarak yükleme ve çevrimdışı çalışma için bir web sunucusu üzerinden açılmalıdır, örneğin:

```bash
python3 -m http.server 8000
# sonra http://localhost:8000
```

### GitHub Pages ile yayınlama

Depo ayarlarında **Settings → Pages → Branch: main / (root)** seçip kaydet. Uygulama birkaç dakika içinde `https://<kullanıcı-adı>.github.io/<depo-adı>/` adresinde açılır.

## Dosyalar

| Dosya | Açıklama |
|---|---|
| `index.html` | Uygulamanın tamamı (HTML, CSS, JS) |
| `lang.js` | 10 dilin arayüz metinleri |
| `extras.js` | Ayarlar paneli, mola oyunu, sıralama, çalışma programı, geçmiş, mini sayaç |
| `moderation.js` | Takma ad denetimi ve yedek ağaç adları |
| `firestore.rules` | Sıralamanın sunucu kuralları |
| `manifest.webmanifest` | PWA bilgileri |
| `sw.js` | Çevrimdışı çalışma için service worker |
| `icons/` | Uygulama ikonları |
| `fonts/` | Azeret Mono ve Instrument Sans yazı tipleri (SIL Open Font License) |

Sürüm 1.5.0
