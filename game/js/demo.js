// demo.js — Wonder Park Tycoon: autopilot and screenshot presets.
// One job: drive the park to a rich, reproducible state for ?demo=1 and ?shot=… so
// screenshots are real renders of the game, not staged pictures.

import { RIDE_DEFS, addLedger, addLog } from './state.js';
import { buildRide, hireStaff, buyResearch, takeLoan } from './economy.js';
import { spawnGuest } from './guests.js';

// A busy, successful mid-game park: 9 rides, full staff, research done, happy crowds.
export function richPark(state) {
  state.started = true;
  state.money = 48250;
  state.day = 12;
  state.guestsServed = 3241;
  state.happiness = 86;
  state.safety = 91;
  state.weatherIdx = 0; // sunny
  state.seasonIdx = 1; // summer
  state.staff = { operator: 5, janitor: 3, mascot: 2, mechanic: 2 };
  state.research = { fastpass: true, marketing: true, safety: true };
  const layout = [
    [0, 'coaster'], [1, 'ferris'], [2, 'haunted'], [3, 'waterslide'],
    [8, 'bumper'], [9, 'carousel'], [10, 'food'], [11, 'giftshop'],
    [16, 'coaster'], [17, 'food'], [18, 'ferris'], [24, 'bumper'],
  ];
  for (const [plotId, defId] of layout) {
    const plot = state.plots[plotId];
    const def = RIDE_DEFS.find((d) => d.id === defId);
    plot.ride = { uid: `demo-${plotId}`, defId, broken: false, repairTicks: 0, queue: [], riders: 0, served: 180 + plotId * 37, earned: 2400 + plotId * 211, rideTimer: 60 };
  }
  // One ride mid-breakdown for drama on the cover.
  state.plots[2].ride.broken = true;
  state.plots[2].ride.repairTicks = 80;
  state.stats.dayIncome = 3840;
  state.stats.dayExpense = 1210;
  state.stats.dayVisitors = 412;
  const entries = [
    ['Tickets — Sky Serpent Coaster (24 riders)', 336],
    ['Tickets — Starlight Ferris Wheel (32 riders)', 256],
    ['Sales — Snack Shack', 84],
    ['Tickets — Splash Canyon Slide (20 riders)', 240],
    ['Staff wages (12 staff)', -1120],
    ['Ride upkeep & power', -1710],
    ['Tickets — Whisper Manor (16 riders)', 160],
    ['Research: FastPass Lanes', -4000],
    ['Tickets — Golden Carousel (28 riders)', 140],
    ['Sales — Wonder Gift Shop', 126],
    ['Tickets — Bumper Blitz Cars (18 riders)', 126],
    ['Loan interest (2%)', -100],
  ];
  state.ledger = entries.map(([label, amount], i) => ({ day: 12 - Math.floor(i / 4), label, amount }));
  state.log = [
    'Day 12: Whisper Manor broke down! Safety -8.',
    'Day 12: Billboard Blitz is pulling crowds.',
    'Day 11: Golden Carousel earned $1,240 today.',
    'Day 11: Sunny weekend — demand up 25%.',
    'Day 10: Hired a second Mechanic.',
  ];
  // Fill the park with guests: walking, queueing, riding.
  for (let i = 0; i < 46; i++) {
    const g = spawnGuest(state);
    g.x = 120 + Math.random() * 900; g.y = 90 + Math.random() * 500;
    if (i % 3 === 0) { // queue some guests at rides
      const built = state.plots.filter((p) => p.ride && !p.ride.broken);
      const pick = built[i % built.length];
      g.targetPlot = pick.id; g.state = 'queue';
      pick.ride.queue.push(g.id); g.queuePos = pick.ride.queue.length - 1;
      g.x = 120 + (pick.id % 8) * 118 + 40; g.y = 90 + Math.floor(pick.id / 8) * 128 + 110;
    } else if (i % 5 === 0) { g.state = 'riding'; g.rideTimer = 80; }
  }
  for (let i = 0; i < 12; i++) {
    state.coins.push({ x: 200 + Math.random() * 800, y: 150 + Math.random() * 350, vy: -1, life: 40, smoke: false, amount: 10 });
  }
}

// Apply ?shot=cover|build|finance|mobile|title or ?demo=1 before the first frame.
export function applyShotPreset(state, params) {
  const shot = params.get('shot');
  const demo = params.get('demo') === '1' || shot;
  if (!demo && !shot) return null;
  richPark(state);
  if (shot === 'cover') { state.panel = 'build'; state.showTitleBanner = true; }
  else if (shot === 'build') { state.panel = 'build'; state.selectedPlot = 19; }
  else if (shot === 'finance') { state.panel = 'finance'; }
  else if (shot === 'mobile') { state.panel = 'research'; }
  else if (shot === 'title') { state.started = false; }
  else if (shot === 'guests') { state.panel = 'guests'; }
  state.speed = 1; state.paused = false;
  return shot;
}

// Autopilot: while ?demo=1 runs, keep the park topped up and nudge the economy.
export function autopilotTick(state) {
  if (state.guests.length < 30 && !state.gameOver) spawnGuest(state);
  if (Math.random() < 0.02) {
    const empty = state.plots.filter((p) => !p.ride);
    if (empty.length && state.money > 15000) {
      const def = RIDE_DEFS[Math.floor(Math.random() * RIDE_DEFS.length)];
      if (state.day >= def.unlockDay) buildRide(state, empty[0].id, def.id);
    }
  }
}
