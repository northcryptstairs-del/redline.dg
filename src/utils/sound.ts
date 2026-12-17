class RetroAudio {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    try {
      this.muted = localStorage.getItem('redline_muted_v1') === '1';
    } catch {
      this.muted = false;
    }
  }

  private getCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(next: boolean): void {
    this.muted = next;
    try {
      localStorage.setItem('redline_muted_v1', next ? '1' : '0');
    } catch {
      // Ignore
    }
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    gainVal: number = 0.06,
    delay: number = 0,
    slideTo?: number
  ) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick() {
    this.tone(420, 0.05, 'square', 0.035);
  }

  playSafe(progress: number) {
    const base = 300 + Math.round(progress * 260);
    this.tone(base, 0.08, 'square', 0.05, 0);
    this.tone(base * 1.25, 0.11, 'square', 0.05, 0.07);
  }

  playRedZone() {
    this.tone(587, 0.08, 'square', 0.055, 0);
    this.tone(784, 0.08, 'square', 0.055, 0.08);
    this.tone(988, 0.14, 'square', 0.06, 0.16);
  }

  playBullseye() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, idx) => {
      this.tone(n, 0.12, 'square', 0.06, idx * 0.075);
    });
  }

  playBank() {
    this.tone(523, 0.07, 'triangle', 0.08, 0);
    this.tone(659, 0.07, 'triangle', 0.08, 0.06);
    this.tone(784, 0.16, 'triangle', 0.08, 0.12);
  }

  playBlown() {
    this.tone(180, 0.18, 'sawtooth', 0.08, 0, 55);
    this.tone(130, 0.28, 'square', 0.06, 0.06, 40);
  }
}

export const soundFX = new RetroAudio();
