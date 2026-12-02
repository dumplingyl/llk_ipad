// ================= 棋盘背景生成与缓存 =================
const bgCanvas = document.createElement('canvas');
const scaledBgCanvas = document.createElement('canvas');
let scaledBgKey = '';

function drawDefaultLevelPattern(g, lv, W, H) {
  g.save();
  const gr = g.createLinearGradient(0, 0, W, H);
  if (gameMode === 'infinite') {
    gr.addColorStop(0, '#0a1c36');
    gr.addColorStop(0.5, '#122240');
    gr.addColorStop(1, '#081529');
  } else {
    gr.addColorStop(0, '#081a13');
    gr.addColorStop(0.5, '#0e241b');
    gr.addColorStop(1, '#06130e');
  }
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);

  const hueBase = gameMode === 'infinite' ? 185 : 145;
  for (let i = 0; i < 70; i++) {
    const x = (i * 197 + 43) % W;
    const y = (i * 113 + 71) % H;
    const h = (gameMode === 'infinite' && i % 2 === 0) ? 210 : (hueBase + (i % 35));
    g.fillStyle = `hsla(${h}, 60%, 72%, ${(i % 4 + 1) * 0.05})`;
    g.beginPath();
    g.arc(x, y, (i % 3) + 1, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function loadLevelBg(lv) {
  const W = 1280, H = 800;
  bgCanvas.width = W;
  bgCanvas.height = H;
  scaledBgKey = '';
  drawDefaultLevelPattern(bgCanvas.getContext('2d'), lv, W, H);
}

function ensureScaledBg() {
  const boardW = cols * tileW;
  const boardH = rows * tileH;
  const dpr = (typeof canvasDpr === 'number' && canvasDpr > 0) ? canvasDpr : 1;
  const bgKey = `${gameMode}_${level}_${boardW}_${boardH}_${dpr}`;
  if (scaledBgKey !== bgKey && boardW > 0 && boardH > 0) {
    scaledBgCanvas.width = Math.round(boardW * dpr);
    scaledBgCanvas.height = Math.round(boardH * dpr);
    scaledBgCanvas.getContext('2d').drawImage(bgCanvas, 0, 0, scaledBgCanvas.width, scaledBgCanvas.height);
    scaledBgKey = bgKey;
  }
  return { boardW, boardH };
}