export type MusicMood = 'off' | 'menu' | 'combat' | 'boss';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxVolume = 0.85;
  private bgmVolume = 0.65;
  private muted: boolean = false;
  private musicMuted: boolean = false;
  private noiseBuffer: AudioBuffer | null = null;

  // Procedural chiptune/arcade music sequencer
  private musicTimer: number | null = null;
  private musicMood: MusicMood = 'off';
  private musicStep = 0;

  constructor() {
    try {
      this.muted = localStorage.getItem('tanchiki_muted') === '1';
      this.musicMuted = localStorage.getItem('tanchiki_music_muted') === '1';
      const sv = localStorage.getItem('tanchiki_sfx_vol');
      const bv = localStorage.getItem('tanchiki_bgm_vol');
      if (sv !== null && !Number.isNaN(Number(sv))) this.sfxVolume = Math.max(0, Math.min(1, Number(sv)));
      if (bv !== null && !Number.isNaN(Number(bv))) this.bgmVolume = Math.max(0, Math.min(1, Number(bv)));
    } catch {
      this.muted = false;
      this.musicMuted = false;
    }
  }

  public getSfxVolume(): number {
    return this.sfxVolume;
  }

  public getBgmVolume(): number {
    return this.bgmVolume;
  }

  public setSfxVolume(vol: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : this.sfxVolume, this.ctx.currentTime, 0.015);
    }
    try {
      localStorage.setItem('tanchiki_sfx_vol', String(this.sfxVolume));
    } catch {
      // ignore
    }
  }

  public setBgmVolume(vol: number): void {
    this.bgmVolume = Math.max(0, Math.min(1, vol));
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(this.musicMuted ? 0 : this.bgmVolume, this.ctx.currentTime, 0.02);
    }
    try {
      localStorage.setItem('tanchiki_bgm_vol', String(this.bgmVolume));
    } catch {
      // ignore
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : this.sfxVolume, this.ctx.currentTime, 0.015);
    }
    try {
      localStorage.setItem('tanchiki_muted', this.muted ? '1' : '0');
    } catch {
      // ignore
    }
    return this.muted;
  }

  public toggleMusic(): boolean {
    this.musicMuted = !this.musicMuted;
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(this.musicMuted ? 0 : this.bgmVolume, this.ctx.currentTime, 0.02);
    }
    try {
      localStorage.setItem('tanchiki_music_muted', this.musicMuted ? '1' : '0');
    } catch {
      // ignore
    }
    if (this.musicMuted) {
      this.stopSequencer();
    } else if (this.musicMood !== 'off') {
      this.startSequencer();
    }
    return this.musicMuted;
  }

  public setMusicMood(mood: MusicMood): void {
    if (this.musicMood === mood) return;
    this.musicMood = mood;
    this.musicStep = 0;
    this.stopSequencer();
    if (mood !== 'off' && !this.musicMuted) {
      this.startSequencer();
    }
  }

  private stopSequencer(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private startSequencer(): void {
    this.stopSequencer();
    const tempoMs =
      this.musicMood === 'boss' ? 128 : this.musicMood === 'combat' ? 152 : 240;

    this.musicTimer = window.setInterval(() => {
      if (this.musicMuted || this.bgmVolume <= 0.001 || !this.ctx || this.ctx.state !== 'running') return;
      this.playMusicStep(this.musicStep++);
    }, tempoMs);
  }

  private getBgmOut(): AudioNode {
    return this.bgmGain ?? this.ctx!.destination;
  }

  private getSfxOut(): AudioNode {
    return this.sfxGain ?? this.ctx!.destination;
  }

  private playMusicStep(step: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const out = this.getBgmOut();
    const now = ctx.currentTime;
    const s = step % 16;

    if (this.musicMood === 'menu') {
      const arp = [261.63, 329.63, 392.0, 493.88, 392.0, 329.63, 293.66, 392.0];
      const freq = arp[s % arp.length];
      if (s % 2 === 0) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.022, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.36);
      }
      if (s % 8 === 0) {
        const bass = ctx.createOscillator();
        const bg = ctx.createGain();
        bass.type = 'sine';
        bass.frequency.setValueAtTime(s === 0 ? 130.81 : 146.83, now);
        bg.gain.setValueAtTime(0.032, now);
        bg.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
        bass.connect(bg);
        bg.connect(out);
        bass.start(now);
        bass.stop(now + 0.72);
      }
      return;
    }

    if (this.musicMood === 'combat') {
      const bassNotes = [73.42, 73.42, 87.31, 73.42, 98.0, 73.42, 110.0, 87.31];
      const leadNotes = [293.66, 0, 349.23, 0, 392.0, 349.23, 329.63, 0, 293.66, 0, 440.0, 0, 392.0, 0, 349.23, 329.63];

      if (s % 4 === 0) {
        const k = ctx.createOscillator();
        const kg = ctx.createGain();
        k.type = 'sine';
        k.frequency.setValueAtTime(125, now);
        k.frequency.exponentialRampToValueAtTime(38, now + 0.09);
        kg.gain.setValueAtTime(0.065, now);
        kg.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        k.connect(kg);
        kg.connect(out);
        k.start(now);
        k.stop(now + 0.12);
      }
      if (s % 2 === 1 && this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(6000, now);
        const hg = ctx.createGain();
        hg.gain.setValueAtTime(0.012, now);
        hg.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
        src.connect(hp);
        hp.connect(hg);
        hg.connect(out);
        src.start(now);
        src.stop(now + 0.04);
      }
      const bf = bassNotes[Math.floor(s / 2)];
      const b = ctx.createOscillator();
      const bg = ctx.createGain();
      b.type = 'sawtooth';
      const bfFilter = ctx.createBiquadFilter();
      bfFilter.type = 'lowpass';
      bfFilter.frequency.setValueAtTime(360, now);
      b.frequency.setValueAtTime(bf, now);
      bg.gain.setValueAtTime(0.028, now);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      b.connect(bfFilter);
      bfFilter.connect(bg);
      bg.connect(out);
      b.start(now);
      b.stop(now + 0.14);

      const lf = leadNotes[s];
      if (lf > 0) {
        const l = ctx.createOscillator();
        const lg = ctx.createGain();
        l.type = 'triangle';
        l.frequency.setValueAtTime(lf, now);
        lg.gain.setValueAtTime(0.02, now);
        lg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        l.connect(lg);
        lg.connect(out);
        l.start(now);
        l.stop(now + 0.15);
      }
      return;
    }

    if (this.musicMood === 'boss') {
      const bass = [82.41, 82.41, 98.0, 82.41, 110.0, 82.41, 123.47, 110.0];
      const lead = [329.63, 392.0, 493.88, 392.0, 440.0, 493.88, 523.25, 493.88];

      if (s % 2 === 0) {
        const k = ctx.createOscillator();
        const kg = ctx.createGain();
        k.type = 'sine';
        k.frequency.setValueAtTime(145, now);
        k.frequency.exponentialRampToValueAtTime(36, now + 0.085);
        kg.gain.setValueAtTime(0.075, now);
        kg.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        k.connect(kg);
        kg.connect(out);
        k.start(now);
        k.stop(now + 0.11);
      }
      const bf = bass[s % bass.length];
      const b = ctx.createOscillator();
      const bg = ctx.createGain();
      const fl = ctx.createBiquadFilter();
      fl.type = 'lowpass';
      fl.frequency.setValueAtTime(520, now);
      b.type = 'sawtooth';
      b.frequency.setValueAtTime(bf, now);
      bg.gain.setValueAtTime(0.036, now);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      b.connect(fl);
      fl.connect(bg);
      bg.connect(out);
      b.start(now);
      b.stop(now + 0.12);

      if (s % 2 === 0 || s === 15) {
        const lf = lead[s % lead.length];
        const l = ctx.createOscillator();
        const lg = ctx.createGain();
        l.type = 'square';
        const lFilter = ctx.createBiquadFilter();
        lFilter.type = 'lowpass';
        lFilter.frequency.setValueAtTime(1100, now);
        l.frequency.setValueAtTime(lf, now);
        lg.gain.setValueAtTime(0.015, now);
        lg.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        l.connect(lFilter);
        lFilter.connect(lg);
        lg.connect(out);
        l.start(now);
        l.stop(now + 0.12);
      }
    }
  }

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.muted ? 0 : this.sfxVolume;
      this.sfxGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.musicMuted ? 0 : this.bgmVolume;
      this.bgmGain.connect(this.ctx.destination);

      this.buildNoiseBuffer();
      if (this.musicMood !== 'off' && !this.musicMuted && this.musicTimer === null) {
        this.startSequencer();
      }
    } catch {
      this.ctx = null;
    }
  }

  private buildNoiseBuffer(): void {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * 0.6);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  private ready(): AudioContext | null {
    if (this.muted || this.sfxVolume <= 0.001 || !this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  public playFire(isMega = false): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isMega ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(isMega ? 165 : 235, now);
    osc.frequency.exponentialRampToValueAtTime(isMega ? 42 : 68, now + (isMega ? 0.2 : 0.11));

    gain.gain.setValueAtTime(isMega ? 0.2 : 0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isMega ? 0.22 : 0.12));

    osc.connect(gain);
    gain.connect(this.getSfxOut());
    osc.start(now);
    osc.stop(now + (isMega ? 0.23 : 0.13));
  }

  public playRicochet(bounceNumber: number): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const baseFreq = 520 + bounceNumber * 170;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.45, now + 0.045);

    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    osc.connect(gain);
    gain.connect(this.getSfxOut());
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playBulletPop(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.055);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.getSfxOut());
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playExplosion(big = false): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = big ? 0.45 : 0.32;

    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(big ? 1150 : 880, now);
      filter.frequency.exponentialRampToValueAtTime(110, now + dur);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(big ? 0.32 : 0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.getSfxOut());
      src.start(now);
      src.stop(now + dur + 0.02);
    }

    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(big ? 140 : 120, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + dur * 0.9);
    oGain.gain.setValueAtTime(big ? 0.28 : 0.2, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(oGain);
    oGain.connect(this.getSfxOut());
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public playShieldBlock(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    [660, 990, 1320].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.025);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, now + 0.18 + idx * 0.02);
      gain.gain.setValueAtTime(0.08, now + idx * 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22 + idx * 0.02);
      osc.connect(gain);
      gain.connect(this.getSfxOut());
      osc.start(now + idx * 0.025);
      osc.stop(now + 0.24 + idx * 0.02);
    });
  }

  public playPickup(rarityLevel = 0): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const chords = [
      [523.25, 659.25, 783.99],
      [587.33, 739.99, 880.0],
      [523.25, 659.25, 783.99, 1046.5],
      [440.0, 554.37, 659.25, 880.0, 1108.73],
    ];
    const notes = chords[Math.min(chords.length - 1, rarityLevel)];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.048);
      gain.gain.setValueAtTime(0.11, now + i * 0.048);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.048 + 0.18);
      osc.connect(gain);
      gain.connect(this.getSfxOut());
      osc.start(now + i * 0.048);
      osc.stop(now + i * 0.048 + 0.2);
    });
  }

  public playCoin(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(987.77, now);
    osc.frequency.setValueAtTime(1318.51, now + 0.055);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(g);
    g.connect(this.getSfxOut());
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playHurt(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.18);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(this.getSfxOut());
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playDoorUnlock(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    [330, 440, 660].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + i * 0.06);
      g.gain.setValueAtTime(0.05, now + i * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.14);
      osc.connect(g);
      g.connect(this.getSfxOut());
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.15);
    });
  }

  public playSecretFound(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    [392, 369.99, 329.63, 293.66, 392, 587.33, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      g.gain.setValueAtTime(0.11, now + i * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.25);
      osc.connect(g);
      g.connect(this.getSfxOut());
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.26);
    });
  }

  public playFriendlyFire(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.linearRampToValueAtTime(140, now + 0.18);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.getSfxOut());
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playVictory(won: boolean): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const seq = won ? [523.25, 659.25, 783.99, 1046.5] : [392.0, 349.23, 311.13, 261.63];
    seq.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      gain.gain.setValueAtTime(0.12, now + i * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.34);
      osc.connect(gain);
      gain.connect(this.getSfxOut());
      osc.start(now + i * 0.11);
      osc.stop(now + i * 0.11 + 0.35);
    });
  }
}

export const soundEngine = new SoundEngine();
