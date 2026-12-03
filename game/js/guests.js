// guests.js — Wonder Park Tycoon: guest spawning, walking, queueing, riding, leaving.
// One job: make the park feel alive — little people who arrive, queue, ride, pay and judge you.

import { demandMultiplier, addLedger, addLog, rideDef, weatherOf } from './state.js';
import { ticketPrice, spawnCoins, maybeBreakdown, repairTick } from './economy.js';

const NAMES = ['Ava', 'Liam', 'Mia', 'Noah', 'Zoe', 'Eli', 'Ruby', 'Max', 'Ivy', 'Leo', 'Nina', 'Omar', 'Pip', 'Sana', 'Theo', 'Uma'];
const COLORS = ['#ef476f', '#118ab2', '#06d6a0', '#f78c6b', '#9b5de5', '#f15bb5', '#00bbf9', '#ffbe0b'];

let guestSeq = 0;

export function spawnGuest(state) {
  const built = state.plots.filter((p) => p.ride && !p.ride.broken);
  const g = {
    id: ++guestSeq,
    name: NAMES[Math.floor(Math.random() * NAMES.length)],
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
    x: 20 + Math.random() * 40, y: 600 + Math.random() * 20,
    tx: 60, ty: 600, speed: 0.6 + Math.random() * 0.7,
    mood: 60 + Math.random() * 30, wallet: 30 + Math.random() * 90,
    state: 'walking', // walking | queue | riding | leaving | eating
    targetPlot: null, queuePos: 0, rideTimer: 0, waitTicks: 0, ridesDone: 0,
  };
  // Pick a ride to head for, weighted by thrill.
  if (built.length > 0) {
    const weighted = [];
    built.forEach((p) => { const t = rideDef(p.ride.defId).thrill; for (let i = 0; i < t; i++) weighted.push(p); });
    const pick = weighted[Math.floor(Math.random() * weighted.length)];
    g.targetPlot = pick.id;
    const px = 120 + (pick.id % 8) * 118 + 59;
    const py = 90 + Math.floor(pick.id / 8) * 128 + 105;
    g.tx = px + (Math.random() - 0.5) * 60; g.ty = py;
  } else {
    g.tx = 480 + (Math.random() - 0.5) * 300; g.ty = 500 + Math.random() * 80;
  }
  state.guests.push(g);
  return g;
}

export function arrivalsThisTick(state) {
  // ~1 arrival per 6 ticks at demand 1.0, scaled by demand.
  const rate = demandMultiplier(state) * 0.16;
  return Math.random() < rate ? 1 : 0;
}

export function updateGuests(state) {
  const plots = state.plots;
  // Arrivals.
  if (!state.gameOver && state.guests.length < 90) {
    for (let i = 0; i < arrivalsThisTick(state); i++) spawnGuest(state);
  }
  for (const g of state.guests) {
    if (g.state === 'walking') {
      moveToward(g);
      if (reached(g)) {
        if (g.targetPlot != null) {
          const plot = plots[g.targetPlot];
          const ride = plot && plot.ride;
          if (ride && !ride.broken && ride.queue.length < 8) {
            ride.queue.push(g.id);
            g.state = 'queue'; g.queuePos = ride.queue.length;
          } else if (ride && ride.broken) {
            g.mood -= 10; g.state = 'leaving'; g.tx = 30; g.ty = 620;
          } else {
            pickNewTarget(state, g);
          }
        } else pickNewTarget(state, g);
      }
    } else if (g.state === 'queue') {
      g.waitTicks++;
      const plot = plots[g.targetPlot];
      const ride = plot && plot.ride;
      if (!ride || ride.broken) { g.state = 'leaving'; g.tx = 30; g.ty = 620; continue; }
      const pos = ride.queue.indexOf(g.id);
      g.queuePos = pos;
      if (g.waitTicks > 900) { // gave up waiting
        ride.queue.splice(pos, 1);
        g.mood -= 15; state.happiness = Math.max(5, state.happiness - 0.2);
        g.state = 'leaving'; g.tx = 30; g.ty = 620;
        addLog(state, `${g.name} left angry after a long queue.`);
      }
      // Shuffle forward in the queue line.
      const px = 120 + (g.targetPlot % 8) * 118 + 59;
      const py = 90 + Math.floor(g.targetPlot / 8) * 128 + 105;
      g.tx = px - 30 + pos * 9; g.ty = py + 12;
      moveToward(g, 0.4);
    } else if (g.state === 'riding') {
      g.rideTimer--;
      if (g.rideTimer <= 0) {
        g.state = 'walking'; g.ridesDone++;
        g.mood = Math.min(100, g.mood + 12);
        pickNewTarget(state, g);
      }
    } else if (g.state === 'leaving') {
      moveToward(g);
      if (reached(g)) g.gone = true;
    }
  }
  state.guests = state.guests.filter((g) => !g.gone);
}

