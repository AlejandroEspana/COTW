import { PALETTE_RGB, type AudioFeatures, type NumericTarget, type ParticleRole } from '../types';

export interface ParticleUpdateOptions {
  dt: number;
  time: number;
  audio: AudioFeatures;
  attraction: number;
  turbulence: number;
  audioBreath: number;
  paletteShift: number;
  moonDetachFraction: number;
  starTimeCycle: boolean;
  globalAlpha: number;
  smokeIntensity: number;
  /** How close the two roses (or two hands) drift toward collision (0..1) */
  convergence: number;
}

interface TextSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  g: number;
  b: number;
  digit: number;
  scale: number;
  life: number;
  maxLife: number;
}

/**
 * High-capacity pooled particle system managing up to 9,000 numeric 0-9 glyphs
 * for the lake & mirror roses, Moon & Stars constellations, almost-colliding hands,
 * smoke motes, and dialogue sparks.
 */
export class ParticleSystem {
  public readonly maxParticles: number;

  public readonly x: Float32Array;
  public readonly y: Float32Array;
  public readonly vx: Float32Array;
  public readonly vy: Float32Array;
  public readonly tx: Float32Array;
  public readonly ty: Float32Array;

  public readonly r: Float32Array;
  public readonly g: Float32Array;
  public readonly b: Float32Array;
  public readonly tr: Float32Array;
  public readonly tg: Float32Array;
  public readonly tb: Float32Array;

  public readonly digit: Float32Array;
  public readonly baseDigit: Uint8Array;
  public readonly scale: Float32Array;
  public readonly targetScale: Float32Array;
  public readonly alpha: Float32Array;
  public readonly targetAlpha: Float32Array;

  public readonly phase: Float32Array;
  public readonly lifeCycle: Float32Array;
  /** 0=ambient, 2=moon, 3=star, 5=smoke, 6=lake, 7=rose_pink, 8=rose_blue, 9=hand_pink, 10=hand_blue */
  public readonly role: Uint8Array;
  public readonly detached: Uint8Array;

  public activeCount = 0;

  private readonly sparks: TextSpark[] = [];
  private readonly maxSparks = 450;

  constructor(maxParticles = 24000) {
    this.maxParticles = maxParticles;
    this.x = new Float32Array(maxParticles);
    this.y = new Float32Array(maxParticles);
    this.vx = new Float32Array(maxParticles);
    this.vy = new Float32Array(maxParticles);
    this.tx = new Float32Array(maxParticles);
    this.ty = new Float32Array(maxParticles);

    this.r = new Float32Array(maxParticles);
    this.g = new Float32Array(maxParticles);
    this.b = new Float32Array(maxParticles);
    this.tr = new Float32Array(maxParticles);
    this.tg = new Float32Array(maxParticles);
    this.tb = new Float32Array(maxParticles);

    this.digit = new Float32Array(maxParticles);
    this.baseDigit = new Uint8Array(maxParticles);
    this.scale = new Float32Array(maxParticles);
    this.targetScale = new Float32Array(maxParticles);
    this.alpha = new Float32Array(maxParticles);
    this.targetAlpha = new Float32Array(maxParticles);

    this.phase = new Float32Array(maxParticles);
    this.lifeCycle = new Float32Array(maxParticles);
    this.role = new Uint8Array(maxParticles);
    this.detached = new Uint8Array(maxParticles);

    this.seedInitialPositions();
  }

  public seedInitialPositions(): void {
    this.sparks.length = 0;
    for (let i = 0; i < this.maxParticles; i++) {
      const rx = (Math.random() - 0.5) * 2.1;
      const ry = (Math.random() - 0.5) * 2.1;
      this.x[i] = rx;
      this.y[i] = ry;
      this.tx[i] = rx;
      this.ty[i] = ry;
      this.vx[i] = 0;
      this.vy[i] = 0;

      const isPink = i % 2 === 0;
      const col = isPink ? PALETTE_RGB.pinkIntense : PALETTE_RGB.blueElectric;
      this.r[i] = col[0];
      this.g[i] = col[1];
      this.b[i] = col[2];
      this.tr[i] = col[0];
      this.tg[i] = col[1];
      this.tb[i] = col[2];

      const d = Math.floor(Math.random() * 10);
      this.digit[i] = d;
      this.baseDigit[i] = d;
      this.scale[i] = 0.68;
      this.targetScale[i] = 0.68;
      this.alpha[i] = 0;
      this.targetAlpha[i] = 0;
      this.phase[i] = Math.random() * Math.PI * 2;
      this.lifeCycle[i] = Math.random();
      this.role[i] = 0;
      this.detached[i] = 0;
    }
    this.activeCount = 0;
  }

