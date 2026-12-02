// ================= 调试面板控制器 =================
function toggleDebugPanel() {
  if (!ENABLE_DEBUG) return;
  const p = document.getElementById('debug-panel');
  p.classList.toggle('collapsed');
  document.getElementById('debug-toggle-btn').textContent = p.classList.contains('collapsed') ? '[展开]' : '[收起]';
}

function buildDebugLevelOptions() {
  const sel = document.getElementById('debug-level-select');
  if (!sel) return;
  if (gameMode === 'classic') {
    sel.innerHTML = LEVEL_MODES.map((m, i) => `<option value="${i}">经典 第${i}关 (${m})</option>`).join('');
  } else {
    let html = '';
    for (let lv = 1; lv <= 25; lv++) {
      const prof = getInfiniteLevelProfile(lv);
      const tag = prof.isGoldenWave ? '★福利' : (prof.isMilestone ? '★里程碑' : '');
      html += `<option value="${lv}">无限 第${lv}关 (${INF_FORMATIONS[prof.formIdx].name}${tag})</option>`;
    }
    sel.innerHTML = html;
  }
  sel.value = String(level);
}

function syncDebugSelectors() {
  const mSel = document.getElementById('debug-mode-select');
  if (mSel) mSel.value = gameMode;
  buildDebugLevelOptions();
}

function debugSwitchMode(mode) {
  setTitleGameMode(mode, true);
  if (!inGame) {
    document.getElementById('title-screen').style.display = 'none';
    document.getElementById('game-screen').style.display = 'flex';
    inGame = true;
    stopTitleBgm();
  }
  applyGameScreenTheme();
  level = (gameMode === 'infinite') ? 1 : 0;
  paused = false;
  gameOver = false;
  if (gameMode === 'infinite') {
    skills = { eye: 3, shuffle: 2, undo: 2, match: 1, bomb: 1 };
  }
  startLevel();
}

function debugJumpLevel(lv) {
  lv = parseInt(lv, 10);
  if (isNaN(lv)) return;
  if (!inGame) {
    document.getElementById('title-screen').style.display = 'none';
    document.getElementById('game-screen').style.display = 'flex';
    inGame = true;
    stopTitleBgm();
  }
  applyGameScreenTheme();
  level = (gameMode === 'classic') ? Math.max(0, Math.min(10, lv)) : Math.max(1, lv);
  paused = false;
  gameOver = false;
  if (gameMode === 'infinite') {
    skills = {
      eye: Math.max(skills.eye, 2),
      shuffle: Math.max(skills.shuffle, 2),
      undo: Math.max(skills.undo, 2),
      match: Math.max(skills.match, 1),
      bomb: Math.max(skills.bomb, 1)
    };
  }
  startLevel();
}

function debugRefillSkills() {
  skillCap = calcSkillCap();
  SKILL_KEYS.forEach(k => { if (isSkillUnlocked(k)) skills[k] = skillCap; });
  updateSkillUI();
  showToast(`已解锁技能补满至上限 (${skillCap} 次)`);
}

function debugSpendSkills() {
  SKILL_KEYS.forEach(k => { skills[k] = 0; });
  score = Math.max(score, 1000);
  updateHUD();
  updateSkillUI();
  showToast('技能已清零且分数>=1000，可测积分购买');
}

function debugSetTime(sec) {
  if (!inGame || gameOver) return;
  maxTime = Math.max(maxTime, 60);
  timeLeft = sec;
  updateHUD();
  showToast(`剩余时间已设为 ${sec} 秒`);
}

function debugAddScore(n) {
  score += n;
  updateHUD();
  updateSkillUI();
  showToast(`分数 +${n}`);
}

function debugWinLevel() {
  if (!inGame || gameOver) return;
  for (let r = 1; r <= rows; r++) {
    for (let c = 1; c <= cols; c++) {
      if (specialGrid[r][c] !== 3) {
        grid[r][c] = 0;
        specialGrid[r][c] = 0;
      }
    }
  }
  clearFxLayer();
  onLevelClear();
}

function debugTestDeadlock() {
  if (!inGame || gameOver) return;
  for (let r = 1; r <= rows; r++) for (let c = 1; c <= cols; c++) { grid[r][c] = 0; specialGrid[r][c] = 0; }
  grid[1][1] = 1; grid[1][2] = 2;
  checkDeadlock();
}

document.addEventListener('keydown', (e) => {
  if (e.key === '`' || e.key === '~') toggleDebugPanel();
});