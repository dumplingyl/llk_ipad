// ================= iPad PWA 独立模式标记 =================
if (window.navigator && window.navigator.standalone) {
  document.body.classList.add('ios-standalone');
}

// ================= 画面等比缩放自适应（1024×768 最小基准 + 全屏铺满） =================
function updateViewportScale() {
  const vp = document.getElementById('app-viewport');
  if (!vp) return;
  const designW = 1024;
  const designH = 768;
  const winW = window.innerWidth || document.documentElement.clientWidth || designW;
  const winH = window.innerHeight || document.documentElement.clientHeight || designH;
  const scale = Math.min(winW / designW, winH / designH);
  const vpW = Math.ceil(winW / scale);
  const vpH = Math.ceil(winH / scale);
  vp.style.width = vpW + 'px';
  vp.style.height = vpH + 'px';
  vp.style.transform = 'translate(0px, 0px) scale(' + scale + ')';
}
updateViewportScale();

// ================= 全局生命周期与窗口监听 =================
function handleViewportResize() {
  updateViewportScale();
  resizeCanvas();
  if (inGame && !paused && !gameOver) {
    renderStaticBoard();
    clearFxLayer();
  }
}
window.addEventListener('load', handleViewportResize);
window.addEventListener('resize', handleViewportResize);
window.addEventListener('orientationchange', () => {
  handleViewportResize();
  setTimeout(handleViewportResize, 150);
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
window.addEventListener('pagehide', () => {
  // pagehide 是 iOS 杀进程前的最后同步机会：无论是否已切后台，都再兜底同步落盘一次
  if (typeof saveAutoProgress === 'function') saveAutoProgress();
  window.onAppPause();
});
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
document.getElementById('debug-panel').style.display = ENABLE_DEBUG ? '' : 'none';

preloadMasterTiles();
preloadWavSounds();

requestAnimationFrame(gameLoop);

// 注册离线缓存 Service Worker（GitHub Pages HTTPS 下生效）
if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    const hadController = !!navigator.serviceWorker.controller;
    let refreshing = false;

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || refreshing || inGame) return;
      refreshing = true;
      window.location.reload();
    });

    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) reg.update().catch(() => {});
      });
    }).catch(() => {});
  });
}

// 检查是否有上次未完成的局内进度
try { localStorage.removeItem('zzllk_autosave_v5'); } catch (e) {}
const _startupSave = loadLatestAutoSave();
if (_startupSave) {
  setTimeout(() => {
    if (!inGame) promptResumeSave(_startupSave, null, '不玩了', false);
  }, 150);
}