/* ============================================================
   PROGRESSIVE-IMAGE.JS — Progressive Image Component
   Menampilkan placeholder blur saat gambar dimuat
   ============================================================ */

(function() {
  // Buat placeholder base64 (1x1 gray pixel - sangat kecil!)
  const PLACEHOLDER = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600"%3E%3Crect width="400" height="600" fill="%23333"/%3E%3Ctext x="50%25" y="50%25" font-family="Arial" font-size="20" fill="%23666" text-anchor="middle" dominant-baseline="middle"%3ELoading...%3C/text%3E%3C/svg%3E';
  
  // Loading state tracker
  const loadingStates = new Map();

  // Progressive Image Component
  window.createProgressiveImage = function(src, alt = '', className = '') {
    const id = `prog-img-${Math.random().toString(36).substr(2, 9)}`;
    
    // Return HTML dengan placeholder
    const html = `
      <div class="progressive-image-wrapper ${className}" data-img-id="${id}">
        <img 
          src="${PLACEHOLDER}" 
          data-src="${src}" 
          alt="${alt}"
          class="progressive-image loading"
          loading="lazy"
        />
      </div>
    `;
    
    // Queue untuk load actual image
    setTimeout(() => {
      const wrapper = document.querySelector(`[data-img-id="${id}"]`);
      if (wrapper) {
        const img = wrapper.querySelector('img');
        loadProgressiveImage(img);
      }
    }, 50);
    
    return html;
  };

  // Load progressive image dengan fade-in effect
  function loadProgressiveImage(img) {
    const src = img.dataset.src;
    if (!src || loadingStates.get(src) === 'loaded') return;
    
    loadingStates.set(src, 'loading');
    
    // Gunakan lazy load dengan prioritas
    if (window.lazyLoadImage) {
      window.lazyLoadImage(src).then(loadedSrc => {
        img.src = loadedSrc;
        img.classList.remove('loading');
        img.classList.add('loaded');
        loadingStates.set(src, 'loaded');
      }).catch(err => {
        console.warn('Failed to load image:', src, err);
        img.classList.remove('loading');
        img.classList.add('error');
        loadingStates.set(src, 'error');
      });
    } else {
      // Fallback tanpa lazy loading
      const tempImg = new Image();
      tempImg.onload = () => {
        img.src = tempImg.src;
        img.classList.remove('loading');
        img.classList.add('loaded');
        loadingStates.set(src, 'loaded');
      };
      tempImg.onerror = () => {
        img.classList.add('error');
        loadingStates.set(src, 'error');
      };
      tempImg.src = src;
    }
  }

  // Intersection Observer untuk lazy loading on scroll
  if ('IntersectionObserver' in window) {
    const imageObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const img = entry.target;
          if (img.dataset.src && !img.classList.contains('loaded')) {
            loadProgressiveImage(img);
          }
          observer.unobserve(img);
        }
      });
    }, {
      rootMargin: '50px 0px', // Mulai load 50px sebelum terlihat
      threshold: 0.01
    });

    // Auto-observe semua progressive images
    const observeProgressiveImages = () => {
      document.querySelectorAll('img.progressive-image:not(.loaded):not(.observed)').forEach(img => {
        img.classList.add('observed');
        imageObserver.observe(img);
      });
    };

    // Run on mutation
    if ('MutationObserver' in window) {
      const domObserver = new MutationObserver(() => {
        observeProgressiveImages();
      });
      
      domObserver.observe(document.body, {
        childList: true,
        subtree: true
      });
    }

    // Initial observe
    setTimeout(observeProgressiveImages, 100);
  }

  console.log('%c[ProgressiveImage]', 'color:#ff6b6b;font-weight:700', 'Progressive loading initialized');
})();
