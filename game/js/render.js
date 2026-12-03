// render.js — Wonder Park Tycoon: everything drawn on the park canvas.
// One job: draw the plot grid, each ride's distinct silhouette, guests, queues and coins.

import { rideDef, weatherOf, seasonOf, GRID_COLS, GRID_ROWS } from './state.js';

export const PLOT_W = 118, PLOT_H = 128, OX = 120, OY = 90;
export const DESIGN_W = 1080, DESIGN_H = 700;

// Scale the 1080x700 design space into whatever canvas the layout gives us,
// so the whole park is always visible with nothing cut off at the edges.
export function parkScale(W, H) { return Math.min(W / DESIGN_W, H / DESIGN_H); }

export function plotXY(id) {
  return { x: OX + (id % GRID_COLS) * PLOT_W, y: OY + Math.floor(id / GRID_COLS) * PLOT_H };
}

export function drawPark(ctx, state, hoverPlot, W, H) {
  const s = parkScale(W, H);
  ctx.save();
  ctx.translate((W - DESIGN_W * s) / 2, (H - DESIGN_H * s) / 2);
  ctx.scale(s, s);
  drawParkDesign(ctx, state, hoverPlot);
  ctx.restore();
  if (state.paused) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.fillText('⏸ PAUSED — press Space', W / 2, H / 2); ctx.textAlign = 'left';
  }
}

function fitFont(ctx, text, maxW, startPx, weight = 'bold') {
  let px = startPx;
  ctx.font = `${weight} ${px}px system-ui, sans-serif`;
  while (px > 8 && ctx.measureText(text).width > maxW) { px -= 1; ctx.font = `${weight} ${px}px system-ui, sans-serif`; }
  return px;
}

function drawParkDesign(ctx, state, hoverPlot) {
  const W = DESIGN_W, H = DESIGN_H;
  // Grass + sky.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#bde0fe'); sky.addColorStop(1, '#e8f5e9');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#8ec07a'; ctx.fillRect(100, 70, GRID_COLS * PLOT_W + 20, GRID_ROWS * PLOT_H + 20);
  // Entrance path + main walkway.
  ctx.fillStyle = '#e9d8a6';
  ctx.fillRect(0, 600, W, 34);
  ctx.fillRect(100, 70, 24, GRID_ROWS * PLOT_H + 20);
  ctx.fillStyle = '#5c3d2e';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('◀ ENTRANCE', 14, 622);
  ctx.fillText('WONDER PARK', 420, 40);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#33511f';
  const season = seasonOf(state), weather = weatherOf(state);
  ctx.fillText(`${season.label}  •  ${weather.icon} ${weather.label}  •  Demand ×${(weather.demand * season.demand).toFixed(2)}`, 700, 40);

  for (const plot of state.plots) {
    const { x, y } = plotXY(plot.id);
    drawPlot(ctx, state, plot, x, y, hoverPlot === plot.id);
  }
  drawGuests(ctx, state);
  drawCoins(ctx, state);
  // Weather tint.
  if (weather.id === 'rainy' || weather.id === 'storm') {
    ctx.fillStyle = weather.id === 'storm' ? 'rgba(40,30,80,0.18)' : 'rgba(80,120,180,0.10)';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(200,220,255,0.7)'; ctx.lineWidth = 1;
    for (let i = 0; i < 30; i++) {
      const rx = (i * 97 + state.tick * 3) % W, ry = (i * 61 + state.tick * 9) % H;
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 4, ry + 12); ctx.stroke();
    }
  }
}

function drawPlot(ctx, state, plot, x, y, hover) {
  ctx.fillStyle = hover ? '#fff3b0' : (plot.ride ? '#a3d18b' : '#c8e6a0');
  ctx.strokeStyle = hover ? '#e63946' : '#7aa95c';
  ctx.lineWidth = hover ? 3 : 1;
  roundRect(ctx, x, y, PLOT_W - 8, PLOT_H - 8, 10); ctx.fill(); ctx.stroke();
  if (!plot.ride) {
    ctx.fillStyle = '#5b7a45'; ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.fillText('+', x + PLOT_W / 2 - 4, y + 52);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('EMPTY PLOT', x + PLOT_W / 2 - 4, y + 72);
    ctx.fillText('click to build', x + PLOT_W / 2 - 4, y + 88);
    ctx.textAlign = 'left';
    return;
  }
  const def = rideDef(plot.ride.defId);
  const cx = x + PLOT_W / 2 - 4, cy = y + 48;
  drawRideShape(ctx, def.shape, cx, cy, def.color, state.tick + plot.id * 20, plot.ride.broken);
  ctx.fillStyle = '#1d3557';
  ctx.textAlign = 'center';
  fitFont(ctx, def.name, PLOT_W - 12, 11);
  ctx.fillText(def.name, cx, y + 88);
  ctx.font = '10px system-ui, sans-serif'; ctx.fillStyle = '#333';
  const price = state.ridePrices[plot.ride.uid] ?? def.ticket;
  const queueBit = plot.ride.queue.length > 0 ? ` · Q${plot.ride.queue.length}` : '';
  fitFont(ctx, `$${price} ticket · ${plot.ride.served} served${queueBit}`, PLOT_W - 10, 10, '');
  ctx.fillText(`$${price} ticket · ${plot.ride.served} served${queueBit}`, cx, y + 103);
  ctx.textAlign = 'left';
  if (plot.ride.broken) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; roundRect(ctx, x + 6, y + 6, PLOT_W - 20, 18, 6); ctx.fill();
    ctx.fillStyle = '#ffea00'; ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillText('⚠ BROKEN!', x + 14, y + 19);
  }
}

