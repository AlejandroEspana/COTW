import type { LakeAndRosesGenerator } from '../art/LakeAndRosesGenerator';
import type { MoonAndStarsGenerator } from '../art/MoonAndStarsGenerator';
import type { ReferenceTracer } from '../art/ReferenceTracer';
import type { ParticleSystem } from '../particles/ParticleSystem';
import {
  PALETTE_RGB,
  type ConstellationLink,
  type LightWave,
  type NumericTarget,
  type SceneContext,
  type SceneVisualOutput,
} from '../types';

type FlowPhase = 'moon_river' | 'saturn' | 'lake_roses' | 'city_window' | 'hands';

/**
 * Full-screen continuous choreography synchronized with the Whisper-timed song:
 * - 00.0–09.7s: MoonOverRiver.jpg traced in 21,500 0-9 digits (Moon & Stars lines 1-3)
 * - 09.7–23.0s: 3D Saturn & Planetary Rings + Constellations (Moon & Stars line 4)
 * - 23.0–62.0s: Full-screen Lake Mirror & Sculpted Botanical Mirror Roses + Verse 1a
 * - 62.0–96.0s: Midnight Window, Glowing Cigarette Ember & L.A. Neon Skyline + Verse 1b
 * - 96.0–113.5s: MoonOverRiver.jpg return + Refrain
 * - 113.5–152.0s: 3D Saturn & Constellations Return + Verse 2 ("never really dark in L.A.")
 * - 152.0–216.7s: HandsNearyTouching.jpg traced in 21,500 0-9 digits + Outro
 */
export class SceneManager {
  private readonly particles: ParticleSystem;
  private readonly lakeRoses: LakeAndRosesGenerator;
  private readonly moonStars: MoonAndStarsGenerator;
  private readonly tracer: ReferenceTracer;

  private activeWaves: LightWave[] = [];
  private constellationLinks: ConstellationLink[] = [];
  private currentPhase: FlowPhase | null = null;

  private smokeTargets: NumericTarget[] = [];
  private waveCooldown = 0;

  constructor(
    particles: ParticleSystem,
    lakeRoses: LakeAndRosesGenerator,
    moonStars: MoonAndStarsGenerator,
    tracer: ReferenceTracer
  ) {
    this.particles = particles;
    this.lakeRoses = lakeRoses;
    this.moonStars = moonStars;
    this.tracer = tracer;

    this.smokeTargets = this.moonStars.createSmokeRibbonTargets(320);
  }

  public refreshCurrentPhase(): void {
    if (this.currentPhase) {
      this.enterPhase(this.currentPhase);
    }
  }

