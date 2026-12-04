// ================= 核心寻路算法（直线 / 一折 / 两折连通判定） =================
function isEmpty(r, c) {
  return grid[r][c] === 0;
}

// 检查同一行或同一列两点之间是否全为空格
function clearLine(r1, c1, r2, c2) {
  if (r1 === r2) {
    const minC = Math.min(c1, c2), maxC = Math.max(c1, c2);
    for (let c = minC + 1; c < maxC; c++) if (!isEmpty(r1, c)) return false;
    return true;
  }
  if (c1 === c2) {
    const minR = Math.min(r1, r2), maxR = Math.max(r1, r2);
    for (let r = minR + 1; r < maxR; r++) if (!isEmpty(r, c1)) return false;
    return true;
  }
  return false;
}

// 寻找两点之间的最短有效折线路径（包含棋盘外围一圈 0 和 rows+1 / cols+1）
function findPath(r1, c1, r2, c2) {
  if (r1 === r2 && c1 === c2) return null;
  if (grid[r1][c1] === 0 || grid[r1][c1] !== grid[r2][c2]) return null;
  if (specialGrid[r1][c1] === 3 || specialGrid[r2][c2] === 3) return null; // 石块不可消除

  // 0 折直连
  if (clearLine(r1, c1, r2, c2)) return [{ r: r1, c: c1 }, { r: r2, c: c2 }];

  // 1 折直连
  if (isEmpty(r1, c2) && clearLine(r1, c1, r1, c2) && clearLine(r1, c2, r2, c2)) {
    return [{ r: r1, c: c1 }, { r: r1, c: c2 }, { r: r2, c: c2 }];
  }
  if (isEmpty(r2, c1) && clearLine(r1, c1, r2, c1) && clearLine(r2, c1, r2, c2)) {
    return [{ r: r1, c: c1 }, { r: r2, c: c1 }, { r: r2, c: c2 }];
  }

  // 2 折连线：遍历水平/垂直扫描线，选取曼哈顿总距离最短的路径
  let best = null, bestLen = Infinity;
  const dist = pts => pts.slice(0, -1).reduce((s, p, i) => s + Math.abs(p.r - pts[i + 1].r) + Math.abs(p.c - pts[i + 1].c), 0);

  for (let r = 0; r <= rows + 1; r++) {
    if (r === r1 || r === r2) continue;
    if (isEmpty(r, c1) && isEmpty(r, c2) && clearLine(r1, c1, r, c1) && clearLine(r, c1, r, c2) && clearLine(r, c2, r2, c2)) {
      const pts = [{ r: r1, c: c1 }, { r, c: c1 }, { r, c: c2 }, { r: r2, c: c2 }];
      const d = dist(pts);
      if (d < bestLen) { bestLen = d; best = pts; }
    }
  }
  for (let c = 0; c <= cols + 1; c++) {
    if (c === c1 || c === c2) continue;
    if (isEmpty(r1, c) && isEmpty(r2, c) && clearLine(r1, c1, r1, c) && clearLine(r1, c, r2, c) && clearLine(r2, c, r2, c2)) {
      const pts = [{ r: r1, c: c1 }, { r: r1, c }, { r: r2, c }, { r: r2, c: c2 }];
      const d = dist(pts);
      if (d < bestLen) { bestLen = d; best = pts; }
    }
  }
  return best;
}

// 搜索当前棋盘上任意一对可消除方块（用于透视之眼、神奇魔棒与死局检测）
function findAnyValidPair() {
  const pos = [];
  for (let r = 1; r <= rows; r++) {
    for (let c = 1; c <= cols; c++) {
      if (grid[r][c] > 0 && specialGrid[r][c] !== 3) {
        pos.push({ r, c, v: grid[r][c] });
      }
    }
  }
  for (let i = 0; i < pos.length; i++) {
    for (let j = i + 1; j < pos.length; j++) {
      if (pos[i].v === pos[j].v && findPath(pos[i].r, pos[i].c, pos[j].r, pos[j].c)) {
        return [pos[i], pos[j]];
      }
    }
  }
  return null;
}

// ================= 消除后位移与滑动动画 =================
// 判断格子是否属于当前关卡初始阵型内的有效位置
function canOccupyFormationCell(r, c) {
  if (gameMode !== 'infinite' || !currentFormationIdx) return true;
  return isCellInFormation(r, c, currentFormationIdx);
}

