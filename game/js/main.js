// main.js — Wonder Park Tycoon: bootstrap, game loop, input, canvas clicks.
// One job: wire state + economy + guests + render + ui together and run the loop.

import { freshState, GRID_COLS, GRID_ROWS, rideDef } from './state.js';
import { advanceDay } from './economy.js';
import { updateGuests, runRides, updateCoins } from './guests.js';
import { drawPark, plotXY, PLOT_W, PLOT_H, OX, OY, parkScale, DESIGN_W, DESIGN_H } from './render.js';
import { buildStaticPanels, renderAll, toast } from './ui.js';
import { buildRide, demolishRide, hireStaff, takeLoan, repayLoan, buyResearch } from './economy.js';
import { applyShotPreset, autopilotTick } from './demo.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let state = freshState();
const params = new URLSearchParams(location.search);
const shotMode = applyShotPreset(state, params);
const isDemo = params.get('demo') === '1' || !!shotMode;

let hoverPlot = null;
let last = performance.now();
let dayAcc = 0;
const DAY_MS = 30000; // one in-game day = 30s at 1x

function resize() {
  const r = canvas.parentElement.getBoundingClientRect();
  canvas.width = Math.max(640, Math.floor(r.width));
  canvas.height = Math.max(480, Math.floor(r.height));
}
window.addEventListener('resize', resize);

const handlers = {
  setPanel(p) { state.panel = p; renderAll(state, handlers); },
  setSpeed(s) {
    if (s === 0) { state.paused = !state.paused; }
    else { state.paused = false; state.speed = s === 1 ? 1 : 3; }
    renderAll(state, handlers);
  },
  restart() { state = freshState(); state.started = true; renderAll(state, handlers); },
  act(action, d) {
    const plot = state.selectedPlot != null ? state.plots[state.selectedPlot] : null;
    if (action === 'build' && plot) {
      const r = buildRide(state, plot.id, d.def);
      toast(r.ok ? `Built!` : r.why);
    } else if (action === 'demolish' && plot) {
      demolishRide(state, plot.id); toast('Ride demolished (40% refund).');
    } else if (action === 'price+' || action === 'price-') {
      if (plot && plot.ride) {
        const cur = state.ridePrices[plot.ride.uid] ?? rideDef(plot.ride.defId).ticket;
        state.ridePrices[plot.ride.uid] = Math.max(1, cur + (action === 'price+' ? 1 : -1));
        toast(`Ticket now $${state.ridePrices[plot.ride.uid]}.`);
      }
    } else if (action === 'repair' && plot && plot.ride) {
      if (state.money >= 150 && plot.ride.broken) {
        state.money -= 150; plot.ride.broken = false; plot.ride.repairTicks = 0;
        state.safety = Math.min(100, state.safety + 5);
        toast('Repaired! Ride reopened.');
      } else toast(plot.ride.broken ? 'Need $150 to repair.' : 'Ride is fine.');
    } else if (action === 'hire+' || action === 'hire-') {
      hireStaff(state, d.staff, action === 'hire+' ? 1 : -1);
    } else if (action === 'loan') {
      const r = takeLoan(state, 5000); toast(r.ok ? 'Loan taken: +$5,000.' : r.why);
    } else if (action === 'repay') {
      const r = repayLoan(state); toast(r.ok ? 'Loan repaid!' : r.why);
    } else if (action === 'research') {
      const r = buyResearch(state, d.def); toast(r.ok ? 'Researched!' : r.why);
    }
    renderAll(state, handlers);
  },
};

function toDesignCoords(e) {
  const rect = canvas.getBoundingClientRect();
  const px = (e.clientX - rect.left) * (canvas.width / rect.width);
  const py = (e.clientY - rect.top) * (canvas.height / rect.height);
  const s = parkScale(canvas.width, canvas.height);
  return { x: (px - (canvas.width - DESIGN_W * s) / 2) / s, y: (py - (canvas.height - DESIGN_H * s) / 2) / s };
}

function canvasClick(e) {
  const { x, y } = toDesignCoords(e);
  const col = Math.floor((x - OX) / PLOT_W);
  const row = Math.floor((y - OY) / PLOT_H);
  if (col >= 0 && col < GRID_COLS && row >= 0 && row < GRID_ROWS) {
    const id = row * GRID_COLS + col;
    state.selectedPlot = id;
    state.panel = 'build';
    renderAll(state, handlers);
  }
}
canvas.addEventListener('click', canvasClick);
canvas.addEventListener('mousemove', (e) => {
  const { x, y } = toDesignCoords(e);
  const col = Math.floor((x - OX) / PLOT_W);
  const row = Math.floor((y - OY) / PLOT_H);
  hoverPlot = (col >= 0 && col < GRID_COLS && row >= 0 && row < GRID_ROWS) ? row * GRID_COLS + col : null;
});

window.addEventListener('keydown', (e) => {
  if (e.key === ' ') { e.preventDefault(); handlers.setSpeed(0); }
  else if (e.key === 'b' || e.key === 'B') handlers.setPanel('build');
  else if (e.key === 'f' || e.key === 'F') handlers.setPanel('finance');
  else if (e.key >= '1' && e.key <= '5') handlers.setPanel(['build', 'staff', 'finance', 'research', 'guests'][+e.key - 1]);
  else if (e.key === 'Enter' && !state.started) { state.started = true; renderAll(state, handlers); }
});

document.getElementById('start-btn').addEventListener('click', () => { state.started = true; renderAll(state, handlers); });
document.getElementById('demo-btn').addEventListener('click', () => {
  state.started = true;
  const demoState = freshState();
  state = demoState;
  import('./demo.js').then((m) => { m.richPark(state); renderAll(state, handlers); });
});

function frame(now) {
  const dt = Math.min(100, now - last);
  last = now;
  if (!state.paused && state.started && !state.gameOver) {
    state.tick++;
    updateGuests(state);
    runRides(state);
    updateCoins(state);
    if (isDemo) autopilotTick(state);
    dayAcc += dt * state.speed;
    if (dayAcc >= DAY_MS) { dayAcc = 0; advanceDay(state); }
  } else if (!state.started) {
    state.tick++;
  }
  drawPark(ctx, state, hoverPlot, canvas.width, canvas.height);
  // Cheap HUD refresh each frame is wasteful; refresh panels 4x/sec.
  if (state.tick % 15 === 0) renderAll(state, handlers);
  requestAnimationFrame(frame);
}

resize();
buildStaticPanels(state, handlers);
renderAll(state, handlers);
requestAnimationFrame(frame);
