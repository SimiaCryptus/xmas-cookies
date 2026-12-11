/**
 * PNG postcard exporter & compact Cookie Tin thumbnail generator.
 */

export function exportTrayPng(renderer, model, { title = 'Christmas Cornflake Cookies' } = {}) {
  const snap = renderer.composeSnapshot(model, { includeStencil: false });
  const out = document.createElement('canvas');
  out.width = snap.width;
  out.height = snap.height + 54;
  const ctx = out.getContext('2d');

  // Festive cream postcard border
  ctx.fillStyle = '#faf6ee';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(snap, 0, 0);

  // Caption bar at bottom
  ctx.fillStyle = '#2d4a36';
  ctx.font = '700 20px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 26, snap.height + 27);

  ctx.fillStyle = '#7a6f5d';
  ctx.font = '500 14px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'right';
  const stats = model.getStats();
  ctx.fillText(
    `${stats.nodeCount} scoops · ${stats.candyCount} candies · Made in Xmas Cookies`,
    out.width - 26,
    snap.height + 27
  );

  const url = out.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `xmas-cookies-${Date.now()}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return url;
}

export function createTrayThumbnail(renderer, model) {
  const snap = renderer.composeSnapshot(model, { includeStencil: false });
  const thumb = document.createElement('canvas');
  thumb.width = 240;
  thumb.height = 168;
  const ctx = thumb.getContext('2d');
  ctx.drawImage(snap, 0, 0, thumb.width, thumb.height);
  return thumb.toDataURL('image/jpeg', 0.78);
}