  public update(ctx: SceneContext): SceneVisualOutput {
    const t = ctx.time;
    const p = ctx.globalProgress;
    const cue = ctx.dialogue.intervention?.cue;

    let targetPhase: FlowPhase;
    if (
      t < 9.72 ||
      cue === 'moon_formation' ||
      cue === 'moon_luminance_waves' ||
      cue === 'moon_decay_particles'
    ) {
      targetPhase = 'moon_river';
    } else if (t < 23.0) {
      targetPhase = 'saturn';
    } else if (t < 62.0) {
      targetPhase = 'lake_roses';
    } else if (t < 96.0 || cue === 'city_window') {
      targetPhase = 'city_window';
    } else if (t < 113.5 || cue === 'moon_river_return') {
      targetPhase = 'moon_river';
    } else if (t < 152.0 || cue === 'starfield_time_cycle') {
      targetPhase = 'saturn';
    } else {
      targetPhase = 'hands';
    }

    if (targetPhase !== this.currentPhase) {
      this.currentPhase = targetPhase;
      this.enterPhase(targetPhase);
    }

    for (let i = this.activeWaves.length - 1; i >= 0; i--) {
      const w = this.activeWaves[i];
      w.radius += w.speed * ctx.dt;
      const life = w.radius / Math.max(0.01, w.maxRadius);
      w.alpha = Math.max(0, w.alpha * (1 - ctx.dt * 0.85));
      if (life >= 1 || w.alpha <= 0.008) {
        this.activeWaves.splice(i, 1);
      }
    }

    const wrapFadeOut = p > 0.975 ? Math.min(1, (p - 0.975) / 0.024) : 0;
    const wrapFadeIn = p < 0.01 ? Math.max(0, 0.45 * (1 - p / 0.01)) : 0;
    const fadeBlack = Math.max(wrapFadeOut, wrapFadeIn);

    let attraction = 0.88;
    let turbulence = 0.04;
    let moonDetachFraction = 0;
    let starTimeCycle = false;
    let globalAlpha = 1.0;
    let bloomBoost = ctx.audio.amplitude * 0.34;
    let distortionPulse = ctx.audio.sectionTransition * 0.22;
    let convergence = 0.4;
    let textAnchorY = 0.0;
    const smokeIntensity = targetPhase === 'saturn' ? 0.24 : 0.55 + ctx.audio.amplitude * 0.26;

    let colorShift = 0.48 + Math.sin(ctx.time * 0.38) * 0.22 + (ctx.audio.mids - ctx.audio.bass) * 0.14;

    if (targetPhase === 'lake_roses') {
      const localP = Math.max(0, Math.min(1, (t - 23) / 39));
      convergence = Math.sin(localP * Math.PI * 0.85) * 0.95;
      attraction = 0.92;
      turbulence = 0.024 + ctx.audio.highs * 0.028;
      colorShift = 0.48 + Math.sin(ctx.time * 0.5) * 0.14;
      textAnchorY = -0.46;

      this.waveCooldown -= ctx.dt;
      if (ctx.audio.isBeat && this.waveCooldown <= 0) {
        this.waveCooldown = 1.15;
        this.spawnWave({
          x: 0.0,
          y: 0.0,
          radius: 0.03,
          maxRadius: 0.78,
          alpha: 0.24 + ctx.audio.bass * 0.16,
          color: this.activeWaves.length % 2 === 0 ? PALETTE_RGB.pinkPastel : PALETTE_RGB.blueBright,
          speed: 0.32,
        });
      }
    } else if (targetPhase === 'city_window') {
      attraction = 0.9;
      turbulence = 0.03 + ctx.audio.highs * 0.035;
      colorShift = 0.42 + Math.sin(ctx.time * 0.45) * 0.22;
      bloomBoost += ctx.audio.beatPulse * 0.35;
      // Centered cleanly in the open night sky above the L.A. skyline
      textAnchorY = 0.36;

      if (ctx.audio.isBeat) {
        this.spawnWave({
          x: 0.46,
          y: -0.18,
          radius: 0.03,
          maxRadius: 0.55,
          alpha: 0.18 + ctx.audio.mids * 0.12,
          color: PALETTE_RGB.pinkPastel,
          speed: 0.34,
        });
      }
    } else if (targetPhase === 'moon_river') {
      const isLuminanceWaves = cue === 'moon_luminance_waves';
      const isDecay = cue === 'moon_decay_particles';
      const moonLum = isLuminanceWaves
        ? 0.72 + ctx.dialogue.progress * 0.28
        : isDecay
          ? Math.max(0.32, 0.9 - ctx.dialogue.progress * 0.48)
          : 0.55;

      moonDetachFraction = isDecay ? Math.min(1, ctx.dialogue.progress * 1.15) : 0;
      attraction = isDecay ? 0.54 - moonDetachFraction * 0.16 : 0.9;
      turbulence = 0.032 + ctx.audio.mids * 0.05;
      bloomBoost += moonLum * 0.56;
      colorShift = isLuminanceWaves ? 0.3 : 0.56;
      globalAlpha = isDecay ? Math.max(0.65, 1.0 - moonDetachFraction * 0.26) : 0.96 + moonLum * 0.18;
      textAnchorY = -0.22;

      this.waveCooldown -= ctx.dt;
      if ((isLuminanceWaves && this.waveCooldown <= 0) || (ctx.audio.isBeat && !isDecay && this.waveCooldown <= 0)) {
        this.waveCooldown = isLuminanceWaves ? 1.1 : 1.8;
        this.spawnWave({
          x: -0.16,
          y: 0.35,
          radius: 0.16,
          maxRadius: isLuminanceWaves ? 1.3 : 0.78,
          alpha: isLuminanceWaves ? 0.34 + ctx.audio.amplitude * 0.18 : 0.2,
          color: isLuminanceWaves ? PALETTE_RGB.pinkPastel : PALETTE_RGB.blueElectric,
          speed: isLuminanceWaves ? 0.34 : 0.26,
        });
      }
    } else if (targetPhase === 'saturn') {
      starTimeCycle = true;
      attraction = 0.88;
      turbulence = 0.04 + ctx.audio.mids * 0.06;
      colorShift = 0.5 + 0.38 * Math.sin(ctx.time * 0.48 + ctx.audio.bass * 0.6);
      bloomBoost += 0.32 + ctx.audio.highs * 0.38;
      // Centered cleanly below Saturn & its rings (Saturn sits at y = +0.24)
      textAnchorY = -0.44;

      if (ctx.audio.isBeat) {
        this.spawnWave({
          x: 0.0,
          y: 0.24,
          radius: 0.24,
          maxRadius: 0.95,
          alpha: 0.2,
          color: colorShift > 0.5 ? PALETTE_RGB.blueBright : PALETTE_RGB.pinkPastel,
          speed: 0.32,
        });
      }
    } else {
      const finP = Math.max(0, Math.min(1, (t - 152) / Math.max(1, ctx.duration - 152)));
      convergence = Math.min(1, finP * 1.2);
      attraction = finP > 0.92 ? 0.42 : 0.92;
      turbulence = finP > 0.92 ? 0.16 : 0.02 + ctx.audio.highs * 0.022;
      bloomBoost += 0.35 + convergence * 0.42 + ctx.audio.beatPulse * 0.24;
      globalAlpha = finP > 0.92 ? Math.max(0.2, 1 - (finP - 0.92) / 0.08) : 1.0;
      textAnchorY = -0.44;

      this.waveCooldown -= ctx.dt;
      if (this.waveCooldown <= 0 && ctx.audio.isBeat) {
        this.waveCooldown = 1.15;
        this.spawnWave({
          x: -0.01,
          y: 0.018,
          radius: 0.02,
          maxRadius: 0.92,
          alpha: 0.26 + ctx.audio.amplitude * 0.15,
          color: this.activeWaves.length % 2 === 0 ? PALETTE_RGB.pinkPastel : PALETTE_RGB.blueBright,
          speed: 0.36,
        });
      }
    }

    this.particles.update({
      dt: ctx.dt,
      time: ctx.time,
      audio: ctx.audio,
      attraction,
      turbulence,
      audioBreath: ctx.audio.bass * 0.28 + ctx.audio.beatPulse * 0.14,
      paletteShift: Math.max(0.12, Math.min(0.88, colorShift)),
      moonDetachFraction,
      starTimeCycle,
      globalAlpha,
      smokeIntensity,
      convergence,
    });

    return {
      fadeBlack,
      colorShift: Math.max(0, Math.min(1, colorShift)),
      bloomBoost,
      vhsBoost: ctx.audio.bass * 0.26 + ctx.audio.amplitude * 0.14,
      distortionPulse,
      textAnchorY,
      lightWaves: this.activeWaves,
      constellationLinks: targetPhase === 'saturn' ? this.constellationLinks : [],
    };
  }

