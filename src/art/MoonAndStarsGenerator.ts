import { PALETTE_RGB, type ConstellationLink, type NumericTarget, type RgbColor } from '../types';

export interface MoonSceneLayout {
  moonTargets: NumericTarget[];
  surroundingStars: NumericTarget[];
}

export interface StarfieldLayout {
  stars: NumericTarget[];
  constellationLinks: ConstellationLink[];
}

/**
 * Generates high-density 0-9 cosmic & nocturnal numeric scenes:
 * - 3D Tilted Saturn with atmospheric bands, Cassini-division rings, and constellations
 * - Midnight Window, glowing cigarette ember, and L.A. nocturnal neon skyline
 * - Smoke ribbons & lunar fallback
 */
export class MoonAndStarsGenerator {
  public createSmokeRibbonTargets(count = 420): NumericTarget[] {
    const targets: NumericTarget[] = [];
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const curl = Math.sin(t * 14.0) * 0.08 * t;
      const nx = -0.62 + curl + (this.seededRandom(i * 19) - 0.5) * 0.06;
      const ny = -0.82 + t * 1.6;
      const isPink = t < 0.45 || i % 3 === 0;
      const col = isPink ? PALETTE_RGB.pinkPastel : PALETTE_RGB.blueElectric;

      targets.push({
        nx,
        ny,
        digit: i % 10,
        r: col[0],
        g: col[1],
        b: col[2],
        luminance: Math.max(0.18, 0.72 * (1 - t * 0.72)),
        edgeWeight: 0,
        scale: 0.46 + (1 - t) * 0.32,
        role: 'smoke',
      });
    }
    return targets;
  }

  public createMoonLayout(moonCount = 1800, starCount = 1200, centerX = 0.0, centerY = 0.2): MoonSceneLayout {
    const moonTargets: NumericTarget[] = [];
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const moonRadius = 0.34;

    const craters = [
      { x: -0.32, y: 0.25, r: 0.24 },
      { x: 0.28, y: -0.18, r: 0.2 },
      { x: -0.1, y: -0.4, r: 0.16 },
      { x: 0.18, y: 0.42, r: 0.14 },
      { x: -0.42, y: -0.15, r: 0.13 },
    ];

    for (let i = 0; i < moonCount; i++) {
      const t = (i + 0.5) / moonCount;
      const rad = Math.sqrt(t) * moonRadius;
      const theta = i * goldenAngle;
      const lx = Math.cos(theta) * rad;
      const ly = Math.sin(theta) * rad;
      const sx = lx / moonRadius;
      const sy = ly / moonRadius;
      const sz = Math.sqrt(Math.max(0, 1 - sx * sx - sy * sy));
      const dot = Math.max(0, sx * 0.52 + sy * 0.42 + sz * 0.74);

      let craterDepth = 0;
      for (const c of craters) {
        const d = Math.hypot(sx - c.x, sy - c.y);
        if (d < c.r) craterDepth += (1 - d / c.r) * 0.35;
      }

      const limbGlow = Math.pow(1 - sz, 1.4) * 0.3;
      const lum = Math.max(0.24, Math.min(1, dot * 0.85 + limbGlow - craterDepth + 0.16));
      const digits = [1, 7, 4, 2, 3, 5, 6, 9, 0, 8];
      const digit = digits[Math.min(9, Math.floor(lum * 10))];
      const mixPastel = Math.max(0, Math.min(1, (lum - 0.32) * 1.35));
      const r = PALETTE_RGB.pinkIntense[0] + (PALETTE_RGB.pinkPastel[0] - PALETTE_RGB.pinkIntense[0]) * mixPastel;
      const g = PALETTE_RGB.pinkIntense[1] + (PALETTE_RGB.pinkPastel[1] - PALETTE_RGB.pinkIntense[1]) * mixPastel;
      const b = PALETTE_RGB.pinkIntense[2] + (PALETTE_RGB.pinkPastel[2] - PALETTE_RGB.pinkIntense[2]) * mixPastel;

      moonTargets.push({
        nx: centerX + lx,
        ny: centerY + ly,
        digit,
        r,
        g,
        b,
        luminance: lum,
        edgeWeight: limbGlow,
        scale: 0.65 + lum * 0.4,
        role: 'moon',
      });
    }

    const surroundingStars: NumericTarget[] = [];
    let attempts = 0;
    while (surroundingStars.length < starCount && attempts < starCount * 5) {
      attempts++;
      const nx = (this.seededRandom(attempts * 13 + 7) - 0.5) * 1.98;
      const ny = (this.seededRandom(attempts * 29 + 11) - 0.5) * 1.94;
      const dist = Math.hypot(nx - centerX, ny - centerY);
      if (dist < moonRadius + 0.08) continue;

      const brightness = 0.35 + this.seededRandom(attempts * 47 + 3) * 0.65;
      const blueMix = this.seededRandom(attempts * 71 + 19);
      const r = PALETTE_RGB.blueDark[0] + (PALETTE_RGB.blueElectric[0] - PALETTE_RGB.blueDark[0]) * blueMix + 0.14 * brightness;
      const g = PALETTE_RGB.blueDark[1] + (PALETTE_RGB.blueElectric[1] - PALETTE_RGB.blueDark[1]) * blueMix + 0.18 * brightness;
      const b = PALETTE_RGB.blueDark[2] + (PALETTE_RGB.blueElectric[2] - PALETTE_RGB.blueDark[2]) * blueMix + 0.16 * brightness;

      surroundingStars.push({
        nx,
        ny,
        digit: Math.floor(this.seededRandom(attempts * 97) * 10),
        r: Math.min(1, r),
        g: Math.min(1, g),
        b: Math.min(1, b),
        luminance: brightness,
        edgeWeight: 0,
        scale: 0.42 + brightness * 0.44,
        role: 'star',
      });
    }

    return { moonTargets, surroundingStars };
  }

  /**
   * Builds a 3D-lit Saturn with atmospheric bands, Cassini-division rings,
   * and deep-space constellations framing the planet.
   */
  public createSaturnAndConstellations(
    planetCount = 4600,
    ringCount = 7200,
    starCount = 5800
  ): StarfieldLayout {
    const stars: NumericTarget[] = [];
    const constellationAnchorCount = 110;
    const anchors: Array<{ index: number; nx: number; ny: number; isPink: boolean }> = [];

    const saturnX = 0.0;
    const saturnY = 0.24;
    const radiusX = 0.23;
    const radiusY = 0.205; // oblate spheroid
    const tilt = -0.34;
    const cosTilt = Math.cos(tilt);
    const sinTilt = Math.sin(tilt);
    const ringPitch = 0.34; // vertical foreshortening of tilted 3D rings

    // 1. Background Constellations & Cosmic Dust (placed outside Saturn's immediate globe)
    for (let i = 0; i < starCount; i++) {
      const isAnchor = i < constellationAnchorCount;
      let nx = (this.seededRandom(i * 17 + 3) - 0.5) * 2.02;
      let ny = (this.seededRandom(i * 31 + 9) - 0.5) * 1.94;

      if (Math.hypot((nx - saturnX) * 1.1, ny - saturnY) < 0.28) {
        nx = nx >= 0 ? nx + 0.42 : nx - 0.42;
      }

      const isPink = this.seededRandom(i * 53 + 21) > 0.48;
      const brightness = isAnchor
        ? 0.9 + this.seededRandom(i * 61) * 0.1
        : 0.18 + Math.pow(this.seededRandom(i * 61), 1.35) * 0.78;

      const base = isPink
        ? this.seededRandom(i * 79) > 0.45
          ? PALETTE_RGB.pinkIntense
          : PALETTE_RGB.pinkPastel
        : this.seededRandom(i * 79) > 0.35
          ? PALETTE_RGB.blueBright
          : PALETTE_RGB.blueDark;

      stars.push({
        nx,
        ny,
        digit: isAnchor ? [8, 9, 0, 6][i % 4] : Math.floor(this.seededRandom(i * 101) * 10),
        r: Math.min(1, base[0] + (isAnchor ? 0.16 : 0)),
        g: Math.min(1, base[1] + (isAnchor ? 0.16 : 0)),
        b: Math.min(1, base[2] + (isAnchor ? 0.16 : 0)),
        luminance: brightness,
        edgeWeight: isAnchor ? 1 : 0,
        scale: isAnchor ? 0.92 : 0.36 + brightness * 0.44,
        role: 'star',
      });

      if (isAnchor) {
        anchors.push({ index: i, nx, ny, isPink });
      }
    }

    const constellationLinks: ConstellationLink[] = [];
    const seenPairs = new Set<string>();
    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i];
      let connections = 0;
      for (let j = i + 1; j < anchors.length; j++) {
        const b = anchors[j];
        const dist = Math.hypot(a.nx - b.nx, a.ny - b.ny);
        if (dist > 0.08 && dist < 0.3 && connections < 3) {
          const key = `${a.index}-${b.index}`;
          if (!seenPairs.has(key)) {
            seenPairs.add(key);
            constellationLinks.push({
              indexA: a.index,
              indexB: b.index,
              alpha: 0.42,
              color: a.isPink ? PALETTE_RGB.pinkPastel : PALETTE_RGB.blueBright,
            });
            connections++;
          }
        }
      }
    }

    // 2. Saturn's 3D Oblate Banded Globe (Pink & Pastel atmospheric bands)
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < planetCount; i++) {
      const t = (i + 0.5) / planetCount;
      const rad = Math.sqrt(t);
      const theta = i * goldenAngle;

      const sx = Math.cos(theta) * rad;
      const sy = Math.sin(theta) * rad;
      const sz = Math.sqrt(Math.max(0, 1 - sx * sx - sy * sy));

      // Directional sunlight from upper-right-front
      const light = Math.max(0.12, sx * 0.48 + sy * 0.42 + sz * 0.76);
      // Atmospheric latitude cloud bands along tilted planet Y-axis
      const band = 0.5 + 0.5 * Math.sin(sy * 15.5);
      const limb = Math.pow(1 - sz, 1.8) * 0.28;

      const lx = sx * radiusX;
      const ly = sy * radiusY;
      const rx = saturnX + lx * cosTilt - ly * sinTilt;
      const ry = saturnY + lx * sinTilt + ly * cosTilt;

      let col = this.lerpColor(PALETTE_RGB.pinkIntense, PALETTE_RGB.pinkPastel, band * 0.72 + light * 0.28);
      if (light > 0.75) {
        col = this.lerpColor(col, PALETTE_RGB.emberHot, (light - 0.75) * 1.4);
      } else if (light < 0.35) {
        col = this.lerpColor(PALETTE_RGB.blueDark, col, light / 0.35);
      }

      const signal = Math.min(1, light * 0.8 + limb);
      const digits = [1, 7, 4, 2, 3, 5, 6, 9, 0, 8];

      stars.push({
        nx: rx,
        ny: ry,
        digit: digits[Math.min(9, Math.floor(signal * 10))],
        r: col[0],
        g: col[1],
        b: col[2],
        luminance: Math.min(1, 0.34 + signal * 0.72),
        edgeWeight: limb,
        scale: 0.44 + signal * 0.32,
        role: 'saturn_planet',
      });
    }

    // 3. Saturn's Concentric Tilted Rings (C-Ring, B-Ring, Cassini Division, A-Ring)
    for (let i = 0; i < ringCount; i++) {
      const bandSeed = this.seededRandom(i * 41 + 7);
      // Radial zones (normalized to planet radius = 1.0)
      let rNorm: number;
      let density = 1.0;
      if (bandSeed < 0.14) {
        // Inner C-ring (translucent)
        rNorm = 1.24 + this.seededRandom(i * 13) * 0.26;
        density = 0.48;
      } else if (bandSeed < 0.68) {
        // Bright dense B-ring
        rNorm = 1.52 + this.seededRandom(i * 19) * 0.44;
        density = 0.98;
      } else {
        // Outer A-ring beyond the dark Cassini Division gap (1.96..2.06)
        rNorm = 2.08 + this.seededRandom(i * 23) * 0.42;
        density = 0.84;
      }

      const angle = this.seededRandom(i * 67 + 11) * Math.PI * 2;
      const ringLocalX = Math.cos(angle) * rNorm * radiusX;
      const ringDepthZ = Math.sin(angle); // > 0 in front of Saturn, < 0 behind Saturn
      const ringLocalY = ringDepthZ * rNorm * radiusX * ringPitch;

      // Occlude back half of ring where it passes behind Saturn's globe!
      const behindPlanet =
        ringDepthZ < 0 &&
        Math.hypot(ringLocalX / radiusX, ringLocalY / radiusY) < 0.98;
      if (behindPlanet) continue;

      const rx = saturnX + ringLocalX * cosTilt - ringLocalY * sinTilt;
      const ry = saturnY + ringLocalX * sinTilt + ringLocalY * cosTilt;

      // Subtle radial ripple & pink/blue shimmer across rings
      const subBand = 0.5 + 0.5 * Math.sin(rNorm * 38.0);
      let col =
        rNorm > 2.08
          ? this.lerpColor(PALETTE_RGB.blueBright, PALETTE_RGB.pinkPastel, subBand * 0.58)
          : this.lerpColor(PALETTE_RGB.blueElectric, PALETTE_RGB.blueBright, subBand * 0.8);

      if (rNorm > 1.72 && rNorm < 1.88) {
        col = this.lerpColor(col, PALETTE_RGB.pinkPastel, 0.35);
      }

      const frontBoost = ringDepthZ > 0 ? 1.0 : 0.72;

      stars.push({
        nx: rx,
        ny: ry,
        digit: [0, 8, 9, 6, 3, 5, 2][i % 7],
        r: col[0],
        g: col[1],
        b: col[2],
        luminance: Math.min(1, density * frontBoost * (0.55 + subBand * 0.45)),
        edgeWeight: subBand,
        scale: 0.4 + subBand * 0.24,
        role: 'saturn_ring',
      });
    }

    return { stars, constellationLinks };
  }

  /**
   * Added original poetic scene (62s–96s):
   * Midnight Window Frame + Glowing Cigarette Ember on Sill + Distant L.A. Neon Skyline
   * and glowing billboards twinkling under the dark sky.
   */
  public createMidnightWindowAndCity(): NumericTarget[] {
    const targets: NumericTarget[] = [];

    // 1. Tall Midnight Window Frame & Cross-Mullions
    const addLine = (x0: number, y0: number, x1: number, y1: number, steps: number, lum: number, col: RgbColor) => {
      for (let i = 0; i < steps; i++) {
        const t = steps <= 1 ? 0.5 : i / (steps - 1);
        targets.push({
          nx: x0 + (x1 - x0) * t,
          ny: y0 + (y1 - y0) * t,
          digit: [1, 7, 4, 8][i % 4],
          r: col[0],
          g: col[1],
          b: col[2],
          luminance: lum,
          edgeWeight: 0.8,
          scale: 0.5,
          role: 'window',
        });
      }
    };

    addLine(-0.88, -0.84, -0.88, 0.88, 220, 0.55, PALETTE_RGB.blueElectric);
    addLine(0.88, -0.84, 0.88, 0.88, 220, 0.55, PALETTE_RGB.blueElectric);
    addLine(-0.92, 0.88, 0.92, 0.88, 240, 0.48, PALETTE_RGB.blueElectric);
    addLine(-0.94, -0.82, 0.94, -0.82, 300, 0.72, PALETTE_RGB.blueBright);
    addLine(-0.88, 0.14, 0.88, 0.14, 180, 0.24, PALETTE_RGB.blueDark);
    addLine(0.0, -0.82, 0.0, 0.88, 160, 0.2, PALETTE_RGB.blueDark);

    // 2. Cigarette & Glowing Ember on the lower-left window sill
    for (let i = 0; i < 80; i++) {
      const t = i / 79;
      const isEmber = t > 0.82;
      const col = isEmber
        ? t > 0.92
          ? PALETTE_RGB.emberHot
          : PALETTE_RGB.pinkIntense
        : t < 0.28
          ? PALETTE_RGB.pinkPastel
          : PALETTE_RGB.blueBright;

      targets.push({
        nx: -0.68 + t * 0.2,
        ny: -0.78 + t * 0.075,
        digit: isEmber ? 8 : (i % 9) + 1,
        r: col[0],
        g: col[1],
        b: col[2],
        luminance: isEmber ? 1.0 : 0.65,
        edgeWeight: 1,
        scale: isEmber ? 0.9 : 0.56,
        role: 'window',
      });
    }

    // 3. Distant L.A. Night Skyline & Neon Billboards (nx = -0.84 .. +0.84, bottom -0.80 .. -0.05)
    const buildings = 26;
    for (let b = 0; b < buildings; b++) {
      const bx0 = -0.84 + (b / buildings) * 1.68;
      const bw = 0.045 + this.seededRandom(b * 17) * 0.032;
      const bh = 0.14 + this.seededRandom(b * 31) * 0.42;
      const by0 = -0.8;
      const by1 = by0 + bh;
      const isPinkAccent = b % 3 === 0;

      // Building outline
      addLine(bx0, by0, bx0, by1, Math.round(bh * 80), 0.45, PALETTE_RGB.blueElectric);
      addLine(bx0 + bw, by0, bx0 + bw, by1, Math.round(bh * 80), 0.45, PALETTE_RGB.blueElectric);
      addLine(bx0, by1, bx0 + bw, by1, 14, 0.58, isPinkAccent ? PALETTE_RGB.pinkPastel : PALETTE_RGB.blueBright);

      // Illuminated window grid inside skyscraper
      const cols = 3;
      const rows = Math.max(3, Math.floor(bh * 24));
      for (let r = 1; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (this.seededRandom(b * 100 + r * 13 + c) < 0.45) continue;
          const col =
            isPinkAccent && r % 2 === 0
              ? PALETTE_RGB.pinkIntense
              : this.seededRandom(r * 7 + c) > 0.7
                ? PALETTE_RGB.pinkPastel
                : PALETTE_RGB.blueBright;

          targets.push({
            nx: bx0 + (c + 0.5) * (bw / cols),
            ny: by0 + (r / rows) * bh,
            digit: Math.floor(this.seededRandom(b * 53 + r * 19 + c) * 10),
            r: col[0],
            g: col[1],
            b: col[2],
            luminance: 0.48 + this.seededRandom(r * 23 + c) * 0.45,
            edgeWeight: 0.5,
            scale: 0.42,
            role: 'city',
          });
        }
      }
    }

    // Neon glowing billboard on the right side ("The light from the billboard always shines")
    const bbX0 = 0.28;
    const bbX1 = 0.64;
    const bbY0 = -0.26;
    const bbY1 = -0.1;
    addLine(bbX0, bbY0, bbX1, bbY0, 48, 0.92, PALETTE_RGB.pinkPastel);
    addLine(bbX0, bbY1, bbX1, bbY1, 48, 0.92, PALETTE_RGB.pinkPastel);
    addLine(bbX0, bbY0, bbX0, bbY1, 24, 0.92, PALETTE_RGB.pinkIntense);
    addLine(bbX1, bbY0, bbX1, bbY1, 24, 0.92, PALETTE_RGB.pinkIntense);
    for (let k = 0; k < 140; k++) {
      const kx = bbX0 + 0.02 + this.seededRandom(k * 29) * (bbX1 - bbX0 - 0.04);
      const ky = bbY0 + 0.02 + this.seededRandom(k * 43) * (bbY1 - bbY0 - 0.04);
      targets.push({
        nx: kx,
        ny: ky,
        digit: [8, 9, 0, 6][k % 4],
        r: PALETTE_RGB.pinkPastel[0],
        g: PALETTE_RGB.pinkPastel[1],
        b: PALETTE_RGB.pinkPastel[2],
        luminance: 0.85,
        edgeWeight: 1,
        scale: 0.5,
        role: 'city',
      });
    }

    // Drifting nocturnal stars & falling rose-ash petals in the upper sky above skyline
    for (let i = 0; i < 2400; i++) {
      const nx = (this.seededRandom(i * 19 + 5) - 0.5) * 1.9;
      const ny = -0.05 + this.seededRandom(i * 37 + 11) * 0.92;
      const isPink = this.seededRandom(i * 71) > 0.55;
      const col = isPink ? PALETTE_RGB.pinkPastel : PALETTE_RGB.blueBright;
      targets.push({
        nx,
        ny,
        digit: Math.floor(this.seededRandom(i * 97) * 10),
        r: col[0],
        g: col[1],
        b: col[2],
        luminance: 0.22 + this.seededRandom(i * 61) * 0.58,
        edgeWeight: 0,
        scale: 0.38 + this.seededRandom(i * 41) * 0.34,
        role: 'star',
      });
    }

    return targets;
  }

  private lerpColor(a: RgbColor, b: RgbColor, t: number): RgbColor {
    const k = Math.max(0, Math.min(1, t));
    return [
      a[0] + (b[0] - a[0]) * k,
      a[1] + (b[1] - a[1]) * k,
      a[2] + (b[2] - a[2]) * k,
    ];
  }

  private seededRandom(seed: number): number {
    const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  }
}
