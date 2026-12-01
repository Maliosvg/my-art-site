/**
 * Intro Splash Animation — High-Momentum Minimalist "Butterfly Whip -> Code Snap -> Bluesquare Wipe" (~4.35s)
 * Narrative Sequence:
 *   Act I   (0.00s - 1.15s): Hero Whip & Streamlined Flock — large flat negative-space hero butterfly
 *                             with tapered ribbon trail whips across an S-curve, trailing a tight flock
 *   Act II  (1.15s - 2.50s): Razor Scan & Fast Kinetic Code — horizontal theme-blue scanline slices
 *                             open the code block; lines snap in rapidly while flock orbits cleanly
 *   Act III (2.50s - 3.25s): Implosion & Butterfly Burst — code collapses into center and erupts
 *                             into crisp mini flat butterflies & geometric blue squares
 *   Act IV  (3.25s - 4.35s): Architectural BLUESQUARE Reveal — 45° diamond snaps to 0° bold flat
 *                             theme-blue frame, punching open the live blog via dual-layer wipe
 */
(function () {
  function safeSessionGet(key) {
    try {
      return sessionStorage.getItem(key);
    } catch (_) {
      return 'true';
    }
  }

  function safeSessionSet(key, val) {
    try {
      sessionStorage.setItem(key, val);
    } catch (_) {}
  }

  function safeLocalGet(key) {
    try {
      return localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  const introCanvas = document.getElementById('intro-canvas');
  const reducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function revealAppImmediate() {
    document.documentElement.classList.remove('intro-pending');
    window.dispatchEvent(new CustomEvent('intro-reveal'));
    window.dispatchEvent(new CustomEvent('intro-finished'));
  }

  if (!introCanvas || reducedMotion || safeSessionGet('introPlayed')) {
    if (introCanvas) introCanvas.remove();
    safeSessionSet('introPlayed', 'true');
    revealAppImmediate();
    return;
  }

  const ctx = introCanvas.getContext('2d');
  if (!ctx) {
    introCanvas.remove();
    safeSessionSet('introPlayed', 'true');
    revealAppImmediate();
    return;
  }

  safeSessionSet('introPlayed', 'true');

  // High-Momentum 4-Act Timeline (ms)
  const T_WHIP_END = 1150;       // Act I: Fast hero whip + flock stream
  const T_CODE_HOLD_END = 2500;  // Act II: Scanline + fast kinetic code
  const T_BURST_END = 3250;      // Act III: Implosion & radial butterfly burst
  const T_REVEAL_END = 4350;     // Act IV: Bold architectural bluesquare reveal

  let finished = false;
  let contentRevealed = false;
  let rafId = null;
  let failsafeTimer = null;

  const skipBtn = document.createElement('button');
  skipBtn.id = 'intro-skip-button';
  skipBtn.type = 'button';
  skipBtn.setAttribute('aria-label', '跳过开屏动画');
  skipBtn.innerHTML = '跳过 · Skip <span style="opacity:0.65;font-size:0.85em;margin-left:4px;">(ESC)</span>';
  document.body.appendChild(skipBtn);

  function triggerContentReveal() {
    if (contentRevealed) return;
    contentRevealed = true;
    document.documentElement.classList.remove('intro-pending');
    window.dispatchEvent(new CustomEvent('intro-reveal'));
  }

  function finishIntro() {
    if (finished) return;
    finished = true;

    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (failsafeTimer !== null) {
      clearTimeout(failsafeTimer);
      failsafeTimer = null;
    }

    window.removeEventListener('keydown', handleKeydown);
    window.removeEventListener('resize', resize);

    if (skipBtn && skipBtn.parentNode) skipBtn.remove();
    if (introCanvas && introCanvas.parentNode) introCanvas.remove();

    triggerContentReveal();
    window.dispatchEvent(new CustomEvent('intro-finished'));
  }

  function handleKeydown(e) {
    if (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      finishIntro();
    }
  }

  window.addEventListener('keydown', handleKeydown);
  skipBtn.addEventListener('click', finishIntro);
  failsafeTimer = setTimeout(finishIntro, 7500);

  let W = 0;
  let H = 0;
  let dpr = 1;
  let cx = 0;
  let cy = 0;
  let isMobile = false;

  const dark =
    safeLocalGet('theme-preference') !== 'light' &&
    document.documentElement.getAttribute('data-theme') !== 'light';

  const c = {
    bg: dark ? '#0a0b10' : '#ffffff',
    fg: dark ? '#ffffff' : '#111827',
    themeBlue: dark ? '#4a9eda' : '#2563eb',
    themeBlueSoft: dark ? 'rgba(74, 158, 218, 0.32)' : 'rgba(37, 99, 235, 0.24)',
    fgCode: dark ? '#4a9eda' : '#2563eb',
    fgCodeDim: dark ? 'rgba(242, 246, 255, 0.90)' : 'rgba(17, 24, 39, 0.86)',
    dot: dark ? 'rgba(210, 235, 255, 0.5)' : 'rgba(37, 99, 235, 0.28)',
    moteBlue: dark ? '#4a9eda' : '#2563eb'
  };

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    isMobile = W < 820;
    introCanvas.width = Math.round(W * dpr);
    introCanvas.height = Math.round(H * dpr);
    introCanvas.style.width = W + 'px';
    introCanvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx = W / 2;
    cy = H / 2;
  }
  resize();
  window.addEventListener('resize', resize, { passive: true });

  // =========================================================================
  // Ultra-Minimal Flat Solid-Color Negative-Space Wing Sprites
  // =========================================================================
  const CELL = 260;
  const OX = 215;
  const OY = 130;

  function getFlatWingColor(variant, softMode) {
    if (dark) {
      if (variant === 1) return softMode ? 'rgba(74, 158, 218, 0.56)' : '#4a9eda';
      return softMode ? 'rgba(255, 255, 255, 0.50)' : '#ffffff';
    }
    if (variant === 1) return softMode ? 'rgba(37, 99, 235, 0.46)' : '#2563eb';
    return softMode ? 'rgba(17, 24, 39, 0.42)' : '#111827';
  }

  function renderForewing(tctx, s, species, variant, softMode) {
    tctx.save();
    tctx.translate(OX, OY);

    tctx.beginPath();
    if (species === 0) {
      tctx.moveTo(-s * 0.06, -s * 0.14);
      tctx.bezierCurveTo(-s * 0.28, -s * 0.56, -s * 0.72, -s * 0.98, -s * 1.05, -s * 0.78);
      tctx.bezierCurveTo(-s * 1.18, -s * 0.66, -s * 1.12, -s * 0.28, -s * 0.92, -s * 0.04);
      tctx.bezierCurveTo(-s * 0.68, s * 0.14, -s * 0.32, s * 0.12, -s * 0.06, s * 0.02);
    } else {
      tctx.moveTo(-s * 0.06, -s * 0.11);
      tctx.bezierCurveTo(-s * 0.24, -s * 0.5, -s * 0.68, -s * 0.88, -s * 0.95, -s * 0.64);
      tctx.bezierCurveTo(-s * 1.1, -s * 0.44, -s * 1.0, -s * 0.06, -s * 0.78, s * 0.08);
      tctx.bezierCurveTo(-s * 0.5, s * 0.18, -s * 0.22, s * 0.12, -s * 0.06, s * 0.02);
    }
    tctx.closePath();

    tctx.fillStyle = getFlatWingColor(variant, softMode);
    tctx.fill();

    if (!softMode) {
      tctx.globalCompositeOperation = 'destination-out';
      tctx.beginPath();
      if (species === 0) {
        tctx.moveTo(-s * 0.42, -s * 0.34);
        tctx.quadraticCurveTo(-s * 0.66, -s * 0.54, -s * 0.84, -s * 0.56);
        tctx.quadraticCurveTo(-s * 0.76, -s * 0.32, -s * 0.42, -s * 0.34);
      } else {
        tctx.ellipse(-s * 0.62, -s * 0.36, s * 0.14, s * 0.055, -0.58, 0, Math.PI * 2);
      }
      tctx.closePath();
      tctx.fill();
    }
    tctx.restore();
  }

  function renderHindwing(tctx, s, species, variant, softMode) {
    tctx.save();
    tctx.translate(OX, OY);

    tctx.beginPath();
    if (species === 0) {
      tctx.moveTo(-s * 0.06, s * 0.09);
      tctx.bezierCurveTo(-s * 0.38, s * 0.07, -s * 0.82, s * 0.16, -s * 0.78, s * 0.46);
      tctx.bezierCurveTo(-s * 0.74, s * 0.66, -s * 0.58, s * 0.76, -s * 0.46, s * 0.82);
      tctx.bezierCurveTo(-s * 0.52, s * 0.98, -s * 0.55, s * 1.08, -s * 0.47, s * 1.1);
      tctx.bezierCurveTo(-s * 0.39, s * 1.02, -s * 0.35, s * 0.88, -s * 0.31, s * 0.76);
      tctx.bezierCurveTo(-s * 0.16, s * 0.7, -s * 0.07, s * 0.46, -s * 0.06, s * 0.2);
    } else {
      tctx.moveTo(-s * 0.06, s * 0.09);
      tctx.bezierCurveTo(-s * 0.36, s * 0.08, -s * 0.76, s * 0.2, -s * 0.72, s * 0.5);
      tctx.bezierCurveTo(-s * 0.64, s * 0.78, -s * 0.32, s * 0.84, -s * 0.16, s * 0.64);
      tctx.bezierCurveTo(-s * 0.08, s * 0.48, -s * 0.06, s * 0.3, -s * 0.06, s * 0.2);
    }
    tctx.closePath();

    tctx.fillStyle = getFlatWingColor(variant, softMode);
    tctx.fill();
    tctx.restore();
  }

  function createSpeciesSprites(species, variant, softMode) {
    const fore = document.createElement('canvas');
    fore.width = CELL;
    fore.height = CELL;
    renderForewing(fore.getContext('2d'), 96, species, variant, softMode);

    const hind = document.createElement('canvas');
    hind.width = CELL;
    hind.height = CELL;
    renderHindwing(hind.getContext('2d'), 96, species, variant, softMode);

    return { fore, hind };
  }

  const WING_BANK = {
    crisp: [
      [createSpeciesSprites(0, 0, false), createSpeciesSprites(0, 1, false)],
      [createSpeciesSprites(1, 0, false), createSpeciesSprites(1, 1, false)]
    ],
    soft: [
      [createSpeciesSprites(0, 0, true), createSpeciesSprites(0, 1, true)],
      [createSpeciesSprites(1, 0, true), createSpeciesSprites(1, 1, true)]
    ]
  };

  // --- Easing Functions ---
  function wrapAngle(a) {
    while (a < -Math.PI) a += Math.PI * 2;
    while (a > Math.PI) a -= Math.PI * 2;
    return a;
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function easeOutExpo(t) {
    return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
  }

  function easeInExpo(t) {
    return t <= 0 ? 0 : Math.pow(2, 10 * t - 10);
  }

  function easeInOutExpo(t) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2;
  }

  // --- Geometric Square Sparks ---
  const sparks = [];
  const MAX_SPARKS = isMobile ? 70 : 130;

  function addSpark(x, y, vx, vy, size, decay) {
    if (sparks.length >= MAX_SPARKS) return;
    sparks.push({
      x,
      y,
      vx,
      vy,
      life: 1.0,
      decay: decay || 1.3 + Math.random() * 0.8,
      size: size || 2.5 + Math.random() * 3.0,
      rot: Math.random() * Math.PI
    });
  }

  function updateAndDrawSparks(dt) {
    if (sparks.length === 0) return;
    ctx.fillStyle = c.moteBlue;
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life -= s.decay * dt;
      if (s.life <= 0) {
        sparks[i] = sparks[sparks.length - 1];
        sparks.pop();
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 1 - 1.6 * dt;
      s.vy *= 1 - 1.6 * dt;
      const sz = Math.max(0.6, s.size * s.life);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.globalAlpha = s.life * 0.9;
      ctx.fillRect(-sz, -sz, sz * 2, sz * 2);
      ctx.restore();
    }
  }

  // =========================================================================
  // High-Momentum Wind Field & Tapered Ribbon Trails
  // =========================================================================
  function sampleFlowField(x, y, tSec, codePresence) {
    const nx = x / Math.max(1, W);
    const ny = y / Math.max(1, H);

    const ribbonAngle =
      -0.44 +
      Math.sin(nx * 4.4 - tSec * 1.35) * 0.38 +
      Math.cos(ny * 3.6 + tSec * 0.9) * 0.22;

    let fx = Math.cos(ribbonAngle);
    let fy = Math.sin(ribbonAngle);

    const targetY = H * (0.76 - nx * 0.52 + Math.sin(nx * 4.8 + tSec * 1.1) * 0.08);
    const dyRibbon = (targetY - y) / Math.max(1, H);
    fy += dyRibbon * 1.25 * (1 - codePresence * 0.72);

    if (codePresence > 0.01) {
      const rx = isMobile ? W * 0.44 : Math.min(360, W * 0.31);
      const ry = isMobile ? H * 0.26 : Math.min(195, H * 0.27);
      const ex = (x - cx) / rx;
      const ey = (y - cy) / ry;
      const eDist = Math.hypot(ex, ey);

      if (eDist < 1.5 && eDist > 0.001) {
        const push = Math.pow(1 - eDist / 1.5, 2) * codePresence;
        const ux = ex / eDist;
        const uy = ey / eDist;
        fx = fx * (1 - push * 0.65) + (ux * 0.86 - uy * 0.52) * push * 2.3;
        fy = fy * (1 - push * 0.65) + (uy * 0.86 + ux * 0.52) * push * 2.3;
      }
    }

    return Math.atan2(fy, fx);
  }

  const butterflies = [];
  const BASE_FLOCK_COUNT = isMobile ? 24 : 38;
  let burstSpawned = false;

  function makeButterfly(opts) {
    const tier = opts.tier;
    const depth = tier === 0 ? 0.58 : tier === 1 ? 0.88 : 1.18;
    const baseSpeed = (opts.speed || (210 + Math.random() * 110)) * (0.76 + depth * 0.38);
    const heading = opts.heading !== undefined ? opts.heading : -0.45 + (Math.random() - 0.5) * 0.4;
    const size = opts.size || (26 + Math.random() * 24) * depth;

    return {
      x: opts.x,
      y: opts.y,
      vx: Math.cos(heading) * baseSpeed,
      vy: Math.sin(heading) * baseSpeed,
      displayHeading: heading,
      bank: 0,
      baseSpeed,
      size,
      species: opts.species !== undefined ? opts.species : Math.random() < 0.64 ? 0 : 1,
      variant: opts.variant !== undefined ? opts.variant : Math.random() < 0.3 ? 1 : 0,
      soft: tier === 0,
      tier,
      depth,
      flapAngle: Math.random() * Math.PI * 2,
      flapFreq: opts.flapFreq || (12.0 + Math.random() * 5.0 - (size - 28) * 0.05),
      wanderSeed: Math.random() * Math.PI * 2,
      wanderFreq: 1.6 + Math.random() * 1.4,
      opacity: tier === 0 ? 0.45 : tier === 1 ? 0.80 : 0.98,
      spawnDelay: opts.spawnDelay || 0,
      fadeIn: opts.spawnDelay ? 0 : 1,
      isHero: !!opts.isHero,
      hasTrail: !!opts.hasTrail,
      trail: [],
      radialBurst: !!opts.radialBurst
    };
  }

  function initButterflies() {
    // Lead Hero Butterfly whipping across from bottom-left
    butterflies.push(
      makeButterfly({
        x: -20,
        y: H * 0.78,
        tier: 2,
        size: isMobile ? 52 : 72,
        species: 0,
        variant: 0,
        speed: 440,
        heading: -0.52,
        flapFreq: 11.5,
        isHero: true,
        hasTrail: true,
        spawnDelay: 0
      })
    );

    // Secondary Hero Blue Accent Butterfly
    butterflies.push(
      makeButterfly({
        x: W * 0.04,
        y: H * 0.86,
        tier: 2,
        size: isMobile ? 38 : 52,
        species: 0,
        variant: 1,
        speed: 380,
        heading: -0.44,
        flapFreq: 13.0,
        hasTrail: true,
        spawnDelay: 80
      })
    );

    for (let i = 2; i < BASE_FLOCK_COUNT; i++) {
      const r = Math.random();
      const tier = r < 0.34 ? 0 : r < 0.76 ? 1 : 2;
      const fromLeft = Math.random() < 0.65;
      const x = fromLeft ? -45 - Math.random() * W * 0.22 : W * (0.04 + Math.random() * 0.45);
      const y = fromLeft ? H * (0.36 + Math.random() * 0.6) : H + 30 + Math.random() * 80;
      butterflies.push(
        makeButterfly({
          x,
          y,
          tier,
          hasTrail: tier === 2 && i % 4 === 0,
          spawnDelay: 90 + (i / BASE_FLOCK_COUNT) * 580
        })
      );
    }
  }

  function spawnRadialButterflyBurst() {
    if (burstSpawned) return;
    burstSpawned = true;
    const count = isMobile ? 22 : 34;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.18;
      const spd = 420 + Math.random() * 340;
      butterflies.push(
        makeButterfly({
          x: cx + (Math.random() - 0.5) * 32,
          y: cy + (Math.random() - 0.5) * 24,
          tier: i % 3 === 0 ? 2 : 1,
          size: (isMobile ? 20 : 28) + Math.random() * 18,
          species: i % 2,
          variant: i % 2 === 0 ? 1 : 0,
          speed: spd,
          heading: ang,
          flapFreq: 15.0 + Math.random() * 4.0,
          hasTrail: i % 3 === 0,
          radialBurst: true,
          spawnDelay: 0
        })
      );
    }
    const sparkCount = isMobile ? 26 : 44;
    for (let i = 0; i < sparkCount; i++) {
      const ang = (i / sparkCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
      const spd = 260 + Math.random() * 460;
      addSpark(cx, cy, Math.cos(ang) * spd, Math.sin(ang) * spd, 2.8 + Math.random() * 3.4, 1.45);
    }
  }

  // =========================================================================
  // Fast Kinetic Scanline + Scramble-to-Lock Code + Implosion
  // =========================================================================
  const codeLines = [
    'Reboot: The command started running but',
    'no known instruction set was found. The',
    'instruction set appears to be missing',
    'or corrupted. Please try again later.',
    '',
    '17:58:47 Error: "%(0)>(455655665[-[]::3:"',
    'Instruction set not found.',
    'Unable to continue operation.',
    'Please try again later.'
  ];
  const SCRAMBLE_CHARS = '01#%/_[]<>+*~';

  function drawKineticCode(codeElapsed, collapseT) {
    const fontSize = isMobile ? 12 : Math.max(15, Math.min(22, W * 0.016));
    const lineHeight = fontSize * 1.62;
    ctx.save();
    ctx.font = `400 ${fontSize}px "JetBrains Mono", "Fira Code", monospace`;

    const totalHeight = codeLines.length * lineHeight;
    const startY = cy - totalHeight / 2 + fontSize * 0.35;

    // Razor-sharp horizontal theme-blue scanline slicing open the code block (first 260ms of Act II)
    if (codeElapsed < 280 && collapseT === 0) {
      const scanT = easeOutExpo(codeElapsed / 280);
      const scanW = Math.min(W * 0.68, 560) * scanT;
      ctx.save();
      ctx.globalAlpha = 1 - scanT * 0.7;
      ctx.fillStyle = c.themeBlue;
      ctx.fillRect(cx - scanW / 2, cy - 1, scanW, 2);
      ctx.restore();
    }

    // Implosion transform during Act III
    const scaleCollapse = collapseT > 0 ? Math.max(0.05, 1 - easeInExpo(collapseT) * 0.92) : 1;
    const alphaCollapse = collapseT > 0 ? Math.max(0, 1 - easeInExpo(collapseT) * 1.15) : 1;
    if (alphaCollapse <= 0.01) {
      ctx.restore();
      return;
    }

    ctx.translate(cx, cy);
    ctx.scale(scaleCollapse, scaleCollapse);
    ctx.translate(-cx, -cy);

    let cursorX = null;
    let cursorY = null;

    for (let i = 0; i < codeLines.length; i++) {
      const line = codeLines[i];
      if (!line) continue;

      const lineStart = i * 52;
      const lineLocal = codeElapsed - lineStart;
      if (lineLocal <= 0) continue;

      const appearT = Math.min(1, lineLocal / 180);
      const slideX = (1 - easeOutExpo(appearT)) * 18;

      const lockCount = Math.floor(Math.min(1, lineLocal / 210) * line.length);
      let displayLine = '';
      if (lockCount >= line.length) {
        displayLine = line;
      } else {
        const scrambleSpan = Math.min(line.length, lockCount + 5);
        displayLine = line.substring(0, lockCount);
        for (let ch = lockCount; ch < scrambleSpan; ch++) {
          const seed = Math.floor(codeElapsed * 0.06 + i * 7 + ch * 13);
          displayLine += SCRAMBLE_CHARS[Math.abs(seed) % SCRAMBLE_CHARS.length];
        }
      }

      const fullWidth = ctx.measureText(line).width;
      const startX = cx - fullWidth / 2 + slideX;
      const y = startY + i * lineHeight;

      ctx.globalAlpha = appearT * alphaCollapse;
      ctx.fillStyle = line.includes('Error:') ? c.fgCode : c.fgCodeDim;
      ctx.fillText(displayLine, startX, y);

      if (collapseT === 0 && lockCount < line.length) {
        cursorX = startX + ctx.measureText(displayLine).width + 4;
        cursorY = y - fontSize + 2;
      } else if (collapseT === 0 && i === codeLines.length - 1 && lockCount >= line.length) {
        cursorX = startX + fullWidth + 4;
        cursorY = y - fontSize + 2;
      }
    }

    if (collapseT === 0 && cursorX !== null) {
      const pulse = 0.25 + 0.75 * Math.abs(Math.sin(codeElapsed * 0.01));
      ctx.globalAlpha = pulse;
      ctx.fillStyle = c.themeBlue;
      ctx.fillRect(cursorX, cursorY, 8, fontSize);
    }

    ctx.restore();
  }

  function drawButterflyTrail(b) {
    if (!b.hasTrail || b.trail.length < 3) return;
    const n = b.trail.length;
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < n; i++) {
      const t = i / (n - 1);
      ctx.strokeStyle = b.variant === 1 || b.isHero ? c.themeBlue : c.fg;
      ctx.globalAlpha = t * (b.isHero ? 0.36 : 0.22) * b.fadeIn;
      ctx.lineWidth = t * (b.isHero ? 3.2 : 1.8);
      ctx.beginPath();
      ctx.moveTo(b.trail[i - 1].x, b.trail[i - 1].y);
      ctx.lineTo(b.trail[i].x, b.trail[i].y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawLivingButterfly(b) {
    const scaleSize = b.size / 96;
    const bank = b.bank;
    const variant = b.variant === 1 ? 1 : 0;
    const sprites = (b.soft ? WING_BANK.soft : WING_BANK.crisp)[b.species][variant];

    const rawFore = (Math.cos(b.flapAngle) + 1) * 0.5;
    const rawHind = (Math.cos(b.flapAngle - 0.14) + 1) * 0.5;
    const foreSpread = 0.14 + 0.86 * Math.pow(rawFore, 0.76);
    const hindSpread = 0.16 + 0.84 * Math.pow(rawHind, 0.76);

    const foreShear = Math.sin(b.flapAngle) * 0.1;
    const hindShear = Math.sin(b.flapAngle - 0.14) * 0.08;

    const leftBankMul = Math.cos(Math.max(0, bank * 0.62));
    const rightBankMul = Math.cos(Math.max(0, -bank * 0.62));

    const alpha = b.opacity * b.fadeIn;
    if (alpha <= 0.01) return;

    drawButterflyTrail(b);

    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.displayHeading + Math.PI / 2);
    ctx.scale(scaleSize, scaleSize);
    ctx.globalAlpha = alpha;

    // 1) Hindwings
    ctx.save();
    ctx.transform(hindSpread * leftBankMul, hindShear, 0, 1, 0, 0);
    ctx.drawImage(sprites.hind, -OX, -OY);
    ctx.restore();

    ctx.save();
    ctx.transform(-hindSpread * rightBankMul, hindShear, 0, 1, 0, 0);
    ctx.drawImage(sprites.hind, -OX, -OY);
    ctx.restore();

    // 2) Forewings
    ctx.save();
    ctx.transform(foreSpread * leftBankMul, foreShear, 0, 1, 0, 0);
    ctx.drawImage(sprites.fore, -OX, -OY);
    ctx.restore();

    ctx.save();
    ctx.transform(-foreSpread * rightBankMul, foreShear, 0, 1, 0, 0);
    ctx.drawImage(sprites.fore, -OX, -OY);
    ctx.restore();

    // 3) Minimalist tapered geometric needle-body
    ctx.fillStyle = getFlatWingColor(variant, b.soft);
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.quadraticCurveTo(2.4, -3, 0.8, 17);
    ctx.lineTo(0, 21);
    ctx.lineTo(-0.8, 17);
    ctx.quadraticCurveTo(-2.4, -3, 0, -14);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  function traceSquare(x, y, halfSize, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.rect(-halfSize, -halfSize, halfSize * 2, halfSize * 2);
    ctx.restore();
  }

  let startTime = 0;
  let lastTime = 0;

  function animate(timestamp) {
    if (finished) return;

    if (!startTime) {
      startTime = timestamp;
      lastTime = timestamp;
      initButterflies();
    }

    const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
    lastTime = timestamp;
    const elapsed = timestamp - startTime;
    const tSec = elapsed / 1000;

    let act = 0;
    if (elapsed < T_WHIP_END) act = 0;
    else if (elapsed < T_CODE_HOLD_END) act = 1;
    else if (elapsed < T_BURST_END) act = 2;
    else if (elapsed < T_REVEAL_END) act = 3;
    else act = 4;

    if (act === 4) {
      finishIntro();
      return;
    }

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, W, H);

    const codePresence = Math.max(0, Math.min(1, (elapsed - (T_WHIP_END - 220)) / 420));
    const implosionT = act === 2 ? Math.min(1, (elapsed - T_CODE_HOLD_END) / 280) : act > 2 ? 1 : 0;

    if (act === 2 && implosionT >= 0.92) {
      spawnRadialButterflyBurst();
    }

    updateAndDrawSparks(dt);

    // Update all butterflies
    for (let i = 0; i < butterflies.length; i++) {
      const b = butterflies[i];
      if (elapsed < b.spawnDelay) continue;
      if (b.fadeIn < 1) {
        b.fadeIn = Math.min(1, b.fadeIn + dt * 4.5);
      }

      b.flapAngle = wrapAngle(b.flapAngle + b.flapFreq * dt);
      const strokeVel = -Math.sin(b.flapAngle);

      if (b.radialBurst) {
        // Radial high-velocity burst outward from singularity
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vx *= 1 + 0.35 * dt;
        b.vy *= 1 + 0.35 * dt;
      } else {
        const flowAngle = sampleFlowField(b.x, b.y, tSec, codePresence);
        const individualDrift =
          Math.sin(tSec * b.wanderFreq + b.wanderSeed) * (b.isHero ? 0.22 : 0.42);
        const desiredHeading = wrapAngle(flowAngle + individualDrift);
        const targetSpd = b.baseSpeed + Math.max(0, strokeVel) * 48 * b.depth;
        const targetVx = Math.cos(desiredHeading) * targetSpd;
        const targetVy = Math.sin(desiredHeading) * targetSpd - strokeVel * 46 * b.depth;

        const blend = 1 - Math.exp(-4.6 * dt);
        b.vx += (targetVx - b.vx) * blend;
        b.vy += (targetVy - b.vy) * blend;
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        if (act < 2) {
          const pad = b.size + 90;
          if (b.x > W + pad || b.y < -pad) {
            if (Math.random() < 0.65) {
              b.x = -pad * 0.7;
              b.y = H * (0.34 + Math.random() * 0.62);
            } else {
              b.x = W * Math.random() * 0.55;
              b.y = H + pad * 0.6;
            }
            b.trail.length = 0;
          }
        }
      }

      const velHeading = Math.atan2(b.vy, b.vx);
      const turnDiff = wrapAngle(velHeading - b.displayHeading);
      b.displayHeading = wrapAngle(b.displayHeading + turnDiff * (1 - Math.exp(-7.5 * dt)));
      const targetBank = Math.max(-0.78, Math.min(0.78, turnDiff * 1.8));
      b.bank += (targetBank - b.bank) * (1 - Math.exp(-6.5 * dt));

      if (b.hasTrail) {
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > (b.isHero ? 16 : 10)) {
          b.trail.shift();
        }
      }

      if (b.tier < 2) {
        drawLivingButterfly(b);
      }
    }

    // Act II-III Code Layer
    if (act === 1 || (act === 2 && implosionT < 1)) {
      drawKineticCode(elapsed - T_WHIP_END, implosionT);
    }

    // Foreground Butterflies
    for (let i = 0; i < butterflies.length; i++) {
      const b = butterflies[i];
      if (elapsed >= b.spawnDelay && b.tier === 2) {
        drawLivingButterfly(b);
      }
    }

    // =========================================================================
    // Act IV: Bold Architectural BLUESQUARE Reveal
    //   Phase A (0.00 -> 0.28): 45° diamond snaps to 0° solid theme-blue square
    //   Phase B (0.24 -> 1.00): Bold flat theme-blue slab expands rapidly while
    //     a lagging negative-space inner square punches open the live blog!
    // =========================================================================
    if (act === 3) {
      const revealT = Math.min(1, (elapsed - T_BURST_END) / (T_REVEAL_END - T_BURST_END));
      if (!contentRevealed && revealT >= 0.34) {
        triggerContentReveal();
      }

      const maxHalf = Math.max(W, H) * 0.72;

      if (revealT < 0.28) {
        const snapT = easeOutExpo(revealT / 0.28);
        const half = (isMobile ? 28 : 42) * snapT;
        const rot = (Math.PI / 4) * (1 - snapT);
        ctx.save();
        ctx.fillStyle = c.themeBlue;
        traceSquare(cx, cy, half, rot);
        ctx.fill();
        ctx.restore();
      } else {
        const wipeT = (revealT - 0.24) / 0.76;
        const outerEased = easeInOutExpo(Math.min(1, wipeT * 1.12));
        const innerEased = easeInOutExpo(Math.max(0, (wipeT - 0.14) / 0.86));

        const outerHalf = (isMobile ? 28 : 42) + outerEased * maxHalf;
        const innerHalf = innerEased * (maxHalf + 40);

        // 1) Bold solid Theme-Blue architectural square expanding
        ctx.save();
        ctx.fillStyle = c.themeBlue;
        traceSquare(cx, cy, outerHalf, 0);
        ctx.fill();
        ctx.restore();

        // 2) Negative-space inner square punching open the live blog (creating a bold graphic blue frame!)
        if (innerHalf > 1) {
          ctx.save();
          ctx.globalCompositeOperation = 'destination-out';
          traceSquare(cx, cy, innerHalf, 0);
          ctx.fill();
          ctx.restore();
        }
      }
    }

    rafId = requestAnimationFrame(animate);
  }

  rafId = requestAnimationFrame(animate);
})();
