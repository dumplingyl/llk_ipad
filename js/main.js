// ================= iPad PWA 独立模式标记 =================
if (window.navigator && window.navigator.standalone) {
  document.body.classList.add('ios-standalone');
}

// ================= 画面等比缩放自适应（1024×768 基准） =================
function updateViewportScale() {
  const vp = document.getElementById('app-viewport');
  if (!vp) return;
  const designW = 1024;
  const designH = 768;
  const winW = window.innerWidth || document.documentElement.clientWidth || designW;
  const winH = window.innerHeight || document.documentElement.clientHeight || designH;
  const scale = Math.min(winW / designW, winH / designH);
  const vpX = Math.round((winW - designW * scale) / 2);
  const vpY = Math.round((winH - designH * scale) / 2);
  vp.style.transform = 'translate(' + vpX + 'px, ' + vpY + 'px) scale(' + scale + ')';
}
updateViewportScale();

// ================= 全局生命周期与窗口监听 =================
window.addEventListener('load', updateViewportScale);
window.addEventListener('orientationchange', () => {
  updateViewportScale();
  setTimeout(updateViewportScale, 150);
});
window.addEventListener('resize', () => {
  updateViewportScale();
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
    if (!inGame) promptResumeSave(_startupSave, null, '放弃存档');
  }, 150);
}