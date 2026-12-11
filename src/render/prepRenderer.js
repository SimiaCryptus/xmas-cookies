/**
 * Interactive 4-step Recipe Prep Canvas renderer.
 * Visualizes:
 *   Step 0: Unrolling waxed paper onto the baking tray
 *   Step 1: Melting ½ cup butter + 4 cups mini marshmallows & stirring
 *   Step 2: Mixing food coloring + almond/vanilla extract + folding cornflakes
 */

import { getDoughTint } from '../core/palette.js';
import { mulberry32 } from '../core/rng.js';

export class PrepRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.time = 0;
  }

  render(state, dt = 0.016) {
    this.time += dt;
    const canvas = this.canvas;
    const ctx = this.ctx;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Warm kitchen counter woodgrain backdrop
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#5a3d2b');
    bg.addColorStop(1, '#3e291d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    if (state.step === 0) {
      this._drawWaxPaperStep(ctx, w, h, state);
    } else if (state.step === 1) {
      this._drawMeltStep(ctx, w, h, state);
    } else {
      this._drawCoatStep(ctx, w, h, state);
    }
  }

  _drawWaxPaperStep(ctx, w, h, state) {
    const p = state.paperProgress; // 0..1
    const panX = 50,
      panY = 36,
      panW = w - 100,
      panH = h - 72;

    // Aluminum pan
    ctx.fillStyle = '#aeb6c0';
    ctx.strokeStyle = '#78828f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(panX, panY, panW, panH, 16);
    ctx.fill();
    ctx.stroke();

    // Unrolling waxed paper from left to right
    const paperW = Math.max(28, (panW - 32) * p);
    ctx.fillStyle = '#f8f3e8';
    ctx.beginPath();
    ctx.roundRect(panX + 16, panY + 16, paperW, panH - 32, 6);
    ctx.fill();

    // Paper roll cylinder at leading edge
    if (p < 0.99) {
      const rx = panX + 16 + paperW;
      const g = ctx.createLinearGradient(rx - 14, 0, rx + 14, 0);
      g.addColorStop(0, '#d8d0c0');
      g.addColorStop(0.5, '#ffffff');
      g.addColorStop(1, '#c4bba8');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(rx - 12, panY + 10, 24, panH - 20, 10);
      ctx.fill();
    }
  }

  _drawMeltStep(ctx, w, h, state) {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const r = Math.min(w, h) * 0.39;
    const melt = state.meltProgress; // 0..1

    // Microwave warm glow when heating
    if (state.heating) {
      ctx.save();
      const glow = ctx.createRadialGradient(cx, cy, r * 0.5, cx, cy, r * 1.45);
      glow.addColorStop(0, 'rgba(255, 214, 112, 0.35)');
      glow.addColorStop(1, 'rgba(255, 214, 112, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // Clear glass microwave-safe bowl
    ctx.save();
    ctx.fillStyle = 'rgba(235, 245, 255, 0.16)';
    ctx.strokeStyle = 'rgba(225, 240, 255, 0.72)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Melted butter + marshmallow base pool
    ctx.beginPath();
    ctx.arc(cx, cy, r - 10, 0, Math.PI * 2);
    ctx.clip();

    const poolGrad = ctx.createRadialGradient(cx - 20, cy - 20, 10, cx, cy, r);
    poolGrad.addColorStop(0, '#fffdf7');
    poolGrad.addColorStop(0.65, melt > 0.5 ? '#fcf3d9' : '#f5e1a4');
    poolGrad.addColorStop(1, '#e6cc86');
    ctx.fillStyle = poolGrad;
    ctx.globalAlpha = 0.28 + melt * 0.72;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.globalAlpha = 1;

    // Swirl ribbons when stirring
    if (melt > 0.2) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(state.stirAngle);
      ctx.strokeStyle = 'rgba(255, 232, 152, 0.55)';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        ctx.rotate((Math.PI * 2) / 3);
        ctx.beginPath();
        ctx.arc(18, 0, r * 0.45, 0.2, 2.2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Mini marshmallows puffing & melting into goo
    const rng = mulberry32(4040);
    const mCount = 26;
    for (let i = 0; i < mCount; i++) {
      const a = rng() * Math.PI * 2 + state.stirAngle * 0.6;
      const dist = Math.sqrt(rng()) * (r - 28);
      const mx = cx + Math.cos(a) * dist;
      const my = cy + Math.sin(a) * dist;
      const puff = 1 + Math.sin(this.time * 4 + i) * (state.heating ? 0.14 : 0.02);
      const size = (13 + rng() * 6) * puff * (1 - melt * 0.45);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.beginPath();
      ctx.roundRect(mx - size * 0.6, my - size * 0.45, size * 1.2, size * 0.9, size * 0.35);
      ctx.fill();
    }

    // Stick of butter shrinking as it melts
    if (melt < 0.85) {
      const bScale = 1 - melt * 0.85;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(0.35 + state.stirAngle * 0.4);
      ctx.fillStyle = '#ffe378';
      ctx.strokeStyle = '#d9b43b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-34 * bScale, -16 * bScale, 68 * bScale, 32 * bScale, 6);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  _drawCoatStep(ctx, w, h, state) {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const r = Math.min(w, h) * 0.39;
    const tint = getDoughTint(state.tintId);
    const fold = state.foldProgress; // 0..1

    // Glass bowl
    ctx.save();
    ctx.fillStyle = 'rgba(235, 245, 255, 0.14)';
    ctx.strokeStyle = 'rgba(225, 240, 255, 0.72)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, r - 10, 0, Math.PI * 2);
    ctx.clip();

    // Tinted marshmallow pool
    ctx.fillStyle = state.dropsAdded > 0 ? tint.glaze : '#faf2dc';
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

    // Glossy highlight swirl
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.stirAngle);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.52, 0, 2.4);
    ctx.stroke();
    ctx.restore();

    // Cornflakes being folded in
    if (state.flakesAdded) {
      const rng = mulberry32(9911);
      for (let i = 0; i < 42; i++) {
        const a = rng() * Math.PI * 2 + state.stirAngle * 0.7;
        const dist = Math.sqrt(rng()) * (r - 22);
        const fx = cx + Math.cos(a) * dist;
        const fy = cy + Math.sin(a) * dist;
        const coated = i / 42 <= fold + 0.12;
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(rng() * Math.PI * 2);
        ctx.fillStyle = coated ? tint.flakeBase : '#e8b954';
        ctx.strokeStyle = coated ? tint.flakeEdge : '#a87c24';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, 12 + rng() * 5, 8 + rng() * 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }
}
