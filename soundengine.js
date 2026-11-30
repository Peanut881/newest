# `js/audio/soundEngine.js` — Web Audio 賽博龐克動態配樂與合成音效

請建立資料夾 **`js/audio/`** 並於其中建立 **`soundEngine.js`**：

```javascript
/* =========================================================================
   Web Audio API 賽博龐克多場景動態配樂與合成音效引擎
   ========================================================================= */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this.bgmFilter = null;

    this.muted = false;
    this.started = false;
    this.currentTrack = 'lobby'; // 'lobby' | 'game' | 'gameover' | 'victory'
    this.isMuffled = false;
    this.intensity = 0; // 0 = 正常, 1 = 加速/辣椒狂飆
    this.hypeLevel = 1; // 1~5 夜店派對狂熱等級

    this.seqTimer = null;
    this.stepIdx = 0;
    this.lastBoostTick = 0;
    this.lastHoverTime = 0;
    this.onTrackStateChange = null;
  }

  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.85;
      this.masterGain.connect(this.ctx.destination);

      this.bgmFilter = this.ctx.createBiquadFilter();
      this.bgmFilter.type = 'lowpass';
      this.bgmFilter.frequency.value = 2200;

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.42;
      this.bgmFilter.connect(this.bgmGain);
      this.bgmGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.72;
      this.sfxGain.connect(this.masterGain);
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.started && this.ctx) {
      this.started = true;
      this.startSequencer();
      this.notifyTrackUI();
    }
  }

  setMuted(m) {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.04);
    }
    this.notifyTrackUI();
  }

  setTrack(track) {
    if (this.currentTrack === track && this.seqTimer) return;
    this.currentTrack = track;
    this.stepIdx = 0;
    this.updateFilterTarget();
    if (this.started) this.startSequencer();
    this.notifyTrackUI();
  }

  setMuffled(muffled) {
    this.isMuffled = muffled;
    this.updateFilterTarget();
  }

  setIntensity(val) {
    if (Math.abs(this.intensity - val) < 0.05) return;
    this.intensity = val;
    this.updateFilterTarget();
  }

  setHypeLevel(lv) {
    if (this.hypeLevel === lv) return;
    this.hypeLevel = lv;
    this.updateFilterTarget();
  }

  updateFilterTarget() {
    if (!this.bgmFilter || !this.ctx) return;
    let freq = 2600;
    if (this.isMuffled) {
      freq = 420;
    } else if (this.currentTrack === 'game') {
      const hypeBonus = (this.hypeLevel - 1) * 650;
      freq = (this.intensity > 0.5 ? 5800 : 3200) + hypeBonus;
    } else if (this.currentTrack === 'lobby') {
      freq = 1850;
    } else {
      freq = 1550;
    }
    this.bgmFilter.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.14);
  }

  notifyTrackUI() {
    if (this.onTrackStateChange) {
      this.onTrackStateChange(this.currentTrack, this.started && !this.muted);
    }
  }

  midiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  startSequencer() {
    if (this.seqTimer) clearInterval(this.seqTimer);
    const bpmMap = { lobby: 92, game: 132, gameover: 82, victory: 108 };
    const bpm = bpmMap[this.currentTrack] || 100;
    const stepMs = (60 / bpm / 4) * 1000;
    this.seqTimer = setInterval(() => this.tickStep(), stepMs);
  }

  playSynthNote(freq, dur, type = 'sawtooth', vol = 0.08, filterFreq = 2600, detune = 0) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (detune) osc.detune.setValueAtTime(detune, now);

    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(filterFreq, now);
    filt.frequency.exponentialRampToValueAtTime(Math.max(220, filterFreq * 0.35), now + dur);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(filt);
    filt.connect(gain);
    gain.connect(this.bgmFilter);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playKick(vol = 0.24) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.14);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.bgmFilter);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playNoiseDrum(dur = 0.08, hpFreq = 2600, vol = 0.09) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const bufSize = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filt = this.ctx.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.value = hpFreq;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filt);
    filt.connect(gain);
    gain.connect(this.bgmFilter);
    src.start(now);
  }

  tickStep() {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const s = this.stepIdx;
    const bar = Math.floor(s / 16) % 4;
    const step = s % 16;
    this.stepIdx++;

    if (this.currentTrack === 'lobby') {
      // 大廳音樂（92 BPM 迷幻暗黑 Synthwave）
      const roots = [38, 36, 33, 35]; // D2, C2, A1, B1
      const root = roots[bar];
      if (step % 2 === 0) {
        this.playSynthNote(this.midiToFreq(root), 0.28, 'sawtooth', 0.11, 780);
      }
      if (step === 0) {
        this.playSynthNote(this.midiToFreq(root + 12), 1.9, 'sawtooth', 0.045, 1100, -7);
        this.playSynthNote(this.midiToFreq(root + 19), 1.9, 'triangle', 0.045, 1300, 7);
      }
      if (step === 0 || step === 8) this.playKick(0.18);
      if (step === 4 || step === 12) this.playNoiseDrum(0.09, 1800, 0.045);
      const arp = [12, 15, 19, 24, 19, 15, 12, 19];
      if (step % 2 === 1) {
        const note = root + 12 + arp[Math.floor(step / 2) % arp.length];
        this.playSynthNote(this.midiToFreq(note), 0.24, 'triangle', 0.055, 2400);
      }
    } else if (this.currentTrack === 'game') {
      // 遊戲內音樂（132 BPM 高燃 Darksynth 戰鬥夜店電音）
      const roots = [42, 38, 40, 37]; // F#2, D2, E2, C#2
      const root = roots[bar];

      const bassNote = step % 4 === 3 ? root + 12 : root;
      this.playSynthNote(this.midiToFreq(bassNote), 0.11, 'sawtooth', 0.115, 1200 + this.hypeLevel * 220);

      if (step % 4 === 0) this.playKick(0.28);
      if (step === 4 || step === 12) this.playNoiseDrum(0.11, 1400, 0.11);
      if (step % 2 === 1) this.playNoiseDrum(0.04, 6200, 0.045);

      const leadBars = [
        [66, -1, 69, -1, 73, -1, 71, 69, 66, -1, 64, -1, 66, -1, 69, -1],
        [62, -1, 66, -1, 69, -1, 73, 71, 69, -1, 66, -1, 62, -1, 64, -1],
        [64, -1, 68, -1, 71, -1, 76, 73, 71, -1, 68, -1, 64, -1, 68, -1],
        [61, -1, 65, -1, 68, -1, 73, -1, 76, -1, 73, 71, 68, -1, 65, -1]
      ];
      const leadNote = leadBars[bar][step];
      if (leadNote > 0) {
        this.playSynthNote(this.midiToFreq(leadNote), 0.19, 'square', 0.085, 3200, 5);
        if (this.intensity > 0.5 || this.hypeLevel >= 3) {
          this.playSynthNote(this.midiToFreq(leadNote + 12), 0.14, 'sawtooth', 0.052, 4600, -5);
        }
      }
      if (this.hypeLevel >= 4 && (step === 2 || step === 6 || step === 10 || step === 14)) {
        this.playSynthNote(this.midiToFreq(root + 24), 0.12, 'triangle', 0.06, 4800, 8);
        this.playNoiseDrum(0.05, 5200, 0.05);
      }
      if (this.hypeLevel >= 5 && step % 2 === 0) {
        this.playSynthNote(this.midiToFreq(root + 31), 0.08, 'sine', 0.045, 5500);
      }
    } else if (this.currentTrack === 'victory') {
      // 破紀錄結算音樂（108 BPM 賽博凱旋電音）
      const roots = [48, 53, 55, 52]; // C3, F3, G3, E3
      const root = roots[bar];
      if (step % 4 === 0) this.playKick(0.2);
      if (step === 4 || step === 12) this.playNoiseDrum(0.09, 2200, 0.07);
      if (step % 2 === 0) this.playSynthNote(this.midiToFreq(root - 12), 0.22, 'sawtooth', 0.09, 1400);
      const mel = [0, 4, 7, 12, 16, 12, 7, 4];
      if (step % 2 === 0) {
        this.playSynthNote(this.midiToFreq(root + 12 + mel[(step / 2) % mel.length]), 0.22, 'triangle', 0.08, 3800);
      }
    } else {
      // 一般結算音樂（82 BPM 賽博霓虹雨夜尾奏）
      const roots = [45, 41, 40, 38]; // A2, F2, E2, D2
      const root = roots[bar];
      if (step === 0) {
        this.playSynthNote(this.midiToFreq(root), 2.1, 'triangle', 0.1, 880);
        this.playSynthNote(this.midiToFreq(root + 12), 2.0, 'sine', 0.06, 1200);
      }
      const rainNotes = [72, -1, 69, -1, 67, -1, 64, -1, 69, -1, 64, -1, 60, -1, -1, -1];
      const rn = rainNotes[step];
      if (rn > 0) {
        this.playSynthNote(this.midiToFreq(rn), 0.42, 'sine', 0.065, 2200);
      }
    }
  }

  tone(freq, dur, type = 'sine', vol = 0.14, endFreq = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playHover() {
    const now = performance.now();
    if (now - this.lastHoverTime < 65) return;
    this.lastHoverTime = now;
    this.tone(920, 0.035, 'sine', 0.035, 1320);
  }

  playClick() {
    this.init();
    this.tone(620, 0.05, 'triangle', 0.12, 1180);
    this.tone(1240, 0.04, 'square', 0.045, 1680, 0.02);
  }

  playConfirm() {
    this.init();
    this.tone(520, 0.07, 'triangle', 0.13, 880);
    this.tone(880, 0.1, 'sine', 0.13, 1320, 0.05);
  }

  playStartEngine() {
    this.init();
    this.tone(220, 0.24, 'sawtooth', 0.14, 660);
    this.tone(440, 0.28, 'triangle', 0.12, 880, 0.06);
    this.tone(880, 0.32, 'sine', 0.11, 1320, 0.12);
  }

  playEat(combo = 1) {
    const base = 460 + Math.min(combo, 12) * 52;
    this.tone(base, 0.09, 'triangle', 0.16, base * 1.45);
    this.tone(base * 1.5, 0.11, 'sine', 0.1, base * 2.0, 0.04);
  }

  playPowerup() {
    this.tone(523, 0.09, 'triangle', 0.15, 659);
    this.tone(659, 0.09, 'triangle', 0.15, 784, 0.06);
    this.tone(1046, 0.18, 'sine', 0.16, 1568, 0.12);
  }

  playDamage() {
    this.tone(210, 0.22, 'sawtooth', 0.2, 65);
    this.tone(130, 0.26, 'square', 0.12, 48, 0.04);
  }

  playGameOver() {
    this.tone(360, 0.22, 'sawtooth', 0.16, 220);
    this.tone(240, 0.28, 'sawtooth', 0.15, 110, 0.16);
    this.tone(140, 0.45, 'triangle', 0.15, 62, 0.34);
  }

  playJoin() {
    this.tone(587, 0.09, 'sine', 0.12, 880);
    this.tone(880, 0.11, 'triangle', 0.1, 1175, 0.06);
  }

  playEquip() {
    this.tone(420, 0.08, 'triangle', 0.13, 840);
    this.tone(840, 0.11, 'sine', 0.12, 1680, 0.05);
    this.tone(1260, 0.09, 'square', 0.055, 1890, 0.09);
  }

  playBoostTick(nowMs) {
    if (nowMs - this.lastBoostTick < 140) return;
    this.lastBoostTick = nowMs;
    this.tone(320, 0.06, 'sawtooth', 0.045, 520);
  }
}
```