  private enterPhase(phase: FlowPhase): void {
    this.waveCooldown = 0;

    if (phase === 'lake_roses') {
      const tracedRoses = this.tracer.getRosePairTargets();
      const roseScene = tracedRoses.length > 0 ? tracedRoses : this.lakeRoses.createLakeAndRoses();
      this.constellationLinks = [];
      this.particles.assignTargets([...this.smokeTargets, ...roseScene], 1, 1, 0, 500);
      return;
    }

    if (phase === 'city_window') {
      const cityScene = this.moonStars.createMidnightWindowAndCity();
      this.constellationLinks = [];
      this.particles.assignTargets([...this.smokeTargets, ...cityScene], 1, 1, 0, 500);
      return;
    }

    if (phase === 'moon_river') {
      const tracedRiver = this.tracer.getMoonRiverTargets();
      if (tracedRiver.length > 0) {
        this.constellationLinks = [];
        this.particles.assignTargets([...this.smokeTargets, ...tracedRiver], 1, 1, 0, 500);
      } else {
        const layout = this.moonStars.createMoonLayout(1800, 1200, -0.16, 0.35);
        this.constellationLinks = [];
        this.particles.assignTargets(
          [...this.smokeTargets, ...layout.moonTargets, ...layout.surroundingStars],
          1,
          1,
          0,
          500
        );
      }
      return;
    }

    if (phase === 'saturn') {
      const saturnSky = this.moonStars.createSaturnAndConstellations(4600, 7200, 5800);
      const offset = this.smokeTargets.length;
      this.constellationLinks = saturnSky.constellationLinks.map((l) => ({
        ...l,
        indexA: l.indexA + offset,
        indexB: l.indexB + offset,
      }));
      this.particles.assignTargets([...this.smokeTargets, ...saturnSky.stars], 1, 1, 0, 400);
      return;
    }

    if (phase === 'hands') {
      const tracedHands = this.tracer.getHandsTargets();
      this.constellationLinks = [];
      this.particles.assignTargets([...this.smokeTargets, ...tracedHands], 1, 1, 0, 700);
    }
  }

  private spawnWave(wave: LightWave): void {
    if (this.activeWaves.length < 14) {
      this.activeWaves.push({ ...wave });
    }
  }
}
