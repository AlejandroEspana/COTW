import type { AudioFeatures } from '../types';

/**
 * Extracts real-time spectral bands (bass, mids, highs), RMS amplitude,
 * adaptive beat pulses, intensity deltas, and musical section transitions
 * from a Web Audio AnalyserNode.
 */
export class AudioAnalyzer {
  private freqData: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(1024));
  private timeData: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(2048));
  private prevSpectrum: Float32Array = new Float32Array(1024);

  private smoothedBass = 0;
  private smoothedMids = 0;
  private smoothedHighs = 0;
  private smoothedAmplitude = 0;
  private smoothedVolume = 0;

  private beatPulse = 0;
  private lastBeatTimestamp = -10;
  private bassHistory: number[] = [];
  private readonly historySize = 42;

  private shortTermEnergy = 0;
  private longTermEnergy = 0;
  private sectionTransition = 0;
  private lastTransitionTimestamp = -10;

  public reset(): void {
    this.smoothedBass = 0;
    this.smoothedMids = 0;
    this.smoothedHighs = 0;
    this.smoothedAmplitude = 0;
    this.smoothedVolume = 0;
    this.beatPulse = 0;
    this.sectionTransition = 0;
    this.shortTermEnergy = 0;
    this.longTermEnergy = 0;
    this.bassHistory = [];
    this.prevSpectrum.fill(0);
    this.lastBeatTimestamp = -10;
    this.lastTransitionTimestamp = -10;
  }

  public analyze(
    analyser: AnalyserNode | null,
    sampleRate: number,
    playbackTime: number,
    dt: number,
    isPlaying: boolean
  ): AudioFeatures {
    if (!analyser || !isPlaying) {
      // Gently decay values when paused
      const decay = Math.exp(-dt * 4.5);
      this.smoothedBass *= decay;
      this.smoothedMids *= decay;
      this.smoothedHighs *= decay;
      this.smoothedAmplitude *= decay;
      this.smoothedVolume *= decay;
      this.beatPulse *= decay;
      this.sectionTransition *= decay;

      return {
        bass: this.smoothedBass,
        mids: this.smoothedMids,
        highs: this.smoothedHighs,
        amplitude: this.smoothedAmplitude,
        volume: this.smoothedVolume,
        beatPulse: this.beatPulse,
        isBeat: false,
        intensityDelta: 0,
        sectionTransition: this.sectionTransition,
        energy: this.smoothedAmplitude,
      };
    }

    const binCount = analyser.frequencyBinCount;
    if (this.freqData.length !== binCount) {
      this.freqData = new Uint8Array(new ArrayBuffer(binCount));
      this.prevSpectrum = new Float32Array(binCount);
    }
    if (this.timeData.length !== analyser.fftSize) {
      this.timeData = new Uint8Array(new ArrayBuffer(analyser.fftSize));
    }

    analyser.getByteFrequencyData(this.freqData);
    analyser.getByteTimeDomainData(this.timeData);

    const nyquist = sampleRate * 0.5;
    const hzPerBin = nyquist / binCount;

    const rawBass = this.bandAverage(20, 250, hzPerBin);
    const rawMids = this.bandAverage(250, 2500, hzPerBin);
    const rawHighs = this.bandAverage(2500, 14000, hzPerBin);

    // RMS amplitude from waveform
    let sumSq = 0;
    let peak = 0;
    for (let i = 0; i < this.timeData.length; i++) {
      const sample = (this.timeData[i] - 128) / 128;
      sumSq += sample * sample;
      const abs = Math.abs(sample);
      if (abs > peak) peak = abs;
    }
    const rawRms = Math.min(1, Math.sqrt(sumSq / this.timeData.length) * 2.2);

    // Smooth response curves
    const fastLerp = 1 - Math.exp(-dt * 14);
    const slowLerp = 1 - Math.exp(-dt * 5);

    this.smoothedBass += (rawBass - this.smoothedBass) * fastLerp;
    this.smoothedMids += (rawMids - this.smoothedMids) * fastLerp;
    this.smoothedHighs += (rawHighs - this.smoothedHighs) * fastLerp;
    this.smoothedAmplitude += (rawRms - this.smoothedAmplitude) * fastLerp;
    this.smoothedVolume += (peak - this.smoothedVolume) * slowLerp;

    // Adaptive beat detection on sub/low-bass energy
    const beatBand = rawBass * 0.78 + rawMids * 0.22;
    this.bassHistory.push(beatBand);
    if (this.bassHistory.length > this.historySize) {
      this.bassHistory.shift();
    }

    let meanBass = 0;
    for (let i = 0; i < this.bassHistory.length; i++) {
      meanBass += this.bassHistory[i];
    }
    meanBass /= Math.max(1, this.bassHistory.length);

    let variance = 0;
    for (let i = 0; i < this.bassHistory.length; i++) {
      const diff = this.bassHistory[i] - meanBass;
      variance += diff * diff;
    }
    const stdDev = Math.sqrt(variance / Math.max(1, this.bassHistory.length));
    const threshold = Math.max(0.14, meanBass + stdDev * 1.15);

    let isBeat = false;
    if (
      beatBand > threshold &&
      playbackTime - this.lastBeatTimestamp > 0.21
    ) {
      isBeat = true;
      this.lastBeatTimestamp = playbackTime;
      this.beatPulse = Math.min(1, Math.max(this.beatPulse, 0.7 + (beatBand - threshold) * 1.5));
    } else {
      this.beatPulse *= Math.exp(-dt * 6.2);
    }

    // Spectral flux & energy delta for musical section transitions
    let flux = 0;
    for (let i = 0; i < binCount; i++) {
      const norm = this.freqData[i] / 255;
      const diff = norm - this.prevSpectrum[i];
      if (diff > 0) flux += diff;
      this.prevSpectrum[i] = norm;
    }
    const normalizedFlux = Math.min(1, flux / (binCount * 0.08));

    const instantEnergy = this.smoothedBass * 0.45 + this.smoothedMids * 0.35 + this.smoothedHighs * 0.2;
    this.shortTermEnergy += (instantEnergy - this.shortTermEnergy) * (1 - Math.exp(-dt * 2.5));
    this.longTermEnergy += (instantEnergy - this.longTermEnergy) * (1 - Math.exp(-dt * 0.35));

    const intensityDelta = Math.max(-1, Math.min(1, (this.shortTermEnergy - this.longTermEnergy) * 2.5));

    if (
      (Math.abs(intensityDelta) > 0.28 || normalizedFlux > 0.65) &&
      playbackTime - this.lastTransitionTimestamp > 2.4
    ) {
      this.lastTransitionTimestamp = playbackTime;
      this.sectionTransition = 1.0;
    } else {
      this.sectionTransition *= Math.exp(-dt * 1.8);
    }

    return {
      bass: this.smoothedBass,
      mids: this.smoothedMids,
      highs: this.smoothedHighs,
      amplitude: this.smoothedAmplitude,
      volume: this.smoothedVolume,
      beatPulse: this.beatPulse,
      isBeat,
      intensityDelta,
      sectionTransition: this.sectionTransition,
      energy: instantEnergy,
    };
  }

  private bandAverage(minHz: number, maxHz: number, hzPerBin: number): number {
    const startBin = Math.max(0, Math.floor(minHz / hzPerBin));
    const endBin = Math.min(this.freqData.length - 1, Math.ceil(maxHz / hzPerBin));
    if (endBin <= startBin) return 0;

    let sum = 0;
    for (let i = startBin; i <= endBin; i++) {
      sum += this.freqData[i];
    }
    return sum / ((endBin - startBin + 1) * 255);
  }
}
