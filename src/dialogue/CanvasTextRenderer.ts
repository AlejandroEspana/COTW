import type { ActiveDialogueState } from '../types';

/**
 * Renders a subtle, borderless radial contrast mist behind the centered
 * IntelligentTextSwarm so numeric particle typography reads effortlessly
 * over dense stars, moonlit water, roses, and reaching hands.
 */
export class CanvasTextRenderer {
  public readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private lastSig = '';

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1280;
    this.canvas.height = 720;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to create 2D context for CanvasTextRenderer');
    }
    this.ctx = ctx;
  }

  public resize(width: number, height: number): void {
    const w = Math.max(640, Math.min(1920, width));
    const h = Math.max(360, Math.min(1080, height));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.lastSig = '';
    }
  }

  public render(state: ActiveDialogueState, anchorY: number): boolean {
    const w = this.canvas.width;
    const h = this.canvas.height;

    if (!state.intervention || state.opacity <= 0.01) {
      if (this.lastSig !== 'empty') {
        this.ctx.clearRect(0, 0, w, h);
        this.lastSig = 'empty';
        return true;
      }
      return false;
    }

    const sig = `${state.intervention.id}:${Math.round(state.opacity * 20)}:${Math.round(anchorY * 20)}`;
    if (sig === this.lastSig) return false;
    this.lastSig = sig;

    const c = this.ctx;
    c.clearRect(0, 0, w, h);

    const cy = (-anchorY * 0.5 + 0.5) * h;
    const cx = w * 0.5;
    const rx = w * 0.44;
    const ry = h * 0.2;

    c.save();
    c.globalAlpha = state.opacity * 0.62;
    c.translate(cx, cy);
    c.scale(1, ry / Math.max(1, rx));

    const grad = c.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
    grad.addColorStop(0, 'rgba(8, 8, 12, 0.88)');
    grad.addColorStop(0.6, 'rgba(8, 8, 12, 0.52)');
    grad.addColorStop(1, 'rgba(8, 8, 12, 0)');
    c.fillStyle = grad;
    c.beginPath();
    c.arc(0, 0, rx, 0, Math.PI * 2);
    c.fill();
    c.restore();

    return true;
  }
}
