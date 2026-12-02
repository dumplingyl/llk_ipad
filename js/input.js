// ================= iPad 触屏与桌面鼠标通用输入层 =================
function triggerCanvasAt(clientX, clientY) {
  const rect = bgCanvasEl.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const logicW = boardLogicW || bgCanvasEl.width;
  const logicH = boardLogicH || bgCanvasEl.height;
  const x = (clientX - rect.left) * (logicW / rect.width) - offsetX;
  const y = (clientY - rect.top) * (logicH / rect.height) - offsetY;
  const c = Math.floor(x / tileW) + 1;
  const r = Math.floor(y / tileH) + 1;
  handleTileClick(r, c);
}

// 棋盘点按：使用 pointerdown 实现零延迟触控响应（同时兼容桌面鼠标左键）
bgCanvasEl.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (e.pointerType !== 'mouse' && hoverTile.r !== -1) {
    hoverTile = { r: -1, c: -1 };
    lastFxRenderT = 0;
  }
  triggerCanvasAt(e.clientX, e.clientY);
});

// 仅在桌面鼠标移动时显示黄色悬停框，触屏不残留悬停框
bgCanvasEl.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  if (!inGame || paused || gameOver) return;
  const rect = bgCanvasEl.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const logicW = boardLogicW || bgCanvasEl.width;
  const logicH = boardLogicH || bgCanvasEl.height;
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

bgCanvasEl.addEventListener('pointerleave', () => {
  if (hoverTile.r !== -1) {
    hoverTile = { r: -1, c: -1 };
    lastFxRenderT = 0;
  }
});

// ================= iPadOS 15 防误触：禁止页面橡皮筋回弹、双指缩放与双击缩放 =================
document.addEventListener('touchmove', (e) => {
  if (e.target && e.target.closest && e.target.closest('#rank-list')) return;
  e.preventDefault();
}, { passive: false });

document.addEventListener('gesturestart', (e) => {
  e.preventDefault();
});

document.addEventListener('dblclick', (e) => {
  e.preventDefault();
});
```

---

#### 11. `js/main.js`（替换原文件：iOS 音频解锁 + PWA Service Worker 注册 + 状态栏适配）

```js
// ================= iPad PWA 独立模式标记 =================
if (window.navigator && window.navigator.standalone) {
  document.body.classList.add('ios-standalone');
}

// ================= 全局生命周期与窗口监听 =================
window.addEventListener('resize', () => {
  resizeCanvas();
  if (inGame && !paused && !gameOver) {
    renderStaticBoard();
    clearFxLayer();
  }
});

// iPadOS 15 音频解锁：监听 touchend / click / keydown，确认 running 后再移除
function handleFirstAudioUnlock() {
  unlockIosAudio(() => {
    document.removeEventListener('touchend', handleFirstAudioUnlock, true);
    document.removeEventListener('click', handleFirstAudioUnlock, true);
    document.removeEventListener('keydown', handleFirstAudioUnlock, true);
    if (bgmEnabled && !inGame && !midiIsPlaying) {
      playTitleBgm();
    }
  });
}
document.addEventListener('touchend', handleFirstAudioUnlock, true);
document.addEventListener('click', handleFirstAudioUnlock, true);
document.addEventListener('keydown', handleFirstAudioUnlock, true);

// 页面关闭、切后台或从后台切回时自动存档 / 暂停 / 恢复
window.addEventListener('beforeunload', saveAutoProgress);
window.addEventListener('pagehide', () => { window.onAppPause(); });
window.addEventListener('pageshow', () => { if (!document.hidden) window.onAppResume(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    window.onAppPause();
  } else {
    window.onAppResume();
  }
});

// ================= 启动初始化序列 =================
setTitleGameMode('classic', true);
syncDebugSelectors();
if (!ENABLE_DEBUG) document.getElementById('debug-panel').style.display = 'none';

preloadMasterTiles();
preloadWavSounds();

requestAnimationFrame(gameLoop);

// 注册离线缓存 Service Worker（GitHub Pages HTTPS 下生效）
if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// 检查是否有上次未完成的局内进度
try { localStorage.removeItem('zzllk_autosave_v5'); } catch (e) {}
const _startupSave = loadLatestAutoSave();
if (_startupSave) {
  setTimeout(() => {
    if (!inGame) promptResumeSave(_startupSave, null, '放弃存档');
  }, 150);
}