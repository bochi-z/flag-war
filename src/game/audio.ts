/**
 * Layered Procedural Web Audio API Engine:
 * - Filtered white-noise plasma foley, sub-bass punches, metallic shield clangs
 * - Synthesized Commander VEX radio typewriter bleeps
 * - Adaptive multi-track synthwave/chiptune soundtrack (kick, snare, hat, bass, arp, lead)
 *   that intensifies dynamically when a flag is stolen or during Sudden Death.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private sfxMuted = false;
  private musicEnabled = true;
  private urgentMode = false;
  private musicTimer: number | null = null;
  private step = 0;

  private ensureContext(): AudioContext | null {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const len = Math.floor(this.ctx.sampleRate * 0.6);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setIntensity(urgent: boolean): void {
    this.urgentMode = urgent;
  }

  public isSfxMuted(): boolean {
    return this.sfxMuted;
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public toggleSfx(): boolean {
    this.sfxMuted = !this.sfxMuted;
    return !this.sfxMuted;
  }

  public toggleMusic(): boolean {
    this.musicEnabled = !this.musicEnabled;
    if (this.musicEnabled) {
      this.startMusic();
    } else {
      this.stopMusic();
    }
    return this.musicEnabled;
  }

  private tone(
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    duration: number,
    volume: number,
    delay = 0
  ): void {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const safeDur = Math.max(0.01, duration);
    const safeStart = Math.max(20, freqStart);
    const safeEnd = Math.max(20, freqEnd);
    const safeVol = Math.max(0.001, volume);
    const now = ctx.currentTime + Math.max(0, delay);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(safeStart, now);
    if (safeEnd !== safeStart) {
      osc.frequency.exponentialRampToValueAtTime(safeEnd, now + safeDur);
    }

    gain.gain.setValueAtTime(safeVol, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + safeDur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + safeDur + 0.015);
  }

  private noise(
    duration: number,
    volume: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    delay = 0
  ): void {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const safeDur = Math.max(0.01, duration);
    const safeStart = Math.max(60, freqStart);
    const safeEnd = Math.max(60, freqEnd);
    const safeVol = Math.max(0.001, volume);
    const now = ctx.currentTime + Math.max(0, delay);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(safeStart, now);
    if (safeEnd !== safeStart) {
      filter.frequency.exponentialRampToValueAtTime(safeEnd, now + safeDur);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(safeVol, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + safeDur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + safeDur + 0.015);
  }

  public playOrder(isAttack = false): void {
    if (isAttack) {
      this.tone('sawtooth', 520, 390, 0.06, 0.055);
      this.tone('square', 780, 1080, 0.06, 0.04, 0.04);
    } else {
      this.tone('triangle', 640, 980, 0.055, 0.065);
      this.tone('sine', 980, 1360, 0.05, 0.04, 0.038);
    }
  }

  public playSelect(): void {
    this.tone('triangle', 480, 740, 0.045, 0.05);
    this.tone('sine', 920, 1140, 0.035, 0.03, 0.02);
  }

  public playCommanderBlip(): void {
    const pitch = 460 + Math.random() * 210;
    this.tone('square', pitch, pitch * 1.12, 0.028, 0.028);
  }

  public playStepComplete(): void {
    [523, 659, 784, 1046].forEach((n, i) => {
      this.tone('triangle', n, n * 1.02, 0.11, 0.075, i * 0.065);
    });
  }

  public playShoot(unitClass: 'heavy' | 'sniper' | 'scout'): void {
    if (unitClass === 'sniper') {
      this.tone('sawtooth', 1240, 210, 0.14, 0.055);
      this.tone('sine', 160, 52, 0.11, 0.07);
      this.noise(0.09, 0.045, 'bandpass', 2400, 600);
    } else if (unitClass === 'heavy') {
      this.tone('square', 240, 82, 0.09, 0.05);
      this.tone('sine', 125, 48, 0.08, 0.06);
      this.noise(0.06, 0.035, 'lowpass', 1200, 320);
    } else {
      this.tone('triangle', 860, 340, 0.055, 0.04);
      this.noise(0.035, 0.025, 'highpass', 2600, 1400);
    }
  }

  public playAbility(unitClass: 'heavy' | 'sniper' | 'scout'): void {
    if (unitClass === 'heavy') {
      // Metallic Aegis shield lock + shockwave bass drop
      this.tone('sine', 190, 36, 0.34, 0.13);
      this.tone('sawtooth', 620, 240, 0.18, 0.06, 0.02);
      this.tone('triangle', 1180, 920, 0.12, 0.05, 0.01);
      this.noise(0.24, 0.07, 'lowpass', 1800, 180);
    } else if (unitClass === 'sniper') {
      // Charged hyper-rail crack
      this.tone('sawtooth', 2100, 130, 0.32, 0.095);
      this.tone('sine', 240, 44, 0.24, 0.11);
      this.noise(0.22, 0.085, 'bandpass', 3600, 420);
    } else {
      // Jet thruster surge whoosh
      this.tone('triangle', 320, 1420, 0.19, 0.08);
      this.tone('sine', 480, 1680, 0.16, 0.05, 0.03);
      this.noise(0.24, 0.075, 'bandpass', 900, 3400);
    }
  }

  public playHit(blocked = false): void {
    if (blocked) {
      this.tone('triangle', 920, 1280, 0.055, 0.045);
    } else {
      this.tone('square', 180, 74, 0.05, 0.03);
    }
  }

  public playKO(): void {
    this.tone('sine', 165, 34, 0.34, 0.12);
    this.tone('sawtooth', 320, 52, 0.28, 0.075);
    this.noise(0.3, 0.08, 'lowpass', 1500, 140);
  }

  public playFlagPickup(): void {
    this.tone('square', 523, 523, 0.07, 0.065, 0);
    this.tone('square', 659, 659, 0.07, 0.065, 0.065);
    this.tone('triangle', 784, 1046, 0.14, 0.085, 0.13);
  }

  public playFlagReturn(): void {
    this.tone('triangle', 880, 880, 0.06, 0.065, 0);
    this.tone('triangle', 659, 587, 0.11, 0.065, 0.06);
  }

  public playFlagCapture(isPlayerTeam: boolean): void {
    const notes = isPlayerTeam ? [523, 659, 784, 1046, 1318] : [440, 392, 349, 293];
    this.tone('sine', 140, 42, 0.32, 0.11);
    notes.forEach((n, i) => {
      this.tone('square', n, n * 1.01, 0.13, 0.075, i * 0.075);
      this.tone('triangle', n / 2, n / 2, 0.15, 0.06, i * 0.075);
    });
  }

  public playVictory(won: boolean): void {
    const seq = won ? [523, 659, 784, 1046, 1318, 1568] : [392, 349, 311, 261];
    seq.forEach((n, i) => {
      this.tone('square', n, n, 0.18, 0.08, i * 0.11);
      this.tone('triangle', n / 2, n / 2, 0.2, 0.055, i * 0.11);
    });
  }

  public startMusic(): void {
    if (!this.musicEnabled || this.musicTimer !== null) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const bassLine = [
      110, 0, 110, 110, 130.8, 0, 146.8, 0,
      110, 0, 110, 164.8, 146.8, 0, 130.8, 98,
    ];
    const arpLine = [
      440, 523.3, 659.3, 523.3, 587.3, 659.3, 784, 659.3,
      440, 523.3, 659.3, 784, 880, 784, 659.3, 523.3,
    ];
    const leadLine = [
      440, 0, 523.3, 0, 659.3, 587.3, 523.3, 0,
      440, 0, 392, 0, 523.3, 0, 587.3, 659.3,
      440, 0, 659.3, 0, 784, 659.3, 587.3, 0,
      523.3, 0, 440, 392, 329.6, 0, 392, 0,
    ];

    const stepMs = 128;
    this.musicTimer = window.setInterval(() => {
      if (!this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      if (typeof document !== 'undefined' && document.hidden) return;
      const now = this.ctx.currentTime;
      const s = this.step;

      // Kick drum on beats 0, 4, 8, 12 (plus urgent double kick on 14)
      if (s % 4 === 0 || (this.urgentMode && s % 16 === 14)) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(135, now);
        osc.frequency.exponentialRampToValueAtTime(38, now + 0.09);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.11);
      }

      // Snare (beats 4, 12) / Hi-hat noise percussion
      const isSnare = s % 8 === 4;
      const isHat = s % 4 === 2 || (this.urgentMode && s % 2 === 1);
      if (this.noiseBuffer && (isSnare || isHat)) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const flt = this.ctx.createBiquadFilter();
        flt.type = isSnare ? 'bandpass' : 'highpass';
        flt.frequency.setValueAtTime(isSnare ? 1600 : 6200, now);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(isSnare ? 0.026 : 0.012, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + (isSnare ? 0.08 : 0.03));
        src.connect(flt);
        flt.connect(gain);
        gain.connect(this.ctx.destination);
        src.start(now);
        src.stop(now + 0.09);
      }

      // Driving synth bass
      const bass = bassLine[s % bassLine.length];
      if (bass > 0) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        const flt = this.ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(this.urgentMode ? 680 : 420, now);
        osc.frequency.setValueAtTime(bass, now);
        gain.gain.setValueAtTime(0.026, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.11);
        osc.connect(flt);
        flt.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.12);
      }

      // Sparkling cyber arpeggio during high intensity (flag carried / Sudden Death)
      if (this.urgentMode) {
        const arp = arpLine[s % arpLine.length];
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(arp, now);
        gain.gain.setValueAtTime(0.016, now);
        gain.gain.exponentialRampToValueAtTime(0.0006, now + 0.085);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.09);
      }

      // Melodic chiptune lead
      const lead = leadLine[s % leadLine.length];
      if (lead > 0) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(lead, now);
        gain.gain.setValueAtTime(0.012, now);
        gain.gain.exponentialRampToValueAtTime(0.0006, now + 0.095);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.1);
      }

      this.step++;
    }, stepMs);
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.step = 0;
  }
}
