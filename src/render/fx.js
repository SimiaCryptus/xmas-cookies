/**
 * Visual particle & cooling effects overlay for the cookie tray.
 */

export class TrayFX {
  constructor() {
    this.particles = [];
    this.coolingAnim = 0; // 0..1 progress while cooling
    this.isCooling = false;
    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  burst(x, y, { color = '#ffd866', count = 8, kind = 'sparkle', speed = 55 } = {}) {
    if (this.reducedMotion) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.8);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - (kind === 'steam' ? 28 : 10),
        life: 0,
        maxLife: 0.42 + Math.random() * 0.35,
        size: kind === 'sparkle' ? 3 + Math.random() * 4 : 6 + Math.random() * 8,
        color,
        kind,
        rot: Math.random() * Math.PI * 2,
      });
    }
    if (this.particles.length > 260) {
      this.particles.splice(0, this.particles.length - 260);
    }
  }

  startCooling(nodes) {
    if (this.reducedMotion) {
      this.isCooling = false;
      this.coolingAnim = 1;
      return;
    }
    this.isCooling = true;
    this.coolingAnim = 0;
    const step = Math.max(1, Math.floor(nodes.length / 28));
    for (let i = 0; i < nodes.length; i += step) {
      const n = nodes[i];
      this.burst(n.x, n.y, { color: 'rgba(255,255,255,0.85)', count: 2, kind: 'steam', speed: 18 });
      this.burst(n.x, n.y, { color: '#d8f3ff', count: 2, kind: 'sparkle', speed: 34 });
    }
  }

  celebrate(cx = 500, cy = 350) {
    if (this.reducedMotion) return;
    const colors = ['#ff4d5a', '#4ce07a', '#ffd859', '#ffffff', '#72d2ff'];
    for (let i = 0; i < 36; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 140;
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 260,
        y: cy + (Math.random() - 0.5) * 180,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 40,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.5,
        size: 4 + Math.random() * 5,
        color: colors[i % colors.length],
        kind: 'sparkle',
        rot: Math.random() * Math.PI * 2,
      });
    }
  }

  update(dt) {
    let active = false;
    if (this.isCooling) {
      this.coolingAnim = Math.min(1, this.coolingAnim + dt * 0.85);
      active = true;
      if (this.coolingAnim >= 1) {
        this.isCooling = false;
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.rot += dt * 3;
      active = true;
    }
    return active;
  }

  draw(ctx) {
    if (this.isCooling) {
      // Sweeping cool frost wave across the tray
      const waveX = this.coolingAnim * 1200 - 100;
      const grad = ctx.createLinearGradient(waveX - 110, 0, waveX + 110, 0);
      grad.addColorStop(0, 'rgba(205, 240, 255, 0)');
      grad.addColorStop(0.5, 'rgba(220, 248, 255, 0.28)');
      grad.addColorStop(1, 'rgba(205, 240, 255, 0)');
      ctx.save();
      ctx.fillStyle = grad;
      ctx.fillRect(46, 46, 908, 608);
      ctx.restore();
    }

    for (const p of this.particles) {
      const t = p.life / p.maxLife;
      const alpha = Math.max(0, 1 - t);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      if (p.kind === 'steam') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (0.7 + t * 0.8), 0, Math.PI * 2);
        ctx.fill();
      } else {
        // 4-point star sparkle
        ctx.fillStyle = p.color;
        const s = p.size * (1 - t * 0.35);
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.quadraticCurveTo(0, 0, s, 0);
        ctx.quadraticCurveTo(0, 0, 0, s);
        ctx.quadraticCurveTo(0, 0, -s, 0);
        ctx.quadraticCurveTo(0, 0, 0, -s);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}
