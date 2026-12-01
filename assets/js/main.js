/**
 * Bluesquare Core Application Script
 * Manages Swup transitions, theme sync, navigation active state,
 * staggered item reveals (synced with intro iris), framerate-independent damped cursor
 * with click ripples, back-to-top & TOC.
 */
(function () {
  const THEME_PREF_KEY = 'theme-preference';
  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function safeStorageGet(key) {
    try {
      return localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function safeStorageSet(key, val) {
    try {
      localStorage.setItem(key, val);
    } catch (_) {}
  }

  // Page-level cleanup registry for dynamic per-page modules (e.g. FLCL memorial)
  window.__pageCleanups = window.__pageCleanups || [];
  window.registerPageCleanup = function (fn) {
    if (typeof fn === 'function') {
      window.__pageCleanups.push(fn);
    }
  };

  function runPageCleanups() {
    while (window.__pageCleanups.length > 0) {
      const fn = window.__pageCleanups.pop();
      try {
        fn();
      } catch (err) {
        console.warn('Page cleanup warning:', err);
      }
    }
  }

  // ===== Theme Management =====
  function getPreferredTheme() {
    const saved = safeStorageGet(THEME_PREF_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
    return 'dark';
  }

  function applyTheme(theme, persist) {
    const isLight = theme === 'light';
    if (isLight) {
      document.documentElement.setAttribute('data-theme', 'light');
      document.body.classList.add('light');
    } else {
      document.documentElement.removeAttribute('data-theme');
      document.body.classList.remove('light');
    }

    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', isLight ? '#ffffff' : '#0a0b10');
    }

    const toggleBtn = document.getElementById('global-theme-toggle');
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-pressed', isLight ? 'true' : 'false');
      toggleBtn.setAttribute('title', isLight ? '切换至暗色模式' : '切换至亮色模式');
    }

    if (persist) {
      safeStorageSet(THEME_PREF_KEY, isLight ? 'light' : 'dark');
    }
  }

  function initThemeToggle() {
    applyTheme(getPreferredTheme(), false);

    const btn = document.getElementById('global-theme-toggle');
    if (btn) {
      btn.addEventListener('click', () => {
        const isLight = document.body.classList.contains('light');
        const targetTheme = isLight ? 'dark' : 'light';
        const hasParticles = Boolean(document.getElementById('particle-canvas')) && !prefersReducedMotion();

        if (hasParticles && window.__particlesReady) {
          window.dispatchEvent(new CustomEvent('request-theme-transition', { detail: { theme: targetTheme } }));
        } else {
          applyTheme(targetTheme, true);
          window.dispatchEvent(new CustomEvent('theme-change-ready', { detail: { theme: targetTheme } }));
        }
      });
    }

    window.addEventListener('theme-change-ready', (e) => {
      if (e && e.detail && e.detail.theme) {
        applyTheme(e.detail.theme, true);
      }
    });
  }

  // ===== Active Navigation Highlight =====
  function updateActiveNav() {
    const rawPath = window.location.pathname || '/';
    const normalized = rawPath.endsWith('/') ? rawPath : rawPath + '/';
    const links = document.querySelectorAll('.sidebar-nav .nav-item');

    links.forEach((link) => {
      const href = link.getAttribute('href') || '/';
      const target = href.endsWith('/') ? href : href + '/';
      let isActive = false;

      if (target === '/') {
        isActive = normalized === '/';
      } else if (target === '/archives/') {
        isActive = normalized.startsWith('/archives/') || normalized.startsWith('/posts/');
      } else {
        isActive = normalized.startsWith(target);
      }

      link.classList.toggle('active', isActive);
      if (isActive) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  // ===== Staggered List Reveal (Synchronized with Intro & Swup) =====
  function applyStaggerReveal() {
    const items = document.querySelectorAll('#swup-container .post-item');
    if (!items.length) return;

    items.forEach((item, idx) => {
      const capped = Math.min(idx, 12);
      item.style.setProperty('--stagger-index', String(capped));
      item.classList.add('stagger-item');
    });
  }

  // ===== Back to Top & TOC =====
  function initPageWidgets() {
    applyStaggerReveal();

    // Back to top
    const bttBtn = document.getElementById('btt-button');
    if (bttBtn) {
      const onScroll = () => {
        bttBtn.classList.toggle('visible', window.scrollY > 240);
      };
      const onClick = () => {
        window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      };
      onScroll();
      window.addEventListener('scroll', onScroll, { passive: true });
      bttBtn.addEventListener('click', onClick);
      window.registerPageCleanup(() => {
        window.removeEventListener('scroll', onScroll);
        bttBtn.removeEventListener('click', onClick);
      });
    }

    // TOC ScrollSpy
    const tocRoot = document.getElementById('TableOfContents');
    if (tocRoot) {
      const tocLinks = Array.from(tocRoot.querySelectorAll('a[href^="#"]'));
      const headingMap = tocLinks
        .map((a) => {
          const id = decodeURIComponent(a.getAttribute('href').slice(1));
          const heading = document.getElementById(id);
          return heading ? { link: a, heading } : null;
        })
        .filter(Boolean);

      if (headingMap.length > 0) {
        let ticking = false;
        const syncToc = () => {
          ticking = false;
          let activeItem = headingMap[0];
          for (let i = 0; i < headingMap.length; i++) {
            const top = headingMap[i].heading.getBoundingClientRect().top;
            if (top <= 90) {
              activeItem = headingMap[i];
            } else {
              break;
            }
          }
          headingMap.forEach((item) => item.link.classList.toggle('active', item === activeItem));
        };
        const onTocScroll = () => {
          if (!ticking) {
            ticking = true;
            requestAnimationFrame(syncToc);
          }
        };
        syncToc();
        window.addEventListener('scroll', onTocScroll, { passive: true });
        window.registerPageCleanup(() => window.removeEventListener('scroll', onTocScroll));
      }
    }
  }

  // ===== Custom Cursor (Framerate-Independent Exponential Damping + Click Ripples) =====
  let resetCursorHover = () => {};

  function initCustomCursor() {
    if (prefersReducedMotion()) return;
    if (!window.matchMedia || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    const cursorDot = document.querySelector('.custom-cursor-dot');
    const cursorRing = document.querySelector('.custom-cursor-ring');
    if (!cursorDot || !cursorRing) return;

    document.documentElement.classList.add('has-custom-cursor');

    const INTERACTIVE_SELECTOR =
      'a, button, input, select, textarea, [role="button"], [role="slider"], .post-item, .lyric-line, .playlist-item, .player-progress-wrap, .player-progress-small-wrap, .player-cover-container, .twitter-btn-custom';

    let mouseX = -100;
    let mouseY = -100;
    let ringX = -100;
    let ringY = -100;
    let hasMoved = false;
    let rafId = null;
    let lastTs = 0;
    let activeRipples = 0;

    function spawnRipple(x, y) {
      if (activeRipples >= 3 || document.documentElement.classList.contains('intro-pending')) return;
      activeRipples++;
      const ripple = document.createElement('span');
      ripple.className = 'cursor-ripple';
      ripple.style.left = x + 'px';
      ripple.style.top = y + 'px';
      ripple.setAttribute('aria-hidden', 'true');
      document.body.appendChild(ripple);

      const removeRipple = () => {
        if (ripple.parentNode) ripple.remove();
        activeRipples = Math.max(0, activeRipples - 1);
      };
      ripple.addEventListener('animationend', removeRipple, { once: true });
      setTimeout(removeRipple, 460);
    }

    function renderFrame(ts) {
      const now = ts || performance.now();
      const dt = lastTs ? Math.min((now - lastTs) / 1000, 0.05) : 0.0167;
      lastTs = now;

      // Time-independent exponential damping (identical feel across 60Hz / 120Hz / 144Hz)
      const alpha = 1 - Math.exp(-16 * dt);
      const dx = mouseX - ringX;
      const dy = mouseY - ringY;
      ringX += dx * alpha;
      ringY += dy * alpha;

      cursorDot.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%)`;
      cursorRing.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;

      if (!document.hidden && (Math.abs(dx) > 0.2 || Math.abs(dy) > 0.2)) {
        rafId = requestAnimationFrame(renderFrame);
      } else {
        ringX = mouseX;
        ringY = mouseY;
        cursorRing.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;
        rafId = null;
        lastTs = 0;
      }
    }

    function scheduleRender() {
      if (!rafId && !document.hidden) {
        lastTs = 0;
        rafId = requestAnimationFrame(renderFrame);
      }
    }

    function setHovered(state) {
      cursorDot.classList.toggle('hovered', state);
      cursorRing.classList.toggle('hovered', state);
    }

    resetCursorHover = () => {
      setHovered(false);
      cursorRing.classList.remove('active');
    };

    window.addEventListener(
      'mousemove',
      (e) => {
        mouseX = e.clientX;
        mouseY = e.clientY;
        if (!hasMoved) {
          hasMoved = true;
          ringX = mouseX;
          ringY = mouseY;
          cursorDot.classList.add('visible');
          cursorRing.classList.add('visible');
        }
        scheduleRender();
      },
      { passive: true }
    );

    document.addEventListener('mouseleave', () => {
      cursorDot.classList.remove('visible');
      cursorRing.classList.remove('visible');
      hasMoved = false;
      resetCursorHover();
    });

    document.addEventListener(
      'mouseover',
      (e) => {
        const interactive = e.target && e.target.closest ? e.target.closest(INTERACTIVE_SELECTOR) : null;
        setHovered(Boolean(interactive));
      },
      { passive: true }
    );

    document.addEventListener(
      'mousedown',
      (e) => {
        if (e.button !== 0) return;
        cursorRing.classList.add('active');
        spawnRipple(e.clientX, e.clientY);
      },
      { passive: true }
    );

    document.addEventListener(
      'mouseup',
      () => {
        cursorRing.classList.remove('active');
      },
      { passive: true }
    );

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
        lastTs = 0;
      }
    });
  }

  // ===== Swup SPA Navigation (Graceful Degradation) =====
  function initSwup() {
    if (window.swup || typeof window.Swup === 'undefined') return;
    if (!document.querySelector('#swup-container')) return;

    const plugins = [];
    if (typeof window.SwupHeadPlugin !== 'undefined') {
      plugins.push(new window.SwupHeadPlugin({ awaitAssets: false }));
    }

    const isLocalPreview = ['localhost', '127.0.0.1'].includes(window.location.hostname);
    window.swup = new window.Swup({
      containers: ['#swup-container'],
      cache: !isLocalPreview,
      plugins: plugins
    });

    window.swup.hooks.before('content:replace', () => {
      runPageCleanups();
      resetCursorHover();

      const staleIds = ['flcl-ambient-canvas', 'flcl-memorial-canvas', 'crown-skull-canvas'];
      staleIds.forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.remove();
      });
    });

    window.swup.hooks.on('content:replace', () => {
      applyTheme(getPreferredTheme(), false);
    });

    window.swup.hooks.on('page:view', () => {
      applyTheme(getPreferredTheme(), false);
      updateActiveNav();
      initPageWidgets();

      document.querySelectorAll('#swup-container script').forEach((oldScript) => {
        const newScript = document.createElement('script');
        Array.from(oldScript.attributes).forEach((attr) => newScript.setAttribute(attr.name, attr.value));
        newScript.textContent = oldScript.textContent;
        oldScript.parentNode.replaceChild(newScript, oldScript);
      });

      window.dispatchEvent(new CustomEvent('swup:page-view'));
    });

    window.dispatchEvent(new CustomEvent('swup:ready'));
  }

  // ===== Bootstrap =====
  function bootstrap() {
    initThemeToggle();
    updateActiveNav();
    initPageWidgets();
    initCustomCursor();
    initSwup();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})();
