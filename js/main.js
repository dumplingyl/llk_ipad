// ================= 全局生命周期与窗口监听 =================
window.addEventListener('resize', () => {
  resizeCanvas();
  if (inGame && !paused && !gameOver) {
    renderStaticBoard();
    clearFxLayer();
  }
});

// 电脑浏览器首次交互时自动解锁 AudioContext 并续播标题音乐
['pointerdown', 'mousedown', 'keydown'].forEach(evt => {
  document.addEventListener(evt, () => {
    ensureAudioCtx();
    if (bgmEnabled && !inGame && !midiIsPlaying) playTitleBgm();
  }, { once: true });
});

// 页面关闭或切后台时自动存档/静音
window.addEventListener('beforeunload', saveAutoProgress);
window.addEventListener('pagehide', () => { window.onAppPause(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    window.onAppPause();
  } else {
    window.onAppResume();
  }
});

// ================= 启动初始化序列 =================
// 1. 恢复上次选用的鼠标荧光指针样式
try {
  const savedCur = parseInt(localStorage.getItem('zzllk_cursor') || '0', 10);
  setTitleCursor(isNaN(savedCur) ? 0 : Math.max(0, Math.min(3, savedCur)), true);
} catch (e) {
  setTitleCursor(0, true);
}

// 2. 初始化标题主题（经典黄绿）并同步调试下拉框
setTitleGameMode('classic', true);
syncDebugSelectors();
if (!ENABLE_DEBUG) document.getElementById('debug-panel').style.display = 'none';

// 3. 预加载 4 套方块图集与 17 个 WAV 音效
preloadMasterTiles();
preloadWavSounds();

// 4. 播放标题背景音乐并启动主循环
playTitleBgm();
requestAnimationFrame(gameLoop);

// 5. 清理旧版单档键，并检查是否有上次未完成的局内进度
try { localStorage.removeItem('zzllk_autosave_v5'); } catch (e) {}
const _startupSave = loadLatestAutoSave();
if (_startupSave) {
  setTimeout(() => {
    if (!inGame) promptResumeSave(_startupSave, null, '放弃存档');
  }, 150);
}