function packRowOn(g, sg, r, c1, c2, toStart) {
  let c = c1;
  while (c <= c2) {
    // 跳过阵型自带的留白格，只对连续有效区间单独紧缩
    while (c <= c2 && !canOccupyFormationCell(r, c)) c++;
    if (c > c2) break;
    const segStart = c;
    while (c <= c2 && canOccupyFormationCell(r, c)) c++;
    const segEnd = c - 1;

    const vals = [], svals = [];
    for (let k = segStart; k <= segEnd; k++) {
      if (g[r][k]) { vals.push(g[r][k]); svals.push(sg[r][k]); }
    }
    for (let k = segStart; k <= segEnd; k++) { g[r][k] = 0; sg[r][k] = 0; }
    for (let i = 0; i < vals.length; i++) {
      const tc = toStart ? (segStart + i) : (segEnd - vals.length + 1 + i);
      g[r][tc] = vals[i];
      sg[r][tc] = svals[i];
    }
  }
}

function packColOn(g, sg, c, r1, r2, toStart) {
  let r = r1;
  while (r <= r2) {
    while (r <= r2 && !canOccupyFormationCell(r, c)) r++;
    if (r > r2) break;
    const segStart = r;
    while (r <= r2 && canOccupyFormationCell(r, c)) r++;
    const segEnd = r - 1;

    const vals = [], svals = [];
    for (let k = segStart; k <= segEnd; k++) {
      if (g[k][c]) { vals.push(g[k][c]); svals.push(sg[k][c]); }
    }
    for (let k = segStart; k <= segEnd; k++) { g[k][c] = 0; sg[k][c] = 0; }
    for (let i = 0; i < vals.length; i++) {
      const tr = toStart ? (segStart + i) : (segEnd - vals.length + 1 + i);
      g[tr][c] = vals[i];
      sg[tr][c] = svals[i];
    }
  }
}

// 按关卡 shiftMode 执行棋盘收缩或扩散
function applyLevelShiftOn(g, sg, shiftMode) {
  const midR = Math.floor(rows / 2), midC = Math.floor(cols / 2);
  switch (shiftMode) {
    case 0: break;
    case 1: for (let c = 1; c <= cols; c++) packColOn(g, sg, c, 1, rows, false); break;
    case 2: for (let r = 1; r <= rows; r++) packRowOn(g, sg, r, 1, cols, true); break;
    case 3: for (let c = 1; c <= cols; c++) { packColOn(g, sg, c, 1, midR, true); packColOn(g, sg, c, midR + 1, rows, false); } break;
    case 4: for (let r = 1; r <= rows; r++) { packRowOn(g, sg, r, 1, midC, true); packRowOn(g, sg, r, midC + 1, cols, false); } break;
    case 5: for (let c = 1; c <= cols; c++) { packColOn(g, sg, c, 1, midR, false); packColOn(g, sg, c, midR + 1, rows, true); } break;
    case 6: for (let r = 1; r <= rows; r++) { packRowOn(g, sg, r, 1, midC, false); packRowOn(g, sg, r, midC + 1, cols, true); } break;
    case 7: for (let r = 1; r <= rows; r++) packRowOn(g, sg, r, 1, cols, r <= midR); break;
    case 8: for (let c = 1; c <= cols; c++) packColOn(g, sg, c, 1, rows, c > midC); break;
    case 9: applyLevelShiftOn(g, sg, 3); applyLevelShiftOn(g, sg, 4); break;
    case 10: applyLevelShiftOn(g, sg, 5); applyLevelShiftOn(g, sg, 6); break;
  }
}

// 执行棋盘位移并播放 190ms 缓动滑行动画
function runShiftWithAnimation(shiftMode, onDone) {
  if (shiftMode === 0) { onDone(); return; }

  const trackerG = Array.from({ length: rows + 2 }, (_, r) =>
    Array.from({ length: cols + 2 }, (__, c) =>
      grid[r][c] > 0 ? { val: grid[r][c], sval: specialGrid[r][c], fromR: r, fromC: c } : 0
    )
  );
  const trackerSG = Array.from({ length: rows + 2 }, () => Array(cols + 2).fill(0));

  applyLevelShiftOn(trackerG, trackerSG, shiftMode);

  let anyMoved = false;
  const animTiles = [];
  for (let r = 1; r <= rows; r++) {
    for (let c = 1; c <= cols; c++) {
      const item = trackerG[r][c];
      grid[r][c] = item ? item.val : 0;
      specialGrid[r][c] = item ? item.sval : 0;
      if (item) {
        if (item.fromR !== r || item.fromC !== c) anyMoved = true;
        animTiles.push({ val: item.val, sval: item.sval, fromR: item.fromR, fromC: item.fromC, toR: r, toC: c });
      }
    }
  }

  if (!anyMoved) { onDone(); return; }

  const token = ++shiftAnimToken;
  const duration = 190;
  let elapsed = 0;
  let prevT = performance.now();
  activeShiftTiles = animTiles;
  activeShiftEase = 0;

  function step(now) {
    if (token !== shiftAnimToken || !inGame) {
      activeShiftTiles = null;
      linkAnimating = false;
      return;
    }
    const dt = Math.min(50, Math.max(0, now - prevT));
    prevT = now;
    if (!paused && !gameOver) elapsed += dt;
    const t = Math.min(1, elapsed / duration);
    activeShiftEase = 1 - Math.pow(1 - t, 3);
    renderDynamicBgLayer();
    if (t < 1) {
      requestAnimationFrame(step);
    } else {
      activeShiftTiles = null;
      activeShiftEase = 1;
      lastStaticKey = '';
      renderStaticBoard();
      onDone();
    }
  }
  requestAnimationFrame(step);
}

