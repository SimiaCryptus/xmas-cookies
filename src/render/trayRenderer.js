/**
 * High-DPI layered Canvas 2D renderer for the waxed-paper cookie tray.
 * Logical coordinate space: 1000 x 700.
 */

import { TRAY_WIDTH, TRAY_HEIGHT, PAPER_BOUNDS } from '../core/cookieModel.js';
import { getDoughTint, getIcingColor, MM_COLORS, GUMDROP_COLORS } from '../core/palette.js';
import { generateNodeFlakes } from '../core/flakeGeometry.js';
import { getStencilShapes } from '../core/stencils.js';
import { mulberry32 } from '../core/rng.js';

const MM_MAP = new Map(MM_COLORS.map((c) => [c.id, c]));
const GUMDROP_MAP = new Map(GUMDROP_COLORS.map((c) => [c.id, c]));

function mixHex(hexA, hexB, t) {
  const pa = parseInt(hexA.slice(1), 16);
  const pb = parseInt(hexB.slice(1), 16);
  const r = Math.max(
    0,
    Math.min(255, Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t))
  );
  const g = Math.max(
    0,
    Math.min(255, Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t))
  );
  const b = Math.max(0, Math.min(255, Math.round((pa & 255) * (1 - t) + (pb & 255) * t)));
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

