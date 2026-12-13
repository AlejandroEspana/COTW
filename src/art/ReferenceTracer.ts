import { PALETTE_RGB, type NumericTarget, type RgbColor } from '../types';
import handsUrl from './HandsNearyTouching.jpg';
import moonUrl from './moon.jpg';
import roseUrl from './rose.webp';

const DIGIT_RAMP = [1, 7, 4, 2, 3, 5, 6, 9, 0, 8] as const;

/**
 * High-definition pixel-to-numeric-code tracer for:
 * - moon.jpg (crisp Full Moon with real craters/maria & dramatic backlit clouds)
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
    const img = await this.loadImage(moonUrl);
    const natW = img.naturalWidth || 843;
    const natH = img.naturalHeight || 1500;

    // Crop the dramatic 1:1 composition containing the Full Moon + silver-lined storm clouds
    const cropY0 = natH * 0.14;
    const cropH = natH * 0.58;
    const w = 186;
    const h = 186;

    this.offscreen.width = w;
    this.offscreen.height = h;
    this.ctx.clearRect(0, 0, w, h);
    this.ctx.drawImage(img, 0, cropY0, natW, cropH, 0, 0, w, h);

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
        edge[y * w + x] = Math.min(1, Math.sqrt(gx * gx + gy * gy) * 1.25);

        const mean = (tl + tc + tr + ml + mc + mr + bl + bc + br) / 9;
        contrast[y * w + x] = Math.min(1, Math.abs(mc - mean) * 3.8);
      }
    }

    // Locate the exact bright Moon center in the cropped canvas
    let sumX = 0;
    let sumY = 0;
    let hits = 0;
    for (let y = Math.floor(h * 0.15); y < Math.floor(h * 0.48); y++) {
      for (let x = Math.floor(w * 0.35); x < Math.floor(w * 0.72); x++) {
        const i = y * w + x;
        if (lum[i] > 0.62) {
          sumX += x / (w - 1);
          sumY += y / (h - 1);
          hits++;
        }
      }
    }
    const moonFx = hits > 10 ? sumX / hits : 0.54;
    const moonFy = hits > 10 ? sumY / hits : 0.325;
    const moonR = 0.142;

    // Clouds span full-bleed viewport seamlessly; Moon uses aspect-true circular radii
    const cloudSpanX = 2.0;
    const moonSpanX = 1.18;
    const spanY = 1.92;

    const targets: NumericTarget[] = [];

    for (let y = 0; y < h; y++) {
      const yFrac = y / (h - 1);
      for (let x = 0; x < w; x++) {
        const xFrac = x / (w - 1);
        const i = y * w + x;
        const l = lum[i];
        const e = edge[i];
        const c = contrast[i];

        const distMoon = Math.hypot(xFrac - moonFx, yFrac - moonFy);
        const isMoon = distMoon < moonR;

        // Exclude immediate glow ring around Moon so coordinate spans stay seamless
        if (!isMoon && distMoon < moonR * 1.28) continue;

        // Keep dark sky clean around upper Moon dome, keep clouds & silver-lit cloud rims
        const skyCutoff = yFrac < 0.38 ? 0.23 : 0.155;
        const signal = Math.min(1, l * 0.85 + e * 0.65 + c * 0.4);
        if (!isMoon && l < skyCutoff && e < 0.17) continue;

        const nx = isMoon ? (xFrac - 0.5) * moonSpanX : (xFrac - 0.5) * cloudSpanX;
        const ny = -(yFrac - 0.5) * spanY;

        let col: RgbColor;
        let role: NumericTarget['role'] = 'ambient';
        let alpha: number;
        let scale: number;
        let digit: number;

        if (isMoon) {
          const rim = distMoon > moonR * 0.88 ? 0.25 : 0;
          const boosted = Math.max(0.18, Math.min(1, (l - 0.3) * 1.55 + c * 0.4 + rim));
          if (boosted < 0.44) {
            col = this.lerpColor([118 / 255, 24 / 255, 76 / 255], PALETTE_RGB.pinkIntense, boosted / 0.44);
          } else {
            col = this.lerpColor(PALETTE_RGB.pinkPastel, PALETTE_RGB.emberHot, (boosted - 0.44) / 0.56);
          }
          role = 'moon';
          alpha = Math.min(1, 0.48 + boosted * 0.6);
          scale = distMoon > moonR * 0.88 ? 0.58 : 0.44 + boosted * 0.22;
          digit = DIGIT_RAMP[Math.min(9, Math.floor(boosted * 10))];
        } else {
          const blueBias = bArr[i] - rArr[i];
          const isBlueMist = (blueBias > 0.02 && l > 0.16) || (yFrac > 0.39 && yFrac < 0.57 && Math.abs(xFrac - moonFx) < 0.25 && l > 0.15);
          const isSilverRim = e > 0.2 || l > 0.44;

          if (isBlueMist && !isSilverRim) {
            col = this.lerpColor(PALETTE_RGB.blueDark, PALETTE_RGB.blueBright, Math.min(1, signal * 1.35));
          } else if (isSilverRim) {
            const warmCol = this.lerpColor(PALETTE_RGB.pinkIntense, PALETTE_RGB.pinkPastel, Math.min(1, l * 1.35));
            col = isBlueMist ? this.lerpColor(PALETTE_RGB.blueBright, warmCol, 0.45) : warmCol;
          } else {
            col = this.lerpColor(PALETTE_RGB.blueDark, PALETTE_RGB.pinkIntense, Math.max(0, (rArr[i] - bArr[i]) * 2.5));
          }

          alpha = Math.min(0.95, 0.22 + signal * 0.78);
          scale = isSilverRim ? 0.54 : 0.42 + signal * 0.2;
          digit = DIGIT_RAMP[Math.min(9, Math.floor(signal * 10))];
        }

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

    // Extra crisp high-density lunar sampling directly from moon.jpg for razor-sharp craters & seas
    const moonPatch = 88;
    const srcMoonX0 = (moonFx - moonR) * natW;
    const srcMoonY0 = cropY0 + (moonFy - moonR) * cropH;
    const srcMoonW = moonR * 2 * natW;
    const srcMoonH = moonR * 2 * cropH;

    this.offscreen.width = moonPatch;
    this.offscreen.height = moonPatch;
    this.ctx.clearRect(0, 0, moonPatch, moonPatch);
    this.ctx.drawImage(img, srcMoonX0, srcMoonY0, srcMoonW, srcMoonH, 0, 0, moonPatch, moonPatch);
    const mData = this.ctx.getImageData(0, 0, moonPatch, moonPatch).data;

    const moonStageX = (moonFx - 0.5) * moonSpanX;
    const moonStageY = -(moonFy - 0.5) * spanY;
    const moonStageRX = moonR * moonSpanX;
    const moonStageRY = moonR * spanY;

    for (let my = 0; my < moonPatch; my++) {
      for (let mx = 0; mx < moonPatch; mx++) {
        const ux = (mx / (moonPatch - 1)) * 2 - 1;
        const uy = (my / (moonPatch - 1)) * 2 - 1;
        const rad = Math.hypot(ux, uy);
        if (rad > 0.98) continue;

        const idx = (my * moonPatch + mx) * 4;
        const ml = (0.2126 * mData[idx] + 0.7152 * mData[idx + 1] + 0.0722 * mData[idx + 2]) / 255;
        if (ml < 0.25 && rad > 0.86) continue;

        const isRim = rad > 0.9;
        const boosted = Math.max(0.18, Math.min(1, (ml - 0.28) * 1.52 + (isRim ? 0.25 : 0)));
        const col =
          boosted < 0.42
            ? this.lerpColor([118 / 255, 24 / 255, 76 / 255], PALETTE_RGB.pinkIntense, boosted / 0.42)
            : this.lerpColor(PALETTE_RGB.pinkPastel, PALETTE_RGB.emberHot, (boosted - 0.42) / 0.58);

        targets.push({
          nx: moonStageX + ux * moonStageRX,
          ny: moonStageY - uy * moonStageRY,
          digit: isRim ? [8, 9, 0][mx % 3] : DIGIT_RAMP[Math.min(9, Math.floor(boosted * 10))],
          r: col[0],
          g: col[1],
          b: col[2],
          luminance: isRim ? 1.0 : 0.45 + boosted * 0.55,
          edgeWeight: isRim ? 1 : 0.4,
          scale: isRim ? 0.58 : 0.45 + boosted * 0.2,
          role: 'moon',
        });
      }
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