export function drawRideShape(ctx, shape, cx, cy, color, t, broken) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color; ctx.strokeStyle = '#1d3557'; ctx.lineWidth = 2;
  if (shape === 'coaster') {
    ctx.beginPath(); ctx.moveTo(-42, 18); ctx.quadraticCurveTo(-30, -34, 0, -30);
    ctx.quadraticCurveTo(30, -26, 42, 14); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -14, 16, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffd60a';
    const a = t / 40;
    ctx.beginPath(); ctx.arc(Math.cos(a) * 16, -14 + Math.sin(a) * 16, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = color; ctx.fillRect(-46, 18, 92, 6);
  } else if (shape === 'ferris') {
    ctx.beginPath(); ctx.arc(0, -6, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 20); ctx.lineTo(0, -6); ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = (t / 90) + (i * Math.PI) / 3;
      ctx.fillStyle = ['#ef476f', '#ffd60a', '#06d6a0'][i % 3];
      ctx.beginPath(); ctx.arc(Math.cos(a) * 26, -6 + Math.sin(a) * 26, 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, -6, 4, 0, Math.PI * 2); ctx.fill();
  } else if (shape === 'haunted') {
    ctx.fillRect(-30, -6, 60, 26);
    ctx.beginPath(); ctx.moveTo(-36, -6); ctx.lineTo(0, -32); ctx.lineTo(36, -6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd60a'; ctx.fillRect(-20, 4, 10, 10); ctx.fillRect(10, 4, 10, 10);
    ctx.fillStyle = '#1d3557'; ctx.fillRect(-5, 8, 10, 12);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 10px system-ui, sans-serif'; ctx.fillText('BOO', -8, -12);
  } else if (shape === 'slide') {
    ctx.strokeStyle = '#219ebc'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(-34, -30); ctx.quadraticCurveTo(20, -20, 34, 16); ctx.stroke();
    ctx.strokeStyle = '#1d3557'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-34, -30); ctx.lineTo(-34, 18); ctx.stroke();
    ctx.fillStyle = '#4cc9f0'; ctx.beginPath(); ctx.arc(30, 20, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 9px system-ui, sans-serif'; ctx.fillText('SPLASH', -34, 30);
  } else if (shape === 'bumper') {
    for (const [ox, oy, c] of [[-20, 0, '#ef476f'], [16, -8, '#06d6a0'], [0, 10, '#ffd60a']]) {
      ctx.fillStyle = c; roundRect(ctx, ox - 12, oy - 6, 24, 14, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1d3557'; ctx.beginPath(); ctx.arc(ox - 6, oy + 9, 3, 0, Math.PI * 2); ctx.arc(ox + 6, oy + 9, 3, 0, Math.PI * 2); ctx.fill();
    }
  } else if (shape === 'carousel') {
    ctx.fillStyle = '#fb8500'; ctx.beginPath(); ctx.moveTo(-34, -8); ctx.lineTo(0, -30); ctx.lineTo(34, -8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(-30, -8, 60, 4);
    ctx.fillStyle = color; ctx.fillRect(-26, -4, 52, 22);
    for (const ox of [-18, 0, 18]) {
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ox, 10 + Math.sin(t / 20 + ox) * 2, 5, 0, Math.PI * 2); ctx.fill();
    }
  } else if (shape === 'food') {
    ctx.fillStyle = '#fff'; ctx.fillRect(-28, 0, 56, 20);
    for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#e63946' : '#fff'; ctx.fillRect(-28 + i * 11, -12, 11, 12); }
    ctx.fillStyle = '#1d3557'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.fillText('SNACKS', -20, 14);
    ctx.fillStyle = '#ffb703'; ctx.beginPath(); ctx.arc(34, 8, 6, 0, Math.PI * 2); ctx.fill();
  } else { // giftshop
    ctx.fillStyle = '#e07a9a'; ctx.fillRect(-26, -4, 52, 24);
    ctx.fillStyle = '#ffd60a'; ctx.fillRect(-3, -4, 6, 24);
    ctx.beginPath(); ctx.arc(0, -8, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1d3557'; ctx.font = 'bold 10px system-ui, sans-serif'; ctx.fillText('GIFTS', -14, 14);
  }
  if (broken) {
    ctx.fillStyle = 'rgba(120,120,120,0.9)';
    ctx.beginPath(); ctx.arc(-20 + (t % 30) - 10, -34, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-8 + (t % 24) - 8, -40, 8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawGuests(ctx, state) {
  for (const g of state.guests) {
    const bob = g.state === 'riding' ? Math.sin(state.tick / 8 + g.id) * 3 : Math.sin(state.tick / 10 + g.id) * 1;
    ctx.fillStyle = g.color;
    ctx.beginPath(); ctx.arc(g.x, g.y + bob, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1d3557'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath(); ctx.arc(g.x, g.y + bob - 8, 4, 0, Math.PI * 2); ctx.fill();
    if (g.state === 'queue') {
      ctx.fillStyle = '#333'; ctx.font = '9px system-ui, sans-serif';
      ctx.fillText('…', g.x - 3, g.y - 14);
    }
  }
}

function drawCoins(ctx, state) {
  for (const c of state.coins) {
    if (c.smoke) {
      ctx.fillStyle = `rgba(120,120,120,${Math.max(0, c.life / 50)})`;
      ctx.beginPath(); ctx.arc(c.x, c.y, 8, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#ffd60a'; ctx.strokeStyle = '#b8860b';
      ctx.beginPath(); ctx.arc(c.x, c.y, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#b8860b'; ctx.font = 'bold 7px system-ui, sans-serif'; ctx.fillText('$', c.x - 2, c.y + 2);
    }
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