  public emitTextSparks(nx: number, ny: number, isPink: boolean, count = 4): void {
    for (let i = 0; i < count; i++) {
      if (this.sparks.length >= this.maxSparks) {
        this.sparks.shift();
      }
      const col = isPink
        ? Math.random() > 0.4 ? PALETTE_RGB.pinkPastel : PALETTE_RGB.pinkIntense
        : Math.random() > 0.4 ? PALETTE_RGB.blueElectric : PALETTE_RGB.blueBright;

      this.sparks.push({
        x: nx + (Math.random() - 0.5) * 0.03,
        y: ny + (Math.random() - 0.5) * 0.03,
        vx: (Math.random() - 0.5) * 0.11,
        vy: 0.07 + Math.random() * 0.13,
        r: col[0],
        g: col[1],
        b: col[2],
        digit: Math.floor(Math.random() * 10),
        scale: 0.5 + Math.random() * 0.32,
        life: 0,
        maxLife: 1.4 + Math.random() * 1.1,
      });
    }
  }

  public getSparks(): readonly TextSpark[] {
    return this.sparks;
  }

  public assignTargets(
    targets: readonly NumericTarget[],
    aspectScaleX = 1.0,
    aspectScaleY = 1.0,
    offsetY = 0.0,
    keepSurplusAmbient = 0
  ): void {
    const count = Math.min(this.maxParticles - this.maxSparks, targets.length);
    for (let i = 0; i < count; i++) {
      const t = targets[i];
      const useRaw =
        t.role === 'lake' ||
        t.role === 'rose_pink' ||
        t.role === 'rose_blue' ||
        t.role === 'hand_pink' ||
        t.role === 'hand_blue' ||
        t.role === 'smoke' ||
        t.role === 'star';
      this.tx[i] = useRaw ? t.nx : t.nx * aspectScaleX;
      this.ty[i] = useRaw ? t.ny : t.ny * aspectScaleY + offsetY;
      this.tr[i] = t.r;
      this.tg[i] = t.g;
      this.tb[i] = t.b;
      this.baseDigit[i] = t.digit;
      this.targetScale[i] = t.scale;
      this.targetAlpha[i] = t.luminance;
      this.role[i] = this.encodeRole(t.role);
      this.detached[i] = 0;

      if (t.role === 'smoke') {
        this.x[i] = this.tx[i];
        this.y[i] = this.ty[i];
      }
    }

    const total = Math.min(this.maxParticles - this.maxSparks, count + keepSurplusAmbient);
    for (let i = count; i < total; i++) {
      const rx = (Math.random() - 0.5) * 1.94;
      const ry = (Math.random() - 0.5) * 1.9;
      this.tx[i] = rx;
      this.ty[i] = ry;
      const col = i % 2 === 0 ? PALETTE_RGB.pinkPastel : PALETTE_RGB.blueElectric;
      this.tr[i] = col[0];
      this.tg[i] = col[1];
      this.tb[i] = col[2];
      this.baseDigit[i] = i % 10;
      this.targetScale[i] = 0.42 + (i % 5) * 0.08;
      this.targetAlpha[i] = 0.22 + (i % 4) * 0.08;
      this.role[i] = 0;
      this.detached[i] = 0;
    }

    this.activeCount = total;
  }

  public disperse(strength: number, upwardBias = 0.0): void {
    for (let i = 0; i < this.activeCount; i++) {
      if (this.role[i] === 5) continue;
      const dx = this.x[i];
      const dy = this.y[i];
      const dist = Math.hypot(dx, dy) + 0.05;
      const jitter = 0.65 + Math.random() * 0.7;
      this.vx[i] += (dx / dist) * strength * jitter + (Math.random() - 0.5) * strength * 0.55;
      this.vy[i] += (dy / dist) * strength * jitter + (Math.random() - 0.5) * strength * 0.55 + upwardBias;
    }
  }