function shadeHex(hex, delta) {
  if (delta >= 0) return mixHex(hex, '#ffffff', Math.min(1, delta));
  return mixHex(hex, '#000000', Math.min(1, -delta));
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export class TrayRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');

    this.bgCanvas = document.createElement('canvas');
    this.bgCanvas.width = TRAY_WIDTH;
    this.bgCanvas.height = TRAY_HEIGHT;
    this.bgCtx = this.bgCanvas.getContext('2d');

    this.doughCanvas = document.createElement('canvas');
    this.doughCanvas.width = TRAY_WIDTH;
    this.doughCanvas.height = TRAY_HEIGHT;
    this.doughCtx = this.doughCanvas.getContext('2d');

    this.cachedStencilKey = null;
    this.cachedDoughVersion = -1;
    this.cachedNodeCount = 0;

    this.dpr = 1;
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(300, rect.width || 1000);
    const h = Math.max(210, rect.height || 700);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);

    const scaleX = w / TRAY_WIDTH;
    const scaleY = h / TRAY_HEIGHT;
    this.scale = Math.min(scaleX, scaleY);
    this.offsetX = (w - TRAY_WIDTH * this.scale) * 0.5;
    this.offsetY = (h - TRAY_HEIGHT * this.scale) * 0.5;
  }

  clientToTray(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const lx = (clientX - rect.left - this.offsetX) / this.scale;
    const ly = (clientY - rect.top - this.offsetY) / this.scale;
    return { x: lx, y: ly };
  }

  _rebuildBackground(stencilId, letter, stencilOpacity = 1.0) {
    const ctx = this.bgCtx;
    ctx.clearRect(0, 0, TRAY_WIDTH, TRAY_HEIGHT);

    // 1. Aluminum baking sheet outer rim
    ctx.save();
    roundRectPath(ctx, 10, 10, TRAY_WIDTH - 20, TRAY_HEIGHT - 20, 28);
    const panGrad = ctx.createLinearGradient(0, 0, TRAY_WIDTH, TRAY_HEIGHT);
    panGrad.addColorStop(0, '#cfd5dc');
    panGrad.addColorStop(0.35, '#b6bec8');
    panGrad.addColorStop(0.7, '#9ea7b3');
    panGrad.addColorStop(1, '#c3cad3');
    ctx.fillStyle = panGrad;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#7f8996';
    ctx.stroke();

    // Inner recessed pan lip
    roundRectPath(ctx, 26, 26, TRAY_WIDTH - 52, TRAY_HEIGHT - 52, 18);
    const innerGrad = ctx.createLinearGradient(0, 26, 0, TRAY_HEIGHT - 26);
    innerGrad.addColorStop(0, '#8d96a2');
    innerGrad.addColorStop(0.06, '#aeb6c0');
    innerGrad.addColorStop(0.95, '#bcc3cc');
    innerGrad.addColorStop(1, '#dce1e8');
    ctx.fillStyle = innerGrad;
    ctx.fill();
    ctx.restore();

    // 2. Waxed paper sheet with subtle organic crinkled corners
    ctx.save();
    const { left, top, right, bottom } = PAPER_BOUNDS;
    const pw = right - left;
    const ph = bottom - top;

    ctx.shadowColor = 'rgba(20, 26, 36, 0.22)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;

    roundRectPath(ctx, left, top, pw, ph, 8);
    const paperGrad = ctx.createLinearGradient(left, top, right, bottom);
    paperGrad.addColorStop(0, '#fbf8f1');
    paperGrad.addColorStop(0.5, '#f6f1e6');
    paperGrad.addColorStop(1, '#efe8da');
    ctx.fillStyle = paperGrad;
    ctx.fill();
    ctx.restore();

    // Subtle waxed-paper sheen creases & fiber texture
    ctx.save();
    roundRectPath(ctx, left, top, pw, ph, 8);
    ctx.clip();
    const rng = mulberry32(20251225);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 16; i++) {
      const sx = left + rng() * pw;
      const sy = top + rng() * ph;
      const len = 80 + rng() * 220;
      const ang = (rng() - 0.5) * 1.4;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(170, 155, 130, 0.14)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 12; i++) {
      const sx = left + rng() * pw;
      const sy = top + rng() * ph;
      const len = 70 + rng() * 190;
      const ang = (rng() - 0.5) * 1.6;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
      ctx.stroke();
    }

    // 3. Optional faint under-paper tracing stencil
    const shapes = getStencilShapes(stencilId, letter);
    const opacityScale = Math.max(0.05, Math.min(1.6, Number(stencilOpacity) || 1.0));
    if (shapes.length > 0) {
      ctx.save();
      const strokeAlpha = Math.min(0.85, 0.34 * opacityScale);
      const fillAlpha = Math.min(0.24, 0.08 * opacityScale);
      const polyFillAlpha = Math.min(0.28, 0.11 * opacityScale);
      const polyStrokeAlpha = Math.min(0.85, 0.36 * opacityScale);
      ctx.strokeStyle = `rgba(65, 118, 158, ${strokeAlpha.toFixed(3)})`;
      ctx.fillStyle = `rgba(72, 132, 176, ${fillAlpha.toFixed(3)})`;
      ctx.lineWidth = opacityScale > 1.15 ? 3.5 : 3;
      ctx.setLineDash([10, 8]);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      for (const s of shapes) {
        if (s.kind === 'ring') {
          ctx.beginPath();
          ctx.arc(s.cx, s.cy, s.outerR, 0, Math.PI * 2);
          ctx.arc(s.cx, s.cy, s.innerR, 0, Math.PI * 2, true);
          ctx.fill('evenodd');
          ctx.beginPath();
          ctx.arc(s.cx, s.cy, s.outerR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(s.cx, s.cy, s.innerR, 0, Math.PI * 2);
          ctx.stroke();
        } else if (s.kind === 'circle') {
          ctx.beginPath();
          ctx.arc(s.cx, s.cy, s.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (s.kind === 'polygon') {
          ctx.beginPath();
          s.points.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (s.kind === 'polyline') {
          ctx.save();
          ctx.beginPath();
          s.points.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
          ctx.lineWidth = s.width;
          ctx.setLineDash([]);
          ctx.strokeStyle = `rgba(72, 132, 176, ${polyFillAlpha.toFixed(3)})`;
          ctx.stroke();
          ctx.lineWidth = opacityScale > 1.15 ? 3.5 : 3;
          ctx.setLineDash([10, 8]);
          ctx.strokeStyle = `rgba(65, 118, 158, ${polyStrokeAlpha.toFixed(3)})`;
          ctx.stroke();
          ctx.restore();
        }
      }
      ctx.restore();
    }

    // Waxed paper crisp edge highlight
    roundRectPath(ctx, left, top, pw, ph, 8);
    ctx.strokeStyle = 'rgba(204, 192, 170, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  _drawSingleNode(ctx, node, cooled, batchGloss) {
    const tint = getDoughTint(node.tintId);
    const flakes = generateNodeFlakes(node);

    // 1. Soft drop shadow + sticky marshmallow glaze pool binding the cluster
    ctx.save();
    ctx.fillStyle = 'rgba(42, 32, 18, 0.14)';
    ctx.beginPath();
    ctx.arc(node.x + 2, node.y + 4, node.radius * 0.96, 0, Math.PI * 2);
    ctx.fill();

    const glazeGrad = ctx.createRadialGradient(
      node.x - node.radius * 0.2,
      node.y - node.radius * 0.2,
      node.radius * 0.1,
      node.x,
      node.y,
      node.radius
    );
    glazeGrad.addColorStop(0, tint.flakeLight);
    glazeGrad.addColorStop(0.55, tint.glaze);
    glazeGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.58;
    ctx.fillStyle = glazeGrad;
    ctx.beginPath();
    ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Individual crinkled cornflakes coated in marshmallow glaze
    for (const f of flakes) {
      ctx.save();
      ctx.translate(f.cx, f.cy);
      ctx.rotate(f.angle);

      let fill = tint.flakeBase;
      if (f.warmMix > 0) {
        fill = mixHex(fill, tint.flakeWarm, f.warmMix);
      }
      fill = shadeHex(fill, f.shade);

      // Subtle flake shadow
      ctx.beginPath();
      f.points.forEach((p, idx) =>
        idx === 0 ? ctx.moveTo(p.x + 1.2, p.y + 1.8) : ctx.lineTo(p.x + 1.2, p.y + 1.8)
      );
      ctx.closePath();
      ctx.fillStyle = 'rgba(18, 22, 14, 0.2)';
      ctx.fill();

      // Main crinkled flake body
      ctx.beginPath();
      f.points.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = tint.flakeEdge;
      ctx.stroke();

      // Cornflake ridge / crease
      ctx.beginPath();
      ctx.moveTo(f.crease[0].x, f.crease[0].y);
      ctx.lineTo(f.crease[1].x, f.crease[1].y);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = 1.2;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Marshmallow gloss highlight (more liquid when warm, crisper satin frost when cooled)
      const glossStrength = (cooled ? 0.24 : 0.42) * f.gloss * batchGloss;
      ctx.fillStyle = cooled
        ? `rgba(245, 252, 255, ${Math.min(0.45, glossStrength)})`
        : `rgba(255, 255, 255, ${Math.min(0.55, glossStrength)})`;
      ctx.beginPath();
      ctx.ellipse(
        -1.5,
        -2,
        Math.max(2, node.radius * 0.13),
        Math.max(1.2, node.radius * 0.065),
        -0.4,
        0,
        Math.PI * 2
      );
      ctx.fill();

      ctx.restore();
    }
  }

  _rebuildDough(model) {
    const ctx = this.doughCtx;
    ctx.clearRect(0, 0, TRAY_WIDTH, TRAY_HEIGHT);
    for (let i = 0; i < model.nodes.length; i++) {
      this._drawSingleNode(ctx, model.nodes[i], model.cooled, model.batchGloss);
    }
    this.cachedDoughVersion = model.version;
    this.cachedNodeCount = model.nodes.length;
  }

  _drawIcing(ctx, icingStrokes) {
    for (const stroke of icingStrokes) {
      if (!stroke.points.length) continue;
      const pal = getIcingColor(stroke.color);
      const pts = stroke.points;

      const tracePath = (ox = 0, oy = 0) => {
        ctx.beginPath();
        ctx.moveTo(pts[0].x + ox, pts[0].y + oy);
        if (pts.length === 1) {
          ctx.lineTo(pts[0].x + ox + 0.1, pts[0].y + oy + 0.1);
        } else {
          for (let i = 1; i < pts.length - 1; i++) {
            const mx = (pts[i].x + pts[i + 1].x) * 0.5;
            const my = (pts[i].y + pts[i + 1].y) * 0.5;
            ctx.quadraticCurveTo(pts[i].x + ox, pts[i].y + oy, mx + ox, my + oy);
          }
          const last = pts[pts.length - 1];
          ctx.lineTo(last.x + ox, last.y + oy);
        }
      };

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Drop shadow
      tracePath(1.5, 2.5);
      ctx.strokeStyle = 'rgba(20, 15, 10, 0.24)';
      ctx.lineWidth = stroke.width + 1;
      ctx.stroke();

      // Base body
      tracePath(0, 0);
      ctx.strokeStyle = pal.shadow;
      ctx.lineWidth = stroke.width + 0.8;
      ctx.stroke();

      tracePath(0, 0);
      ctx.strokeStyle = pal.hex;
      ctx.lineWidth = stroke.width;
      ctx.stroke();

      // Glossy piped highlight ridge
      tracePath(-stroke.width * 0.16, -stroke.width * 0.18);
      ctx.strokeStyle = pal.highlight;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = Math.max(1.5, stroke.width * 0.28);
      ctx.stroke();

      ctx.restore();
    }
  }

  _drawCandy(ctx, c) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.angle);
    ctx.scale(c.scale, c.scale);

    switch (c.type) {
      case 'redhot': {
        // Glossy translucent ruby cinnamon candy
        ctx.fillStyle = 'rgba(40, 8, 8, 0.28)';
        ctx.beginPath();
        ctx.arc(1.5, 2.5, 7.6, 0, Math.PI * 2);
        ctx.fill();

        const g = ctx.createRadialGradient(-2.2, -2.4, 1, 0, 0, 7.8);
        g.addColorStop(0, '#ff737d');
        g.addColorStop(0.45, '#d61324');
        g.addColorStop(1, '#7a0610');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
        ctx.fill();

        // Crisp candy specular dot
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath();
        ctx.ellipse(-2.4, -2.6, 2.2, 1.3, -0.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'mm': {
        const pal = MM_MAP.get(c.variant) || MM_COLORS[0];
        ctx.fillStyle = 'rgba(20, 15, 10, 0.28)';
        ctx.beginPath();
        ctx.arc(1.8, 2.8, 10.6, 0, Math.PI * 2);
        ctx.fill();

        const g = ctx.createRadialGradient(-3, -3.5, 1.5, 0, 0, 11);
        g.addColorStop(0, pal.light);
        g.addColorStop(0.55, pal.hex);
        g.addColorStop(1, pal.dark);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
        ctx.fill();

        // Tiny white 'm' emblem
        ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
        ctx.font = 'bold 9px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('m', 0, 0.8);

        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.beginPath();
        ctx.ellipse(-3.5, -4, 3.2, 1.5, -0.6, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'sprinkles': {
        // Rounded rod jimmie
        ctx.fillStyle = 'rgba(20, 15, 10, 0.22)';
        roundRectPath(ctx, -6, -1.2, 13, 4.2, 2);
        ctx.fill();

        ctx.fillStyle = c.variant || '#d92534';
        roundRectPath(ctx, -6.5, -2.2, 13, 4.4, 2.2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        roundRectPath(ctx, -4.5, -1.5, 9, 1.2, 0.6);
        ctx.fill();
        break;
      }

      case 'nonpareils': {
        ctx.fillStyle = 'rgba(20, 15, 10, 0.22)';
        ctx.beginPath();
        ctx.arc(0.8, 1.2, 3.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = c.variant || '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 3.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.beginPath();
        ctx.arc(-1, -1, 1.1, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'peppermint': {
        const r = 13.5;
        ctx.fillStyle = 'rgba(20, 15, 10, 0.26)';
        ctx.beginPath();
        ctx.arc(2, 3, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fcfbfa';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();

        // 6 red pinwheel wedges
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, r - 0.5, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = '#d9202e';
        for (let i = 0; i < 6; i++) {
          const a0 = (i * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(
            Math.cos(a0 + 0.35) * r * 0.6,
            Math.sin(a0 + 0.35) * r * 0.6,
            Math.cos(a0) * r,
            Math.sin(a0) * r
          );
          ctx.arc(0, 0, r, a0, a0 + 0.42);
          ctx.quadraticCurveTo(
            Math.cos(a0 + 0.58) * r * 0.55,
            Math.sin(a0 + 0.58) * r * 0.55,
            0,
            0
          );
          ctx.fill();
        }
        ctx.restore();

        ctx.strokeStyle = 'rgba(180, 170, 165, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.beginPath();
        ctx.ellipse(-4, -4.5, 4.5, 2.2, -0.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'gumdrop': {
        const pal = GUMDROP_MAP.get(c.variant) || GUMDROP_COLORS[0];
        const r = 11.2;
        ctx.fillStyle = 'rgba(20, 15, 10, 0.26)';
        ctx.beginPath();
        ctx.arc(1.8, 2.8, r, 0, Math.PI * 2);
        ctx.fill();

        const g = ctx.createRadialGradient(-3, -3, 1, 0, 0, r);
        g.addColorStop(0, pal.light);
        g.addColorStop(0.6, pal.hex);
        g.addColorStop(1, pal.dark);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();

        // Sugar crystal sparkles
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        const dots = [
          [-4, -2],
          [3, -4],
          [-1, 4],
          [5, 1],
          [-5, 3],
          [1, -1],
        ];
        for (const [dx, dy] of dots) {
          ctx.fillRect(dx, dy, 1.6, 1.6);
        }
        break;
      }

      case 'marshmallow': {
        ctx.fillStyle = 'rgba(30, 25, 20, 0.22)';
        roundRectPath(ctx, -8.5, -6, 19, 15, 6);
        ctx.fill();

        const g = ctx.createLinearGradient(-9, -8, 9, 8);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.65, '#f4efe6');
        g.addColorStop(1, '#dfd6c8');
        ctx.fillStyle = g;
        roundRectPath(ctx, -9.5, -7.5, 19, 15, 6);
        ctx.fill();
        ctx.strokeStyle = 'rgba(186, 175, 158, 0.65)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Pillowy top dimple
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath();
        ctx.ellipse(-2.5, -2.5, 4.5, 2.2, -0.2, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
    }

    ctx.restore();
  }

  /**
   * Render full frame to the visible canvas.
   */
  render(
    model,
    {
      stencilId = 'none',
      letter = 'M',
      stencilOpacity = 1.0,
      cursor = null,
      fx = null,
      remoteCursors = null,
    } = {}
  ) {
    const stencilKey = `${stencilId}:${letter}:${stencilOpacity}`;
    if (this.cachedStencilKey !== stencilKey) {
      this._rebuildBackground(stencilId, letter, stencilOpacity);
      this.cachedStencilKey = stencilKey;
    }

    if (this.cachedDoughVersion !== model.version) {
      this._rebuildDough(model);
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width / this.dpr, this.canvas.height / this.dpr);

    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(this.scale, this.scale);

    // Layer 0: Baking sheet + waxed paper + optional stencil
    ctx.drawImage(this.bgCanvas, 0, 0);

    // Layer 1: Marshmallow-coated cornflakes
    ctx.drawImage(this.doughCanvas, 0, 0);

    // Layer 2: Piped icing + candies
    this._drawIcing(ctx, model.icing);
    for (let i = 0; i < model.candies.length; i++) {
      this._drawCandy(ctx, model.candies[i]);
    }

    // Cooled subtle badge shimmer
    if (model.cooled && model.nodes.length > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(25, 92, 62, 0.86)';
      roundRectPath(ctx, PAPER_BOUNDS.right - 146, PAPER_BOUNDS.top + 12, 132, 28, 14);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '600 12px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('❄ Cooled & Set', PAPER_BOUNDS.right - 80, PAPER_BOUNDS.top + 26);
      ctx.restore();
    }

    // Layer 3: Particles & cooling wave
    if (fx) {
      fx.draw(ctx);
    }

    // Remote collaborator cursors (multiplayer)
    if (Array.isArray(remoteCursors) && remoteCursors.length > 0) {
      for (const rc of remoteCursors) {
        ctx.save();
        ctx.globalAlpha = Math.max(0.2, Math.min(1, rc.alpha ?? 1));
        const color = rc.color || '#4fd986';
        const r = Math.max(10, rc.radius || 22);
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.5;
        ctx.setLineDash(rc.tool === 'sculpt' ? [5, 4] : []);
        ctx.beginPath();
        ctx.arc(rc.x, rc.y, r, 0, Math.PI * 2);
        ctx.stroke();

        // Center dot
        ctx.setLineDash([]);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(rc.x, rc.y, 4, 0, Math.PI * 2);
        ctx.fill();

        // Name tag pill
        const label = String(rc.name || 'Baker').slice(0, 14);
        ctx.font = '600 11px system-ui, -apple-system, sans-serif';
        const tw = ctx.measureText(label).width;
        const bx = Math.max(
          PAPER_BOUNDS.left + 4,
          Math.min(PAPER_BOUNDS.right - tw - 18, rc.x + 12)
        );
        const by = Math.max(PAPER_BOUNDS.top + 4, rc.y - r - 18);
        roundRectPath(ctx, bx, by, tw + 14, 20, 10);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.fillStyle = '#0d141a';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, bx + 7, by + 10.5);
        ctx.restore();
      }
    }

    // Tool cursor preview
    if (cursor && cursor.visible) {
      ctx.save();
      ctx.strokeStyle =
        cursor.tool === 'erase'
          ? 'rgba(215, 48, 56, 0.85)'
          : cursor.tool === 'sculpt'
            ? 'rgba(42, 128, 210, 0.85)'
            : 'rgba(38, 125, 68, 0.8)';
      ctx.lineWidth = 2;
      ctx.setLineDash(cursor.tool === 'sculpt' ? [5, 4] : []);
      ctx.beginPath();
      ctx.arc(cursor.x, cursor.y, Math.max(8, cursor.radius || 24), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  /**
   * Compose a standalone 1000x700 offscreen canvas (for PNG export or Cookie Tin thumbnails).
   */
  composeSnapshot(model, { includeStencil = false, stencilId = 'none', letter = 'M' } = {}) {
    const out = document.createElement('canvas');
    out.width = TRAY_WIDTH;
    out.height = TRAY_HEIGHT;
    const ctx = out.getContext('2d');

    if (includeStencil) {
      this._rebuildBackground(stencilId, letter);
      ctx.drawImage(this.bgCanvas, 0, 0);
    } else {
      const prevKey = this.cachedStencilKey;
      this._rebuildBackground('none', 'M');
      ctx.drawImage(this.bgCanvas, 0, 0);
      this.cachedStencilKey = null;
      if (prevKey) {
        const [sid, ch, op] = prevKey.split(':');
        this._rebuildBackground(sid, ch, op ? Number(op) : 1.0);
        this.cachedStencilKey = prevKey;
      }
    }

    if (this.cachedDoughVersion !== model.version) {
      this._rebuildDough(model);
    }
    ctx.drawImage(this.doughCanvas, 0, 0);
    this._drawIcing(ctx, model.icing);
    for (let i = 0; i < model.candies.length; i++) {
      this._drawCandy(ctx, model.candies[i]);
    }
    return out;
  }
}
