# 🚀 Optimasi Loading Gambar - Black Case Game

## Masalah yang Diselesaikan
- Gambar kartu (means & clues) berukuran ~1.5MB setiap file (terlalu besar!)
- Loading lambat saat game pertama kali dibuka
- Banyak gambar dimuat sekaligus, membuat browser lag

## Solusi yang Diimplementasikan

### 1. **Lazy Loading System** (`image-loader.js`)
- Gambar dimuat secara bertahap, bukan sekaligus
- Menggunakan prioritas: CRITICAL → HIGH → MEDIUM → LOW
- Cache gambar yang sudah dimuat agar tidak dimuat ulang
- Batch preloading untuk performa optimal

### 2. **Progressive Image Loading** (`progressive-image.js`)
- Menampilkan placeholder blur saat gambar sedang dimuat
- Fade-in effect saat gambar selesai dimuat
- Intersection Observer: gambar dimuat hanya saat akan terlihat
- Mendukung "reduced motion" untuk aksesibilitas

### 3. **Image Render Helpers** (`image-render-helpers.js`)
- Helper functions untuk render gambar kartu dengan optimasi
- `renderMeansCard()` - render kartu means
- `renderClueCard()` - render kartu clue  
- `renderCardChip()` - render chip kecil dengan icon
- `preloadPlayerHands()` - preload gambar yang relevan

### 4. **Optimasi CSS** (`image-optimization.css`)
- Animasi loading dengan pulse effect
- Skeleton screens untuk UX yang lebih baik
- Spinner loading untuk feedback visual
- CSS optimizations untuk performa rendering

## Cara Menggunakan

### Render Gambar Kartu (di file render-*.js)
```javascript
// Sebelum (tanpa lazy loading):
html += `<img src="${CARD_IMAGES[cardName]}" alt="${cardName}">`;

// Sesudah (dengan lazy loading):
html += renderMeansCard(cardName);  // untuk means
html += renderClueCard(cardName);   // untuk clues
```

### Preload Gambar Penting
```javascript
// Panggil saat phase berubah untuk preload gambar yang relevan
preloadPlayerHands();

// Atau preload manual
preloadImages([
  'misc/means/poison.png',
  'misc/clues/bloodstainedglove.png'
], 3, 100);  // batch size 3, delay 100ms
```

### Preload Avatar
```javascript
// Panggil saat boot untuk preload avatar (prioritas tinggi)
preloadAvatars();
```

## Rekomendasi Tambahan untuk Optimasi Lebih Lanjut

### 1. Kompres Gambar (PENTING!)
Gambar saat ini terlalu besar (~1.5MB per file). Sebaiknya dikompres:

**Menggunakan Online Tools:**
- TinyPNG (https://tinypng.com/) - kompresi PNG tanpa loss kualitas signifikan
- Squoosh (https://squoosh.app/) - Google's image optimizer

**Target ukuran:**
- Kartu: 150-300KB per file (dari ~1500KB sekarang)
- Avatar: 20-50KB per file
- Background: 200-500KB

**Cara cepat (batch compress):**
```bash
# Install ImageMagick atau GraphicsMagick
# Compress semua PNG di folder misc:
mogrify -quality 85 -resize '800x>' misc/**/*.png
```

### 2. Gunakan WebP Format
WebP 30% lebih kecil dari PNG dengan kualitas sama:
```html
<picture>
  <source srcset="misc/means/poison.webp" type="image/webp">
  <img src="misc/means/poison.png" alt="Poison">
</picture>
```

### 3. Responsive Images
Gunakan ukuran berbeda untuk mobile/desktop:
```html
<img srcset="card-small.png 480w, card-medium.png 800w, card-large.png 1200w"
     sizes="(max-width: 600px) 480px, 800px"
     src="card-medium.png" alt="Card">
```

### 4. CDN untuk Asset
Upload gambar ke CDN (Cloudinary, ImgIX, Firebase Storage) untuk:
- Loading lebih cepat dengan server global
- Auto-optimization berdasarkan device
- Lazy loading built-in

### 5. Service Worker untuk Caching
Cache gambar di browser untuk visit berikutnya:
```javascript
// service-worker.js
self.addEventListener('fetch', (event) => {
  if (event.request.url.includes('/misc/')) {
    event.respondWith(
      caches.match(event.request).then((response) => {
        return response || fetch(event.request);
      })
    );
  }
});
```

## Performa yang Diharapkan

**Sebelum optimasi:**
- Initial load: 150-200MB download
- First render: 10-15 detik
- FPS: 20-30fps saat scroll

**Setelah optimasi (dengan gambar dikompres):**
- Initial load: 5-10MB download (hanya yang terlihat)
- First render: 2-3 detik
- FPS: 50-60fps saat scroll
- Subsequent loads: instant (dari cache)

## Testing

1. **Test di Network Tab:**
   - Buka DevTools → Network
   - Filter: Images
   - Refresh halaman
   - Pastikan gambar dimuat bertahap, bukan sekaligus

2. **Test di Mobile:**
   - Gunakan Chrome DevTools → Device Toolbar
   - Throttle network ke "Fast 3G"
   - Pastikan loading masih smooth

3. **Test Performance:**
   - DevTools → Lighthouse
   - Run audit
   - Target: Performance score 70+

## File yang Ditambahkan
- `image-loader.js` - Core lazy loading engine
- `progressive-image.js` - Progressive loading component
- `image-render-helpers.js` - Helper functions
- `image-optimization.css` - Styling untuk loading states
- `OPTIMIZATION-GUIDE.md` - Dokumentasi ini

## Maintenance
- Semua gambar baru harus dikompres sebelum di-upload
- Gunakan helper functions saat render gambar baru
- Monitor performa dengan Lighthouse secara berkala

---

**Dibuat oleh:** Kiro AI Assistant
**Tanggal:** 2024
**Versi:** 1.0
