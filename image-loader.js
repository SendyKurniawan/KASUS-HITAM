/* ============================================================
   IMAGE-LOADER.JS — Lazy Loading & Preload Optimization
   Memuat gambar secara bertahap untuk performa lebih baik
   ============================================================ */

(function() {
  // Cache untuk gambar yang sudah dimuat
  const imageCache = new Map();
  const loadingQueue = new Set();
  const preloadQueue = [];
  
  // Prioritas loading
  const PRIORITY = {
    CRITICAL: 0,  // Avatar, UI elements
    HIGH: 1,      // Kartu di tangan player
    MEDIUM: 2,    // Kartu lain yang terlihat
    LOW: 3        // Background preload
  };

  // Fungsi untuk lazy load gambar dengan prioritas
  window.lazyLoadImage = function(src, priority = PRIORITY.MEDIUM) {
    return new Promise((resolve, reject) => {
      // Cek cache dulu
      if (imageCache.has(src)) {
        resolve(imageCache.get(src));
        return;
      }

      // Cek jika sedang dimuat
      if (loadingQueue.has(src)) {
        // Tunggu sampai selesai
        const checkInterval = setInterval(() => {
          if (imageCache.has(src)) {
            clearInterval(checkInterval);
            resolve(imageCache.get(src));
          }
        }, 50);
        return;
      }

      // Mulai load
      loadingQueue.add(src);
      
      const img = new Image();
      img.onload = () => {
        imageCache.set(src, img.src);
        loadingQueue.delete(src);
        resolve(img.src);
      };
      
      img.onerror = () => {
        loadingQueue.delete(src);
        reject(new Error(`Failed to load image: ${src}`));
      };
      
      img.src = src;
    });
  };

  // Preload gambar dengan batch loading (tidak block UI)
  window.preloadImages = function(imageList, batchSize = 3, delayMs = 100) {
    let index = 0;
    
    const loadBatch = () => {
      const batch = imageList.slice(index, index + batchSize);
      if (batch.length === 0) return;
      
      batch.forEach(src => {
        if (!imageCache.has(src) && !loadingQueue.has(src)) {
          lazyLoadImage(src, PRIORITY.LOW).catch(() => {});
        }
      });
      
      index += batchSize;
      
      if (index < imageList.length) {
        setTimeout(loadBatch, delayMs);
      }
    };
    
    // Mulai preload setelah delay kecil (biar UI render dulu)
    setTimeout(loadBatch, 500);
  };

  // Helper untuk mendapatkan semua gambar kartu yang perlu dipreload
  window.getRelevantCardImages = function() {
    const images = [];
    
    // Ambil gambar dari player hands
    if (window.S && window.S.players) {
      const players = Array.isArray(window.S.players) 
        ? window.S.players 
        : Object.values(window.S.players);
      
      players.forEach(p => {
        if (p.hand) {
          if (p.hand.means) {
            const means = Array.isArray(p.hand.means) 
              ? p.hand.means 
              : Object.values(p.hand.means);
            means.forEach(card => {
              if (window.CARD_IMAGES && window.CARD_IMAGES[card]) {
                images.push(window.CARD_IMAGES[card]);
              }
            });
          }
          if (p.hand.clue) {
            const clues = Array.isArray(p.hand.clue) 
              ? p.hand.clue 
              : Object.values(p.hand.clue);
            clues.forEach(card => {
              if (window.CLUE_IMAGES && window.CLUE_IMAGES[card]) {
                images.push(window.CLUE_IMAGES[card]);
              }
            });
          }
        }
      });
    }
    
    return [...new Set(images)]; // Remove duplicates
  };

  // Auto preload saat game state berubah
  let lastGameState = null;
  window.addEventListener('game-state-changed', () => {
    const currentState = window.S ? window.S.phase : null;
    if (currentState !== lastGameState) {
      lastGameState = currentState;
      const relevantImages = getRelevantCardImages();
      if (relevantImages.length > 0) {
        preloadImages(relevantImages, 4, 150);
      }
    }
  });

  // Preload avatar saat boot (prioritas tinggi)
  window.preloadAvatars = function() {
    if (window.PLAYER_AVATARS && Array.isArray(window.PLAYER_AVATARS)) {
      window.PLAYER_AVATARS.forEach(src => {
        lazyLoadImage(src, PRIORITY.CRITICAL).catch(() => {});
      });
    }
  };

  // Image compression helper untuk dynamic images (optional)
  window.optimizeImageSrc = function(src, maxWidth = 800) {
    // Untuk browser yang support, gunakan srcset atau resize
    // Ini adalah placeholder - implementasi penuh butuh server-side processing
    return src;
  };

  console.log('%c[ImageLoader]', 'color:#00ff88;font-weight:700', 'Lazy loading system initialized');
})();
