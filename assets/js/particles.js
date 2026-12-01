/**
 * Interactive Particle Background with Path2D 32-Hand Theme Transition (2.6s) & Post Danmaku
 * Optimizations & Visual Upgrades:
 * - Cached Path2D geometry for 32 hands (~70% lower stroke cost)
 * - Dual-layer dispersion wave reveal + radial starfield impulse on theme swap
 * - 4-bucket batched rendering for BOTH constellation lines and particle dots
 * - Smooth damped mouse constellation connections & subtle halo
 * - Edge-faded single-post danmaku & strict dt-normalized 60/120/144Hz motion
 */
(function () {
  const canvas = document.getElementById('particle-canvas');
  if (!canvas) return;

  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let particles = [];
  let mouse = { x: -9999, y: -9999, active: false };
  let smoothMouse = { x: -9999, y: -9999 };
  let animationId = null;
  let lastFrameTime = 0;

  let isDarkMode =
    !document.body.classList.contains('light') &&
    document.documentElement.getAttribute('data-theme') !== 'light';

  function syncDarkModeFromDOM() {
    isDarkMode =
      !document.body.classList.contains('light') &&
      document.documentElement.getAttribute('data-theme') !== 'light';
  }

  function getConfig() {
    const mobile = window.innerWidth < 768;
    return {
      particleCount: mobile ? 36 : 64,
      particleCountDark: mobile ? 60 : 98,
      particleMinRadius: 0.85,
      particleMaxRadius: 2.1,
      particleSpeed: 0.28,
      lineDistance: mobile ? 92 : 114,
      lineOpacity: 0.13,
      mouseLinkDistance: mobile ? 0 : 128,
      repelRadius: 68,
      repelStrength: 4.6,
      recoveryRate: 0.036,
      particleOpacityMin: 0.22,
      particleOpacityMax: 0.68
    };
  }

  let CONFIG = getConfig();

  // --- Cached Path2D for Hand Silhouette ---
  function buildHandPath() {
    if (typeof Path2D === 'undefined') return null;
    const p = new Path2D();
    p.moveTo(-2000, -25);
    p.lineTo(0, -25);
    // Thumb
    p.bezierCurveTo(15, -25, 25, -60, 45, -70);
    p.bezierCurveTo(55, -75, 60, -65, 50, -55);
    p.bezierCurveTo(40, -45, 20, -20, 20, -15);
    // Index
    p.bezierCurveTo(35, -25, 90, -40, 110, -35);
    p.bezierCurveTo(120, -30, 115, -15, 100, -10);
    p.bezierCurveTo(70, -5, 30, 0, 30, 0);
    // Middle
    p.bezierCurveTo(45, 0, 105, -15, 125, -10);
    p.bezierCurveTo(135, -5, 130, 10, 115, 15);
    p.bezierCurveTo(80, 20, 30, 15, 30, 15);
    // Ring
    p.bezierCurveTo(45, 15, 100, 5, 115, 15);
    p.bezierCurveTo(125, 20, 120, 35, 105, 35);
    p.bezierCurveTo(70, 35, 25, 25, 25, 25);
    // Pinky
    p.bezierCurveTo(35, 25, 80, 30, 90, 40);
    p.bezierCurveTo(100, 50, 90, 60, 80, 60);
    p.bezierCurveTo(50, 55, 15, 35, 5, 30);
    p.lineTo(-2000, 30);
    return p;
  }
  const HAND_PATH = buildHandPath();

  // --- Danmaku System (single post pages only, with viewport edge fade) ---
  let danmakuItems = [];
  let danmakuEnabled = false;

  function initDanmaku() {
    danmakuItems = [];
    danmakuEnabled = false;

    const postContainer = document.querySelector('.post.container');
    if (!postContainer) return;

    const postContent = postContainer.querySelector('.post-content');
    if (
      !postContent ||
      document.getElementById('flcl-memorial-canvas') ||
      document.getElementById('crown-skull-canvas') ||
      window.location.pathname.includes('/posts/5') ||
      window.location.pathname.includes('/posts/6')
    ) {
      return;
    }

    const text = postContent.innerText || '';
    const chunks = text
      .split(/[。！？\n.!?]+/)
      .map((s) => s.trim())
      .filter(
        (s) =>
          s.length > 2 &&
          s.length < 40 &&
          !s.includes('<') &&
          !s.includes('>') &&
          !s.includes('{') &&
          !s.includes('}')
      );

    if (chunks.length === 0) return;

    danmakuEnabled = true;
    const count = Math.min(chunks.length, 24);
    const lanes = Math.max(1, Math.floor(height / 48) - 2);

    for (let i = 0; i < count; i++) {
      const speed = 0.65 + Math.random() * 1.05;
      const lane = i % lanes;
      danmakuItems.push({
        text: chunks[i],
        x: width + Math.random() * width,
        y: 80 + lane * 48 + (Math.random() * 10 - 5),
        vx: -speed,
        baseOpacity: 0.14 + Math.random() * 0.13,
        opacity: 0.14,
        fontSize: Math.round(13 + Math.random() * 7)
      });
    }
  }

  function updateDanmaku(dtScale) {
    if (!danmakuEnabled || danmakuItems.length === 0) return;
    const lanes = Math.max(1, Math.floor(height / 48) - 2);

    for (let i = 0; i < danmakuItems.length; i++) {
      const d = danmakuItems[i];
      d.x += d.vx * dtScale;

      if (d.x < -560) {
        d.x = width + Math.random() * 240;
        d.y = 80 + Math.floor(Math.random() * lanes) * 48;
      }

      if (mouse.active) {
        const dx = d.x - smoothMouse.x;
        const dy = d.y - smoothMouse.y;
        if (dx * dx + dy * dy < 22500) {
          d.opacity = Math.min(d.opacity + 0.04 * dtScale, d.baseOpacity + 0.34);
          continue;
        }
      }
      if (d.opacity > d.baseOpacity) {
        d.opacity = Math.max(d.opacity - 0.015 * dtScale, d.baseOpacity);
      }
    }
  }

  function drawDanmaku() {
    if (!danmakuEnabled || danmakuItems.length === 0) return;
    const rgb = isDarkMode ? '190, 215, 255' : '37, 99, 235';
    const margin = Math.max(80, width * 0.12);

    for (let i = 0; i < danmakuItems.length; i++) {
      const d = danmakuItems[i];
      if (d.x > width + 40) continue;

      let edgeFade = 1;
      if (d.x > width - margin) {
        edgeFade = Math.max(0, (width - d.x) / margin);
      } else if (d.x < margin) {
        edgeFade = Math.max(0, (d.x + 120) / (margin + 120));
      }

      const alpha = d.opacity * edgeFade;
      if (alpha < 0.01) continue;

      ctx.font = d.fontSize + 'px "Inter", sans-serif';
      ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
      ctx.fillText(d.text, d.x, d.y);
    }
  }

  // --- 32-Hand Theme Transition (2.6s Cinematic Cadence) ---
  const TRANS_GATHER_MS = 1450;
  const TRANS_SWAP_MS = 1380;
  const TRANS_TOTAL_MS = 2600;

  let transitionActive = false;
  let transitionStartTime = 0;
  let transitionTargetMode = 'dark';
  let transitionResolved = false;

  function easeInOutQuart(t) {
    return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function triggerRadialImpulse() {
    const cx = width / 2;
    const cy = height / 2;
    const maxR = Math.hypot(cx, cy) || 1;
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const dx = p.x - cx;
      const dy = p.y - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const falloff = Math.max(0.28, 1 - dist / maxR);
      const strength = 3.1 * falloff;
      p.vx += (dx / dist) * strength;
      p.vy += (dy / dist) * strength;
    }
  }

  function startTransition(targetTheme) {
    if (transitionActive) return;

    if (prefersReducedMotion()) {
      isDarkMode = targetTheme === 'dark';
      window.dispatchEvent(new CustomEvent('theme-change-ready', { detail: { theme: targetTheme } }));
      return;
    }

    transitionTargetMode = targetTheme;
    transitionActive = true;
    transitionStartTime = performance.now();
    transitionResolved = false;
    canvas.style.zIndex = '9999';

    const targetCount = targetTheme === 'dark' ? CONFIG.particleCountDark : CONFIG.particleCount;
    if (particles.length < targetCount) {
      const needed = targetCount - particles.length;
      for (let i = 0; i < needed; i++) particles.push(createParticle());
    } else if (particles.length > targetCount) {
      particles.splice(targetCount);
    }
  }

  function drawHand(x, y, size, rotation, color, lineWidthScale, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.scale(size, size);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = (1.6 * lineWidthScale) / size;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (HAND_PATH) {
      ctx.stroke(HAND_PATH);
    }
    ctx.restore();
  }

  function drawTransition(timestamp) {
    if (!transitionActive) return;
    const elapsed = timestamp - transitionStartTime;

    const handColor = transitionTargetMode === 'dark' ? '#0a0b10' : '#ffffff';

    if (elapsed >= TRANS_SWAP_MS && !transitionResolved) {
      isDarkMode = transitionTargetMode === 'dark';
      window.dispatchEvent(new CustomEvent('theme-change-ready', { detail: { theme: transitionTargetMode } }));
      triggerRadialImpulse();
      transitionResolved = true;
    }

    // Stage 1: 32 Hands Gather & Pulse Mask (0 ~ 1450ms)
    if (elapsed < TRANS_GATHER_MS) {
      const rawP1 = Math.min(elapsed / TRANS_GATHER_MS, 1);
      const p1 = easeInOutQuart(rawP1);
      const cx = width / 2;
      const cy = height / 2;
      const size = Math.min(width, height) / 250;
      const distToCorner = Math.hypot(cx, cy);
      const maxDist = distToCorner + 135 * size + 50;
      const offset = maxDist * (1 - p1);

      if (p1 > 0.68) {
        const maskAlpha = Math.min(1, (p1 - 0.68) / 0.28);
        ctx.save();
        ctx.fillStyle = handColor;
        ctx.globalAlpha = maskAlpha;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      const handCount = 32;
      for (let i = 0; i < handCount; i++) {
        const angle = (i / handCount) * Math.PI * 2;
        const isInner = i % 2 === 0;
        const layerBias = isInner ? 0.94 : 1.08;
        const staggerOffset = offset * layerBias + Math.sin(i * 1.5) * (maxDist * 0.08) * (1 - p1);
        const handX = cx - Math.cos(angle) * staggerOffset;
        const handY = cy - Math.sin(angle) * staggerOffset;
        drawHand(handX, handY, size, angle, handColor, isInner ? 1.1 : 0.85, isInner ? 0.95 : 0.65);
      }

      // Subtle cyan convergence pulse near climax
      if (rawP1 > 0.72) {
        const pulseT = (rawP1 - 0.72) / 0.28;
        const pulseR = 16 + pulseT * Math.min(width, height) * 0.26;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, pulseR, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(0, 229, 255, ${((1 - pulseT) * 0.55).toFixed(3)})`;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      }
    }

    // Stage 2: Dual-Layer Fluid Dispersion Wave Reveal (1450 ~ 2600ms)
    if (elapsed >= TRANS_GATHER_MS && elapsed < TRANS_TOTAL_MS) {
      const rawP3 = Math.min((elapsed - TRANS_GATHER_MS) / (TRANS_TOTAL_MS - TRANS_GATHER_MS), 1);
      const p3 = easeInOutCubic(rawP3);
      const waveX = p3 * (width + 540) - 270;
      const stepY = 10;

      ctx.save();
      // Main opaque cover receding to the right
      ctx.beginPath();
      ctx.moveTo(waveX, 0);
      for (let y = 0; y <= height; y += stepY) {
        const wave = Math.sin(y * 0.014 + elapsed * 0.0045) * 56 + Math.sin(y * 0.0075 + elapsed * 0.0032) * 32;
        ctx.lineTo(waveX + wave, y);
      }
      ctx.lineTo(width + 20, height);
      ctx.lineTo(width + 20, 0);
      ctx.closePath();
      ctx.fillStyle = handColor;
      ctx.fill();

      // Secondary trailing dispersion crest
      ctx.beginPath();
      for (let y = 0; y <= height; y += stepY) {
        const w2 =
          Math.sin(y * 0.014 + elapsed * 0.0045 - 0.45) * 52 +
          Math.sin(y * 0.0075 + elapsed * 0.0032 + 0.35) * 30;
        const px = waveX - 18 + w2;
        if (y === 0) ctx.moveTo(px, y);
        else ctx.lineTo(px, y);
      }
      ctx.lineWidth = 10;
      ctx.strokeStyle = `rgba(74, 158, 218, ${(0.28 * (1 - rawP3 * 0.5)).toFixed(3)})`;
      ctx.stroke();

      // Primary glowing cyan edge (layered stroke avoids costly shadowBlur)
      ctx.beginPath();
      for (let y2 = 0; y2 <= height; y2 += stepY) {
        const w1 =
          Math.sin(y2 * 0.014 + elapsed * 0.0045) * 56 +
          Math.sin(y2 * 0.0075 + elapsed * 0.0032) * 32;
        if (y2 === 0) ctx.moveTo(waveX + w1, y2);
        else ctx.lineTo(waveX + w1, y2);
      }
      const edgeFade = 1 - rawP3 * 0.25;
      ctx.lineWidth = 16;
      ctx.strokeStyle = `rgba(0, 229, 255, ${(0.14 * edgeFade).toFixed(3)})`;
      ctx.stroke();

      ctx.lineWidth = 6;
      ctx.strokeStyle = `rgba(0, 229, 255, ${(0.42 * edgeFade).toFixed(3)})`;
      ctx.stroke();

      ctx.lineWidth = 2.4;
      ctx.strokeStyle = `rgba(210, 250, 255, ${(0.92 * edgeFade).toFixed(3)})`;
      ctx.stroke();
      ctx.restore();
    }

    if (elapsed >= TRANS_TOTAL_MS) {
      transitionActive = false;
      canvas.style.zIndex = '0';
    }
  }

  // --- Resize ---
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    CONFIG = getConfig();
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // --- Particles ---
  function createParticle() {
    const angle = Math.random() * Math.PI * 2;
    const speed = CONFIG.particleSpeed * (0.4 + Math.random() * 0.6);
    const opacity =
      CONFIG.particleOpacityMin + Math.random() * (CONFIG.particleOpacityMax - CONFIG.particleOpacityMin);
    return {
      x: Math.random() * width,
      y: Math.random() * height,
      r: CONFIG.particleMinRadius + Math.random() * (CONFIG.particleMaxRadius - CONFIG.particleMinRadius),
      baseVx: Math.cos(angle) * speed,
      baseVy: Math.sin(angle) * speed,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      opacity: opacity,
      twinkleSpeed: 0.005 + Math.random() * 0.015,
      twinklePhase: Math.random() * Math.PI * 2,
      currentOpacity: opacity
    };
  }

  function initParticles() {
    particles = [];
    const count = isDarkMode ? CONFIG.particleCountDark : CONFIG.particleCount;
    for (let i = 0; i < count; i++) {
      particles.push(createParticle());
    }
  }

  function update(dtSec, dtScale) {
    if (mouse.active) {
      if (smoothMouse.x === -9999) {
        smoothMouse.x = mouse.x;
        smoothMouse.y = mouse.y;
      } else {
        const follow = 1 - Math.exp(-14 * dtSec);
        smoothMouse.x += (mouse.x - smoothMouse.x) * follow;
        smoothMouse.y += (mouse.y - smoothMouse.y) * follow;
      }
    }

    const repelR = CONFIG.repelRadius;
    const repelR2 = repelR * repelR;
    const maxSpeed = CONFIG.particleSpeed * 12;
    const recovery = 1 - Math.exp(-2.2 * dtSec);

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];

      if (mouse.active) {
        const dx = p.x - smoothMouse.x;
        const dy = p.y - smoothMouse.y;
        const dist2 = dx * dx + dy * dy;

        if (dist2 < repelR2 && dist2 > 0.01) {
          const dist = Math.sqrt(dist2);
          const force = (1 - dist / repelR) * CONFIG.repelStrength * 0.14 * dtScale;
          p.vx += (dx / dist) * force;
          p.vy += (dy / dist) * force;
        }
      }

      p.vx += (p.baseVx - p.vx) * recovery;
      p.vy += (p.baseVy - p.vy) * recovery;

      const speed2 = p.vx * p.vx + p.vy * p.vy;
      if (speed2 > maxSpeed * maxSpeed) {
        const inv = maxSpeed / Math.sqrt(speed2);
        p.vx *= inv;
        p.vy *= inv;
      }

      p.x += p.vx * dtScale;
      p.y += p.vy * dtScale;

      if (p.x < -10) p.x = width + 10;
      else if (p.x > width + 10) p.x = -10;
      if (p.y < -10) p.y = height + 10;
      else if (p.y > height + 10) p.y = -10;

      p.twinklePhase += p.twinkleSpeed * dtScale;
      p.currentOpacity = p.opacity * (0.62 + 0.38 * Math.sin(p.twinklePhase));
    }

    updateDanmaku(dtScale);
  }

  // Batched render buffers (reused across frames, zero GC)
  const LINE_BUCKETS = [[], [], [], []];
  const PARTICLE_BUCKETS = [[], [], [], []];
  const MOUSE_LINKS_NEAR = [];
  const MOUSE_LINKS_FAR = [];

  function draw(timestamp) {
    ctx.clearRect(0, 0, width, height);

    const rgb = isDarkMode ? '255, 255, 255' : '15, 23, 42';
    const accentRgb = isDarkMode ? '74, 158, 218' : '37, 99, 235';
    const maxD = CONFIG.lineDistance;
    const maxD2 = maxD * maxD;
    const mDist = CONFIG.mouseLinkDistance;
    const mDist2 = mDist * mDist;

    for (let b = 0; b < 4; b++) {
      LINE_BUCKETS[b].length = 0;
      PARTICLE_BUCKETS[b].length = 0;
    }
    MOUSE_LINKS_NEAR.length = 0;
    MOUSE_LINKS_FAR.length = 0;

    for (let i = 0; i < particles.length; i++) {
      const pi = particles[i];

      // Bucket particle by opacity
      const pb = Math.min(3, Math.max(0, ((pi.currentOpacity / CONFIG.particleOpacityMax) * 4) | 0));
      PARTICLE_BUCKETS[pb].push(pi.x, pi.y, pi.r);

      // Pairwise constellation links
      for (let j = i + 1; j < particles.length; j++) {
        const pj = particles[j];
        const dx = pi.x - pj.x;
        const dy = pi.y - pj.y;
        const dist2 = dx * dx + dy * dy;
        if (dist2 < maxD2) {
          const ratio = 1 - Math.sqrt(dist2) / maxD;
          const b = Math.min(3, (ratio * 4) | 0);
          LINE_BUCKETS[b].push(pi.x, pi.y, pj.x, pj.y);
        }
      }

      // Mouse constellation micro-links
      if (mouse.active && mDist > 0) {
        const mdx = pi.x - smoothMouse.x;
        const mdy = pi.y - smoothMouse.y;
        const md2 = mdx * mdx + mdy * mdy;
        if (md2 < mDist2) {
          if (md2 < mDist2 * 0.42) {
            MOUSE_LINKS_NEAR.push(pi.x, pi.y);
          } else {
            MOUSE_LINKS_FAR.push(pi.x, pi.y);
          }
        }
      }
    }

    // 1) Batched background lines (4 draw calls max)
    ctx.lineWidth = 0.6;
    for (let b = 0; b < 4; b++) {
      const segs = LINE_BUCKETS[b];
      if (segs.length === 0) continue;
      const alpha = ((b + 0.5) / 4) * CONFIG.lineOpacity;
      ctx.strokeStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      for (let k = 0; k < segs.length; k += 4) {
        ctx.moveTo(segs[k], segs[k + 1]);
        ctx.lineTo(segs[k + 2], segs[k + 3]);
      }
      ctx.stroke();
    }

    // 2) Batched mouse constellation links (2 draw calls max)
    if (mouse.active && mDist > 0) {
      if (MOUSE_LINKS_FAR.length > 0) {
        ctx.lineWidth = 0.7;
        ctx.strokeStyle = `rgba(${accentRgb}, ${isDarkMode ? '0.14' : '0.18'})`;
        ctx.beginPath();
        for (let k = 0; k < MOUSE_LINKS_FAR.length; k += 2) {
          ctx.moveTo(smoothMouse.x, smoothMouse.y);
          ctx.lineTo(MOUSE_LINKS_FAR[k], MOUSE_LINKS_FAR[k + 1]);
        }
        ctx.stroke();
      }
      if (MOUSE_LINKS_NEAR.length > 0) {
        ctx.lineWidth = 0.85;
        ctx.strokeStyle = `rgba(${accentRgb}, ${isDarkMode ? '0.28' : '0.32'})`;
        ctx.beginPath();
        for (let k = 0; k < MOUSE_LINKS_NEAR.length; k += 2) {
          ctx.moveTo(smoothMouse.x, smoothMouse.y);
          ctx.lineTo(MOUSE_LINKS_NEAR[k], MOUSE_LINKS_NEAR[k + 1]);
        }
        ctx.stroke();
      }

      // Subtle breathing halo around smooth pointer
      const breath = 1 + Math.sin(timestamp * 0.003) * 0.06;
      ctx.beginPath();
      ctx.arc(smoothMouse.x, smoothMouse.y, (CONFIG.repelRadius / 2) * breath, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${accentRgb}, ${isDarkMode ? '0.2' : '0.26'})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // 3) Batched particle dots (4 draw calls max)
    for (let b = 0; b < 4; b++) {
      const pts = PARTICLE_BUCKETS[b];
      if (pts.length === 0) continue;
      const alpha = ((b + 0.55) / 4) * CONFIG.particleOpacityMax;
      ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      for (let k = 0; k < pts.length; k += 3) {
        const x = pts[k];
        const y = pts[k + 1];
        const r = pts[k + 2];
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, Math.PI * 2);
      }
      ctx.fill();
    }

    drawDanmaku();

    if (transitionActive) {
      drawTransition(timestamp);
    }
  }

  function loop(timestamp) {
    const now = timestamp || performance.now();
    if (!lastFrameTime) lastFrameTime = now;
    const rawDtMs = Math.min(now - lastFrameTime, 50);
    lastFrameTime = now;
    const dtSec = rawDtMs / 1000;
    const dtScale = rawDtMs / 16.6667;

    update(dtSec, dtScale);
    draw(now);
    animationId = requestAnimationFrame(loop);
  }

  // --- Pointer Events ---
  function onMouseMove(e) {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.active = true;
  }

  function onMouseLeave() {
    mouse.active = false;
    mouse.x = -9999;
    mouse.y = -9999;
    smoothMouse.x = -9999;
    smoothMouse.y = -9999;
  }

  function onTouchMove(e) {
    if (e.touches.length > 0) {
      mouse.x = e.touches[0].clientX;
      mouse.y = e.touches[0].clientY;
      mouse.active = true;
    }
  }

  function onTouchEnd() {
    onMouseLeave();
  }

  function init() {
    window.__particlesReady = true;
    syncDarkModeFromDOM();
    resize();

    window.addEventListener('request-theme-transition', (e) => {
      if (e && e.detail && e.detail.theme) {
        startTransition(e.detail.theme);
      }
    });

    window.addEventListener('theme-change-ready', (e) => {
      if (e && e.detail && e.detail.theme) {
        isDarkMode = e.detail.theme === 'dark';
      } else {
        syncDarkModeFromDOM();
      }
    });

    if (prefersReducedMotion()) return;

    initParticles();
    initDanmaku();

    window.addEventListener('swup:page-view', () => {
      syncDarkModeFromDOM();
      initDanmaku();
    });

    let resizeTimer = null;
    window.addEventListener(
      'resize',
      () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          resize();
          const targetCount = isDarkMode ? CONFIG.particleCountDark : CONFIG.particleCount;
          if (particles.length < targetCount) {
            while (particles.length < targetCount) particles.push(createParticle());
          } else if (particles.length > targetCount) {
            particles.length = targetCount;
          }
          particles.forEach((p) => {
            if (p.x > width) p.x = Math.random() * width;
            if (p.y > height) p.y = Math.random() * height;
          });
        }, 120);
      },
      { passive: true }
    );

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (animationId) {
          cancelAnimationFrame(animationId);
          animationId = null;
        }
      } else if (!animationId) {
        lastFrameTime = 0;
        animationId = requestAnimationFrame(loop);
      }
    });

    document.addEventListener('mousemove', onMouseMove, { passive: true });
    document.addEventListener('mouseleave', onMouseLeave);
    document.addEventListener('touchmove', onTouchMove, { passive: true });
    document.addEventListener('touchend', onTouchEnd, { passive: true });

    animationId = requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