function moveToward(g, mult = 1) {
  const dx = g.tx - g.x, dy = g.ty - g.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) return;
  g.x += (dx / d) * g.speed * mult;
  g.y += (dy / d) * g.speed * mult;
}

function reached(g) { return Math.hypot(g.tx - g.x, g.ty - g.y) < 6; }

function pickNewTarget(state, g) {
  const built = state.plots.filter((p) => p.ride && !p.ride.broken);
  if (g.ridesDone >= 3 || g.wallet < 8 || built.length === 0 || Math.random() < 0.25) {
    g.state = 'leaving'; g.tx = 30; g.ty = 620; g.targetPlot = null;
    return;
  }
  const pick = built[Math.floor(Math.random() * built.length)];
  g.targetPlot = pick.id;
  g.tx = 120 + (pick.id % 8) * 118 + 59 + (Math.random() - 0.5) * 60;
  g.ty = 90 + Math.floor(pick.id / 8) * 128 + 105;
  g.state = 'walking';
}

// Board queued guests onto rides, collect ticket money, fly coins.
export function runRides(state) {
  for (const plot of state.plots) {
    const ride = plot.ride;
    if (!ride) continue;
    maybeBreakdown(state, plot);
    if (ride.broken) { repairTick(state, plot); continue; }
    const def = rideDef(ride.defId);
    const operators = state.staff.operator;
    const runningRides = state.plots.filter((p) => p.ride && !p.ride.broken).length;
    if (operators * 2 < runningRides) continue; // not enough operators: ride stays closed
    ride.rideTimer--;
    if (ride.rideTimer <= 0 && ride.queue.length > 0) {
      const board = Math.min(def.capacity, ride.queue.length);
      let earned = 0;
      for (let i = 0; i < board; i++) {
        const gid = ride.queue.shift();
        const g = state.guests.find((x) => x.id === gid);
        if (!g) continue;
        const price = ticketPrice(state, ride);
        if (g.wallet >= price) {
          g.wallet -= price;
          earned += price;
          ride.served++; state.guestsServed++; state.stats.dayVisitors++;
          g.state = 'riding'; g.rideTimer = 120 + Math.floor(Math.random() * 60);
          // Rider circles the ride while riding.
          g.tx = g.x; g.ty = g.y;
        } else {
          g.state = 'leaving'; g.tx = 30; g.ty = 620;
        }
      }
      if (earned > 0) {
        state.money += earned;
        ride.earned += earned;
        addLedger(state, `Tickets — ${def.name} (${board} riders)`, earned);
        spawnCoins(state, plot, earned);
        state.happiness = Math.min(99, state.happiness + 0.3);
      }
      ride.rideTimer = def.id === 'food' || def.id === 'giftshop' ? 40 : 150;
    }
    // Food stalls and gift shops sell without a ride cycle.
    if ((def.id === 'food' || def.id === 'giftshop') && Math.random() < 0.05) {
      const sale = def.ticket;
      state.money += sale; ride.earned += sale; ride.served++;
      state.guestsServed++;
      addLedger(state, `Sales — ${def.name}`, sale);
      spawnCoins(state, plot, sale);
    }
  }
}

export function updateCoins(state) {
  for (const c of state.coins) { c.y += c.vy; c.vy += 0.05; c.life--; }
  state.coins = state.coins.filter((c) => c.life > 0);
}
