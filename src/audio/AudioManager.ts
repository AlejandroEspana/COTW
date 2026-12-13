/**
 * Streams and loops `./audio/track.mp3` continuously full-screen,
 * routing audio safely through Web Audio AnalyserNode when unlocked and falling back
 * cleanly so sound ALWAYS plays on user click/key if browser autoplay was blocked.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private gainNode: GainNode | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;

  private audioPlaying = false;
  private duration = 216.71;
  private idleStartMs = performance.now();

  public onUnlockNeededChange?: (blocked: boolean) => void;

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  public getSampleRate(): number {
    return this.ctx?.sampleRate ?? 44100;
  }

  public isPlayingAudio(): boolean {
    return this.audioPlaying;
  }

  public getDuration(): number {
    return this.duration;
  }

  public getCurrentTime(): number {
    if (this.audioEl && this.audioPlaying && !this.audioEl.paused) {
      return this.audioEl.currentTime % Math.max(1, this.duration);
    }
    // Before audio is unlocked by click, gently loop the opening 19s Moon & Stars dialogue
    // or wait cleanly; once unlocked, audio restarts at 0.00s in exact sync!
    const elapsed = (performance.now() - this.idleStartMs) / 1000;
    return elapsed % 19.5;
  }

  public async startLoop(): Promise<void> {
    if (!this.audioEl) {
      const audio = new Audio('./audio/track.mp3');
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = 1.0;
      this.audioEl = audio;

      audio.addEventListener('loadedmetadata', () => {
        if (Number.isFinite(audio.duration) && audio.duration > 1) {
          this.duration = audio.duration;
        }
      });

      audio.addEventListener('playing', () => {
        this.audioPlaying = true;
        this.onUnlockNeededChange?.(false);
      });
    }

    await this.tryPlayAudio(false);

    const unlock = () => {
      if (!this.audioPlaying || this.ctx?.state === 'suspended') {
        // Call play() synchronously inside the gesture event before any await
        if (this.audioEl && !this.audioPlaying) {
          this.audioEl.currentTime = 0;
        }
        void this.tryPlayAudio(true);
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  private ensureWebAudio(): void {
    if (this.ctx || !this.audioEl) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.78;

      this.gainNode = this.ctx.createGain();
      this.gainNode.gain.value = 1.0;

      this.sourceNode = this.ctx.createMediaElementSource(this.audioEl);
      this.sourceNode.connect(this.analyser);
      this.analyser.connect(this.gainNode);
      this.gainNode.connect(this.ctx.destination);
    } catch {
      // If Web Audio graph attachment fails, native <audio> element still plays sound
      this.analyser = null;
    }
  }

  private async tryPlayAudio(fromGesture: boolean): Promise<void> {
    if (!this.audioEl) return;

    if (fromGesture) {
      this.ensureWebAudio();
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
    }

    try {
      await this.audioEl.play();
      this.ensureWebAudio();
      if (this.ctx && this.ctx.state === 'suspended') {
        await this.ctx.resume().catch(() => {});
      }
      this.audioPlaying = true;
      this.onUnlockNeededChange?.(false);
    } catch {
      this.audioPlaying = false;
      this.onUnlockNeededChange?.(true);
    }
  }
}
