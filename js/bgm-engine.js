// ================= 轻量级低功耗 Web Audio 合成引擎 =================
// 注：专为安卓电视低算力环境调优，保持单振荡器包络与 80ms 节拍调度；
// 全局总线仅挂载 1 组低通滤波 + 防削波限幅器，零额外单音开销
let midiMasterBus = null;
let midiSongBus = null;
let midiTimer = null;
let midiIsPlaying = false;
let midiPlaybackToken = 0;
let currentBgmId = 0;
const compiledTrackCache = {};

function getMidiMasterBus() {
  const c = ensureAudioCtx();
  if (!midiMasterBus) {
    const master = c.createGain();
    master.gain.value = 0.72; // 留足多声部叠加余量，防止低音与旋律同时发声时削波破音

    try {
      // 全局温和低通滤波：柔化三角波高频毛刺，音色更温暖
      const warmthFilter = c.createBiquadFilter();
      warmthFilter.type = 'lowpass';
      warmthFilter.frequency.value = 4200;
      warmthFilter.Q.value = 0.6;

      // 全局动态限幅器：防止合奏峰值超过 1.0 产生电流杂音
      const limiter = c.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.knee.value = 12;
      limiter.ratio.value = 6;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.12;

      master.connect(warmthFilter);
      warmthFilter.connect(limiter);
      limiter.connect(c.destination);
    } catch (e) {
      master.connect(c.destination);
    }

    midiMasterBus = { master };
  }
  return midiMasterBus;
}

function midiToFreq(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

// 触发单个乐器音符（全平滑包络，消除台阶式音量跳变导致的电流杂音）
function triggerMidiInstrument(destNode, inst, midi, t0, durSec, vel = 0.8) {
  if (!midi || midi <= 0) return;
  const c = ensureAudioCtx();
  const freq = midiToFreq(midi);
  const safeDur = Math.max(0.05, durSec);

  const osc = c.createOscillator();
  const g = c.createGain();

  let wave = 'triangle';
  let atk = 0.008;
  let rel = 0.08;
  let peak = 0.16 * vel;

  if (inst === 'musicbox' || inst === 'celesta') {
    wave = 'sine';
    atk = 0.005;
    rel = 0.16;
    peak = 0.16 * vel;
    const stopAt = t0 + safeDur + rel;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + atk);
    g.gain.exponentialRampToValueAtTime(0.0008, stopAt);
    g.gain.linearRampToValueAtTime(0.0, stopAt + 0.015);
  } else if (inst === 'flute' || inst === 'ocarina' || inst === 'erhu' || inst === 'violin' || inst === 'harmonica') {
    wave = (inst === 'flute' || inst === 'ocarina') ? 'sine' : 'triangle';
    atk = Math.min(0.048, safeDur * 0.28);
    rel = 0.09;
    peak = (wave === 'sine' ? 0.18 : 0.17) * vel;

    const bendStart = wave === 'sine' ? 0.992 : 0.986;
    osc.frequency.setValueAtTime(freq * bendStart, t0);
    osc.frequency.linearRampToValueAtTime(freq, t0 + 0.04);

    const stopAt = t0 + safeDur + rel;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + atk);
    // 用线性斜坡过渡到持续段末尾，彻底消除原来 setValueAtTime 突变带来的咔哒杂音
    if (safeDur > atk + 0.03) {
      g.gain.linearRampToValueAtTime(peak * 0.85, t0 + safeDur);
    }
    g.gain.exponentialRampToValueAtTime(0.0008, stopAt);
    g.gain.linearRampToValueAtTime(0.0, stopAt + 0.015);
  } else if (inst === 'bass') {
    wave = 'sine';
    atk = 0.025; // 25ms 柔起音，跨过低频单周期，避免低音起音噗嗤声
    rel = 0.09;
    peak = 0.17 * vel;
    const stopAt = t0 + safeDur + rel;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + atk);
    g.gain.linearRampToValueAtTime(peak * 0.72, Math.max(t0 + atk + 0.01, t0 + safeDur));
    g.gain.exponentialRampToValueAtTime(0.0008, stopAt);
    g.gain.linearRampToValueAtTime(0.0, stopAt + 0.015);
  } else {
    // piano / harp / guitar / strings
    wave = 'triangle';
    atk = 0.006;
    rel = 0.10;
    peak = 0.15 * vel;
    const decayMid = t0 + Math.max(atk + 0.015, Math.min(0.18, safeDur * 0.5 + 0.02));
    const stopAt = t0 + safeDur + rel;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + atk);
    g.gain.exponentialRampToValueAtTime(Math.max(0.002, peak * 0.45), decayMid);
    g.gain.exponentialRampToValueAtTime(0.0008, stopAt);
    g.gain.linearRampToValueAtTime(0.0, stopAt + 0.015);
  }

  osc.type = wave;
  if (inst !== 'flute' && inst !== 'ocarina' && inst !== 'erhu' && inst !== 'violin' && inst !== 'harmonica') {
    osc.frequency.setValueAtTime(freq, t0);
  }

  osc.connect(g);
  g.connect(destNode);
  osc.start(t0);
  osc.stop(t0 + safeDur + rel + 0.025);
}