// ================= 无限模式阵型与波浪难度参数 =================
function isCellInFormation(r, c, formIdx) {
  const midR = (rows + 1) / 2;
  const midC = (cols + 1) / 2;
  switch (formIdx) {
    case 0: return true;
    case 1:
      return !(Math.abs(r - midR) < Math.max(1.2, rows * 0.20) && Math.abs(c - midC) < Math.max(2.0, cols * 0.25));
    case 2:
      return Math.abs(c - midC) >= 1.1;
    case 3:
      return Math.abs(r - midR) >= 0.8;
    case 4:
      return !((r === 1 || r === rows) && (c <= 2 || c >= cols - 1)) &&
             !((r === 2 || r === rows - 1) && (c === 1 || c === cols));
    case 5:
      return !(Math.abs(r - midR) <= 1.2 && (c === 1 || c === cols || (cols >= 14 && (c === 2 || c === cols - 1))));
    case 6:
      return Math.abs(r - midR) >= 0.7 && Math.abs(c - midC) >= 0.9;
    case 7:
      return !(Math.abs(r - midR) <= 1.0 && (Math.abs(c - midC * 0.5) <= 1.1 || Math.abs(c - (cols + 1 - midC * 0.5)) <= 1.1));
    default: return true;
  }
}

// 计算无限模式每一关的阵型、移动方式、障碍石块与时间预算
function getInfiniteLevelProfile(lv) {
  const wave = (lv - 1) % 5;
  const cycle = Math.floor((lv - 1) / 5);

  const formOrder = [0, 1, 2, 4, 3, 5, 6, 7];
  let formIdx = 0;
  if (wave === 0) formIdx = formOrder[(cycle * 2 + 1) % formOrder.length];
  else if (wave === 1) formIdx = 0;
  else if (wave === 2) formIdx = formOrder[(cycle * 3 + 2) % formOrder.length];
  else if (wave === 3) formIdx = formOrder[(cycle * 2 + 4) % formOrder.length];
  else formIdx = (cycle % 2 === 0) ? 0 : 1;

  let shiftMode = 0;
  if (wave === 0) shiftMode = (lv === 1) ? 0 : ((cycle % 2) + 1);
  else if (wave === 1) shiftMode = 3 + (cycle % 4);
  else if (wave === 2) shiftMode = 1 + (cycle % 4);
  else if (wave === 3) shiftMode = 7 + (cycle % 4);
  else shiftMode = 5 + ((cycle * 2) % 6);

  let stoneCount = 0;
  if (wave === 1 && lv >= 2) stoneCount = 2;
  else if (wave === 3) stoneCount = (diffIdx >= 1 && lv >= 9) ? 4 : 2;
  else if (wave === 4) stoneCount = (diffIdx >= 1 && lv >= 10) ? 4 : 2;

  const isGoldenWave = (wave === 2);
  const isMilestone = (wave === 4);

  const cfg = DIFFICULTIES[diffIdx];
  const minTypes = Math.max(12, Math.floor(cfg.types * 0.65));
  const typesCount = Math.min(42, Math.max(minTypes, Math.min(cfg.types, minTypes + cycle * 3 + wave)));

  const tc = INF_TIME_CONFIGS[timeOptionIdx] || INF_TIME_CONFIGS[0];
  let levelTime = 0;
  if (tc.start > 0) {
    levelTime = Math.max(tc.min, tc.start - (lv - 1) * tc.step);
  }

  return { wave, cycle, formIdx, shiftMode, stoneCount, isGoldenWave, isMilestone, typesCount, levelTime };
}

// ================= 棋盘生成与洗牌 =================
function shuffleArray(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
}