  public update(opts: ParticleUpdateOptions): void {
    const {
      dt,
      time,
      audio,
      attraction,
      turbulence,
      audioBreath,
      paletteShift,
      moonDetachFraction,
      starTimeCycle,
      globalAlpha,
      smokeIntensity,
      convergence,
    } = opts;

    const damping = Math.exp(-dt * (2.2 + attraction * 4.8));
    const colorRate = 1 - Math.exp(-dt * 3.8);
    const scaleRate = 1 - Math.exp(-dt * 5.0);
    const alphaRate = 1 - Math.exp(-dt * 4.4);

    const beatScaleBoost = 1 + audio.beatPulse * 0.14;
    const digitShimmerChance = audio.highs * 0.06 + audio.beatPulse * 0.03;
    const moonThreshold = Math.max(0, Math.min(1, moonDetachFraction));

    for (let i = 0; i < this.activeCount; i++) {
      const pRole = this.role[i];
      const ph = this.phase[i];

      // Ambient drifting smoke ribbons rising softly in the dark
      if (pRole === 5) {
        this.lifeCycle[i] += dt * (0.12 + (i % 5) * 0.022);
        if (this.lifeCycle[i] >= 1) {
          this.lifeCycle[i] -= 1;
          this.x[i] = -0.62 + (Math.random() - 0.5) * 0.03;
          this.y[i] = -0.82;
          this.vx[i] = 0.02 + Math.random() * 0.025;
          this.vy[i] = 0.14 + Math.random() * 0.08;
        }
        const age = this.lifeCycle[i];
        const curl = Math.sin(age * 8.5 + time * 1.05 + ph) * (0.1 + audio.mids * 0.12);
        this.vx[i] += (curl - this.vx[i] * 0.6) * dt * 2.2;
        this.vy[i] += (0.2 + audio.amplitude * 0.08 - this.vy[i]) * dt * 1.6;
        this.x[i] += this.vx[i] * dt;
        this.y[i] += this.vy[i] * dt;

        const cool = Math.min(1, age * 1.3);
        const col = age < 0.14 ? PALETTE_RGB.emberHot : cool < 0.55 ? PALETTE_RGB.pinkPastel : PALETTE_RGB.blueElectric;
        this.r[i] += (col[0] - this.r[i]) * colorRate;
        this.g[i] += (col[1] - this.g[i]) * colorRate;
        this.b[i] += (col[2] - this.b[i]) * colorRate;

        const fade = Math.sin(age * Math.PI);
        const smokeAlpha = fade * smokeIntensity * globalAlpha * 0.55;
        this.alpha[i] += (smokeAlpha - this.alpha[i]) * alphaRate;
        this.scale[i] += ((0.42 + age * 0.4) - this.scale[i]) * scaleRate;
        continue;
      }

      // Moon detachment progression
      if (pRole === 2 && moonThreshold > 0) {
        const detachThreshold = Math.sin(ph * 7.13) * 0.5 + 0.5;
        if (detachThreshold < moonThreshold && this.detached[i] === 0) {
          this.detached[i] = 1;
          this.vx[i] += (Math.random() - 0.5) * 0.24 + 0.08;
          this.vy[i] += 0.11 + Math.random() * 0.2;
        }
      } else if (pRole === 2 && moonThreshold === 0) {
        this.detached[i] = 0;
      }

      const isDetached = this.detached[i] === 1;

      // Compute role-specific dynamic target offset (mirror shimmer, rose approach, hand reach)
      let goalX = this.tx[i];
      let goalY = this.ty[i];

      if (pRole === 6) {
        // Shimmering lake water mirror wave
        goalY += Math.sin(goalX * 9.0 + time * 1.8) * (0.006 + audio.bass * 0.012);
      } else if (pRole === 7) {
        // Lower pink rose sways gently & rises closer to the mirror line
        const sway = Math.sin(time * 0.95 + Math.abs(goalY) * 2.5) * 0.014;
        goalX += sway;
        goalY += (0.018 * convergence) + audio.bass * 0.008;
      } else if (pRole === 8) {
        // Upper blue mirror reflection rose ripples subtly like water reflection & descends closer
        const waterRipple = Math.sin(goalY * 30.0 - time * 2.6) * (0.008 + audio.mids * 0.014);
        const sway = Math.sin(time * 0.95 + Math.abs(goalY) * 2.5) * 0.014;
        goalX += sway + waterRipple;
        goalY -= (0.018 * convergence) + audio.bass * 0.008;
      } else if (pRole === 9) {
        // Lower-left pink hand reaches softly inward toward collision
        const reach = convergence * 0.022 + audio.beatPulse * 0.006;
        goalX += reach;
        goalY += reach * 0.35;
      } else if (pRole === 10) {
        // Upper-right blue hand reaches softly inward toward collision
        const reach = convergence * 0.022 + audio.beatPulse * 0.006;
        goalX -= reach;
        goalY -= reach * 0.35;
      } else {
        const breathFactor = 1 + audioBreath * 0.04;
        goalX *= breathFactor;
        goalY *= breathFactor;
      }

      const flowAngle =
        Math.sin(this.y[i] * 3.1 + time * 0.65 + ph * 0.2) +
        Math.cos(this.x[i] * 2.7 - time * 0.52);
      const turb = turbulence * (0.35 + audio.mids * 0.85 + audio.amplitude * 0.45);
      const fx = Math.cos(flowAngle) * turb;
      const fy = Math.sin(flowAngle) * turb + (isDetached ? 0.18 : 0);

      if (!isDetached && attraction > 0.001) {
        const dx = goalX - this.x[i];
        const dy = goalY - this.y[i];
        const pull = attraction * 18.0;
        this.vx[i] += (dx * pull + fx) * dt;
        this.vy[i] += (dy * pull + fy) * dt;
      } else {
        this.vx[i] += fx * dt;
        this.vy[i] += fy * dt;
      }

      this.vx[i] *= damping;
      this.vy[i] *= damping;
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;

      if (isDetached || pRole === 0 || (starTimeCycle && pRole === 3)) {
        if (this.x[i] > 1.15) this.x[i] = -1.15;
        else if (this.x[i] < -1.15) this.x[i] = 1.15;
        if (this.y[i] > 1.15) this.y[i] = -1.15;
        else if (this.y[i] < -1.15) this.y[i] = 1.15;
      }

      let goalR = this.tr[i];
      let goalG = this.tg[i];
      let goalB = this.tb[i];

      // Preserve exact palette on roses, hands, Saturn, and L.A. skyline
      const keepExactPalette = (pRole >= 6 && pRole <= 10) || pRole >= 11;
      if (!keepExactPalette && Math.abs(paletteShift - 0.5) > 0.02) {
        const shiftTint = paletteShift < 0.5 ? PALETTE_RGB.pinkIntense : PALETTE_RGB.blueElectric;
        const mix = Math.abs(paletteShift - 0.5) * 0.65;
        goalR = goalR * (1 - mix) + shiftTint[0] * mix;
        goalG = goalG * (1 - mix) + shiftTint[1] * mix;
        goalB = goalB * (1 - mix) + shiftTint[2] * mix;
      }

      this.r[i] += (goalR - this.r[i]) * colorRate;
      this.g[i] += (goalG - this.g[i]) * colorRate;
      this.b[i] += (goalB - this.b[i]) * colorRate;

      let desiredAlpha = this.targetAlpha[i] * globalAlpha;
      if (isDetached) {
        desiredAlpha *= Math.max(0.15, 0.75 - moonThreshold * 0.5);
      } else if (starTimeCycle && pRole === 3) {
        this.lifeCycle[i] += dt * (0.09 + (i % 7) * 0.018);
        if (this.lifeCycle[i] >= 1) {
          this.lifeCycle[i] -= 1;
          this.tx[i] = (Math.random() - 0.5) * 1.94;
          this.ty[i] = (Math.random() - 0.5) * 1.88;
          this.x[i] = this.tx[i];
          this.y[i] = this.ty[i];
          const swapCol = Math.random() > 0.5 ? PALETTE_RGB.pinkPastel : PALETTE_RGB.blueElectric;
          this.tr[i] = swapCol[0];
          this.tg[i] = swapCol[1];
          this.tb[i] = swapCol[2];
        }
        const wave = Math.sin(this.lifeCycle[i] * Math.PI);
        desiredAlpha *= Math.pow(wave, 1.35);
      } else if (pRole === 12) {
        // Gentle orbital shimmer along Saturn's rings
        desiredAlpha *= 0.78 + 0.22 * Math.sin(time * 3.1 + ph * 2.0) + audio.highs * 0.18;
      } else if (pRole === 13) {
        // Distant L.A. city lights & neon billboard flicker gently with mids/beats
        desiredAlpha *= 0.72 + 0.28 * Math.sin(time * 2.6 + ph * 3.0) + audio.beatPulse * 0.2;
      } else if (pRole === 3 || pRole === 6) {
        desiredAlpha *= 0.76 + 0.24 * Math.sin(time * 2.2 + ph) + audio.highs * 0.2;
      }

      this.alpha[i] += (Math.min(1, Math.max(0, desiredAlpha)) - this.alpha[i]) * alphaRate;

      const desiredScale =
        this.targetScale[i] * (pRole >= 7 ? beatScaleBoost * 0.95 : 1 + audio.highs * 0.1);
      this.scale[i] += (desiredScale - this.scale[i]) * scaleRate;

      if (digitShimmerChance > 0.005 && Math.random() < digitShimmerChance * 0.15) {
        this.digit[i] = (this.baseDigit[i] + Math.floor(Math.random() * 3)) % 10;
      } else if (Math.random() < 0.04) {
        this.digit[i] = this.baseDigit[i];
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        this.sparks.splice(i, 1);
        continue;
      }
      s.vx += Math.sin(time * 3 + i) * 0.04 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
  }

  private encodeRole(role: ParticleRole): number {
    switch (role) {
      case 'moon':
        return 2;
      case 'star':
        return 3;
      case 'smoke':
        return 5;
      case 'lake':
        return 6;
      case 'rose_pink':
        return 7;
      case 'rose_blue':
        return 8;
      case 'hand_pink':
        return 9;
      case 'hand_blue':
        return 10;
      case 'saturn_planet':
        return 11;
      case 'saturn_ring':
        return 12;
      case 'city':
        return 13;
      case 'window':
        return 14;
      default:
        return 0;
    }
  }
}
