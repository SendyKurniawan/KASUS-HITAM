/* ============================================================
   IMAGE-RENDER-HELPERS.JS
   Helper functions untuk render gambar dengan lazy loading
   ============================================================ */

// Render gambar kartu dengan lazy loading
window.renderCardImage = function(cardName, imageMap, type = 'card') {
  const src = imageMap && imageMap[cardName];
  
  if (!src) {
    return `<div class="card-no-image" style="background:var(--panel2);padding:20px;text-align:center;border-radius:8px;">
      <div style="font-size:1.1rem;font-weight:700">${escapeHtml(cardName)}</div>
      <div class="muted small" style="margin-top:4px">No image</div>
    </div>`;
  }
  
  const id = `card-img-${Math.random().toString(36).substr(2, 9)}`;
  const placeholder = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600"%3E%3Crect width="400" height="600" fill="%23222"/%3E%3C/svg%3E';
  
  return `
    <div class="progressive-image-wrapper card-image-wrapper ${type}-image">
      <img 
        src="${placeholder}" 
        data-src="${escapeHtml(src)}" 
        alt="${escapeHtml(cardName)}"
        class="progressive-image loading card-image"
        loading="lazy"
        id="${id}"
      />
      <div class="card-image-label">${escapeHtml(cardName)}</div>
    </div>`;
};

// Render gambar means dengan nama di bawah
window.renderMeansCard = function(cardName) {
  return window.renderCardImage(cardName, window.CARD_IMAGES, 'means');
};

// Render gambar clue dengan nama di bawah
window.renderClueCard = function(cardName) {
  return window.renderCardImage(cardName, window.CLUE_IMAGES, 'clue');
};

// Render chip dengan lazy load icon (untuk list kecil)
window.renderCardChip = function(cardName, imageMap, extraClass = '') {
  const src = imageMap && imageMap[cardName];
  const hasImage = !!src;
  
  return `<span class="chip card-chip ${extraClass} ${hasImage ? 'has-image' : ''}">
    ${hasImage ? `<span class="chip-icon" style="background-image:url('${escapeHtml(src)}')"></span>` : ''}
    ${escapeHtml(cardName)}
  </span>`;
};

// Escape HTML helper
function escapeHtml(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// Preload gambar untuk kartu tertentu (dipanggil saat phase berubah)
window.preloadPlayerHands = function() {
  if (!window.S || !window.S.players) return;
  
  const images = [];
  const players = Array.isArray(window.S.players) 
    ? window.S.players 
    : Object.values(window.S.players);
  
  // Preload semua kartu di tangan players yang terlihat
  players.forEach(p => {
    if (p.hand) {
      if (p.hand.means) {
        const means = Array.isArray(p.hand.means) ? p.hand.means : Object.values(p.hand.means);
        means.forEach(card => {
          if (window.CARD_IMAGES && window.CARD_IMAGES[card]) {
            images.push(window.CARD_IMAGES[card]);
          }
        });
      }
      if (p.hand.clue) {
        const clues = Array.isArray(p.hand.clue) ? p.hand.clue : Object.values(p.hand.clue);
        clues.forEach(card => {
          if (window.CLUE_IMAGES && window.CLUE_IMAGES[card]) {
            images.push(window.CLUE_IMAGES[card]);
          }
        });
      }
    }
  });
  
  // Preload dengan batch loading
  if (images.length > 0 && window.preloadImages) {
    window.preloadImages([...new Set(images)], 5, 100);
  }
};

console.log('%c[ImageRenderHelpers]', 'color:#ffa500;font-weight:700', 'Image render helpers loaded');
