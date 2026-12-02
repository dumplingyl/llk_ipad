// ================= 炸弹准星指针（仅桌面浏览器调试时可见） =================
let crosshairCursorCache = null;
function buildCrosshairCursor() {
  if (crosshairCursorCache) return crosshairCursorCache;
  const sz = 32;
  const c = document.createElement('canvas');
  c.width = sz; c.height = sz;
  const g = c.getContext('2d');
  const cx = 16, cy = 16;

  g.lineCap = 'round';
  g.strokeStyle = 'rgba(0, 0, 0, 0.80)';
  g.lineWidth = 4.2;
  g.beginPath();
  g.arc(cx, cy, 10.5, 0, Math.PI * 2);
  g.moveTo(cx, 2); g.lineTo(cx, 8);
  g.moveTo(cx, 24); g.lineTo(cx, 30);
  g.moveTo(2, cy); g.lineTo(8, cy);
  g.moveTo(24, cy); g.lineTo(30, cy);
  g.stroke();

  g.strokeStyle = '#ff4d4f';
  g.lineWidth = 2.2;
  g.beginPath();
  g.arc(cx, cy, 10.5, 0, Math.PI * 2);
  g.moveTo(cx, 2); g.lineTo(cx, 8);
  g.moveTo(cx, 24); g.lineTo(cx, 30);
  g.moveTo(2, cy); g.lineTo(8, cy);
  g.moveTo(24, cy); g.lineTo(30, cy);
  g.stroke();

  g.fillStyle = '#fde047';
  g.strokeStyle = '#b91c1c';
  g.lineWidth = 1.2;
  g.beginPath();
  g.arc(cx, cy, 2.5, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  crosshairCursorCache = `url("${c.toDataURL()}") 16 16, crosshair`;
  return crosshairCursorCache;
}

function setBombMode(on) {
  bombMode = !!on;
  const btn = document.getElementById('skill-btn-bomb');
  if (btn) btn.classList.toggle('active-target', bombMode);
  document.body.style.cursor = bombMode ? buildCrosshairCursor() : 'auto';
}

// ================= 图案资源预加载与单格图标绘制 =================
function preloadMasterTiles() {
  Object.keys(THEMES).forEach(key => {
    const t = THEMES[key];
    if (!t.file) return;
    const img = new Image();
    img.onload = () => {
      themeImgs[key] = img;
      renderThemePreviewIcon(key, img);
      if (inGame && currentTheme === key) {
        lastStaticKey = '';
        renderStaticBoard();
      }
    };
    img.src = `./${t.file}`;
  });
}

function drawTileIcon(targetCtx, id, x, y, w, h) {
  const theme = THEMES[currentTheme] || THEMES.pokemon;
  const img = themeImgs[currentTheme] || themeImgs.pokemon;
  if (!img) return;

  const colsCnt = theme.cols || 7;
  const rowsCnt = theme.rows || 6;
  const idx = (id - 1) % (colsCnt * rowsCnt);
  const col = idx % colsCnt;
  const row = Math.floor(idx / colsCnt);

  const sw = img.width / colsCnt;
  const sh = img.height / rowsCnt;
  const sx = col * sw;
  const sy = row * sh;

  const pad = Math.max(2, Math.floor(Math.min(w, h) * 0.06));
  const availW = w - pad * 2, availH = h - pad * 2;
  const scale = Math.min(availW / sw, availH / sh);
  const drawW = Math.round(sw * scale), drawH = Math.round(sh * scale);
  const drawX = x + Math.round((w - drawW) / 2), drawY = y + Math.round((h - drawH) / 2);

  targetCtx.imageSmoothingEnabled = true;
  targetCtx.imageSmoothingQuality = 'high';
  targetCtx.drawImage(img, sx, sy, sw, sh, drawX, drawY, drawW, drawH);
}

// ================= 双层画布绘图引擎（支持 Retina 2x DPR） =================
let drawCtx = bgCtx;
let lastStaticKey = '';
let lastFxRenderT = 0;
let fxWasActive = false;
let lastTimerScale = -1;
let lastDynamicBgT = 0;
let canvasDpr = 1;
let boardLogicW = 0;
let boardLogicH = 0;

function setTimerBarPct(pct) {
  const scale = Math.max(0, Math.min(1, pct / 100));
  if (Math.abs(scale - lastTimerScale) >= 0.0015 || scale === 0 || scale === 1) {
    lastTimerScale = scale;
    timerBarEl.style.transform = `scaleX(${scale})`;
  }
}

function computeStaticBoardKey() {
  let h = (level * 31 + diffIdx) * 131 + (paused ? 1 : 0) * 7 + (gameOver ? 13 : 0) + (gameMode === 'infinite' ? 97 : 0);
  h = ((h * 31 + boardLogicW) * 31 + boardLogicH) | 0;
  for (let r = 1; r <= rows; r++) {
    const gr = grid[r], sr = specialGrid[r];
    if (!gr || !sr) continue;
    for (let c = 1; c <= cols; c++) {
      h = ((h << 5) - h + gr[c] * 5 + sr[c]) | 0;
    }
  }
  const selKey = selected ? `${selected.r},${selected.c}` : '-';
  return `${h}|${currentTheme}|${selKey}|${!!themeImgs[currentTheme]}`;
}

// 4:3 iPad 屏幕自适应：左右不再留 252px 侧栏空隙，最大化方块触控面积
function resizeCanvas() {
  if (!inGame) return;
  const maxW = Math.max(240, stageWrap.clientWidth - 24);
  const maxH = Math.max(180, stageWrap.clientHeight - 8);
  const cellW = Math.floor(maxW / (cols + 1.12));
  const cellH = Math.floor(maxH / ((rows + 1.12) * 1.06));
  tileW = Math.max(26, Math.min(cellW, cellH, 128));
  tileH = Math.floor(tileW * 1.06);

  offsetX = Math.ceil(tileW * 0.52) + 4;
  offsetY = Math.ceil(tileH * 0.52) + 4;
  const cw = cols * tileW + offsetX * 2;
  const ch = rows * tileH + offsetY * 2;

  boardLogicW = cw;
  boardLogicH = ch;
  canvasDpr = Math.min(window.devicePixelRatio || 1, 2);

  bgCanvasEl.width = Math.round(cw * canvasDpr);
  bgCanvasEl.height = Math.round(ch * canvasDpr);
  fxCanvasEl.width = Math.round(cw * canvasDpr);
  fxCanvasEl.height = Math.round(ch * canvasDpr);

  bgCanvasEl.style.width = cw + 'px';
  bgCanvasEl.style.height = ch + 'px';
  fxCanvasEl.style.width = cw + 'px';
  fxCanvasEl.style.height = ch + 'px';
  boardStage.style.width = cw + 'px';
  boardStage.style.height = ch + 'px';

  scaledBgKey = '';
  lastStaticKey = '';
}

function drawVectorStone(x, y, fw, fh) {
  drawCtx.save();
  const depth = Math.max(3, Math.floor(tileW * 0.07));
  drawCtx.fillStyle = '#263238';
  drawCtx.fillRect(x + depth, y + depth, fw, fh);
  drawCtx.fillStyle = '#687782';
  drawCtx.fillRect(x, y, fw, fh);
  drawCtx.strokeStyle = '#263238';
  drawCtx.lineWidth = 1.5;
  drawCtx.strokeRect(x + 1, y + 1, fw - 2, fh - 2);

  const cx = x + fw / 2, cy = y + fh / 2;
  const s = Math.min(fw, fh) / 78;
  drawCtx.translate(cx, cy);
  drawCtx.lineJoin = 'round';
  drawCtx.lineCap = 'round';
  drawCtx.lineWidth = 2 * s;
  drawCtx.strokeStyle = '#212121';

  drawCtx.fillStyle = '#90a4ae';
  drawCtx.beginPath();
  drawCtx.moveTo(-22 * s, -18 * s); drawCtx.lineTo(8 * s, -24 * s); drawCtx.lineTo(24 * s, -10 * s);
  drawCtx.lineTo(26 * s, 14 * s); drawCtx.lineTo(10 * s, 24 * s); drawCtx.lineTo(-18 * s, 22 * s); drawCtx.lineTo(-26 * s, 4 * s);
  drawCtx.closePath(); drawCtx.fill(); drawCtx.stroke();

  drawCtx.fillStyle = '#cfd8dc';
  drawCtx.beginPath();
  drawCtx.moveTo(-22 * s, -18 * s); drawCtx.lineTo(8 * s, -24 * s); drawCtx.lineTo(2 * s, -4 * s); drawCtx.lineTo(-14 * s, 2 * s);
  drawCtx.closePath(); drawCtx.fill(); drawCtx.stroke();

  drawCtx.fillStyle = '#546e7a';
  drawCtx.beginPath();
  drawCtx.moveTo(24 * s, -10 * s); drawCtx.lineTo(26 * s, 14 * s); drawCtx.lineTo(10 * s, 24 * s); drawCtx.lineTo(4 * s, 6 * s);
  drawCtx.closePath(); drawCtx.fill(); drawCtx.stroke();

  drawCtx.strokeStyle = '#263238';
  drawCtx.lineWidth = 1.5 * s;
  drawCtx.beginPath();
  drawCtx.moveTo(2 * s, -4 * s); drawCtx.lineTo(4 * s, 6 * s); drawCtx.lineTo(-14 * s, 2 * s);
  drawCtx.moveTo(4 * s, 6 * s); drawCtx.lineTo(-6 * s, 16 * s);
  drawCtx.stroke();
  drawCtx.restore();
}

function drawGiftRibbon(x, y, fw, fh) {
  drawCtx.save();
  const rSize = Math.max(15, Math.floor(fw * 0.36));
  drawCtx.beginPath();
  drawCtx.moveTo(x + fw - rSize, y);
  drawCtx.lineTo(x + fw, y + rSize);
  drawCtx.lineTo(x + fw, y + rSize + 7);
  drawCtx.lineTo(x + fw - rSize - 7, y);
  drawCtx.closePath();
  drawCtx.fillStyle = '#ff1744'; drawCtx.fill();
  drawCtx.strokeStyle = '#ffd700'; drawCtx.lineWidth = 1.5; drawCtx.stroke();

  const bx = x + fw - rSize * 0.52;
  const by = y + rSize * 0.52;
  drawCtx.translate(bx, by);
  drawCtx.rotate(Math.PI / 4);
  drawCtx.fillStyle = '#ff5252'; drawCtx.strokeStyle = '#fff'; drawCtx.lineWidth = 1;
  drawCtx.beginPath(); drawCtx.ellipse(-6, 0, 6, 3.5, 0, 0, Math.PI * 2); drawCtx.fill(); drawCtx.stroke();
  drawCtx.beginPath(); drawCtx.ellipse(6, 0, 6, 3.5, 0, 0, Math.PI * 2); drawCtx.fill(); drawCtx.stroke();
  drawCtx.fillStyle = '#ffd700';
  drawCtx.beginPath(); drawCtx.arc(0, 0, 3, 0, Math.PI * 2); drawCtx.fill();
  drawCtx.restore();
}

function drawSingleTile(rPos, cPos, val, sval, isSel, isHintBlink, pal, waveScale = 1, alphaMod = 1, extraShake = { x: 0, y: 0 }) {
  if (waveScale <= 0 || alphaMod <= 0) return;
  const x = Math.round(offsetX + (cPos - 1) * tileW + extraShake.x);
  const y = Math.round(offsetY + (rPos - 1) * tileH + extraShake.y);

  const depth = Math.max(3, Math.floor(tileW * 0.07));
  const fw = tileW - depth;
  const fh = tileH - depth;

  if (alphaMod < 1) {
    drawCtx.save();
    drawCtx.globalAlpha = Math.max(0, alphaMod);
  }

  if (sval === 3) {
    drawVectorStone(x, y, fw, fh);
    if (alphaMod < 1) drawCtx.restore();
    return;
  }

  const eyePhase = isHintBlink ? (Math.floor(performance.now() / 240) % 2) : 0;
  const hiBg = eyePhase === 0 ? '#00d8c8' : '#ffe46b';
  const hiShadow = eyePhase === 0 ? '#007a74' : '#b89600';
  const hiShadowEdge = eyePhase === 0 ? '#004d49' : '#6b5500';

  drawCtx.fillStyle = isHintBlink ? hiShadow : pal.shadow;
  drawCtx.fillRect(x + depth, y + depth, fw, fh);
  drawCtx.strokeStyle = isHintBlink ? hiShadowEdge : pal.shadowEdge;
  drawCtx.lineWidth = 1;
  drawCtx.strokeRect(x + depth, y + depth, fw, fh);

  let faceColor = pal.face;
  if (sval === 1) faceColor = '#fff6b8';
  drawCtx.fillStyle = isSel ? '#9a9a9a' : (isHintBlink ? hiBg : faceColor);
  drawCtx.fillRect(x, y, fw, fh);

  let strokeColor = '#ffffff';
  let strokeW = 2;
  if (isHintBlink) {
    strokeColor = eyePhase === 0 ? '#00ffff' : '#ffd700';
    strokeW = 3.5;
  } else if (isSel) { strokeColor = '#ff6600'; strokeW = 3; }
  else if (sval === 1) { strokeColor = '#ffd700'; strokeW = 2.5; }

  drawCtx.strokeStyle = strokeColor;
  drawCtx.lineWidth = strokeW;
  drawCtx.strokeRect(x + 1, y + 1, fw - 2, fh - 2);

  drawTileIcon(drawCtx, val, x, y, fw, fh);

  if (sval === 1) {
    drawCtx.fillStyle = '#d48800';
    drawCtx.font = 'bold 11px sans-serif';
    drawCtx.fillText('3X', x + fw - 16, y + 12);
  }
  if (sval === 2) {
    drawGiftRibbon(x, y, fw, fh);
  }

  if (alphaMod < 1) drawCtx.restore();
}

function renderStaticBoard() {
  const { boardW, boardH } = ensureScaledBg();
  bgCtx.setTransform(canvasDpr, 0, 0, canvasDpr, 0, 0);
  bgCtx.clearRect(0, 0, boardLogicW, boardLogicH);

  if (paused && !gameOver) {
    bgCtx.fillStyle = '#0c1614';
    bgCtx.fillRect(offsetX, offsetY, boardW, boardH);
    bgCtx.strokeStyle = (gameMode === 'infinite') ? 'rgba(112, 178, 230, 0.28)' : 'rgba(94, 168, 125, 0.26)';
    bgCtx.lineWidth = 2;
    bgCtx.strokeRect(offsetX, offsetY, boardW, boardH);
    lastStaticKey = computeStaticBoardKey();
    return;
  }

  bgCtx.drawImage(scaledBgCanvas, offsetX, offsetY, boardW, boardH);
  bgCtx.strokeStyle = (gameMode === 'infinite') ? 'rgba(112, 178, 230, 0.28)' : 'rgba(94, 168, 125, 0.26)';
  bgCtx.lineWidth = 2;
  bgCtx.strokeRect(offsetX - 1, offsetY - 1, boardW + 2, boardH + 2);

  const pal = getTilePalette(diffIdx, level);
  drawCtx = bgCtx;
  for (let r = 1; r <= rows; r++) {
    for (let c = 1; c <= cols; c++) {
      const val = grid[r][c];
      if (val === 0) continue;
      const isSel = selected && selected.r === r && selected.c === c;
      drawSingleTile(r, c, val, specialGrid[r][c], isSel, false, pal, 1);
    }
  }
  lastStaticKey = computeStaticBoardKey();
}

function renderDynamicBgLayer() {
  const { boardW, boardH } = ensureScaledBg();
  lastStaticKey = '';
  bgCtx.setTransform(canvasDpr, 0, 0, canvasDpr, 0, 0);
  bgCtx.clearRect(0, 0, boardLogicW, boardLogicH);

  if (paused && !gameOver) {
    bgCtx.fillStyle = '#0c1614';
    bgCtx.fillRect(offsetX, offsetY, boardW, boardH);
    return;
  }

  bgCtx.drawImage(scaledBgCanvas, offsetX, offsetY, boardW, boardH);
  bgCtx.strokeStyle = (gameMode === 'infinite') ? 'rgba(112, 178, 230, 0.28)' : 'rgba(94, 168, 125, 0.26)';
  bgCtx.lineWidth = 2;
  bgCtx.strokeRect(offsetX - 1, offsetY - 1, boardW + 2, boardH + 2);

  const pal = getTilePalette(diffIdx, level);
  const now = performance.now();
  const isUrgent = inGame && maxTime > 0 && !paused && !gameOver && ((timeLeft / maxTime <= 0.10) || timeLeft <= 15);
  let waveProgress = 1;
  if (introLock) waveProgress = Math.min(1, (now - introStartT) / 1000);

  drawCtx = bgCtx;
  if (activeShiftTiles) {
    const ease = activeShiftEase;
    for (let i = 0; i < activeShiftTiles.length; i++) {
      const item = activeShiftTiles[i];
      const curR = item.fromR + (item.toR - item.fromR) * ease;
      const curC = item.fromC + (item.toC - item.fromC) * ease;
      drawSingleTile(curR, curC, item.val, item.sval, false, false, pal, 1);
    }
  } else {
    for (let r = 1; r <= rows; r++) {
      for (let c = 1; c <= cols; c++) {
        const val = grid[r][c];
        if (val === 0) continue;

        let tileScale = 1;
        if (introLock) {
          const delay = (r + c) / (rows + cols) * 0.7;
          tileScale = Math.max(0, Math.min(1, (waveProgress - delay) / 0.3));
        }

        const isSel = selected && selected.r === r && selected.c === c;
        let isHintBlink = false;
        let shake = { x: 0, y: 0 };
        if (isUrgent) {
          shake.x = Math.sin(now * 0.018 + r * 1.5 + c * 2.0) * 0.75;
          shake.y = Math.cos(now * 0.018 + r * 2.0 + c * 1.5) * 0.75;
        }

        let alpha = 1;
        if (activeSkillAnim) {
          const prog = (now - activeSkillAnim.startT) / activeSkillAnim.duration;
          if (activeSkillAnim.type === 'match') {
            if ((activeSkillAnim.p1.r === r && activeSkillAnim.p1.c === c) ||
                (activeSkillAnim.p2.r === r && activeSkillAnim.p2.c === c)) {
              isHintBlink = true;
              alpha = Math.max(0, 1 - prog);
            }
          } else if (activeSkillAnim.type === 'bomb') {
            const hit = activeSkillAnim.targets.some(t => t.r === r && t.c === c);
            if (hit) {
              if (prog < 0.4) {
                shake.x += (Math.random() - 0.5) * 7;
                shake.y += (Math.random() - 0.5) * 7;
              } else {
                alpha = 0;
              }
            }
          }
        }

        drawSingleTile(r, c, val, specialGrid[r][c], isSel, isHintBlink, pal, tileScale, alpha, shake);

        if (activeSkillAnim && activeSkillAnim.type === 'bomb') {
          const prog = (now - activeSkillAnim.startT) / activeSkillAnim.duration;
          const hit = activeSkillAnim.targets.some(t => t.r === r && t.c === c);
          if (hit && prog < 0.4) {
            const tx = offsetX + (c - 1) * tileW + shake.x;
            const ty = offsetY + (r - 1) * tileH + shake.y;
            bgCtx.fillStyle = `rgba(255, 255, 255, ${0.85 * (1 - prog / 0.4)})`;
            bgCtx.fillRect(tx, ty, tileW - 4, tileH - 4);
          }
        }
      }
    }
  }

  if (activeSkillAnim) {
    const elapsed = now - activeSkillAnim.startT;
    const progress = Math.min(1, elapsed / activeSkillAnim.duration);

    if (activeSkillAnim.type === 'match' && progress >= 1) {
      if (activeSkillAnim.undoSnap) undoStack.push(activeSkillAnim.undoSnap);
      const p1 = activeSkillAnim.p1, p2 = activeSkillAnim.p2;
      grid[p1.r][p1.c] = 0; specialGrid[p1.r][p1.c] = 0;
      grid[p2.r][p2.c] = 0; specialGrid[p2.r][p2.c] = 0;
      linkPath = null;
      activeSkillAnim = null;
      const lvFactor = (gameMode === 'infinite') ? (1 + level * 0.4) : (level + 1);
      addScore(Math.round(50 * lvFactor), offsetX + (p2.c - 0.5) * tileW, offsetY + (p2.r - 0.5) * tileH, [{ text: '神奇魔棒', color: '#93c5fd' }]);
      updateHUD();
      updateSkillUI();
      if (countRemaining() === 0) onLevelClear();
      else runShiftWithAnimation(currentShiftMode, () => { checkDeadlock(); updateHUD(); updateSkillUI(); saveAutoProgress(); });
    } else if (activeSkillAnim.type === 'bomb') {
      if (progress >= 0.4 && !activeSkillAnim.shattered) {
        activeSkillAnim.shattered = true;
        activeSkillAnim.targets.forEach(pt => {
          const cx = offsetX + (pt.c - 0.5) * tileW;
          const cy = offsetY + (pt.r - 0.5) * tileH;
          for (let k = 0; k < 8; k++) {
            const spd = 2 + Math.random() * 4;
            const a = Math.random() * Math.PI * 2;
            particles.push({
              x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 1.5,
              color: activeSkillAnim.isStone ? '#90a4ae' : '#ffcc00', alpha: 1, size: 3 + Math.random() * 3
            });
          }
        });
      }
      if (progress >= 1) {
        if (activeSkillAnim.undoSnap) undoStack.push(activeSkillAnim.undoSnap);
        const count = activeSkillAnim.targets.length;
        activeSkillAnim.targets.forEach(pt => { grid[pt.r][pt.c] = 0; specialGrid[pt.r][pt.c] = 0; });
        const lastPt = activeSkillAnim.targets[0] || { r: 1, c: 1 };
        activeSkillAnim = null;
        const lvFactor = (gameMode === 'infinite') ? (1 + level * 0.4) : (level + 1);
        addScore(Math.round(count * 25 * lvFactor), offsetX + (lastPt.c - 0.5) * tileW, offsetY + (lastPt.r - 0.5) * tileH, [{ text: '幸运炸弹', color: '#e5989b' }]);
        updateHUD();
        updateSkillUI();
        if (countRemaining() === 0) onLevelClear();
        else runShiftWithAnimation(currentShiftMode, () => { checkDeadlock(); updateHUD(); updateSkillUI(); saveAutoProgress(); });
      }
    }
  }
}

function clearFxLayer() {
  fxCtx.setTransform(canvasDpr, 0, 0, canvasDpr, 0, 0);
  fxCtx.clearRect(0, 0, boardLogicW, boardLogicH);
  fxWasActive = false;
}

function renderFxLayer(dtStep, now) {
  fxCtx.setTransform(canvasDpr, 0, 0, canvasDpr, 0, 0);
  fxCtx.clearRect(0, 0, boardLogicW, boardLogicH);
  if (paused && !gameOver) return;

  if (hintPair && !activeShiftTiles) {
    const a = hintPair[0], b = hintPair[1];
    if (grid[a.r] && grid[a.r][a.c] > 0 && grid[b.r] && grid[b.r][b.c] > 0 && grid[a.r][a.c] === grid[b.r][b.c]) {
      const pal = getTilePalette(diffIdx, level);
      drawCtx = fxCtx;
      drawSingleTile(a.r, a.c, grid[a.r][a.c], specialGrid[a.r][a.c], false, true, pal, 1);
      drawSingleTile(b.r, b.c, grid[b.r][b.c], specialGrid[b.r][b.c], false, true, pal, 1);
      drawCtx = bgCtx;
    }
  }

  if (!activeShiftTiles && hoverTile.r >= 1 && hoverTile.r <= rows && hoverTile.c >= 1 && hoverTile.c <= cols &&
      grid[hoverTile.r] && grid[hoverTile.r][hoverTile.c] > 0 && specialGrid[hoverTile.r][hoverTile.c] !== 3) {
    const isSelHover = selected && selected.r === hoverTile.r && selected.c === hoverTile.c;
    if (!isSelHover) {
      const depth = Math.max(3, Math.floor(tileW * 0.07));
      const hx = Math.round(offsetX + (hoverTile.c - 1) * tileW);
      const hy = Math.round(offsetY + (hoverTile.r - 1) * tileH);
      fxCtx.strokeStyle = '#ffff77';
      fxCtx.lineWidth = 2.5;
      fxCtx.strokeRect(hx + 1, hy + 1, tileW - depth - 2, tileH - depth - 2);
    }
  }

  if (linkPath && linkPath.length >= 2) {
    fxCtx.save();
    fxCtx.strokeStyle = '#ff9900';
    fxCtx.lineWidth = Math.max(5, Math.floor(tileW * 0.11));
    fxCtx.lineCap = 'round';
    fxCtx.lineJoin = 'round';
    fxCtx.beginPath();
    linkPath.forEach((pt, idx) => {
      const px = offsetX + (pt.c - 0.5) * tileW;
      const py = offsetY + (pt.r - 0.5) * tileH;
      idx === 0 ? fxCtx.moveTo(px, py) : fxCtx.lineTo(px, py);
    });
    fxCtx.stroke();
    fxCtx.restore();
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dtStep;
    p.y += p.vy * dtStep;
    p.vy += 0.12 * dtStep;
    p.alpha -= 0.028 * dtStep;
    if (p.alpha <= 0) { particles.splice(i, 1); continue; }
    fxCtx.fillStyle = p.color;
    fxCtx.globalAlpha = Math.max(0, p.alpha);
    fxCtx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
  }

  if (floatingTexts.length > 0) {
    fxCtx.textAlign = 'center';
    const shadowCol = (gameMode === 'infinite') ? '#08182e' : '#082417';
    let lastIsMain = null;
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y += ft.vy * dtStep;

      if (ft.wait > 0) {
        ft.wait -= dtStep;
        continue;
      }

      if (ft.delay > 0) {
        ft.delay -= dtStep;
      } else {
        ft.alpha -= 0.024 * dtStep;
      }
      if (ft.alpha <= 0) { floatingTexts.splice(i, 1); continue; }

      if (ft.isMain !== lastIsMain) {
        fxCtx.font = ft.isMain ? 'bold 26px -apple-system, "PingFang SC", sans-serif' : 'bold 22px -apple-system, "PingFang SC", sans-serif';
        lastIsMain = ft.isMain;
      }
      const tw = fxCtx.measureText(ft.text).width;
      const drawX = Math.max(tw * 0.5 + 8, Math.min(boardLogicW - tw * 0.5 - 8, ft.x));
      const drawY = Math.max(26, Math.min(boardLogicH - 8, ft.y));

      fxCtx.globalAlpha = Math.max(0, ft.alpha);
      fxCtx.fillStyle = shadowCol;
      fxCtx.fillText(ft.text, drawX + 2, drawY + 2);
      fxCtx.fillStyle = ft.color;
      fxCtx.fillText(ft.text, drawX, drawY);
    }
    fxCtx.textAlign = 'left';
  }
  fxCtx.globalAlpha = 1;
}

