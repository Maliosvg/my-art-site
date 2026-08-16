/**
 * Intro Splash Animation — Pure White Ethereal Butterfly & Vortex Engine
 * Multi-layer Vector Wing Synthesis + 3D Flap Physics + Stardust Trails
 */
(function () {
  const introCanvas = document.getElementById('intro-canvas');
  if (!introCanvas || sessionStorage.getItem('introPlayed')) {
      if (introCanvas) introCanvas.remove();
      let hideStyle = document.getElementById('intro-hide-style');
      if (hideStyle) hideStyle.remove();
      document.querySelectorAll('#swup-container, .app-sidebar, #global-theme-toggle').forEach(el => el.style.opacity = '1');
      window.dispatchEvent(new CustomEvent('intro-finished'));
      return;
  }
  sessionStorage.setItem('introPlayed', 'true');
  introCanvas.style.willChange = 'transform, opacity'; 

  // Skip button
  const skipBtn = document.createElement('button');
  skipBtn.id = 'intro-skip-button';
  skipBtn.innerHTML = '跳过 · Skip <span style="opacity:0.6;font-size:0.85em;margin-left:4px;">(ESC)</span>';
  skipBtn.style.cssText = `
    position: fixed;
    bottom: 24px;
    right: 24px;
    z-index: 100000;
    background: rgba(18, 20, 28, 0.75);
    color: rgba(255, 255, 255, 0.85);
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: 20px;
    padding: 7px 16px;
    font-size: 12px;
    font-family: 'JetBrains Mono', 'Fira Code', monospace;
    cursor: pointer;
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    transition: all 0.2s cubic-bezier(0.25, 0.46, 0.45, 0.94);
    opacity: 0;
    animation: fadeIn 0.5s ease-out 0.8s forwards;
  `;
  skipBtn.addEventListener('mouseenter', () => {
    skipBtn.style.background = 'rgba(74, 158, 218, 0.85)';
    skipBtn.style.borderColor = '#4a9eda';
    skipBtn.style.color = '#ffffff';
    skipBtn.style.transform = 'translateY(-2px)';
  });
  skipBtn.addEventListener('mouseleave', () => {
    skipBtn.style.background = 'rgba(18, 20, 28, 0.75)';
    skipBtn.style.borderColor = 'rgba(255, 255, 255, 0.2)';
    skipBtn.style.color = 'rgba(255, 255, 255, 0.85)';
    skipBtn.style.transform = 'translateY(0)';
  });
  document.body.appendChild(skipBtn);

  function finishIntro() {
    if (skipBtn) skipBtn.remove();
    if (introCanvas) {
      introCanvas.style.willChange = 'auto';
      introCanvas.remove();
    }
    let hideStyle = document.getElementById('intro-hide-style');
    if (hideStyle) hideStyle.remove();
    document.querySelectorAll('#swup-container, .app-sidebar, #global-theme-toggle').forEach(el => el.style.opacity = '1');
    window.dispatchEvent(new CustomEvent('intro-finished'));
    window.removeEventListener('keydown', handleKeydown);
  }

  function handleKeydown(e) {
    if (e.code === 'Escape' || e.code === 'Enter') {
      finishIntro();
    }
  }
  window.addEventListener('keydown', handleKeydown);
  skipBtn.addEventListener('click', finishIntro);

  const ctx = introCanvas.getContext('2d'); 
  let W, H, dpr, cx, cy;
  let isMobile = false;

  function isDark() {
    return localStorage.getItem('theme-preference') !== 'light';
  }
  let dark = isDark();
  let c = {
    bg: dark ? '#0a0b10' : '#ffffff',
    fg: dark ? '#ffffff' : '#000000',
    fgCode: dark ? 'rgba(140,200,255,1.0)' : 'rgba(30,60,120,0.95)',
    fgCodeDim: dark ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.55)',
    dot: dark ? 'rgba(255,255,255,0.75)' : 'rgba(0,0,0,0.65)',
    // Pure white butterfly in dark mode
    wingBody: dark ? '#ffffff' : '#111827',
    wingFill: dark ? 'rgba(255, 255, 255, 0.92)' : 'rgba(18, 20, 28, 0.90)',
    wingEdge: dark ? 'rgba(255, 255, 255, 0.98)' : 'rgba(0, 0, 0, 0.98)',
    wingVein: dark ? 'rgba(255, 255, 255, 0.45)' : 'rgba(0, 0, 0, 0.35)',
    stardust: dark ? 'rgba(255, 255, 255, 0.85)' : 'rgba(30, 30, 30, 0.75)',
    glow: 'rgba(74, 158, 218, 0.8)'
  };

  function resize() {
    dpr = window.devicePixelRatio || 1;
    W = window.innerWidth;
    H = window.innerHeight;
    isMobile = W < 820;
    introCanvas.width = W * dpr;
    introCanvas.height = H * dpr;
    introCanvas.style.width = W + 'px';
    introCanvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx = W / 2;
    cy = H / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  // --- High-Definition Butterfly Sprite Synthesis ---
  const spriteSize = 320;
  const offCanvas = document.createElement('canvas');
  offCanvas.width = spriteSize * 2; 
  offCanvas.height = spriteSize;
  const octx = offCanvas.getContext('2d');
  
  function drawSingleWing(targetCtx, s, isRight) {
    targetCtx.save();
    if (isRight) {
      targetCtx.scale(-1, 1);
    }
    
    // Forewing (前翅) — 柔美水灵大翼
    targetCtx.beginPath();
    targetCtx.moveTo(0, 0);
    targetCtx.bezierCurveTo(-s * 0.35, -s * 0.25, -s * 0.9, -s * 0.75, -s * 0.55, -s * 1.1); // Wing tip
    targetCtx.bezierCurveTo(-s * 0.3, -s * 1.18, -s * 0.08, -s * 0.98, -s * 0.05, -s * 0.65);
    targetCtx.bezierCurveTo(-s * 0.03, -s * 0.35, -s * 0.12, -s * 0.1, 0, 0);
    
    targetCtx.fillStyle = c.wingFill;
    targetCtx.fill();
    
    targetCtx.strokeStyle = c.wingEdge;
    targetCtx.lineWidth = Math.max(1.2, s * 0.022);
    targetCtx.stroke();

    // Hindwing (后翅) — 灵动双燕尾水滴翅
    targetCtx.beginPath();
    targetCtx.moveTo(0, 0);
    targetCtx.bezierCurveTo(-s * 0.22, s * 0.18, -s * 0.78, s * 0.38, -s * 0.6, s * 0.78);
    targetCtx.bezierCurveTo(-s * 0.48, s * 0.98, -s * 0.22, s * 0.88, -s * 0.16, s * 0.58);
    targetCtx.bezierCurveTo(-s * 0.1, s * 0.35, 0, s * 0.1, 0, 0);
    
    targetCtx.fillStyle = c.wingFill;
    targetCtx.fill();
    targetCtx.stroke();

    // Delicate Veins (翅脉层次微光)
    targetCtx.beginPath();
    targetCtx.strokeStyle = c.wingVein;
    targetCtx.lineWidth = Math.max(0.7, s * 0.012);
    // Forewing veins
    targetCtx.moveTo(0, 0);
    targetCtx.quadraticCurveTo(-s * 0.38, -s * 0.52, -s * 0.5, -s * 1.0);
    targetCtx.moveTo(0, 0);
    targetCtx.quadraticCurveTo(-s * 0.22, -s * 0.42, -s * 0.16, -s * 0.8);
    targetCtx.moveTo(0, 0);
    targetCtx.quadraticCurveTo(-s * 0.5, -s * 0.35, -s * 0.65, -s * 0.7);
    // Hindwing veins
    targetCtx.moveTo(0, 0);
    targetCtx.quadraticCurveTo(-s * 0.32, s * 0.36, -s * 0.45, s * 0.75);
    targetCtx.moveTo(0, 0);
    targetCtx.quadraticCurveTo(-s * 0.15, s * 0.25, -s * 0.18, s * 0.5);
    targetCtx.stroke();

    targetCtx.restore();
  }

  function drawSprite() {
    const s = 110; 
    octx.clearRect(0, 0, offCanvas.width, offCanvas.height);

    // Left Wing (X: 160, Y: 160)
    octx.save();
    octx.translate(160, 160);
    drawSingleWing(octx, s, false);
    octx.restore();

    // Right Wing (X: 480, Y: 160)
    octx.save();
    octx.translate(480, 160);
    drawSingleWing(octx, s, true);
    octx.restore();
  }
  drawSprite();

  // --- Stardust Particles (纯白微光粒子) ---
  const stardust = [];
  function addStardust(x, y) {
    if (stardust.length > 180) return;
    stardust.push({
      x: x + (Math.random() - 0.5) * 8,
      y: y + (Math.random() - 0.5) * 8,
      vx: (Math.random() - 0.5) * 22,
      vy: (Math.random() - 0.5) * 22,
      life: 1.0,
      decay: 1.4 + Math.random() * 1.6,
      size: 1.0 + Math.random() * 2.0
    });
  }

  function updateStardust(dt) {
    for (let i = stardust.length - 1; i >= 0; i--) {
      let p = stardust[i];
      p.life -= p.decay * dt;
      if (p.life <= 0) {
        stardust.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
      ctx.fillStyle = c.stardust;
      ctx.globalAlpha = p.life * 0.8;
      ctx.fill();
    }
    ctx.globalAlpha = 1.0;
  }

  // --- Swarm Generation ---
  const butterflies = [];
  const BUTTERFLY_COUNT = isMobile ? 38 : 75; 
  
  function initButterflies() {
    for (let i = 0; i < BUTTERFLY_COUNT; i++) {
      let size = 24 + Math.random() * 42;
      if (Math.random() < 0.12) size *= 1.8; 
      
      let edge = Math.floor(Math.random() * 4);
      let x, y, vx, vy;
      let speed = 140 + Math.random() * 180; 
      let margin = size + 80;
      
      if (edge === 0) { x = -margin; y = Math.random() * H; vx = speed; vy = (Math.random() - 0.5) * speed; }
      else if (edge === 1) { x = W + margin; y = Math.random() * H; vx = -speed; vy = (Math.random() - 0.5) * speed; }
      else if (edge === 2) { x = Math.random() * W; y = -margin; vx = (Math.random() - 0.5) * speed; vy = speed; }
      else { x = Math.random() * W; y = H + margin; vx = (Math.random() - 0.5) * speed; vy = -speed; }

      butterflies.push({
        x, y, origSize: size, size, vx, vy,
        wingPhase: Math.random() * Math.PI * 2,
        wingSpeed: 8 + Math.random() * 6, 
        rotation: Math.atan2(vy, vx), 
        opacity: 0.85 + Math.random() * 0.15,
        angularV: (Math.random() > 0.5 ? 1 : -1) * (1.2 + Math.random() * 1.6),
        baseVy: vy
      });
    }
  }

  const dots = [];
  const DOT_COUNT = isMobile ? 60 : 140; 
  function initDots() {
    for (let i = 0; i < DOT_COUNT; i++) {
      let r = 2.5 + Math.random() * 9;
      if (Math.random() < 0.05) r = 24 + Math.random() * 10;
      
      let edge = Math.floor(Math.random() * 4);
      let x, y, vx, vy;
      let speed = 140 + Math.random() * 200; 
      let margin = r + 60;
      
      if (edge === 0) { x = -margin; y = Math.random() * H; vx = speed; vy = (Math.random() - 0.5) * speed; }
      else if (edge === 1) { x = W + margin; y = Math.random() * H; vx = -speed; vy = (Math.random() - 0.5) * speed; }
      else if (edge === 2) { x = Math.random() * W; y = -margin; vx = (Math.random() - 0.5) * speed; vy = speed; }
      else { x = Math.random() * W; y = H + margin; vx = (Math.random() - 0.5) * speed; vy = -speed; }

      dots.push({ x, y, origR: r, r, vx, vy, baseVy: vy, opacity: 0.45 + Math.random() * 0.45 });
    }
  }

  const codeLines = [
    'Reboot: The command started running but',
    'no known instruction set was found. The',
    'instruction set appears to be missing',
    'or corrupted. Please try again later.',
    '',
    '17:58:47 Error: "%(0)>(455655665[-[]::3:"',
    'Instruction set not found.',
    'Unable to continue operation.',
    'Please try again later.',
  ];

  let startTime = 0;
  let lastTime = 0;
  let phase = 0; 

  function easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }

  function drawCodeLines(charLimit = 99999) {
    let fontSize = isMobile ? 12 : Math.max(15, Math.min(22, W * 0.016));
    let lineHeight = fontSize * 1.6;
    ctx.font = '400 ' + fontSize + 'px "JetBrains Mono", "Fira Code", monospace';
    
    let totalHeight = codeLines.length * lineHeight;
    let startY = cy - totalHeight / 2;

    let currentChars = 0;
    for (let i = 0; i < codeLines.length; i++) {
      if (currentChars >= charLimit) break;
      let line = codeLines[i];
      let needed = charLimit - currentChars;
      
      let drawLine = line;
      if (line.length > needed) {
         drawLine = line.substring(0, needed);
      }
      currentChars += drawLine.length;

      let y = startY + i * lineHeight;
      let textWidth = ctx.measureText(drawLine).width;
      let startX = cx - textWidth / 2; 

      ctx.fillStyle = drawLine.includes('Error:') ? c.fgCode : c.fgCodeDim;
      ctx.fillText(drawLine, startX, y);
    }
  }

  function drawTypingCode(elapsed) {
    const totalChars = codeLines.join('').length;
    let targetChars = Math.floor(Math.min(elapsed / 1500, 1) * totalChars);
    drawCodeLines(targetChars);

    if (elapsed < 4500 && Math.floor(elapsed / 150) % 2 === 0) {
       let fontSize = isMobile ? 12 : Math.max(15, Math.min(22, W * 0.016));
       let lineHeight = fontSize * 1.6;
       let totalHeight = codeLines.length * lineHeight;
       let startY = cy - totalHeight / 2;
       
       let currentChars = 0;
       for (let i = 0; i < codeLines.length; i++) {
         let line = codeLines[i];
         let needed = targetChars - currentChars;
         if (line.length >= needed) {
            let drawLine = line.substring(0, needed);
            let y = startY + i * lineHeight;
            let textWidth = ctx.measureText(drawLine).width;
            let startX = cx - textWidth / 2;
            
            ctx.fillStyle = c.fg;
            ctx.fillRect(startX + textWidth + 4, y - fontSize + 2, 8, fontSize);
            break;
         }
         currentChars += line.length;
       }
    }
  }

  function drawVortexText(elapsed) {
    let suckT = Math.min((elapsed - 4500) / 1000, 1);
    let smoothSuck = easeInOutCubic(suckT);
    
    let maxRadius = 400; 
    let ringWidth = 20;  

    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - smoothSuck);
    for (let r = 0; r < maxRadius; r += ringWidth) {
        let falloff = Math.max(0, 1 - (r / maxRadius)); 
        let twist = falloff * smoothSuck * Math.PI * 6; 
        
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r + ringWidth + 1.5, 0, Math.PI * 2);
        ctx.arc(cx, cy, r, 0, Math.PI * 2, true);
        ctx.clip();
        
        ctx.translate(cx, cy);
        ctx.rotate(twist);
        let scaleDown = 1 - (smoothSuck * 0.9 * falloff); 
        ctx.scale(scaleDown, scaleDown);
        ctx.translate(-cx, -cy);
        
        drawCodeLines();
        ctx.restore();
    }
    ctx.restore();
  }

  // --- Animation Loop ---
  function animate(timestamp) {
    if (!startTime) {
      startTime = timestamp;
      lastTime = timestamp;
      initButterflies();
      initDots();
    }
    
    let dt = (timestamp - lastTime) / 1000; 
    if (dt > 0.1) dt = 0.1; 
    lastTime = timestamp;
    let elapsed = timestamp - startTime;

    if (elapsed < 1500) phase = 0;
    else if (elapsed < 4500) phase = 1;
    else if (elapsed < 5500) phase = 2;
    else if (elapsed < 6500) phase = 3;
    else phase = 4;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, W, H);

    if (phase < 2) {
      drawTypingCode(elapsed);
    } else if (phase === 2) {
      drawVortexText(elapsed);
    }

    if (phase === 1 || phase === 2) {
      let spiralT = (phase === 2) ? easeInOutCubic((elapsed - 4500) / 1000) : 0;

      // Update Stardust trails
      updateStardust(dt);

      // --- Draw Dots ---
      ctx.fillStyle = c.dot;
      ctx.beginPath(); 
      for (let i = 0; i < dots.length; i++) {
        let d = dots[i];
        if (d.opacity <= 0 || d.r <= 0) continue;

        if (phase === 1) {
          let organicVy = Math.sin(elapsed * 0.002 + i) * 140;
          let currentVy = d.baseVy + organicVy;

          let dx = d.x - cx;
          let dy = d.y - cy;
          let dist = Math.hypot(dx, dy);
          let avoidRadius = 300;
          if (dist < avoidRadius && dist > 0) {
            let force = Math.pow((avoidRadius - dist) / avoidRadius, 2) * 1000;
            d.vx += (dx / dist) * force * dt;
            currentVy += (dy / dist) * force * dt;
          }

          let speed = Math.hypot(d.vx, currentVy);
          let maxSpeed = 320;
          if (speed > maxSpeed) {
             d.vx = (d.vx / speed) * maxSpeed;
             currentVy = (currentVy / speed) * maxSpeed;
          }

          d.x += d.vx * dt;
          d.y += currentVy * dt;
          
          let m = d.r + 50;
          if (d.x < -m) { d.x = W + m; d.y = Math.random() * H; }
          if (d.x > W + m) { d.x = -m; d.y = Math.random() * H; }
          if (d.y < -m) { d.y = H + m; d.x = Math.random() * W; }
          if (d.y > H + m) { d.y = -m; d.x = Math.random() * W; }

        } else if (phase === 2) {
          let dx = d.x - cx;
          let dy = d.y - cy;
          let radius = Math.hypot(dx, dy);
          let angle = Math.atan2(dy, dx);
          
          let suckSpeed = (50 + spiralT * 900) * dt; 
          let spinSpeed = (2 + spiralT * 14) * dt; 
          let dir = (i % 2 === 0) ? 1 : -1;
          
          radius = Math.max(0, radius - suckSpeed);
          angle += spinSpeed * dir; 
          
          d.x = cx + Math.cos(angle) * radius;
          d.y = cy + Math.sin(angle) * radius;
          d.r = Math.max(0, d.origR * (1 - spiralT));
          d.opacity = Math.max(0, d.opacity - dt * 2);
        }

        ctx.moveTo(d.x, d.y);
        ctx.arc(d.x, d.y, Math.max(d.r, 0), 0, Math.PI * 2);
      }
      ctx.globalAlpha = 0.55; 
      ctx.fill();
      ctx.globalAlpha = 1.0;

      // --- Draw Pure White Dynamic Butterflies ---
      for (let i = 0; i < butterflies.length; i++) {
        let b = butterflies[i];
        if (b.size <= 0.1 || b.opacity <= 0) continue;

        if (phase === 1) {
          let organicVy = Math.sin(elapsed * 0.0022 + i) * 180;
          let currentVy = b.baseVy + organicVy;

          let dx = b.x - cx;
          let dy = b.y - cy;
          let dist = Math.hypot(dx, dy);
          let avoidRadius = 320;
          if (dist < avoidRadius && dist > 0) {
            let force = Math.pow((avoidRadius - dist) / avoidRadius, 2) * 1200;
            b.vx += (dx / dist) * force * dt;
            currentVy += (dy / dist) * force * dt;
          }

          let speed = Math.hypot(b.vx, currentVy);
          let maxSpeed = 360;
          if (speed > maxSpeed) {
             b.vx = (b.vx / speed) * maxSpeed;
             currentVy = (currentVy / speed) * maxSpeed;
          }

          b.x += b.vx * dt;
          b.y += currentVy * dt;
          
          let m = b.size + 120;
          if (b.x < -m) { b.x = W + m; b.y = Math.random() * H; }
          if (b.x > W + m) { b.x = -m; b.y = Math.random() * H; }
          if (b.y < -m) { b.y = H + m; b.x = Math.random() * W; }
          if (b.y > H + m) { b.y = -m; b.x = Math.random() * W; }

          let targetRot = Math.atan2(currentVy, b.vx);
          let diff = targetRot - b.rotation;
          while (diff < -Math.PI) diff += Math.PI * 2;
          while (diff > Math.PI) diff -= Math.PI * 2;
          b.rotation += diff * dt * 5.5;

          if (Math.random() < 0.35) {
            addStardust(b.x, b.y);
          }

        } else if (phase === 2) {
          let dx = b.x - cx;
          let dy = b.y - cy;
          let radius = Math.hypot(dx, dy);
          let angle = Math.atan2(dy, dx);
          
          let suckSpeed = (80 + spiralT * 1400) * dt; 
          let spinSpeed = (3 + spiralT * 18) * dt; 
          let dir = Math.sign(b.angularV);
          
          radius = Math.max(0, radius - suckSpeed);
          angle += spinSpeed * dir; 
          
          b.x = cx + Math.cos(angle) * radius;
          b.y = cy + Math.sin(angle) * radius;
          
          let targetRot = angle + Math.PI/2 * dir; 
          let diff = targetRot - b.rotation;
          while (diff < -Math.PI) diff += Math.PI * 2;
          while (diff > Math.PI) diff -= Math.PI * 2;
          b.rotation += diff * dt * 10;
          
          b.size = Math.max(0, b.origSize * (1 - spiralT));
          b.opacity = Math.max(0, b.opacity - dt * 2.2);

          if (Math.random() < 0.3) {
            addStardust(b.x, b.y);
          }
        }

        let wingAngle = Math.sin(elapsed * 0.0014 * b.wingSpeed + b.wingPhase);
        let scaleSize = b.size / 110; 

        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rotation + Math.PI / 2);
        ctx.scale(scaleSize, scaleSize);
        ctx.globalAlpha = b.opacity;

        // Slender Pure White Body & Antennae
        ctx.fillStyle = c.wingBody;
        ctx.beginPath();
        ctx.ellipse(0, 0, 2.2, 13, 0, 0, Math.PI * 2);
        ctx.fill();

        // Antennae
        ctx.strokeStyle = c.wingBody;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-1, -11);
        ctx.quadraticCurveTo(-10, -25, -14, -27);
        ctx.moveTo(1, -11);
        ctx.quadraticCurveTo(10, -25, 14, -27);
        ctx.stroke();

        ctx.fillStyle = c.wingBody;
        ctx.beginPath();
        ctx.arc(-14, -27, 1.2, 0, Math.PI * 2);
        ctx.arc(14, -27, 1.2, 0, Math.PI * 2);
        ctx.fill();
        
        // Left Wing Flap
        ctx.save();
        ctx.scale(Math.cos(wingAngle), 1);
        ctx.drawImage(offCanvas, 0, 0, spriteSize, spriteSize, -160, -160, spriteSize, spriteSize);
        ctx.restore();
        
        // Right Wing Flap
        ctx.save();
        ctx.scale(Math.cos(-wingAngle), 1);
        ctx.drawImage(offCanvas, spriteSize, 0, spriteSize, spriteSize, -160, -160, spriteSize, spriteSize);
        ctx.restore();

        ctx.restore();
      }
    }

    if (phase >= 2 && phase < 4) {
      let bhT = (phase === 2) ? (elapsed - 4500) / 1000 : 1 - (elapsed - 5500) / 1000;
      if (bhT > 0) {
        ctx.save();
        ctx.globalAlpha = easeInOutCubic(bhT);
        ctx.fillStyle = '#00e5ff'; 
        ctx.shadowColor = '#00e5ff';
        ctx.shadowBlur = 25;
        ctx.beginPath();
        ctx.arc(cx, cy, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    if (phase === 3) {
      if (!introCanvas._contentRevealed) {
        introCanvas._contentRevealed = true;
        let hideStyle = document.getElementById('intro-hide-style');
        if (hideStyle) hideStyle.remove();
        document.querySelectorAll('#swup-container, .app-sidebar, #global-theme-toggle').forEach(el => el.style.opacity = '1');
      }

      let irisT = (elapsed - 5500) / 1000;
      let irisEased = easeOutCubic(irisT);
      let maxR = Math.hypot(cx, cy) + 150;
      let r = irisEased * maxR;

      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(r, 0.1), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (r > 10 && r < maxR - 10) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.lineWidth = 6;
        ctx.strokeStyle = `rgba(74, 158, 218, ${1 - irisT})`;
        ctx.shadowColor = c.glow;
        ctx.shadowBlur = 40;
        ctx.stroke();
        ctx.restore();
      }
    }

    if (phase === 4) {
      finishIntro();
      return;
    }

    requestAnimationFrame(animate);
  }

  document.querySelectorAll('#swup-container, .app-sidebar, #global-theme-toggle').forEach(el => el.style.opacity = '0');
  requestAnimationFrame(animate);

})();
