import { PALETTE_RGB, type ActiveDialogueState, type AudioFeatures, type RgbColor, type TextGlyphPoint } from '../types';

/**
 * Dedicated 10,000-particle intelligent number swarm that physically flies across
 * the screen, swirls, and assembles itself into centered words (lyrics & Moon/Stars
 * dialogue), then dissolves and morphs into the next sentence.
 */
export class IntelligentTextSwarm {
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
  public readonly revealOrder: Float32Array;
  public readonly phase: Float32Array;

  public activeCount = 0;

  private readonly rasterCanvas: HTMLCanvasElement;
  private readonly rasterCtx: CanvasRenderingContext2D;
  private currentLineId = '';
  private currentAnchorY = 0;
  private points: TextGlyphPoint[] = [];

  constructor(maxParticles = 10000) {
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
    this.revealOrder = new Float32Array(maxParticles);
    this.phase = new Float32Array(maxParticles);

    this.rasterCanvas = document.createElement('canvas');
    this.rasterCanvas.width = 560;
    this.rasterCanvas.height = 200;
    const ctx = this.rasterCanvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('Could not initialize 2D context for IntelligentTextSwarm');
    }
    this.rasterCtx = ctx;

    this.seedSwarm();
  }

  private seedSwarm(): void {
    for (let i = 0; i < this.maxParticles; i++) {
      this.x[i] = (Math.random() - 0.5) * 1.9;
      this.y[i] = (Math.random() - 0.5) * 1.6;
      this.tx[i] = this.x[i];
      this.ty[i] = this.y[i];
      const col = i % 2 === 0 ? PALETTE_RGB.pinkPastel : PALETTE_RGB.blueBright;
      this.r[i] = col[0];
      this.g[i] = col[1];
      this.b[i] = col[2];
      this.tr[i] = col[0];
      this.tg[i] = col[1];
      this.tb[i] = col[2];
      this.digit[i] = i % 10;
      this.baseDigit[i] = i % 10;
      this.scale[i] = 0.5;
      this.targetScale[i] = 0.5;
      this.alpha[i] = 0;
      this.targetAlpha[i] = 0;
      this.revealOrder[i] = 0;
      this.phase[i] = Math.random() * Math.PI * 2;
    }
    this.activeCount = 2400;
  }

  public update(
    dialogue: ActiveDialogueState,
    anchorY: number,
    dt: number,
    time: number,
    audio: AudioFeatures
  ): void {
    const lineId = dialogue.intervention ? dialogue.intervention.id : '';

    if (lineId !== this.currentLineId || (lineId && Math.abs(anchorY - this.currentAnchorY) > 0.05)) {
      const lineChanged = lineId !== this.currentLineId;
      this.currentLineId = lineId;
      this.currentAnchorY = anchorY;

      if (dialogue.intervention) {
        this.points = this.rasterizeCenteredText(
          dialogue.intervention.text,
          dialogue.intervention.speaker,
          dialogue.intervention.kind === 'conversation',
          dialogue.intervention.voice === 'pink',
          anchorY
        );
        this.assignTextTargets(this.points, lineChanged);
      } else {
        this.releaseToAmbientStream();
      }
    }

    const hasText = Boolean(dialogue.intervention && dialogue.opacity > 0.02);
    // Reveal progress runs slightly ahead of typewriter so intelligent numbers snap in lockstep with lyrics
    const revealCut = dialogue.intervention
      ? Math.min(1.08, dialogue.visibleText.length / Math.max(1, dialogue.intervention.text.length) + 0.14)
      : 0;

    const damping = Math.exp(-dt * (hasText ? 9.2 : 2.8));
    const colorRate = 1 - Math.exp(-dt * 7.0);
    const scaleRate = 1 - Math.exp(-dt * 8.0);
    const alphaRate = 1 - Math.exp(-dt * 11.0);

    for (let i = 0; i < this.activeCount; i++) {
      const ph = this.phase[i];
      const isFormed = hasText && i < this.points.length && this.revealOrder[i] <= revealCut;

      if (isFormed) {
        // Intelligent numbers lock swiftly into crisp letter strokes
        const dx = this.tx[i] - this.x[i];
        const dy = this.ty[i] - this.y[i];
        const pull = 46.0;
        const microBreath = Math.sin(time * 2.2 + ph) * 0.0014;
        this.vx[i] += (dx * pull + microBreath) * dt;
        this.vy[i] += (dy * pull + Math.cos(time * 2.0 + ph) * 0.0014) * dt;

        this.vx[i] *= damping;
        this.vy[i] *= damping;
        this.x[i] += this.vx[i] * dt;
        this.y[i] += this.vy[i] * dt;

        const targetA = this.targetAlpha[i] * dialogue.opacity;
        this.alpha[i] += (targetA - this.alpha[i]) * alphaRate;
        this.scale[i] += (this.targetScale[i] * (1 + audio.beatPulse * 0.08) - this.scale[i]) * scaleRate;
      } else {
        // Unassigned or awaiting-turn numbers swirl gracefully around the center like intelligent dust
        const orbitAngle =
          Math.sin(this.y[i] * 3.4 + time * 1.1 + ph * 0.3) +
          Math.cos(this.x[i] * 2.8 - time * 0.9);
        const swirlForce = hasText ? 0.42 : 0.24;
        const fx = Math.cos(orbitAngle) * swirlForce + (hasText ? (this.tx[i] - this.x[i]) * 1.4 : 0);
        const fy = Math.sin(orbitAngle) * swirlForce + (hasText ? (this.ty[i] - this.y[i]) * 1.4 : 0.04);

        this.vx[i] += fx * dt;
        this.vy[i] += fy * dt;
        this.vx[i] *= damping;
        this.vy[i] *= damping;
        this.x[i] += this.vx[i] * dt;
        this.y[i] += this.vy[i] * dt;

        if (this.x[i] > 1.1) this.x[i] = -1.1;
        else if (this.x[i] < -1.1) this.x[i] = 1.1;
        if (this.y[i] > 1.05) this.y[i] = -1.05;
        else if (this.y[i] < -1.05) this.y[i] = 1.05;

        const idleA = hasText ? 0.26 * dialogue.opacity : 0.14 + 0.06 * Math.sin(time * 2 + ph);
        this.alpha[i] += (idleA - this.alpha[i]) * alphaRate;
        this.scale[i] += (0.42 - this.scale[i]) * scaleRate;
      }

      this.r[i] += (this.tr[i] - this.r[i]) * colorRate;
      this.g[i] += (this.tg[i] - this.g[i]) * colorRate;
      this.b[i] += (this.tb[i] - this.b[i]) * colorRate;

      // Subtle intelligent numeric calculation flicker while moving
      if (!isFormed && Math.random() < 0.08) {
        this.digit[i] = (this.baseDigit[i] + Math.floor(time * 12 + i)) % 10;
      } else if (isFormed && audio.highs > 0.25 && Math.random() < 0.02) {
        this.digit[i] = (this.baseDigit[i] + 1) % 10;
      } else {
        this.digit[i] = this.baseDigit[i];
      }
    }
  }

  private assignTextTargets(points: TextGlyphPoint[], giveSwirlImpulse: boolean): void {
    const count = Math.min(this.maxParticles, points.length);
    const totalActive = Math.min(this.maxParticles, Math.max(count + 800, 2600));

    for (let i = 0; i < count; i++) {
      const pt = points[i];
      this.tx[i] = pt.nx;
      this.ty[i] = pt.ny;
      this.tr[i] = pt.r;
      this.tg[i] = pt.g;
      this.tb[i] = pt.b;
      this.baseDigit[i] = pt.digit;
      this.targetScale[i] = pt.scale;
      this.targetAlpha[i] = pt.luminance;
      this.revealOrder[i] = pt.revealOrder;

      if (giveSwirlImpulse) {
        const ang = this.phase[i] + i * 0.17;
        this.vx[i] += Math.cos(ang) * 0.42;
        this.vy[i] += Math.sin(ang) * 0.34;
      }
    }

    for (let i = count; i < totalActive; i++) {
      this.tx[i] = (Math.random() - 0.5) * 1.75;
      this.ty[i] = this.currentAnchorY + (Math.random() - 0.5) * 0.42;
      const col = i % 2 === 0 ? PALETTE_RGB.pinkPastel : PALETTE_RGB.blueBright;
      this.tr[i] = col[0];
      this.tg[i] = col[1];
      this.tb[i] = col[2];
      this.baseDigit[i] = i % 10;
      this.targetScale[i] = 0.42;
      this.targetAlpha[i] = 0.22;
      this.revealOrder[i] = 1.2;
    }

    this.activeCount = totalActive;
  }

  private releaseToAmbientStream(): void {
    for (let i = 0; i < this.activeCount; i++) {
      this.tx[i] = (Math.random() - 0.5) * 1.9;
      this.ty[i] = (Math.random() - 0.5) * 1.7;
      this.targetAlpha[i] = 0.14;
      this.revealOrder[i] = 1.2;
      this.vx[i] += (Math.random() - 0.5) * 0.25;
      this.vy[i] += 0.08 + Math.random() * 0.18;
    }
  }

  private rasterizeCenteredText(
    text: string,
    speaker: string,
    isConversation: boolean,
    isPink: boolean,
    anchorY: number
  ): TextGlyphPoint[] {
    const w = this.rasterCanvas.width;
    const h = this.rasterCanvas.height;
    const c = this.rasterCtx;

    c.clearRect(0, 0, w, h);
    c.textAlign = 'center';
    c.textBaseline = 'middle';

    // Speaker header line (e.g. "THE MOON" / "THE STARS")
    if (isConversation) {
      c.font = '700 18px "JetBrains Mono", Consolas, monospace';
      c.fillStyle = '#B8B8FF';
      c.fillText(speaker === 'moon' ? 'THE MOON' : 'THE STARS', w * 0.5, 24);
    }

    // Wrap centered poetic phrase cleanly across up to 3 bold lines
    const len = text.length;
    const fontSize = len > 95 ? 25 : len > 60 ? 30 : 35;
    c.font = `700 ${fontSize}px Georgia, "Times New Roman", serif`;

    const lines = this.wrapText(c, text, w * 0.9);
    const lineH = Math.round(fontSize * 1.32);
    const startY = (isConversation ? 52 : 34) + ((h - 56 - lines.length * lineH) * 0.5);

    c.fillStyle = '#FFFFFF';
    for (let l = 0; l < lines.length; l++) {
      c.fillText(lines[l], w * 0.5, startY + l * lineH);
    }

    const data = c.getImageData(0, 0, w, h).data;
    const points: TextGlyphPoint[] = [];

    const primary: RgbColor = isPink ? PALETTE_RGB.pinkIntense : PALETTE_RGB.blueElectric;
    const bright: RgbColor = isPink ? PALETTE_RGB.pinkPastel : PALETTE_RGB.blueBright;

    // Sample pixel grid tightly so every character is unmistakably formed from digits
    const stepX = 2;
    const stepY = 2;
    const boxSpanX = 1.62;
    const boxSpanY = 0.62;

    for (let y = 0; y < h; y += stepY) {
      const yFrac = y / (h - 1);
      for (let x = 0; x < w; x += stepX) {
        const idx = (y * w + x) * 4;
        const a = data[idx + 3] / 255;
        if (a < 0.24) continue;

        const isHeader = isConversation && y < 38;
        const col = isHeader
          ? bright
          : this.lerpColor(primary, PALETTE_RGB.emberHot, Math.min(1, a * 0.72));

        const nx = (x / (w - 1) - 0.5) * boxSpanX;
        const ny = anchorY - (yFrac - 0.5) * boxSpanY;

        // Left-to-right, line-by-line assembly order matching natural reading
        const lineBand = Math.floor(yFrac * Math.max(1, lines.length));
        const revealOrder = Math.min(
          1,
          (lineBand / Math.max(1, lines.length)) + (x / w) * (1 / Math.max(1, lines.length))
        );

        points.push({
          nx,
          ny,
          digit: [8, 9, 0, 6, 3, 5, 2, 7, 4, 1][(x + y) % 10],
          r: col[0],
          g: col[1],
          b: col[2],
          luminance: Math.min(1, 0.75 + a * 0.25),
          scale: isHeader ? 0.56 : 0.52 + a * 0.14,
          revealOrder,
        });
      }
    }

    if (points.length > 8800) {
      const sampled: TextGlyphPoint[] = [];
      const stride = points.length / 8800;
      for (let i = 0; i < 8800; i++) {
        sampled.push(points[Math.floor(i * stride)]);
      }
      return sampled;
    }

    return points;
  }

  private wrapText(c: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
    const words = text.split(' ');
    const lines: string[] = [];
    let current = '';
    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (c.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = w;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  private lerpColor(a: RgbColor, b: RgbColor, t: number): RgbColor {
    const k = Math.max(0, Math.min(1, t));
    return [
      a[0] + (b[0] - a[0]) * k,
      a[1] + (b[1] - a[1]) * k,
      a[2] + (b[2] - a[2]) * k,
    ];
  }
}
