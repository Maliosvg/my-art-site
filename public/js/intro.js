/**
 * Intro Splash Animation — Completely Rewritten Engine
 * Offscreen Sprite Rendering + Delta-Time Physics + Strict State Machine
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

  const ctx = introCanvas.getContext('2d'); 
  let W, H, dpr, cx, cy;
  let isMobile = false;

  // --- Theme Colors ---
  function isDark() {
    return localStorage.getItem('theme-preference') !== 'light';
  }
  let dark = isDark();
  let c = {
    bg: dark ? '#0a0b10' : '#ffffff',
    fg: dark ? '#ffffff' : '#000000',
    fgCode: dark ? 'rgba(140,200,255,1.0)' : 'rgba(30,60,120,0.9)',
    fgCodeDim: dark ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.55)',
    dot: dark ? 'rgba(255,255,255,0.75)' : 'rgba(0,0,0,0.65)',
    butterfly: dark ? 'rgba(255,255,255,1)' : 'rgba(0,0,0,1)', 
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

  // --- Pre-render Offscreen Sprite ---
  const spriteSize = 250;
  const offCanvas = document.createElement('canvas');
  offCanvas.width = spriteSize * 2; 
  offCanvas.height = spriteSize;
  const octx = offCanvas.getContext('2d');
  
  function drawSprite() {
    const s = 100; 
    octx.clearRect(0, 0, offCanvas.width, offCanvas.height);
    octx.fillStyle = c.butterfly;

    octx.save(); octx.translate(125, 125); octx.beginPath();
    octx.moveTo(0, 0); octx.bezierCurveTo(-s * 0.6, -s * 0.8, -s * 1.1, -s * 0.5, -s * 0.4, -s * 0.05); octx.bezierCurveTo(-s * 0.3, s * 0.05, 0, 0, 0, 0);
    octx.moveTo(0, 0); octx.bezierCurveTo(-s * 0.5, s * 0.3, -s * 0.9, s * 0.7, -s * 0.3, s * 0.35); octx.bezierCurveTo(-s * 0.1, s * 0.15, 0, s * 0.05, 0, 0);
    octx.fill(); octx.beginPath(); octx.ellipse(0, 0, s * 0.04, s * 0.25, 0, 0, Math.PI * 2); octx.fill(); octx.restore();

    octx.save(); octx.translate(375, 125); octx.beginPath();
    octx.moveTo(0, 0); octx.bezierCurveTo(s * 0.6, -s * 0.8, s * 1.1, -s * 0.5, s * 0.4, -s * 0.05); octx.bezierCurveTo(s * 0.3, s * 0.05, 0, 0, 0, 0);
    octx.moveTo(0, 0); octx.bezierCurveTo(s * 0.5, s * 0.3, s * 0.9, s * 0.7, s * 0.3, s * 0.35); octx.bezierCurveTo(s * 0.1, s * 0.15, 0, s * 0.05, 0, 0);
    octx.fill(); octx.beginPath(); octx.ellipse(0, 0, s * 0.04, s * 0.25, 0, 0, Math.PI * 2); octx.fill(); octx.restore();
  }
  drawSprite();

  // --- Giant Swarm Generation ---
  const butterflies = [];
  const BUTTERFLY_COUNT = isMobile ? 50 : 120; 
  
  function initButterflies() {
    for (let i = 0; i < BUTTERFLY_COUNT; i++) {
      let size = 20 + Math.random() * 50;
      if (Math.random() < 0.1) size *= 2.5; 
      
      let edge = Math.floor(Math.random() * 4);
      let x, y, vx, vy;
      let speed = 150 + Math.random() * 200; 
      let margin = size + 100;
      
      if (edge === 0) { x = -margin; y = Math.random() * H; vx = speed; vy = (Math.random() - 0.5) * speed; }
      else if (edge === 1) { x = W + margin; y = Math.random() * H; vx = -speed; vy = (Math.random() - 0.5) * speed; }
      else if (edge === 2) { x = Math.random() * W; y = -margin; vx = (Math.random() - 0.5) * speed; vy = speed; }
      else { x = Math.random() * W; y = H + margin; vx = (Math.random() - 0.5) * speed; vy = -speed; }

      butterflies.push({
        x, y, origSize: size, size, vx, vy,
        wingPhase: Math.random() * Math.PI * 2,
        wingSpeed: 6 + Math.random() * 6, 
        rotation: Math.atan2(vy, vx), 
        opacity: 0.7 + Math.random() * 0.3,
        angularV: (Math.random() > 0.5 ? 1 : -1) * (1 + Math.random() * 1.5),
        baseVy: vy // store base velocity for organic wave
      });
    }
  }

  const dots = [];
  const DOT_COUNT = isMobile ? 100 : 250; 
  function initDots() {
    for (let i = 0; i < DOT_COUNT; i++) {
      let r = 3 + Math.random() * 12;
      if (Math.random() < 0.05) r = 35 + Math.random() * 15;
      
      let edge = Math.floor(Math.random() * 4);
      let x, y, vx, vy;
      let speed = 150 + Math.random() * 250; 
      let margin = r + 100;
      
      if (edge === 0) { x = -margin; y = Math.random() * H; vx = speed; vy = (Math.random() - 0.5) * speed; }
      else if (edge === 1) { x = W + margin; y = Math.random() * H; vx = -speed; vy = (Math.random() - 0.5) * speed; }
      else if (edge === 2) { x = Math.random() * W; y = -margin; vx = (Math.random() - 0.5) * speed; vy = speed; }
      else { x = Math.random() * W; y = H + margin; vx = (Math.random() - 0.5) * speed; vy = -speed; }

      dots.push({ x, y, origR: r, r, vx, vy, baseVy: vy, opacity: 0.5 + Math.random() * 0.5 });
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
    ctx.font = '400 ' + fontSize + 'px "JetBrains Mono", "Fira Code", "Courier New", monospace';
    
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
      
      let spiralT = 0;
      if (phase === 2) {
        spiralT = (elapsed - 4500) / 1000; 
        spiralT = easeInOutCubic(spiralT); 
      }

      // --- Draw Dots ---
      ctx.fillStyle = c.dot;
      ctx.beginPath(); 
      for (let i = 0; i < dots.length; i++) {
        let d = dots[i];
        if (d.opacity <= 0 || d.r <= 0) continue;

        if (phase === 1) {
          // Organic movement
          let organicVy = Math.sin(elapsed * 0.002 + i) * 150;
          let currentVy = d.baseVy + organicVy;

          // Smooth fluid obstacle avoidance instead of harsh bouncing
          let dx = d.x - cx;
          let dy = d.y - cy;
          let dist = Math.hypot(dx, dy);
          let avoidRadius = 320;
          if (dist < avoidRadius && dist > 0) {
            let force = Math.pow((avoidRadius - dist) / avoidRadius, 2) * 1200;
            d.vx += (dx / dist) * force * dt;
            currentVy += (dy / dist) * force * dt;
          }

          // Cap speed for smoothness
          let speed = Math.hypot(d.vx, currentVy);
          let maxSpeed = 350;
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
          
          let suckSpeed = (50 + spiralT * 1000) * dt; 
          let spinSpeed = (2 + spiralT * 15) * dt; 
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
      ctx.globalAlpha = 0.6; 
      ctx.fill();
      ctx.globalAlpha = 1.0;

      // --- Draw Butterflies ---
      for (let i = 0; i < butterflies.length; i++) {
        let b = butterflies[i];
        if (b.size <= 0.1 || b.opacity <= 0) continue;

        if (phase === 1) {
          // Organic movement applied to velocity, so they bank/steer up and down naturally
          let organicVy = Math.sin(elapsed * 0.002 + i) * 200;
          let currentVy = b.baseVy + organicVy;

          // Smooth fluid obstacle avoidance
          let dx = b.x - cx;
          let dy = b.y - cy;
          let dist = Math.hypot(dx, dy);
          let avoidRadius = 350;
          if (dist < avoidRadius && dist > 0) {
            let force = Math.pow((avoidRadius - dist) / avoidRadius, 2) * 1500;
            b.vx += (dx / dist) * force * dt;
            currentVy += (dy / dist) * force * dt;
          }

          // Steer towards target velocity
          let speed = Math.hypot(b.vx, currentVy);
          let maxSpeed = 400;
          if (speed > maxSpeed) {
             b.vx = (b.vx / speed) * maxSpeed;
             currentVy = (currentVy / speed) * maxSpeed;
          }

          b.x += b.vx * dt;
          b.y += currentVy * dt;
          
          let m = b.size + 150;
          if (b.x < -m) { b.x = W + m; b.y = Math.random() * H; }
          if (b.x > W + m) { b.x = -m; b.y = Math.random() * H; }
          if (b.y < -m) { b.y = H + m; b.x = Math.random() * W; }
          if (b.y > H + m) { b.y = -m; b.x = Math.random() * W; }

          // Smooth rotation to follow current velocity trajectory
          let targetRot = Math.atan2(currentVy, b.vx);
          let diff = targetRot - b.rotation;
          while (diff < -Math.PI) diff += Math.PI * 2;
          while (diff > Math.PI) diff -= Math.PI * 2;
          // Soft rotational interpolation for natural banking
          b.rotation += diff * dt * 5;

        } else if (phase === 2) {
          let dx = b.x - cx;
          let dy = b.y - cy;
          let radius = Math.hypot(dx, dy);
          let angle = Math.atan2(dy, dx);
          
          let suckSpeed = (100 + spiralT * 1500) * dt; 
          let spinSpeed = (3 + spiralT * 20) * dt; 
          let dir = Math.sign(b.angularV);
          
          radius = Math.max(0, radius - suckSpeed);
          angle += spinSpeed * dir; 
          
          b.x = cx + Math.cos(angle) * radius;
          b.y = cy + Math.sin(angle) * radius;
          
          let targetRot = angle + Math.PI/2 * dir; 
          // Smooth rotation blend into the vortex spin
          let diff = targetRot - b.rotation;
          while (diff < -Math.PI) diff += Math.PI * 2;
          while (diff > Math.PI) diff -= Math.PI * 2;
          b.rotation += diff * dt * 10;
          
          b.size = Math.max(0, b.origSize * (1 - spiralT));
          b.opacity = Math.max(0, b.opacity - dt * 2.5);
        }

        let wingAngle = Math.sin(elapsed * 0.001 * b.wingSpeed + b.wingPhase);
        let scaleSize = b.size / 100; 

        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rotation);
        ctx.scale(scaleSize, scaleSize);
        ctx.globalAlpha = b.opacity;
        
        ctx.save();
        ctx.scale(Math.cos(wingAngle), 1);
        ctx.drawImage(offCanvas, 0, 0, spriteSize, spriteSize, -125, -125, spriteSize, spriteSize);
        ctx.restore();
        
        ctx.save();
        ctx.scale(Math.cos(-wingAngle), 1);
        ctx.drawImage(offCanvas, spriteSize, 0, spriteSize, spriteSize, -125, -125, spriteSize, spriteSize);
        ctx.restore();

        ctx.restore();
      }
    }

    if (phase >= 2 && phase < 4) {
      let bhT = 0;
      if (phase === 2) {
        bhT = (elapsed - 4500) / 1000;
      } else {
        bhT = 1 - (elapsed - 5500) / 1000;
      }
      
      if (bhT > 0) {
        ctx.save();
        ctx.globalAlpha = easeInOutCubic(bhT);
        ctx.fillStyle = '#00aaff'; 
        ctx.beginPath();
        ctx.arc(cx, cy, 5, 0, Math.PI * 2);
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
      introCanvas.style.willChange = 'auto';
      introCanvas.remove();
      let hideStyle = document.getElementById('intro-hide-style');
      if (hideStyle) hideStyle.remove();
      window.dispatchEvent(new CustomEvent('intro-finished'));
      return;
    }

    requestAnimationFrame(animate);
  }

  document.querySelectorAll('#swup-container, .app-sidebar, #global-theme-toggle').forEach(el => el.style.opacity = '0');
  requestAnimationFrame(animate);

})();
