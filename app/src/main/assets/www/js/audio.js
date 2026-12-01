/* MRB World — tiny synthesized sound effects and background music (WebAudio). */
'use strict';

const Audio2 = {
  ctx: null, master: null, sfxGain: null, musicGain: null,
  musicOn: true, soundOn: true, musicTimer: null, nextNote: 0, step: 0,

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = 0.9; this.master.connect(this.ctx.destination);
    this.sfxGain = this.ctx.createGain(); this.sfxGain.gain.value = this.soundOn ? 0.5 : 0; this.sfxGain.connect(this.master);
    this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = this.musicOn ? 0.16 : 0; this.musicGain.connect(this.master);
    this.startMusic();
  },
  setSound(on) { this.soundOn = on; if (this.sfxGain) this.sfxGain.gain.value = on ? 0.5 : 0; },
  setMusic(on) { this.musicOn = on; if (this.musicGain) this.musicGain.gain.setTargetAtTime(on ? 0.16 : 0, this.ctx.currentTime, 0.3); },
  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); },
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },

  tone(freq, dur, type = 'sine', vol = 0.3, when = 0, slide = 0, dest) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.sfxGain);
    o.start(t); o.stop(t + dur + 0.05);
  },
  noise(dur, vol = 0.2, when = 0, freq = 2000) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = this.ctx.createBufferSource(); s.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
    const g = this.ctx.createGain(); g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(this.sfxGain);
    s.start(t);
  },

  play(name) {
    if (!this.ctx || !this.soundOn) return;
    switch (name) {
      case 'click': this.tone(660, 0.06, 'triangle', 0.18); break;
      case 'pop': this.tone(520, 0.09, 'sine', 0.3, 0, 1.8); break;
      case 'open': this.tone(440, 0.08, 'triangle', 0.18); this.tone(660, 0.1, 'triangle', 0.16, 0.05); break;
      case 'close': this.tone(560, 0.08, 'triangle', 0.15, 0, 0.6); break;
      case 'harvest': this.noise(0.12, 0.25, 0, 3200); this.tone(880, 0.08, 'sine', 0.16, 0.02, 1.3); break;
      case 'plant': this.tone(300, 0.07, 'sine', 0.25, 0, 0.6); this.noise(0.05, 0.12, 0, 900); break;
      case 'coin': this.tone(988, 0.08, 'square', 0.09); this.tone(1319, 0.22, 'square', 0.09, 0.07); break;
      case 'build': for (let i = 0; i < 3; i++) this.noise(0.06, 0.3, i * 0.11, 600); break;
      case 'error': this.tone(220, 0.16, 'sawtooth', 0.12, 0, 0.8); break;
      case 'xp': this.tone(1200, 0.05, 'sine', 0.12); break;
      case 'deliver': [523, 659, 784].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.2, i * 0.08)); this.play('coin'); break;
      case 'levelup': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.24, i * 0.1)); break;
      case 'unlock': [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.2, 'sine', 0.22, i * 0.07)); break;
      case 'cluck': this.tone(700, 0.05, 'square', 0.06, 0, 1.4); this.tone(760, 0.06, 'square', 0.05, 0.08, 1.3); break;
      case 'moo': this.tone(140, 0.5, 'sawtooth', 0.07, 0, 0.8); break;
      case 'baa': this.tone(330, 0.35, 'sawtooth', 0.05, 0, 0.95); break;
    }
  },

  /* Gentle generative music: pentatonic melody over a I–vi–IV–V progression. */
  startMusic() {
    if (!this.ctx) return;
    this.nextNote = this.ctx.currentTime + 0.2;
    const chords = [[261.63, 329.63, 392.0], [220.0, 261.63, 329.63], [174.61, 220.0, 261.63], [196.0, 246.94, 293.66]];
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const beat = 0.42;
    let mel = 2;
    const tick = () => {
      if (!this.ctx) return;
      while (this.nextNote < this.ctx.currentTime + 0.6) {
        const bar = Math.floor(this.step / 8) % 4, s8 = this.step % 8;
        const ch = chords[bar];
        if (s8 === 0) { this.tone(ch[0] / 2, beat * 3.6, 'sine', 0.22, this.nextNote - this.ctx.currentTime, 0, this.musicGain); }
        if (s8 % 2 === 0) this.tone(ch[(s8 / 2) % 3], beat * 1.6, 'triangle', 0.1, this.nextNote - this.ctx.currentTime, 0, this.musicGain);
        if (Math.random() < 0.55) {
          mel = Math.max(0, Math.min(scale.length - 1, mel + Math.floor(Math.random() * 3) - 1));
          this.tone(scale[mel], beat * 0.9, 'sine', 0.13, this.nextNote - this.ctx.currentTime, 0, this.musicGain);
        }
        this.nextNote += beat; this.step++;
      }
    };
    this.musicTimer = setInterval(tick, 150);
  },
};
