// ================= 标题画面图标预览 =================
function renderThemePreviewIcon(key, img) {
  const cvs = document.querySelector(`#title-theme-opts .theme-preview-icon[data-theme="${key}"]`);
  if (!cvs || !img) return;
  const t = THEMES[key] || {};
  const colsCnt = t.cols || 7;
  const rowsCnt = t.rows || 6;
  const idx = (typeof t.previewIdx === 'number') ? t.previewIdx : 0;
  const col = idx % colsCnt;
  const row = Math.floor(idx / colsCnt);

  const sw = img.width / colsCnt;
  const sh = img.height / rowsCnt;
  const sx = col * sw;
  const sy = row * sh;

  const ctx = cvs.getContext('2d');
  ctx.clearRect(0, 0, cvs.width, cvs.height);
  const scale = Math.min(cvs.width / sw, cvs.height / sh);
  const dw = Math.round(sw * scale);
  const dh = Math.round(sh * scale);
  const dx = Math.round((cvs.width - dw) / 2);
  const dy = Math.round((cvs.height - dh) / 2);
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

// ================= 标题画面选项联动 =================
function setActiveBtn(groupId, idx) {
  const group = document.getElementById(groupId);
  if (!group) return;
  const btns = group.children;
  for (let i = 0; i < btns.length; i++) btns[i].classList.toggle('active', i === idx);
}

function ensureTitleMusicPlaying() {
  if (bgmEnabled && !inGame && !midiIsPlaying) playTitleBgm();
}

function setTitleGameMode(mode, silent = false) {
  gameMode = (mode === 'infinite') ? 'infinite' : 'classic';
  document.body.classList.toggle('mode-infinite', gameMode === 'infinite');
  document.body.classList.toggle('mode-classic', gameMode === 'classic');

  document.getElementById('btn-mode-classic').className =
    'mode-card-btn' + (gameMode === 'classic' ? ' active-classic' : '');
  document.getElementById('btn-mode-infinite').className =
    'mode-card-btn' + (gameMode === 'infinite' ? ' active-infinite' : '');

  if (!silent) { playSFX('select'); ensureTitleMusicPlaying(); }
}

function setTitleDiff(idx) {
  diffIdx = idx;
  setActiveBtn('title-diff-opts', idx);
  playSFX('select');
  ensureTitleMusicPlaying();
}

function setTitleTime(idx) {
  timeOptionIdx = idx;
  setActiveBtn('title-time-opts', idx);
  playSFX('select');
  ensureTitleMusicPlaying();
}

function setTitleTheme(t) {
  currentTheme = t;
  setActiveBtn('title-theme-opts', THEME_ORDER.indexOf(t));
  playSFX('select');
  ensureTitleMusicPlaying();
}

function setTitleBgm(on) {
  bgmEnabled = on;
  document.getElementById('btn-bgm-on').classList.toggle('active', on);
  document.getElementById('btn-bgm-off').classList.toggle('active', !on);
  if (on) playTitleBgm(); else stopTitleBgm();
  playSFX('select');
}

function setTitleSfx(on) {
  sfxEnabled = on;
  document.getElementById('btn-sfx-on').classList.toggle('active', on);
  document.getElementById('btn-sfx-off').classList.toggle('active', !on);
  if (on) playSFX('select');
  ensureTitleMusicPlaying();
}

function applyGameScreenTheme() {
  document.body.classList.toggle('mode-infinite', gameMode === 'infinite');
  document.body.classList.toggle('mode-classic', gameMode === 'classic');
}

// ================= 画面切换（进局、退回标题） =================
function enterGameFresh() {
  clearAutoSave(gameMode);
  playSFX('start');
  stopTitleBgm();
  document.getElementById('title-screen').style.display = 'none';
  document.getElementById('game-screen').style.display = 'flex';
  applyGameScreenTheme();
  inGame = true;
  startNewGame();
}

function enterGame() {
  const saved = loadAutoSave(gameMode);
  if (saved) {
    promptResumeSave(saved, () => enterGameFresh(), '从头玩', true);
    return;
  }
  enterGameFresh();
}

function backToTitle() {
  if (inGame && !gameOver) saveAutoProgress();
  shiftAnimToken++;
  activeShiftTiles = null;
  linkAnimating = false;
  activeSkillAnim = null;
  inGame = false;
  paused = true;
  stopGameBgm();
  document.getElementById('game-screen').style.display = 'none';
  document.getElementById('title-screen').style.display = 'flex';
  if (bgmEnabled) playTitleBgm();
}

// ================= 本机排行榜 =================
function getRanks() {
  try { return JSON.parse(localStorage.getItem('zzllk_ranks') || '[]'); } catch { return []; }
}

function saveRank(sc, diffName, stage, mode = 'classic') {
  if (sc <= 0) return;
  const list = getRanks();
  const d = new Date();
  const dateStr = `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  list.push({ score: sc, diff: diffName, stage, mode, date: dateStr });
  list.sort((a, b) => b.score - a.score);
  localStorage.setItem('zzllk_ranks', JSON.stringify(list.slice(0, 12)));
}

function openRankModal() {
  const list = getRanks();
  const box = document.getElementById('rank-list');
  const scoreCol = (gameMode === 'infinite') ? '#78bef7' : '#e4c665';
  box.innerHTML = list.length ? list.map((r, i) =>
    `<div class="rank-row"><span>#${i + 1} [${r.diff}] ${r.stage} (${r.date})</span><b style="color:${scoreCol}">${r.score} 分</b></div>`
  ).join('') : '<div style="text-align:center;color:#888;padding:24px;">暂无记录</div>';
  document.getElementById('modal-rank').classList.add('show');
}

function clearRanks() {
  localStorage.removeItem('zzllk_ranks');
  openRankModal();
}