// 初始化或重排棋盘（keepRemaining=true 时只洗牌场上现存方块）
function initBoard(keepRemaining = false) {
  const cfg = DIFFICULTIES[diffIdx];
  cols = cfg.cols;
  rows = cfg.rows;

  if (!keepRemaining) {
    grid = Array.from({ length: rows + 2 }, () => Array(cols + 2).fill(0));
    specialGrid = Array.from({ length: rows + 2 }, () => Array(cols + 2).fill(0));

    let stoneCount = 0;
    let formIdx = 0;
    let typesCount = cfg.types;
    let goldenPairs = 0;
    let giftPairs = 0;

    if (gameMode === 'classic') {
      currentShiftMode = level;
      currentFormationIdx = 0;
      if (diffIdx >= 1 && level >= 6) {
        stoneCount = (diffIdx >= 2 && level >= 9) ? 4 : 2;
      }
      if (level >= 2) goldenPairs = (level >= 4) ? 2 : 1;
      if (level >= 4) giftPairs = 1;
    } else {
      const prof = getInfiniteLevelProfile(level);
      currentShiftMode = prof.shiftMode;
      currentFormationIdx = prof.formIdx;
      formIdx = prof.formIdx;
      stoneCount = prof.stoneCount;
      typesCount = prof.typesCount;
      goldenPairs = prof.isGoldenWave ? 4 : (level >= 2 ? 2 : 1);
      giftPairs = prof.isGoldenWave ? 2 : 1;
    }

    const activeCoords = [];
    for (let r = 1; r <= rows; r++) {
      for (let c = 1; c <= cols; c++) {
        if (isCellInFormation(r, c, formIdx)) activeCoords.push({ r, c });
      }
    }

    const stoneCoords = new Set();
    if (stoneCount > 0) {
      let tries = 0;
      while (stoneCoords.size < stoneCount && tries < 120) {
        tries++;
        const rr = 2 + Math.floor(Math.random() * (rows - 2));
        const cc = 2 + Math.floor(Math.random() * (cols - 2));
        if (isCellInFormation(rr, cc, formIdx)) stoneCoords.add(`${rr},${cc}`);
      }
    }

    const normalCoords = [];
    for (let i = 0; i < activeCoords.length; i++) {
      const p = activeCoords[i];
      if (stoneCoords.has(`${p.r},${p.c}`)) {
        specialGrid[p.r][p.c] = 3;
        grid[p.r][p.c] = 999;
      } else {
        normalCoords.push(p);
      }
    }
    if (normalCoords.length % 2 !== 0) normalCoords.pop();

    const pool = [];
    for (let i = 0; i < normalCoords.length / 2; i++) {
      const t = (i % typesCount) + 1;
      pool.push(t, t);
    }
    shuffleArray(pool);

    const specialTags = Array(normalCoords.length).fill(0);
    let sPtr = 0;
    for (let k = 0; k < goldenPairs && sPtr + 1 < specialTags.length; k++) {
      specialTags[sPtr++] = 1;
      specialTags[sPtr++] = 1;
    }
    for (let k = 0; k < giftPairs && sPtr + 1 < specialTags.length; k++) {
      specialTags[sPtr++] = 2;
      specialTags[sPtr++] = 2;
    }
    shuffleArray(specialTags);

    for (let i = 0; i < normalCoords.length; i++) {
      const p = normalCoords[i];
      grid[p.r][p.c] = pool[i];
      specialGrid[p.r][p.c] = specialTags[i];
    }
  }

  // 保证生成或重排后棋盘必定有解
  let tries = 0;
  while ((!findAnyValidPair() || keepRemaining) && tries < 60) {
    keepRemaining = false;
    const remVals = [], remSpecials = [], coords = [];
    for (let r = 1; r <= rows; r++) {
      for (let c = 1; c <= cols; c++) {
        if (grid[r][c] > 0 && specialGrid[r][c] !== 3) {
          remVals.push(grid[r][c]);
          remSpecials.push(specialGrid[r][c]);
          coords.push({ r, c });
        }
      }
    }
    shuffleArray(remVals);
    for (let i = 0; i < coords.length; i++) {
      grid[coords[i].r][coords[i].c] = remVals[i];
      specialGrid[coords[i].r][coords[i].c] = remSpecials[i];
    }
    tries++;
  }
}

// 统计场上剩余可消除普通方块数（不含障碍石块）
function countRemaining() {
  let cnt = 0;
  for (let r = 1; r <= rows; r++) {
    for (let c = 1; c <= cols; c++) {
      if (grid[r][c] > 0 && specialGrid[r][c] !== 3) cnt++;
    }
  }
  return cnt;
}