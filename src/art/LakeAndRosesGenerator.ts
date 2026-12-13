import { PALETTE_RGB, type NumericTarget, type RgbColor } from '../types';

/**
 * Iconic, high-contrast botanical mirror-lake rose generator (~11,500 0-9 numeric digits):
 * - Shimmering midnight lake mirror across the horizon
 * - Sculptural chalice-shaped Pink Rose below: flaring outer petals with rolled lips,
 *   asymmetric overlapping inner rose folds, spiral rosebud heart, 5-sepal calyx,
 *   curved thorny stem & compound rose foliage
 * - Inverted Electric-Blue mirror reflection rose above almost kissing at y = 0
 */
export class LakeAndRosesGenerator {
  public createLakeAndRoses(): NumericTarget[] {
    const targets: NumericTarget[] = [];

    this.addLakeMirror(targets);
    this.addBotanicalRose(targets, false);
    this.addBotanicalRose(targets, true);

    return targets;
  }

  private addLakeMirror(targets: NumericTarget[]): void {
    const horizonPoints = 540;
    for (let i = 0; i < horizonPoints; i++) {
      const t = i / (horizonPoints - 1);
      const nx = (t - 0.5) * 2.04;
      const distCenter = Math.abs(nx);
      const glow = Math.max(0.22, 1 - distCenter * 0.75);
      const col =
        distCenter < 0.28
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
        luminance: 0.36 + glow * 0.52,
        edgeWeight: 1,
        scale: 0.48 + glow * 0.24,
        role: 'lake',
      });
    }

    const bandCount = 26;
    for (let b = 0; b < bandCount; b++) {
      const yFrac = (b / (bandCount - 1)) * 2 - 1;
      const yBase = yFrac * 0.88;
      const nearHorizon = Math.exp(-Math.abs(yBase) * 4.8);
      const pointsInBand = Math.round(70 + nearHorizon * 115);

      for (let i = 0; i < pointsInBand; i++) {
        const seed = this.hash(b * 173 + i * 29);
        const nx = (seed - 0.5) * 2.02;
        if (Math.abs(nx) < 0.26 && Math.abs(yBase) > 0.04) continue;

        const isUpper = yBase > 0;
        const col = isUpper
          ? this.lerpColor(PALETTE_RGB.blueDark, PALETTE_RGB.blueBright, nearHorizon * 0.74)
          : this.lerpColor(PALETTE_RGB.blueDark, PALETTE_RGB.pinkPastel, nearHorizon * 0.8);

        targets.push({
          nx,
          ny: yBase + (this.hash(i * 43 + b) - 0.5) * 0.018,
          digit: Math.floor(this.hash(i * 71 + b) * 10),
          r: col[0],
          g: col[1],
          b: col[2],
          luminance: 0.14 + nearHorizon * 0.4,
          edgeWeight: nearHorizon,
          scale: 0.38 + nearHorizon * 0.2,
          role: 'lake',
        });
      }
    }
  }

  private addBotanicalRose(targets: NumericTarget[], isMirroredBlue: boolean): void {
    const sign = isMirroredBlue ? 1 : -1;
    const role = isMirroredBlue ? 'rose_blue' : 'rose_pink';

    const deep: RgbColor = isMirroredBlue ? [20 / 255, 36 / 255, 108 / 255] : [128 / 255, 22 / 255, 76 / 255];
    const primary = isMirroredBlue ? PALETTE_RGB.blueElectric : PALETTE_RGB.pinkIntense;
    const highlight = isMirroredBlue ? PALETTE_RGB.blueBright : PALETTE_RGB.pinkPastel;
    const rimHot = this.lerpColor(highlight, PALETTE_RGB.emberHot, isMirroredBlue ? 0.32 : 0.52);

    const drawRibbon = (
      pts: Array<[number, number]>,
      steps: number,
      colA: RgbColor,
      colB: RgbColor,
      lum: number,
      scale: number,
      shadeDrop = 0.0
    ) => {
      for (let i = 0; i < steps; i++) {
        const t = i / (steps - 1);
        const [x, y] = this.evalCubic(pts[0], pts[1], pts[2], pts[3], t);
        const col = this.lerpColor(colA, colB, t);
        targets.push({
          nx: x,
          ny: sign * y,
          digit: [8, 9, 0, 6][i % 4],
          r: col[0],
          g: col[1],
          b: col[2],
          luminance: lum,
          edgeWeight: 1,
          scale,
          role,
        });

        // Soft cross-hatched shading beneath the bright petal rim
        if (shadeDrop > 0 && i % 2 === 0) {
          const rows = 5;
          for (let r = 1; r <= rows; r++) {
            const rt = r / rows;
            const sc = this.lerpColor(primary, deep, rt);
            targets.push({
              nx: x * (1 - rt * 0.08),
              ny: sign * (y + rt * shadeDrop),
              digit: [3, 5, 2, 1][r % 4],
              r: sc[0],
              g: sc[1],
              b: sc[2],
              luminance: (1 - rt * 0.72) * 0.65,
              edgeWeight: 0.2,
              scale: scale * 0.8,
              role,
            });
          }
        }
      }
    };

    // 1. S-Curved Stem (y_local = 0.94 -> 0.365)
    const stemPts: Array<[number, number]> = [
      [isMirroredBlue ? 0.032 : -0.032, 0.94],
      [isMirroredBlue ? -0.038 : 0.038, 0.74],
      [isMirroredBlue ? 0.03 : -0.03, 0.54],
      [0.0, 0.365],
    ];
    for (let i = 0; i < 240; i++) {
      const t = i / 239;
      const [cx, cy] = this.evalCubic(stemPts[0], stemPts[1], stemPts[2], stemPts[3], t);
      const halfW = 0.009 - t * 0.002;
      for (const s of [-1, 0, 1]) {
        const isEdge = s !== 0;
        const col = isEdge ? highlight : primary;
        targets.push({
          nx: cx + s * halfW,
          ny: sign * cy,
          digit: isEdge ? [8, 9, 0][i % 3] : [1, 7, 4][i % 3],
          r: col[0],
          g: col[1],
          b: col[2],
          luminance: isEdge ? 0.9 : 0.5,
          edgeWeight: isEdge ? 1 : 0.3,
          scale: isEdge ? 0.5 : 0.42,
          role,
        });
      }

      if (i === 72 || i === 132 || i === 188) {
        const dir = i === 132 ? -1 : 1;
        for (let k = 0; k < 14; k++) {
          const kt = k / 13;
          targets.push({
            nx: cx + dir * (0.008 + kt * 0.042),
            ny: sign * (cy - kt * 0.02),
            digit: k > 8 ? 7 : 4,
            r: highlight[0],
            g: highlight[1],
            b: highlight[2],
            luminance: 0.92,
            edgeWeight: 1,
            scale: 0.5 - kt * 0.14,
            role,
          });
        }
      }
    }

    // 2. Compound Rose Foliage (petiole + 3 leaflets on left, 3 on right)
    const [l1x, l1y] = this.evalCubic(stemPts[0], stemPts[1], stemPts[2], stemPts[3], 0.42);
    const [l2x, l2y] = this.evalCubic(stemPts[0], stemPts[1], stemPts[2], stemPts[3], 0.68);
    this.addRoseLeafCluster(targets, role, deep, primary, highlight, sign, l1x, l1y, -1);
    this.addRoseLeafCluster(targets, role, deep, primary, highlight, sign, l2x, l2y, 1);

    // 3. Swollen Receptacle + Flared Sepals hugging the chalice base
    drawRibbon([[-0.032, 0.365], [-0.015, 0.345], [0.015, 0.345], [0.032, 0.365]], 36, primary, highlight, 0.85, 0.5);
    drawRibbon([[-0.026, 0.355], [-0.085, 0.345], [-0.125, 0.32], [-0.155, 0.28]], 40, primary, highlight, 0.88, 0.48);
    drawRibbon([[0.026, 0.355], [0.085, 0.345], [0.125, 0.32], [0.155, 0.28]], 40, primary, highlight, 0.88, 0.48);
    drawRibbon([[0.0, 0.355], [-0.012, 0.31], [-0.018, 0.27], [-0.008, 0.24]], 26, primary, highlight, 0.78, 0.46);

    // 4. Classic Open Goblet / Chalice Rose Petals (flaring wide and graceful toward the top!)
    // Base of rose cup: y_local ≈ 0.34; topmost ruffled petals reach y_local ≈ 0.024 (almost kissing mirror!)

    // Outer Left Flared Petal (wide open S-curve rising from calyx up and outward)
    drawRibbon([[-0.03, 0.335], [-0.14, 0.295], [-0.215, 0.195], [-0.185, 0.085]], 84, primary, rimHot, 0.94, 0.56, 0.055);
    // Outer Left Rolled Upper Lip curving inward toward crown
    drawRibbon([[-0.185, 0.085], [-0.155, 0.045], [-0.095, 0.052], [-0.052, 0.088]], 54, rimHot, highlight, 0.98, 0.56, 0.045);

    // Outer Right Flared Petal
    drawRibbon([[0.03, 0.335], [0.14, 0.295], [0.215, 0.195], [0.185, 0.085]], 84, primary, rimHot, 0.94, 0.56, 0.055);
    // Outer Right Rolled Upper Lip
    drawRibbon([[0.185, 0.085], [0.155, 0.045], [0.095, 0.052], [0.052, 0.088]], 54, rimHot, highlight, 0.98, 0.56, 0.045);

    // Front-Left Broad Cupping Petal (wraps across lower-front of the bloom)
    drawRibbon([[-0.035, 0.335], [-0.125, 0.265], [-0.13, 0.145], [-0.055, 0.095]], 74, primary, rimHot, 0.96, 0.55, 0.065);
    drawRibbon([[-0.055, 0.095], [0.005, 0.082], [0.065, 0.125], [0.082, 0.225]], 70, rimHot, primary, 0.92, 0.52, 0.05);

    // Front-Right Broad Cupping Petal (overlapping gently in front)
    drawRibbon([[0.035, 0.335], [0.125, 0.265], [0.13, 0.145], [0.055, 0.095]], 74, primary, rimHot, 0.96, 0.55, 0.065);
    drawRibbon([[0.055, 0.095], [-0.005, 0.11], [-0.052, 0.155], [-0.068, 0.245]], 64, highlight, primary, 0.88, 0.5, 0.045);

    // Back-Center Tall Crown Petal (reaches closest to mirror line: y_local = 0.022!)
    drawRibbon([[-0.095, 0.082], [-0.048, 0.022], [0.048, 0.022], [0.095, 0.082]], 68, highlight, rimHot, 1.0, 0.58, 0.05);

    // Inner Asymmetric Heart Folds & Classic Rose Swirl (sitting inside the goblet mouth)
    drawRibbon([[-0.065, 0.092], [-0.032, 0.044], [0.038, 0.048], [0.068, 0.098]], 54, rimHot, highlight, 1.0, 0.56, 0.035);
    drawRibbon([[-0.046, 0.098], [-0.018, 0.062], [0.028, 0.066], [0.044, 0.108]], 46, rimHot, primary, 0.98, 0.54, 0.025);
    drawRibbon([[-0.028, 0.105], [0.0, 0.075], [0.025, 0.085], [0.012, 0.118]], 38, rimHot, rimHot, 1.0, 0.54, 0);
    // Tight inner spiral curl
    drawRibbon([[-0.015, 0.102], [0.005, 0.088], [0.016, 0.102], [-0.004, 0.112]], 30, rimHot, rimHot, 1.0, 0.52, 0);
  }

  private addRoseLeafCluster(
    targets: NumericTarget[],
    role: NumericTarget['role'],
    deep: RgbColor,
    primary: RgbColor,
    highlight: RgbColor,
    sign: number,
    ox: number,
    oy: number,
    dirX: number
  ): void {
    // Petiole twig extending outward
    const twigEndX = ox + dirX * 0.13;
    const twigEndY = oy - 0.06;
    for (let i = 0; i < 24; i++) {
      const t = i / 23;
      targets.push({
        nx: ox + (twigEndX - ox) * t,
        ny: sign * (oy + (twigEndY - oy) * t),
        digit: 1,
        r: primary[0],
        g: primary[1],
        b: primary[2],
        luminance: 0.72,
        edgeWeight: 0.5,
        scale: 0.44,
        role,
      });
    }

    // Main terminal leaflet + two smaller side leaflets (iconic compound rose leaf)
    this.addSingleLeaflet(targets, role, deep, primary, highlight, sign, twigEndX, twigEndY, dirX, -0.35, 0.15, 0.046);
    this.addSingleLeaflet(targets, role, deep, primary, highlight, sign, ox + dirX * 0.065, oy - 0.03, dirX, -0.95, 0.1, 0.034);
    this.addSingleLeaflet(targets, role, deep, primary, highlight, sign, ox + dirX * 0.075, oy - 0.035, dirX, 0.35, 0.1, 0.034);
  }

  private addSingleLeaflet(
    targets: NumericTarget[],
    role: NumericTarget['role'],
    deep: RgbColor,
    primary: RgbColor,
    highlight: RgbColor,
    sign: number,
    ox: number,
    oy: number,
    dirX: number,
    angleOffset: number,
    len: number,
    maxHalfW: number
  ): void {
    const cosA = Math.cos(angleOffset * dirX);
    const sinA = Math.sin(angleOffset * dirX);
    const steps = 42;

    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const lx = dirX * t * len;
      const halfW = Math.sin(Math.pow(t, 0.78) * Math.PI) * maxHalfW * (1 + 0.12 * Math.sin(t * 22));

      // Rotate leaflet
      const mx = ox + lx * cosA;
      const my = oy + lx * sinA;

      targets.push({
        nx: mx,
        ny: sign * my,
        digit: 1,
        r: highlight[0],
        g: highlight[1],
        b: highlight[2],
        luminance: 0.72,
        edgeWeight: 0.6,
        scale: 0.42,
        role,
      });

      for (const side of [-1, 1]) {
        const ex = ox + lx * cosA - side * halfW * sinA;
        const ey = oy + lx * sinA + side * halfW * cosA;
        const col = this.lerpColor(primary, highlight, t * 0.75);
        targets.push({
          nx: ex,
          ny: sign * ey,
          digit: [8, 9, 0, 6][i % 4],
          r: col[0],
          g: col[1],
          b: col[2],
          luminance: 0.88,
          edgeWeight: 1,
          scale: 0.48,
          role,
        });

        if (i > 4 && i < steps - 4 && i % 6 === 0) {
          for (let v = 1; v <= 2; v++) {
            const vt = v / 3;
            targets.push({
              nx: mx + (ex - mx) * vt,
              ny: sign * (my + (ey - my) * vt),
              digit: 7,
              r: deep[0],
              g: deep[1],
              b: deep[2],
              luminance: 0.4,
              edgeWeight: 0.2,
              scale: 0.38,
              role,
            });
          }
        }
      }
    }
  }

  private evalCubic(
    p0: [number, number],
    p1: [number, number],
    p2: [number, number],
    p3: [number, number],
    t: number
  ): [number, number] {
    const u = 1 - t;
    return [
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ];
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
}
