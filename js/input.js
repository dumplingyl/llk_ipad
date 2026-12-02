// ================= iPad 触屏与桌面鼠标通用输入层 =================
let lastBoardTouchAt = 0;

function triggerCanvasAt(clientX, clientY) {
  const rect = bgCanvasEl.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const logicW = boardLogicW || rect.width;
  const logicH = boardLogicH || rect.height;
  const x = (clientX - rect.left) * (logicW / rect.width) - offsetX;
  const y = (clientY - rect.top) * (logicH / rect.height) - offsetY;
  const c = Math.floor(x / tileW) + 1;
  const r = Math.floor(y / tileH) + 1;
  handleTileClick(r, c);
}

// iPad 触屏：touchstart 零延迟响应，并阻止浏览器继续触发模拟鼠标或缩放
bgCanvasEl.addEventListener('touchstart', (e) => {
  lastBoardTouchAt = Date.now();
  if (e.cancelable) e.preventDefault();
  if (hoverTile.r !== -1) {
    hoverTile = { r: -1, c: -1 };
    lastFxRenderT = 0;
  }
  const pt = (e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]);
  if (pt) triggerCanvasAt(pt.clientX, pt.clientY);
}, { passive: false });

// 桌面端鼠标左键支持（触屏 700ms 内忽略模拟 mousedown，避免双触发）
bgCanvasEl.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  if (Date.now() - lastBoardTouchAt < 700) return;
  triggerCanvasAt(e.clientX, e.clientY);
});

// 仅桌面鼠标移动时显示黄色悬停框，触屏不残留悬停框
bgCanvasEl.addEventListener('mousemove', (e) => {
  if (Date.now() - lastBoardTouchAt < 1000) return;
  if (!inGame || paused || gameOver) return;
  const rect = bgCanvasEl.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const logicW = boardLogicW || rect.width;
  const logicH = boardLogicH || rect.height;
  const x = (e.clientX - rect.left) * (logicW / rect.width) - offsetX;
  const y = (e.clientY - rect.top) * (logicH / rect.height) - offsetY;
  const c = Math.floor(x / tileW) + 1;
  const r = Math.floor(y / tileH) + 1;

  if (r >= 1 && r <= rows && c >= 1 && c <= cols && grid[r] && grid[r][c] > 0) {
    if (hoverTile.r !== r || hoverTile.c !== c) {
      hoverTile = { r, c };
      lastFxRenderT = 0;
    }
  } else if (hoverTile.r !== -1) {
    hoverTile = { r: -1, c: -1 };
    lastFxRenderT = 0;
  }
});

bgCanvasEl.addEventListener('mouseleave', () => {
  if (hoverTile.r !== -1) {
    hoverTile = { r: -1, c: -1 };
    lastFxRenderT = 0;
  }
});

// ================= iPadOS 15 防误触：禁止页面橡皮筋回弹、双指缩放与双击缩放 =================
document.addEventListener('touchmove', (e) => {
  if (e.target && e.target.closest && e.target.closest('#rank-list')) return;
  if (e.cancelable) e.preventDefault();
}, { passive: false });

document.addEventListener('gesturestart', (e) => {
  e.preventDefault();
});

document.addEventListener('dblclick', (e) => {
  e.preventDefault();
});