// 触发底鼓/军鼓打击乐
function triggerMidiDrum(destNode, drumType, t0, vel = 0.7) {
  const c = ensureAudioCtx();
  if (drumType === 'kick') {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(112, t0);
    o.frequency.exponentialRampToValueAtTime(42, t0 + 0.08);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.16 * vel, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.15);
    g.gain.linearRampToValueAtTime(0.0, t0 + 0.165);
    o.connect(g); g.connect(destNode);
    o.start(t0); o.stop(t0 + 0.17);
  } else if (drumType === 'snare' || drumType === 'rim') {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(drumType === 'rim' ? 320 : 190, t0);
    o.frequency.exponentialRampToValueAtTime(95, t0 + 0.05);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.06 * vel, t0 + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.07);
    g.gain.linearRampToValueAtTime(0.0, t0 + 0.08);
    o.connect(g); g.connect(destNode);
    o.start(t0); o.stop(t0 + 0.085);
  }
}

// 音名与和弦解析常量
const NOTE_NAME_SEMI = {
  'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5,
  'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11
};
const SCALE_SEMI = [0, 2, 4, 5, 7, 9, 11];

function parseChord(sym) {
  if (!sym || sym === '-') return null;
  const parts = sym.trim().split('/');
  const main = parts[0];
  const m = main.match(/^([A-G][#b]?)(.*)$/);
  if (!m) return null;
  const rootSemi = NOTE_NAME_SEMI[m[1]];
  if (rootSemi === undefined) return null;
  const qual = m[2];

  let intervals = [0, 4, 7];
  if (qual === 'm') intervals = [0, 3, 7];
  else if (qual === '7') intervals = [0, 4, 7, 10];
  else if (qual === 'm7') intervals = [0, 3, 7, 10];
  else if (qual === 'maj7') intervals = [0, 4, 7, 11];
  else if (qual === 'sus4') intervals = [0, 5, 7];
  else if (qual === 'm7b5') intervals = [0, 3, 6, 10];
  else if (qual === 'dim') intervals = [0, 3, 6];

  const bassSemi = (parts[1] && NOTE_NAME_SEMI[parts[1]] !== undefined)
    ? NOTE_NAME_SEMI[parts[1]]
    : rootSemi;

  const bassMidi = 36 + ((bassSemi + 12) % 12);
  const rootMidi = 48 + rootSemi;
  const tones = intervals.map(iv => {
    let n = rootMidi + iv;
    while (n > 69) n -= 12;
    return n;
  });
  return { bass: bassMidi, tones };
}

function parseDurSuffix(s) {
  if (!s) return 1;
  if (s === '-') return 2;
  if (s === '--' || s === '-.') return 3;
  if (s === '---') return 4;
  if (s === '.') return 1.5;
  if (s === '_') return 0.5;
  if (s === '_.' || s === '._') return 0.75;
  if (s === '=') return 0.25;
  if (s === '=.') return 0.375;
  if (s === 't') return 1 / 3;
  return 1;
}

function tokenToNote(tok, baseMidi) {
  let t = tok.trim();
  if (!t) return null;
  let tiedOut = false;
  if (t.endsWith('~')) {
    tiedOut = true;
    t = t.slice(0, -1);
  }
  let graceMidi = 0;
  if (t.includes('>')) {
    const gp = t.split('>');
    const gn = tokenToNote(gp[0], baseMidi);
    if (gn) graceMidi = gn.midi;
    t = gp[1];
  }
  const m = t.match(/^([#b]?)([0-7])([,']*)([\-._=t]*)$/);
  if (!m) return null;
  const acc = m[1] === '#' ? 1 : (m[1] === 'b' ? -1 : 0);
  const deg = parseInt(m[2], 10);
  const octStr = m[3] || '';
  const dur = parseDurSuffix(m[4] || '');

  if (deg === 0) {
    return { midi: 0, dur, tiedOut: false, graceMidi: 0 };
  }
  let oct = 0;
  for (let i = 0; i < octStr.length; i++) {
    if (octStr[i] === "'") oct += 12;
    else if (octStr[i] === ',') oct -= 12;
  }
  const midi = baseMidi + SCALE_SEMI[deg - 1] + acc + oct;
  return { midi, dur, tiedOut, graceMidi };
}

// 将单首曲目的简谱文本编译为按秒排序的时间轴事件（首次播放时编译并缓存）
function compileMidiTrack(track) {
  const secPerBeat = 60 / track.bpm;
  const leadEvents = [];
  const harmEvents = [];
  const bgEvents = [];
  const drumEvents = [];

  let cursorBeats = 0;

  track.order.forEach(step => {
    const secName = typeof step === 'string' ? step : step.sec;
    const sec = track.sections[secName];
    if (!sec) return;

    const leadInst = (typeof step === 'object' && step.lead) || sec.lead || track.leadInst || 'piano';
    const harmInst = (typeof step === 'object' && step.harm) || sec.harm || track.harmInst || 'piano';
    const intensity = (typeof step === 'object' && step.intensity !== undefined) ? step.intensity : (sec.intensity !== undefined ? sec.intensity : 1);
    const drumMode = (typeof step === 'object' && step.drums) || sec.drums || track.drumStyle || 'none';
    const arpInst = track.arpInst || 'piano';

    const mBars = sec.melody.split('|').map(b => b.trim()).filter(Boolean);
    const hBars = sec.harmony ? sec.harmony.split('|').map(b => b.trim()).filter(Boolean) : null;
    const cBars = sec.chords ? sec.chords.split('|').map(b => b.trim()).filter(Boolean) : [];

    mBars.forEach((barStr, bIdx) => {
      let barStart = cursorBeats;
      let barDur = 0;
      const tokens = barStr.split(/\s+/).filter(Boolean);
      tokens.forEach(tok => {
        const n = tokenToNote(tok, track.baseMidi);
        if (!n) return;
        const beatInBar = barDur;
        const vel = (beatInBar < 0.05 ? 0.92 : (Math.abs(beatInBar - 2) < 0.05 ? 0.85 : 0.78)) * (0.85 + 0.15 * intensity);
        leadEvents.push({
          tBeat: barStart + barDur,
          midi: n.midi,
          durBeats: n.dur,
          tiedOut: n.tiedOut,
          graceMidi: n.graceMidi,
          inst: leadInst,
          vel: Math.min(1, vel)
        });
        barDur += n.dur;
      });

      if (hBars && hBars[bIdx]) {
        let hDur = 0;
        const hTokens = hBars[bIdx].split(/\s+/).filter(Boolean);
        hTokens.forEach(tok => {
          const n = tokenToNote(tok, track.baseMidi);
          if (!n) return;
          harmEvents.push({
            tBeat: barStart + hDur,
            midi: n.midi,
            durBeats: n.dur,
            tiedOut: n.tiedOut,
            graceMidi: 0,
            inst: harmInst,
            vel: 0.60
          });
          hDur += n.dur;
        });
      }

      if (cBars.length > 0 && barDur >= 1.5) {
        const chordRaw = cBars[bIdx % cBars.length];
        const subChords = chordRaw.split(',').map(s => s.trim()).filter(Boolean);
        const subDur = barDur / subChords.length;

        subChords.forEach((cName, sIdx) => {
          const ch = parseChord(cName);
          if (!ch) return;
          const st = barStart + sIdx * subDur;

          bgEvents.push({
            tBeat: st,
            midi: ch.bass,
            durBeats: Math.min(subDur * 0.85, 1.6),
            inst: 'bass',
            vel: 0.58 * (0.7 + 0.3 * intensity)
          });

          const stepBeats = 0.5;
          const arpSeq = [ch.bass + 12, ch.tones[0], ch.tones[1], ch.tones[2], ch.tones[1], ch.tones[2], ch.tones[0] + 12, ch.tones[1]];
          const count = Math.floor(subDur / stepBeats);
          for (let k = 0; k < count; k++) {
            const noteM = arpSeq[k % arpSeq.length];
            bgEvents.push({
              tBeat: st + k * stepBeats,
              midi: noteM,
              durBeats: stepBeats * 0.85,
              inst: arpInst,
              vel: (k === 0 ? 0.50 : 0.36) * (0.75 + 0.25 * intensity)
            });
          }
        });
      }

      if (drumMode !== 'none' && intensity >= 0.65 && barDur >= 1.9) {
        drumEvents.push({ tBeat: barStart, drum: 'kick', vel: 0.65 * intensity });
        if (drumMode === 'folk' || drumMode === 'ballad') {
          if (barDur >= 3.5) drumEvents.push({ tBeat: barStart + 2, drum: 'rim', vel: 0.55 * intensity });
        } else if (drumMode === 'epic') {
          if (barDur >= 1.8) drumEvents.push({ tBeat: barStart + 1, drum: 'snare', vel: 0.52 * intensity });
        }
      }

      cursorBeats += barDur;
    });
  });

  function mergeTies(list) {
    for (let i = 0; i < list.length; i++) {
      if (list[i].tiedOut) {
        let j = i + 1;
        while (j < list.length && list[j].midi === 0) j++;
        if (j < list.length && list[j].midi === list[i].midi) {
          list[i].durBeats += list[j].durBeats;
          list[i].tiedOut = list[j].tiedOut;
          list.splice(j, 1);
          i--;
        }
      }
    }
  }
  mergeTies(leadEvents);
  mergeTies(harmEvents);

  const all = [];
  leadEvents.forEach(e => {
    if (e.midi > 0) {
      if (e.graceMidi > 0) {
        all.push({ tSec: Math.max(0, e.tBeat * secPerBeat - 0.05), kind: 'note', midi: e.graceMidi, durSec: 0.05, inst: e.inst, vel: e.vel * 0.72 });
      }
      all.push({ tSec: e.tBeat * secPerBeat, kind: 'note', midi: e.midi, durSec: e.durBeats * secPerBeat * 0.92, inst: e.inst, vel: e.vel });
    }
  });
  harmEvents.forEach(e => {
    if (e.midi > 0) {
      all.push({ tSec: e.tBeat * secPerBeat, kind: 'note', midi: e.midi, durSec: e.durBeats * secPerBeat * 0.92, inst: e.inst, vel: e.vel });
    }
  });
  bgEvents.forEach(e => {
    if (e.midi > 0) {
      all.push({ tSec: e.tBeat * secPerBeat, kind: 'note', midi: e.midi, durSec: e.durBeats * secPerBeat, inst: e.inst, vel: e.vel });
    }
  });
  drumEvents.forEach(e => {
    all.push({ tSec: e.tBeat * secPerBeat, kind: 'drum', drum: e.drum, vel: e.vel });
  });

  all.sort((a, b) => a.tSec - b.tSec);
  return { events: all, totalSec: Math.max(1, cursorBeats * secPerBeat) };
}

// 停止当前合成背景音乐并淡出断开总线
function stopSynthBgm() {
  midiPlaybackToken++;
  midiIsPlaying = false;
  if (midiTimer) {
    clearInterval(midiTimer);
    midiTimer = null;
  }
  if (midiSongBus && audioCtx) {
    const oldBus = midiSongBus;
    midiSongBus = null;
    try {
      const now = audioCtx.currentTime;
      oldBus.gain.cancelScheduledValues(now);
      oldBus.gain.setValueAtTime(oldBus.gain.value, now);
      oldBus.gain.linearRampToValueAtTime(0, now + 0.03);
      setTimeout(() => { try { oldBus.disconnect(); } catch (e) {} }, 50);
    } catch (e) {}
  }
}

// 启动指定曲目的循环调度播放
function startSynthBgm(trackId) {
  stopSynthBgm();
  if (!bgmEnabled) return;
  const track = MIDI_TRACKS[trackId] || MIDI_TRACKS[0];
  if (!track) return;

  const c = ensureAudioCtx();
  const bus = getMidiMasterBus();

  if (!compiledTrackCache[trackId]) {
    compiledTrackCache[trackId] = compileMidiTrack(track);
  }
  const compiled = compiledTrackCache[trackId];
  if (!compiled.events.length) return;

  const token = ++midiPlaybackToken;
  midiIsPlaying = true;

  const songGain = c.createGain();
  songGain.gain.value = 1.0;
  songGain.connect(bus.master);
  midiSongBus = songGain;

  let startTime = c.currentTime + 0.08;
  let loopOffset = 0;
  let nextIdx = 0;
  let waitingResume = (c.state !== 'running');

  function schedulerTick() {
    if (token !== midiPlaybackToken || !bgmEnabled) return;
    if (c.state !== 'running') { waitingResume = true; return; }
    if (waitingResume) {
      waitingResume = false;
      startTime = c.currentTime + 0.08;
      loopOffset = 0;
      nextIdx = 0;
    }

    const lookAhead = c.currentTime + 0.35;
    let safety = 0;
    while (safety < 100) {
      safety++;
      if (nextIdx >= compiled.events.length) {
        nextIdx = 0;
        loopOffset += compiled.totalSec;
      }
      const ev = compiled.events[nextIdx];
      const absTime = startTime + loopOffset + ev.tSec;
      if (absTime > lookAhead) break;

      if (absTime >= c.currentTime - 0.03) {
        const playAt = Math.max(c.currentTime, absTime);
        if (ev.kind === 'note') {
          triggerMidiInstrument(songGain, ev.inst, ev.midi, playAt, ev.durSec, ev.vel);
        } else if (ev.kind === 'drum') {
          triggerMidiDrum(songGain, ev.drum, playAt, ev.vel);
        }
      }
      nextIdx++;
    }
  }

  schedulerTick();
  midiTimer = setInterval(schedulerTick, 80);
}

// 对外提供的标题音乐、局内切曲控制函数
function playTitleBgm() {
  if (!bgmEnabled || inGame) return;
  currentBgmId = 0;
  startSynthBgm(0);
}
function stopTitleBgm() { stopSynthBgm(); }
function pickRandomBgmForLevel() {
  if (MIDI_TRACKS.length <= 1) {
    currentBgmId = 0;
  } else {
    const pool = [];
    for (let i = 1; i < MIDI_TRACKS.length; i++) {
      if (i !== currentBgmId) pool.push(i);
    }
    if (pool.length === 0) pool.push(1);
    currentBgmId = pool[Math.floor(Math.random() * pool.length)];
  }
  if (bgmEnabled && inGame) startSynthBgm(currentBgmId);
}
function stopGameBgm() { stopSynthBgm(); }

function switchMusicInGame() {
  if (!bgmEnabled) return;
  currentBgmId = (currentBgmId + 1) % MIDI_TRACKS.length;
  startSynthBgm(currentBgmId);
  const tr = MIDI_TRACKS[currentBgmId];
  showToast(`♪ 正在播放：《${tr ? tr.name.trim() : ''}》`);
}