function gameLoop(now) {
  const dt = Math.min(0.1, Math.max(0, (now - lastTick) / 1000));
  lastTick = now;

  if (inGame && !paused && !gameOver) {
    if (introLock) {
      if (now - introStartT >= 1000) {
        introLock = false;
        lastStaticKey = '';
      }
    } else if (maxTime > 0) {
      timeLeft -= dt;
      if (timeLeft <= 0) {
        timeLeft = 0;
        updateHUD();
        triggerGameOver('时间到！');
      } else {
        setTimerBarPct((timeLeft / maxTime) * 100);
      }
    }

    const isUrgent = maxTime > 0 && ((timeLeft / maxTime <= 0.10) || timeLeft <= 15);
    if (introLock || activeSkillAnim) {
      renderDynamicBgLayer();
    } else if (isUrgent && !activeShiftTiles) {
      if (now - lastDynamicBgT >= 32) {
        lastDynamicBgT = now;
        renderDynamicBgLayer();
      }
    } else if (!activeShiftTiles) {
      const curStatic = computeStaticBoardKey();
      if (curStatic !== lastStaticKey) {
        renderStaticBoard();
      }
    }

    const hasHint = !!(hintPair && grid[hintPair[0].r] && grid[hintPair[0].r][hintPair[0].c] > 0 && grid[hintPair[1].r][hintPair[1].c] > 0);
    const hasHover = !activeShiftTiles && hoverTile.r >= 1 && hoverTile.r <= rows && hoverTile.c >= 1 && hoverTile.c <= cols &&
                     grid[hoverTile.r] && grid[hoverTile.r][hoverTile.c] > 0 && specialGrid[hoverTile.r][hoverTile.c] !== 3;
    const hasFx = hasHint || hasHover || !!linkPath || particles.length > 0 || floatingTexts.length > 0;

    if (hasFx) {
      if (now - lastFxRenderT >= 32) {
        const fxDt = fxWasActive ? Math.min(4, Math.max(0.5, ((now - lastFxRenderT) / 1000) * 60)) : 2;
        lastFxRenderT = now;
        fxWasActive = true;
        renderFxLayer(fxDt, now);
      }
    } else if (fxWasActive) {
      clearFxLayer();
    }
  }
  requestAnimationFrame(gameLoop);
}