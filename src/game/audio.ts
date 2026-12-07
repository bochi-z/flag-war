/**
 * Procedural Web Audio API synthesizer for retro sci-fi SFX and toggleable chiptune soundtrack.
 * Zero external audio assets required.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxMuted = false;
  private musicEnabled = true;
  private musicTimer: number | null = null;
  private step = 0;

  private ensureContext(): AudioContext | null {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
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

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  public playOrder(): void {
    this.tone('triangle', 680, 960, 0.06, 0.07);
    this.tone('square', 960, 1280, 0.05, 0.035, 0.04);
  }

  public playSelect(): void {
    this.tone('sine', 520, 740, 0.045, 0.055);
  }

  public playShoot(unitClass: 'heavy' | 'sniper' | 'scout'): void {
    if (unitClass === 'sniper') {
      this.tone('sawtooth', 980, 180, 0.14, 0.06);
      this.tone('square', 1420, 320, 0.09, 0.035);
    } else if (unitClass === 'heavy') {
      this.tone('square', 280, 95, 0.09, 0.055);
    } else {
      this.tone('triangle', 760, 360, 0.055, 0.04);
    }
  }

  public playAbility(unitClass: 'heavy' | 'sniper' | 'scout'): void {
    if (unitClass === 'heavy') {
      this.tone('sawtooth', 160, 48, 0.28, 0.11);
      this.tone('square', 420, 220, 0.2, 0.06, 0.03);
    } else if (unitClass === 'sniper') {
      this.tone('sawtooth', 1600, 140, 0.3, 0.1);
      this.tone('triangle', 2200, 420, 0.22, 0.06);
    } else {
      this.tone('triangle', 340, 1240, 0.18, 0.09);
      this.tone('sine', 520, 1500, 0.15, 0.05, 0.04);
    }
  }

  public playHit(): void {
    this.tone('square', 190, 80, 0.05, 0.03);
  }

  public playKO(): void {
    this.tone('sawtooth', 320, 55, 0.28, 0.09);
    this.tone('square', 180, 42, 0.25, 0.06, 0.06);
  }

  public playFlagPickup(): void {
    this.tone('square', 523, 523, 0.07, 0.07, 0);
    this.tone('square', 659, 659, 0.07, 0.07, 0.07);
    this.tone('square', 784, 784, 0.11, 0.08, 0.14);
  }

  public playFlagReturn(): void {
    this.tone('triangle', 784, 784, 0.06, 0.07, 0);
    this.tone('triangle', 587, 587, 0.09, 0.07, 0.06);
  }

  public playFlagCapture(isPlayerTeam: boolean): void {
    const notes = isPlayerTeam ? [523, 659, 784, 1046] : [440, 392, 349, 293];
    notes.forEach((n, i) => {
      this.tone('square', n, n * 1.01, 0.12, 0.085, i * 0.085);
      this.tone('triangle', n / 2, n / 2, 0.14, 0.06, i * 0.085);
    });
  }

  public playVictory(won: boolean): void {
    const seq = won ? [523, 659, 784, 1046, 1318] : [392, 349, 311, 261];
    seq.forEach((n, i) => {
      this.tone('square', n, n, 0.18, 0.09, i * 0.12);
    });
  }

  public startMusic(): void {
    if (!this.musicEnabled || this.musicTimer !== null) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Energetic 132 BPM retro synth-tactics loop (16th-note grid)
    const bassLine = [
      110, 0, 110, 0, 130.8, 0, 146.8, 0,
      110, 0, 110, 164.8, 146.8, 0, 130.8, 98,
    ];
    const leadLine = [
      440, 0, 523.3, 0, 659.3, 587.3, 523.3, 0,
      440, 0, 392, 0, 523.3, 0, 587.3, 659.3,
      440, 0, 659.3, 0, 784, 659.3, 587.3, 0,
      523.3, 0, 440, 392, 329.6, 0, 392, 0,
    ];

    const stepMs = 135;
    this.musicTimer = window.setInterval(() => {
      if (!this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;

      const bass = bassLine[this.step % bassLine.length];
      if (bass > 0) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(bass, now);
        gain.gain.setValueAtTime(0.032, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.12);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.13);
      }

      const lead = leadLine[this.step % leadLine.length];
      if (lead > 0) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(lead, now);
        gain.gain.setValueAtTime(0.014, now);
        gain.gain.exponentialRampToValueAtTime(0.0006, now + 0.1);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.11);
      }

      this.step++;
    }, stepMs);
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}
