import { LakeAndRosesGenerator } from '../art/LakeAndRosesGenerator';
import { MoonAndStarsGenerator } from '../art/MoonAndStarsGenerator';
import { ReferenceTracer } from '../art/ReferenceTracer';
import { AudioAnalyzer } from '../audio/AudioAnalyzer';
import { AudioManager } from '../audio/AudioManager';
import { CanvasTextRenderer } from '../dialogue/CanvasTextRenderer';
import { DialogueManager } from '../dialogue/DialogueManager';
import { IntelligentTextSwarm } from '../dialogue/IntelligentTextSwarm';
import { EffectsManager } from '../effects/EffectsManager';
import { ParticleSystem } from '../particles/ParticleSystem';
import { SceneManager } from '../scenes/SceneManager';
import type { EffectsState, SceneContext } from '../types';

/**
 * Fullscreen continuous audiovisual loop combining:
 * - 24,000-particle detailed scene swarm (MoonOverRiver.jpg, Nebula/Constellations, Lake/Roses, HandsNearyTouching.jpg)
 * - 10,000-particle intelligent numeric text swarm assembling centered lyrics & Moon/Stars dialogue
 * - Whisper-synchronized audio clock & WebGL2 multi-pass bloom/VHS shaders
 */
export class Application {
  private readonly audioManager = new AudioManager();
  private readonly audioAnalyzer = new AudioAnalyzer();
  private readonly lakeRoses = new LakeAndRosesGenerator();
  private readonly moonStars = new MoonAndStarsGenerator();
  private readonly tracer = new ReferenceTracer();
  private readonly particles = new ParticleSystem(24000);
  private readonly textSwarm = new IntelligentTextSwarm(10000);
  private readonly sceneManager: SceneManager;
  private readonly dialogueManager = new DialogueManager();
  private readonly canvasTextRenderer = new CanvasTextRenderer();
  private readonly effectsManager: EffectsManager;
  private readonly unlockHintEl: HTMLElement | null;

  private rafId: number | null = null;
  private lastFrameTime = 0;

  constructor() {
    const canvas = document.getElementById('gl-canvas') as HTMLCanvasElement;
    this.unlockHintEl = document.getElementById('audio-unlock-hint');

    this.effectsManager = new EffectsManager(
      canvas,
      this.particles.maxParticles + this.textSwarm.maxParticles
    );
    this.sceneManager = new SceneManager(
      this.particles,
      this.lakeRoses,
      this.moonStars,
      this.tracer
    );

    this.audioManager.onUnlockNeededChange = (blocked) => {
      if (this.unlockHintEl) {
        this.unlockHintEl.dataset.visible = blocked ? 'true' : 'false';
      }
    };
  }

  public async init(): Promise<void> {
    await Promise.all([
      this.dialogueManager.loadFromUrl(),
      this.tracer.preloadAll(),
    ]);

    const syncSize = () => {
      this.effectsManager.resize();
      const s = this.effectsManager.getSize();
      this.canvasTextRenderer.resize(s.width, s.height);
    };
    syncSize();
    window.addEventListener('resize', syncSize);

    this.sceneManager.refreshCurrentPhase();

    void this.audioManager.startLoop();

    this.lastFrameTime = performance.now();
    this.loop(this.lastFrameTime);
  }

  private readonly loop = (now: number): void => {
    const rawDt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    const duration = this.audioManager.getDuration() || 216.71;
    const currentTime = this.audioManager.getCurrentTime();
    const isAudioActive = this.audioManager.isPlayingAudio();

    let audio = this.audioAnalyzer.analyze(
      this.audioManager.getAnalyser(),
      this.audioManager.getSampleRate(),
      currentTime,
      dt,
      isAudioActive
    );

    if (!isAudioActive || audio.energy < 0.01) {
      const pulse = Math.pow(Math.max(0, Math.sin(currentTime * 3.2)), 4);
      audio = {
        bass: 0.25 + 0.18 * Math.sin(currentTime * 1.6),
        mids: 0.22 + 0.14 * Math.cos(currentTime * 1.1),
        highs: 0.18 + 0.12 * Math.sin(currentTime * 2.7),
        amplitude: 0.24 + 0.12 * Math.sin(currentTime * 1.4),
        volume: 0.3,
        beatPulse: pulse * 0.45,
        isBeat: pulse > 0.92,
        intensityDelta: 0,
        sectionTransition: 0,
        energy: 0.25,
      };
    }

    const dialogue = this.dialogueManager.update(currentTime, duration);
    const size = this.effectsManager.getSize();
    const sceneCtx: SceneContext = {
      time: currentTime,
      duration,
      dt,
      globalProgress: currentTime / Math.max(1, duration),
      audio,
      dialogue,
      width: size.width,
      height: size.height,
    };

    const visual = this.sceneManager.update(sceneCtx);

    // Update the centered intelligent-number typography swarm
    this.textSwarm.update(dialogue, visual.textAnchorY, dt, now * 0.001, audio);

    // Update soft radial contrast halo behind the centered numeric words
    const haloUpdated = this.canvasTextRenderer.render(dialogue, visual.textAnchorY);
    if (haloUpdated) {
      this.effectsManager.uploadTextCanvas(this.canvasTextRenderer.canvas);
    }

    const effectsState: EffectsState = {
      enabled: true,
      grainIntensity: 0.68 + audio.amplitude * 0.26,
      vhsIntensity: 0.6 + visual.vhsBoost * 0.42,
      bloomIntensity: 0.62 + visual.bloomBoost * 0.52,
      aberrationIntensity: 0.26 + audio.beatPulse * 0.45 + audio.bass * 0.22,
      distortionIntensity: Math.min(1, visual.distortionPulse + audio.sectionTransition * 0.4),
      fadeBlack: visual.fadeBlack,
      colorShift: visual.colorShift,
    };

    this.effectsManager.render(
      this.particles,
      this.textSwarm,
      visual.lightWaves,
      visual.constellationLinks,
      this.canvasTextRenderer.canvas,
      effectsState,
      now * 0.001,
      visual.bloomBoost
    );

    this.rafId = requestAnimationFrame(this.loop);
  };

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
  }
}
