// ================= Web Audio 上下文与短音效管理 =================
let audioCtx = null;

// 获取或唤醒全局 AudioContext（兼容 iPadOS 'suspended' 与 'interrupted' 双状态）
function ensureAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state !== 'running') {
    try { audioCtx.resume(); } catch (e) {}
  }
  return audioCtx;
}

// iOS Safari 专属手势静音脉冲解锁（在 touchend / click 内调用）
function unlockIosAudio(onUnlocked) {
  const c = ensureAudioCtx();
  try {
    const buf = c.createBuffer(1, 1, 22050);
    const src = c.createBufferSource();
    src.buffer = buf;
    src.connect(c.destination);
    src.start(0);
  } catch (e) {}

  if (c.state === 'running') {
    if (onUnlocked) onUnlocked();
    return true;
  }
  if (typeof c.resume === 'function') {
    c.resume().then(() => {
      if (c.state === 'running' && onUnlocked) onUnlocked();
    }).catch(() => {});
  }
  return false;
}

// 简易单音合成（保底音效）
function playTone(freq, dur, type = 'sine', vol = 0.15) {
  try {
    const c = ensureAudioCtx();
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    gain.gain.setValueAtTime(vol, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur);
  } catch (e) {}
}

// 17 个内置音效文件名（位于 assets/sounds/）
const SFX_NAMES = [
  'select', 'start', 'match', 'same_bad', 'bad', 'hint', 'shuffle', 'undo',
  'win1', 'win2', 'win3', 'lose', 'exit', 'pause', 'rank',
  'magic', 'bomb'
];
const sfxBuffers = {};
const wavFallback = {};

function dataUrlToArrayBuffer(dataUrl) {
  const b64 = dataUrl.split(',')[1] || '';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

function preloadWavSounds() {
  const c = ensureAudioCtx();
  if (window.EMBEDDED_WAVS) {
    Object.keys(window.EMBEDDED_WAVS).forEach(name => {
      const dataUrl = window.EMBEDDED_WAVS[name];
      try {
        const ab = dataUrlToArrayBuffer(dataUrl);
        c.decodeAudioData(
          ab,
          (decoded) => { sfxBuffers[name] = decoded; },
          () => { wavFallback[name] = new Audio(dataUrl); }
        );
      } catch (e) {}
    });
    return;
  }

  SFX_NAMES.forEach(name => {
    const path = `./assets/sounds/${name}.wav`;

    const loadAudioTagFallback = () => {
      const a = new Audio(path);
      a.preload = 'auto';
      a.addEventListener('canplaythrough', () => {
        if (!wavFallback[name]) wavFallback[name] = a;
      }, { once: true });
    };

    if (window.location && window.location.protocol === 'file:') {
      loadAudioTagFallback();
      return;
    }

    fetch(path)
      .then(res => { if (!res.ok) throw new Error('load fail'); return res.arrayBuffer(); })
      .then(ab => c.decodeAudioData(ab, (decoded) => { sfxBuffers[name] = decoded; }, loadAudioTagFallback))
      .catch(loadAudioTagFallback);
  });
}

function playSFX(name, pitchScale = 1.0) {
  if (!sfxEnabled) return;
  if (sfxBuffers[name]) {
    try {
      const c = ensureAudioCtx();
      const src = c.createBufferSource();
      src.buffer = sfxBuffers[name];
      src.playbackRate.value = pitchScale;
      const g = c.createGain();
      g.gain.value = 0.85;
      src.connect(g);
      g.connect(c.destination);
      src.start(0);
      return;
    } catch (e) {}
  }
  if (wavFallback[name] && pitchScale === 1.0) {
    try { wavFallback[name].cloneNode().play().catch(() => {}); return; } catch (e) {}
  }

  switch (name) {
    case 'select':   playTone(520 * pitchScale, 0.06, 'triangle', 0.12); break;
    case 'start':    [523, 659, 784].forEach((f, i) => setTimeout(() => playTone(f, 0.14, 'triangle', 0.16), i * 70)); break;
    case 'hint':     playTone(620, 0.07, 'triangle', 0.12); break;
    case 'shuffle':  playTone(440, 0.08, 'triangle', 0.12); break;
    case 'undo':     playTone(660, 0.05, 'triangle', 0.13); setTimeout(() => playTone(494, 0.09, 'triangle', 0.13), 45); break;
    case 'match':    playTone(660 * pitchScale, 0.08, 'sine', 0.16); setTimeout(() => playTone(880 * pitchScale, 0.12, 'sine', 0.16), 55); break;
    case 'same_bad': playTone(310, 0.08, 'square', 0.10); setTimeout(() => playTone(210, 0.14, 'square', 0.11), 85); break;
    case 'bad':      playTone(180, 0.10, 'sawtooth', 0.09); break;
    case 'exit':     playTone(480, 0.07, 'sine', 0.13); setTimeout(() => playTone(340, 0.11, 'sine', 0.13), 65); break;
    case 'pause':    playTone(580, 0.05, 'sine', 0.12); setTimeout(() => playTone(580, 0.05, 'sine', 0.10), 75); break;
    case 'rank':     playTone(784, 0.08, 'sine', 0.13); setTimeout(() => playTone(988, 0.12, 'sine', 0.13), 60); break;
    case 'win1':     [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => playTone(f, 0.16, 'triangle', 0.17), i * 90)); break;
    case 'win2':     [587, 740, 880, 1175].forEach((f, i) => setTimeout(() => playTone(f, 0.16, 'triangle', 0.17), i * 90)); break;
    case 'win3':     [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => playTone(f, 0.22, 'triangle', 0.19), i * 95)); break;
    case 'lose':     [380, 320, 260, 180].forEach((f, i) => setTimeout(() => playTone(f, 0.22, 'sawtooth', 0.14), i * 130)); break;
    case 'magic':
      [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => playTone(f, 0.20, 'sine', 0.16), i * 45));
      break;
    case 'bomb':
      playTone(130, 0.40, 'sawtooth', 0.35);
      setTimeout(() => playTone(70, 0.50, 'square', 0.30), 60);
      break;
  }
}