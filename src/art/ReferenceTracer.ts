import { PALETTE_RGB, type NumericTarget, type RgbColor } from '../types';
import handsUrl from './HandsNearyTouching.jpg';
import moonRiverUrl from './MoonOverRiver.jpg';
import roseUrl from './rose.webp';

const DIGIT_RAMP = [1, 7, 4, 2, 3, 5, 6, 9, 0, 8] as const;

/**
 * High-definition pixel-to-numeric-code tracer for:
 * - MoonOverRiver.jpg (paired with high-detail procedural FBM lunar maria & crater rays)
 * - rose.webp (traced into lower Pink Rose + upper Blue Mirror Reflection Rose across the lake)
 * - HandsNearyTouching.jpg (traced into reaching Pink & Blue hands almost colliding)
 */
export class ReferenceTracer {
  private readonly offscreen: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;

  private moonRiverTargets: NumericTarget[] | null = null;
  private handsTargets: NumericTarget[] | null = null;
  private rosePairTargets: NumericTarget[] | null = null;

  constructor() {
    this.offscreen = document.createElement('canvas');
    const ctx = this.offscreen.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('Could not initialize 2D context for ReferenceTracer');
    }
    this.ctx = ctx;
  }

  public async preloadAll(): Promise<void> {
    await Promise.all([
      this.loadMoonOverRiver(),
      this.loadHands(),
      this.loadMirroredRoses(),
    ]);
  }

  public getMoonRiverTargets(): NumericTarget[] {
    return this.moonRiverTargets ?? [];
  }

  public getHandsTargets(): NumericTarget[] {
    return this.handsTargets ?? [];
  }

  public getRosePairTargets(): NumericTarget[] {
    return this.rosePairTargets ?? [];
  }

  private async loadMirroredRoses(): Promise<void> {
    const img = await this.loadImage(roseUrl);
    const w = 160;
    const h = 160;
    const { rArr, gArr, bArr, lum, edge } = this.sampleImageRgba(img, w, h);

    const targets: NumericTarget[] = [];

    // 1. Shimmering Mirror Lake Horizon & Gentle Water Reflections across full width
    const horizonPts = 540;
    for (let i = 0; i < horizonPts; i++) {
      const t = i / (horizonPts - 1);
      const nx = (t - 0.5) * 2.04;
      const distC = Math.abs(nx);
      const glow = Math.max(0.24, 1 - distC * 0.72);
      const col =
        distC < 0.28
          ? this.lerpColor(PALETTE_RGB.pinkPastel, PALETTE_RGB.blueBright, (nx + 0.28) * 1.78)
          : i % 2 === 0
            ? PALETTE_RGB.blueElectric
            : PALETTE_RGB.pinkIntense;

      targets.push({
        nx,
        ny: 0.0,
        digit: [0, 8, 9, 6][i % 4],
        r: col[0],
        g: col[1],
        b: col[2],
        luminance: 0.4 + glow * 0.52,
        edgeWeight: 1,
        scale: 0.48 + glow * 0.24,
        role: 'lake',
      });
    }

    for (let b = 0; b < 24; b++) {
      const yFrac = (b / 23) * 2 - 1;
      const yBase = yFrac * 0.88;
      const nearH = Math.exp(-Math.abs(yBase) * 4.5);
      const count = Math.round(60 + nearH * 105);
      for (let i = 0; i < count; i++) {
        const nx = (this.hash(b * 173 + i * 29) - 0.5) * 2.02;
        if (Math.abs(nx) < 0.34 && Math.abs(yBase) > 0.03) continue;
        const isUpper = yBase > 0;
        const col = isUpper
          ? this.lerpColor(PALETTE_RGB.blueDark, PALETTE_RGB.blueBright, nearH * 0.72)
          : this.lerpColor(PALETTE_RGB.blueDark, PALETTE_RGB.pinkPastel, nearH * 0.78);
        targets.push({
          nx,
          ny: yBase + (this.hash(i * 43 + b) - 0.5) * 0.018,
          digit: Math.floor(this.hash(i * 71 + b) * 10),
          r: col[0],
          g: col[1],
          b: col[2],
          luminance: 0.14 + nearH * 0.36,
          edgeWeight: nearH,
          scale: 0.38 + nearH * 0.2,
          role: 'lake',
        });
      }
    }

    // 2. Trace rose.webp (crop yFrac <= 0.855 to cleanly exclude watermark bar)
    // Top petal of rose.webp sits at yFrac ≈ 0.04; bottom stem ends at yFrac ≈ 0.855
    const yMin = 0.035;
    const yMax = 0.855;

    for (let y = 0; y < h; y++) {
      const yFrac = y / (h - 1);
      if (yFrac < yMin || yFrac > yMax) continue;

      for (let x = 0; x < w; x++) {
        const xFrac = x / (w - 1);
        const i = y * w + x;
        const l = lum[i];
        const e = edge[i];
        const redness = rArr[i] - Math.max(gArr[i], bArr[i]);

        // Discard pure white paper background
        if (l > 0.88 && e < 0.14 && redness < 0.08) continue;

        // Classify: bright petal highlight, mid red petal, or crisp black ink contour/stem/leaf
        const isPetal = redness > 0.14;
        const isHighlight = isPetal && l > 0.45;
        const isInkContour = l < 0.24 || e > 0.25;

        if (!isPetal && !isInkContour) continue;

        // Normalized rose coordinates: top petal tip -> 0.022 away from lake mirror y = 0!
        const normY = (yFrac - yMin) / (yMax - yMin); // 0 = crown petal tip, 1 = stem end
        const distFromMirror = 0.022 + normY * 0.89;
        const rx = (xFrac - 0.5) * 0.82;

        // Map lower Pink Rose (ny < 0) and upper mirrored Blue Rose (ny > 0)
        for (const isBlueMirror of [false, true]) {
          const sign = isBlueMirror ? 1 : -1;
          const role: NumericTarget['role'] = isBlueMirror ? 'rose_blue' : 'rose_pink';

          const deep: RgbColor = isBlueMirror ? PALETTE_RGB.blueDark : [140 / 255, 22 / 255, 78 / 255];
          const primary = isBlueMirror ? PALETTE_RGB.blueElectric : PALETTE_RGB.pinkIntense;
          const highlight = isBlueMirror ? PALETTE_RGB.blueBright : PALETTE_RGB.pinkPastel;

          let col: RgbColor;
          let alpha: number;
          let scale: number;
          let digit: number;

          if (isHighlight) {
            col = this.lerpColor(highlight, PALETTE_RGB.emberHot, isBlueMirror ? 0.34 : 0.48);
            alpha = 0.96;
            scale = 0.56;
            digit = [8, 9, 0][i % 3];
          } else if (isPetal) {
            col = this.lerpColor(deep, primary, 0.55 + l * 0.45);
            alpha = 0.72 + l * 0.22;
            scale = 0.48;
            digit = [6, 5, 3, 2][i % 4];
          } else if (e > 0.26) {
            // Crisp petal outline / leaf vein highlight
            col = highlight;
            alpha = 0.92;
            scale = 0.54;
            digit = [9, 8, 0, 7][i % 4];
          } else {
            // Stem, thorns & leaf blades rendered clearly in vibrant primary tone
            col = this.lerpColor(deep, primary, 0.65);
            alpha = 0.74;
            scale = 0.46;
            digit = [1, 7, 4, 3][i % 4];
          }

          targets.push({
            nx: rx,
            ny: sign * distFromMirror,
            digit,
            r: col[0],
            g: col[1],
            b: col[2],
            luminance: alpha,
            edgeWeight: e,
            scale,
            role,
          });
        }
      }
    }

    this.rosePairTargets = this.capTargets(targets, 21000);
  }

  private async loadMoonOverRiver(): Promise<void> {
    const img = await this.loadImage(moonRiverUrl);
    const w = 220;
    const h = 146;
    const { lum, edge, contrast } = this.sampleImageRgba(img, w, h);

    const targets: NumericTarget[] = [];
    const moonCenterX = -0.15;
    const moonCenterY = 0.34;
    const moonRadius = 0.235;

    for (let y = 0; y < h; y++) {
      const yFrac = y / (h - 1);
      for (let x = 0; x < w; x++) {
        const xFrac = x / (w - 1);
        const i = y * w + x;
        const l = lum[i];
        const e = edge[i];
        const c = contrast[i];

        const nx = (xFrac - 0.5) * 2.02;
        const ny = -(yFrac - 0.5) * 1.96;

        const distMoon = Math.hypot(nx - moonCenterX, ny - moonCenterY);
        if (distMoon < moonRadius * 1.06) continue;

        const isWaterZone = yFrac > 0.53;
        const isTreeLine = yFrac > 0.34 && yFrac < 0.56;
        const signal = Math.min(1, l * 0.78 + e * 0.52 + c * 0.28);

        if (!isWaterZone && signal < 0.05 && e < 0.08 && (x + y) % 3 !== 0) {
          continue;
        }

        let col: RgbColor;
        let role: NumericTarget['role'] = 'ambient';
        let alpha = Math.min(1, 0.2 + signal * 0.8);
        let scale = 0.42 + signal * 0.32;

        if (isWaterZone) {
          const moonbeam = Math.exp(-Math.pow((nx - moonCenterX) * 4.4, 2));
          const blueBase = this.lerpColor(
            PALETTE_RGB.blueDark,
            PALETTE_RGB.blueBright,
            Math.min(1, signal * 1.45)
          );
          col = this.lerpColor(
            blueBase,
            PALETTE_RGB.pinkPastel,
            Math.min(1, moonbeam * (0.5 + l * 0.9))
          );
          role = 'lake';
          alpha = Math.min(0.96, 0.24 + signal * 0.76 + moonbeam * 0.26);
          scale = 0.44 + signal * 0.32;
        } else if (isTreeLine && l < 0.16) {
          col = e > 0.14 ? PALETTE_RGB.blueElectric : PALETTE_RGB.blueDark;
          alpha = 0.22 + e * 0.65;
          scale = 0.44 + e * 0.24;
        } else {
          const haloPink = Math.exp(-Math.max(0, distMoon - moonRadius) * 5.2);
          col = this.lerpColor(PALETTE_RGB.blueDark, PALETTE_RGB.pinkIntense, haloPink * 0.88);
          if (e > 0.18) {
            col = this.lerpColor(col, PALETTE_RGB.blueBright, 0.3);
          }
          alpha = Math.min(0.78, 0.14 + signal * 0.52 + haloPink * 0.26);
        }

        const digit = DIGIT_RAMP[Math.min(9, Math.floor(signal * 10))];
        targets.push({
          nx,
          ny,
          digit,
          r: col[0],
          g: col[1],
          b: col[2],
          luminance: alpha,
          edgeWeight: e,
          scale,
          role,
        });
      }
    }

    // Sculpt an unmistakable, high-contrast 3D Full Moon with organic FBM Lunar Maria & Crater Rays (5,200 digits)
    const moonDigits = 5200;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const mariaClusters = [
      { x: -0.32, y: 0.28, rx: 0.34, ry: 0.26, depth: 0.45 },
      { x: 0.24, y: 0.26, rx: 0.26, ry: 0.28, depth: 0.42 },
      { x: 0.4, y: -0.04, rx: 0.24, ry: 0.24, depth: 0.44 },
      { x: -0.44, y: -0.14, rx: 0.3, ry: 0.34, depth: 0.4 },
      { x: 0.06, y: -0.36, rx: 0.22, ry: 0.2, depth: 0.35 },
      { x: -0.05, y: 0.04, rx: 0.18, ry: 0.16, depth: 0.3 },
    ];
    const craters = [
      { x: -0.14, y: -0.56, r: 0.12 },
      { x: -0.36, y: 0.06, r: 0.11 },
      { x: 0.46, y: 0.34, r: 0.09 },
      { x: 0.14, y: 0.54, r: 0.085 },
      { x: 0.18, y: -0.18, r: 0.075 },
    ];

    for (let i = 0; i < moonDigits; i++) {
      const t = (i + 0.5) / moonDigits;
      const rad = Math.sqrt(t);
      const theta = i * goldenAngle;

      const sx = Math.cos(theta) * rad;
      const sy = Math.sin(theta) * rad;
      const sz = Math.sqrt(Math.max(0, 1 - sx * sx - sy * sy));

      // Spherical lunar illumination + razor-sharp luminous limb ring
      const sphereLight = 0.56 + 0.44 * Math.max(0, sx * 0.34 + sy * 0.3 + sz * 0.89);
      const isOuterRim = rad > 0.945;

      // Multi-octave organic FBM distortion for natural irregular lunar sea edges
      const fbm =
        0.09 * Math.sin(sx * 7.3 + sy * 5.1) +
        0.05 * Math.cos(sx * 13.7 - sy * 11.3) +
        0.025 * Math.sin(sx * 24.1 + sy * 19.7);

      let darkMaria = 0;
      for (const m of mariaClusters) {
        const d = Math.hypot((sx - m.x) / m.rx, (sy - m.y) / m.ry) + fbm * 1.4;
        if (d < 1.0) {
          darkMaria = Math.max(darkMaria, Math.cos(d * Math.PI * 0.5) * m.depth);
        }
      }

      let craterRim = 0;
      let craterBowl = 0;
      for (const cr of craters) {
        const d = Math.hypot(sx - cr.x, sy - cr.y);
        if (d < cr.r) {
          const norm = d / cr.r;
          if (norm > 0.68) craterRim = Math.max(craterRim, 0.36);
          else craterBowl = Math.max(craterBowl, (1 - norm / 0.68) * 0.3);
        }
      }

      const lum = Math.max(
        0.22,
        Math.min(1.0, sphereLight - darkMaria - craterBowl + craterRim + (isOuterRim ? 0.32 : 0))
      );

      let col: RgbColor;
      if (darkMaria > 0.24 && !isOuterRim) {
        // Deep contrasting lunar maria so the "Man in the Moon" / seas pattern stands out unmistakably!
        col = this.lerpColor([118 / 255, 24 / 255, 76 / 255], PALETTE_RGB.pinkIntense, lum * 0.85);
      } else {
        col = this.lerpColor(PALETTE_RGB.pinkIntense, PALETTE_RGB.pinkPastel, Math.min(1, lum * 1.15));
        if (lum > 0.72 || isOuterRim) {
          col = this.lerpColor(col, PALETTE_RGB.emberHot, (lum - 0.62) * 1.55);
        }
      }

      const digit = isOuterRim
        ? [8, 9, 0][i % 3]
        : DIGIT_RAMP[Math.min(9, Math.floor(lum * 10))];

      targets.push({
        nx: moonCenterX + sx * moonRadius,
        ny: moonCenterY + sy * moonRadius,
        digit,
        r: col[0],
        g: col[1],
        b: col[2],
        luminance: isOuterRim ? 1.0 : 0.38 + lum * 0.62,
        edgeWeight: isOuterRim ? 1 : craterRim,
        scale: isOuterRim ? 0.66 : 0.44 + lum * 0.24,
        role: 'moon',
      });
    }

    // Subtle atmospheric lunar ring halo
    for (let k = 0; k < 220; k++) {
      const a = (k / 220) * Math.PI * 2;
      const rHalo = moonRadius * (1.06 + (k % 3) * 0.045);
      targets.push({
        nx: moonCenterX + Math.cos(a) * rHalo,
        ny: moonCenterY + Math.sin(a) * rHalo,
        digit: [1, 7, 4, 2][k % 4],
        r: PALETTE_RGB.pinkPastel[0],
        g: PALETTE_RGB.pinkPastel[1],
        b: PALETTE_RGB.pinkPastel[2],
        luminance: 0.34 - (k % 3) * 0.08,
        edgeWeight: 0.3,
        scale: 0.42,
        role: 'moon',
      });
    }

    this.moonRiverTargets = this.capTargets(targets, 21500);
  }

  private async loadHands(): Promise<void> {
    const img = await this.loadImage(handsUrl);
    const w = 188;
    const h = 188;
    const { lum, edge, contrast } = this.sampleImageRgba(img, w, h);

    const targets: NumericTarget[] = [];
    for (let y = 0; y < h; y++) {
      const yFrac = y / (h - 1);
      for (let x = 0; x < w; x++) {
        const xFrac = x / (w - 1);
        const i = y * w + x;
        const l = lum[i];
        const e = edge[i];
        const c = contrast[i];

        const darkness = 1 - l;
        const isHandInterior = darkness > 0.48;
        const isHandContour = e > 0.12 && l < 0.78;
        const isCurtain = l >= 0.62;

        if (isCurtain && !isHandContour && (x + y) % 2 !== 0) continue;

        const nx = (xFrac - 0.5) * 1.98;
        const ny = -(yFrac - 0.5) * 1.92;
        const isLeftHand = xFrac < 0.492 - (yFrac - 0.5) * 0.12;

        if (isCurtain && !isHandInterior && !isHandContour) {
          const foldShade = Math.min(1, e * 2.2 + c * 1.4 + (1 - l) * 0.8);
          const curtainCol = this.lerpColor(
            PALETTE_RGB.blueDark,
            xFrac < 0.5 ? PALETTE_RGB.pinkIntense : PALETTE_RGB.blueElectric,
            foldShade * 0.35
          );
          targets.push({
            nx,
            ny,
            digit: DIGIT_RAMP[Math.min(9, Math.floor(foldShade * 8))],
            r: curtainCol[0],
            g: curtainCol[1],
            b: curtainCol[2],
            luminance: 0.14 + foldShade * 0.24,
            edgeWeight: e,
            scale: 0.42 + foldShade * 0.18,
            role: 'ambient',
          });
          continue;
        }

        const signal = Math.min(1, darkness * 0.68 + e * 0.78 + c * 0.3);
        const digit = DIGIT_RAMP[Math.min(9, Math.floor(signal * 10))];

        const primary = isLeftHand ? PALETTE_RGB.pinkIntense : PALETTE_RGB.blueElectric;
        const highlight = isLeftHand ? PALETTE_RGB.pinkPastel : PALETTE_RGB.blueBright;

        let col = isHandContour
          ? this.lerpColor(primary, highlight, Math.min(1, e * 1.8))
          : this.lerpColor(PALETTE_RGB.blueDark, primary, Math.min(1, 0.38 + (1 - darkness) * 0.95));

        const distTip = Math.hypot(xFrac - 0.495, yFrac - 0.5);
        if (distTip < 0.1) {
          const tipMix = (1 - distTip / 0.1) * (isHandContour ? 0.85 : 0.42);
          col = this.lerpColor(col, PALETTE_RGB.emberHot, tipMix);
        }

        targets.push({
          nx,
          ny,
          digit,
          r: col[0],
          g: col[1],
          b: col[2],
          luminance: isHandContour ? 0.98 : 0.5 + (1 - darkness) * 0.38,
          edgeWeight: e,
          scale: isHandContour ? 0.66 : 0.48,
          role: isLeftHand ? 'hand_pink' : 'hand_blue',
        });
      }
    }

    for (let k = 0; k < 96; k++) {
      const ang = (k / 96) * Math.PI * 2;
      const rad = (k % 6) * 0.005;
      const col = this.lerpColor(
        k % 2 === 0 ? PALETTE_RGB.pinkPastel : PALETTE_RGB.blueBright,
        PALETTE_RGB.emberHot,
        0.7
      );
      targets.push({
        nx: -0.01 + Math.cos(ang) * rad,
        ny: 0.018 + Math.sin(ang) * rad,
        digit: [8, 9, 0][k % 3],
        r: col[0],
        g: col[1],
        b: col[2],
        luminance: 1.0,
        edgeWeight: 1,
        scale: 0.72,
        role: k % 2 === 0 ? 'hand_pink' : 'hand_blue',
      });
    }

    this.handsTargets = this.capTargets(targets, 21500);
  }

  private sampleImageRgba(
    img: HTMLImageElement,
    w: number,
    h: number
  ): {
    rArr: Float32Array;
    gArr: Float32Array;
    bArr: Float32Array;
    lum: Float32Array;
    edge: Float32Array;
    contrast: Float32Array;
  } {
    this.offscreen.width = w;
    this.offscreen.height = h;
    this.ctx.clearRect(0, 0, w, h);
    this.ctx.drawImage(img, 0, 0, w, h);

    const data = this.ctx.getImageData(0, 0, w, h).data;
    const count = w * h;
    const rArr = new Float32Array(count);
    const gArr = new Float32Array(count);
    const bArr = new Float32Array(count);
    const lum = new Float32Array(count);
    const edge = new Float32Array(count);
    const contrast = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const idx = i * 4;
      const r = data[idx] / 255;
      const g = data[idx + 1] / 255;
      const b = data[idx + 2] / 255;
      rArr[i] = r;
      gArr[i] = g;
      bArr[i] = b;
      lum[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const xm = Math.max(0, x - 1);
        const xp = Math.min(w - 1, x + 1);
        const ym = Math.max(0, y - 1);
        const yp = Math.min(h - 1, y + 1);

        const tl = lum[ym * w + xm];
        const tc = lum[ym * w + x];
        const tr = lum[ym * w + xp];
        const ml = lum[y * w + xm];
        const mc = lum[y * w + x];
        const mr = lum[y * w + xp];
        const bl = lum[yp * w + xm];
        const bc = lum[yp * w + x];
        const br = lum[yp * w + xp];

        const gx = -tl - 2 * ml - bl + tr + 2 * mr + br;
        const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
        edge[y * w + x] = Math.min(1, Math.sqrt(gx * gx + gy * gy) * 1.2);

        const mean = (tl + tc + tr + ml + mc + mr + bl + bc + br) / 9;
        contrast[y * w + x] = Math.min(1, Math.abs(mc - mean) * 3.5);
      }
    }

    return { rArr, gArr, bArr, lum, edge, contrast };
  }

  private capTargets(items: NumericTarget[], max: number): NumericTarget[] {
    if (items.length <= max) return items;
    const out: NumericTarget[] = [];
    const step = items.length / max;
    for (let i = 0; i < max; i++) {
      out.push(items[Math.floor(i * step)]);
    }
    return out;
  }

  private lerpColor(a: RgbColor, b: RgbColor, t: number): RgbColor {
    const k = Math.max(0, Math.min(1, t));
    return [
      a[0] + (b[0] - a[0]) * k,
      a[1] + (b[1] - a[1]) * k,
      a[2] + (b[2] - a[2]) * k,
    ];
  }

  private hash(seed: number): number {
    const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  private loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Failed to load reference image: ${src}`));
      img.src = src;
    });
  }
}
