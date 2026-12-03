// economy.js — Wonder Park Tycoon: money, days, weather, breakdowns, loans, win/lose.
// One job: advance the simulation one tick and settle each day's books.

import { RIDE_DEFS, STAFF_DEFS, WEATHERS, SEASONS, RESEARCH_DEFS, demandMultiplier, parkRating, addLedger, addLog, rideDef, weatherOf, seasonOf } from './state.js';

export function dailyWages(state) {
  return STAFF_DEFS.reduce((s, d) => s + state.staff[d.id] * d.wage, 0);
}

export function dailyUpkeep(state) {
  return state.plots.reduce((s, p) => s + (p.ride ? rideDef(p.ride.defId).upkeep : 0), 0);
}

export function ticketPrice(state, ride) {
  if (state.ridePrices[ride.uid] != null) return state.ridePrices[ride.uid];
  let p = rideDef(ride.defId).ticket;
  if (state.research.dynamic && weatherOf(state).id === 'sunny') p += 2;
  return p;
}

export function advanceDay(state) {
  // Pay the day's bills first — a bad month you could have avoided.
  const wages = dailyWages(state);
  const upkeep = dailyUpkeep(state);
  state.money -= wages + upkeep;
  addLedger(state, `Staff wages (${Object.values(state.staff).reduce((a, b) => a + b, 0)} staff)`, -wages);
  addLedger(state, 'Ride upkeep & power', -upkeep);
  if (state.loan > 0) {
    const interest = Math.round(state.loan * 0.02);
    state.money -= interest;
    addLedger(state, 'Loan interest (2%)', -interest);
  }
  state.stats.dayIncome = 0;
  state.stats.dayExpense = 0;
  state.stats.dayVisitors = 0;
  state.day += 1;
  state.weatherIdx = (state.weatherIdx + Math.floor(Math.random() * 2)) % WEATHERS.length;
  if (state.day % 30 === 1) state.seasonIdx = (state.seasonIdx + 1) % SEASONS.length;
  // Happiness drifts toward what the park deserves.
  const built = state.plots.filter((p) => p.ride).length;
  const target = 55 + Math.min(built * 3, 24) + (state.staff.mascot * 4) + (state.staff.janitor * 3) - (state.plots.some((p) => p.ride && p.ride.broken) ? 12 : 0);
  state.happiness = Math.max(5, Math.min(99, Math.round(state.happiness * 0.7 + target * 0.3)));
  state.stars = parkRating(state);
  checkEndings(state);
  return { wages, upkeep };
}

export function checkEndings(state) {
  if (state.gameOver) return;
  if (state.guestsServed >= 10000 || state.stars >= 5) {
    state.gameOver = 'win';
    addLog(state, '★ 5-STAR PARK! You win — 10,000 guests served!');
  } else if (state.money < -5000) {
    state.gameOver = 'bankrupt';
    addLog(state, 'BANKRUPT! The bank repossessed Wonder Park.');
  } else if (state.safety <= 0) {
    state.gameOver = 'unsafe';
    addLog(state, 'SAFETY SHUTDOWN! Inspectors closed the park.');
  }
}

export function maybeBreakdown(state, plot) {
  const ride = plot.ride;
  if (!ride || ride.broken) return;
  let chance = 0.004;
  if (state.research.safety) chance *= 0.7;
  if (state.staff.mechanic > 0) chance *= 0.8;
  if (Math.random() < chance) {
    ride.broken = true;
    ride.repairTicks = state.staff.mechanic > 0 ? 120 : 300;
    state.safety = Math.max(0, state.safety - 8);
    addLog(state, `${rideDef(ride.defId).name} broke down! Safety -8.`);
    spawnCoins(state, plot, 0, true);
  }
}

export function repairTick(state, plot) {
  const ride = plot.ride;
  if (!ride || !ride.broken) return;
  ride.repairTicks -= state.staff.mechanic > 0 ? 2 : 1;
  if (ride.repairTicks <= 0) {
    ride.broken = false;
    state.safety = Math.min(100, state.safety + 5);
    addLog(state, `${rideDef(ride.defId).name} repaired and reopened.`);
  }
}

export function buildRide(state, plotId, defId) {
  const plot = state.plots[plotId];
  const def = rideDef(defId);
  if (!plot || plot.ride) return { ok: false, why: 'Plot occupied' };
  if (state.day < def.unlockDay) return { ok: false, why: `Unlocks Day ${def.unlockDay}` };
  if (state.money < def.cost) return { ok: false, why: 'Not enough money — take a loan?' };
  state.money -= def.cost;
  plot.ride = { uid: `r${Date.now()}${plotId}`, defId, broken: false, repairTicks: 0, queue: [], riders: 0, served: 0, earned: 0, rideTimer: 0 };
  addLedger(state, `Built ${def.name}`, -def.cost);
  addLog(state, `Built ${def.name} for $${def.cost.toLocaleString()}.`);
  return { ok: true };
}

export function demolishRide(state, plotId) {
  const plot = state.plots[plotId];
  if (!plot || !plot.ride) return false;
  const def = rideDef(plot.ride.defId);
  const refund = Math.round(def.cost * 0.4);
  state.money += refund;
  addLedger(state, `Demolished ${def.name} (40% refund)`, refund);
  plot.ride = null;
  state.selectedRide = null;
  return true;
}

export function hireStaff(state, id, delta) {
  const cur = state.staff[id];
  if (delta > 0) {
    state.staff[id] = cur + 1;
    addLog(state, `Hired a ${STAFF_DEFS.find((d) => d.id === id).name}.`);
  } else if (cur > 0) {
    state.staff[id] = cur - 1;
    addLog(state, `Let go a ${STAFF_DEFS.find((d) => d.id === id).name}.`);
  }
}

export function takeLoan(state, amount) {
  if (state.loan > 0) return { ok: false, why: 'Repay your current loan first' };
  state.loan = amount;
  state.loanTaken += amount;
  state.money += amount;
  addLedger(state, `Bank loan taken`, amount);
  addLog(state, `Borrowed $${amount.toLocaleString()} from the bank (2%/day).`);
  return { ok: true };
}

export function repayLoan(state) {
  if (state.loan <= 0) return { ok: false, why: 'No loan outstanding' };
  if (state.money < state.loan) return { ok: false, why: 'Not enough money to repay' };
  state.money -= state.loan;
  addLedger(state, 'Loan repaid in full', -state.loan);
  addLog(state, `Repaid the $${state.loan.toLocaleString()} loan. Debt-free!`);
  state.loan = 0;
  return { ok: true };
}

export function buyResearch(state, id) {
  const def = RESEARCH_DEFS.find((d) => d.id === id);
  if (!def) return { ok: false, why: 'Unknown research' };
  if (state.research[id]) return { ok: false, why: 'Already researched' };
  if (state.money < def.cost) return { ok: false, why: 'Not enough money' };
  state.money -= def.cost;
  state.research[id] = true;
  addLedger(state, `Research: ${def.name}`, -def.cost);
  addLog(state, `Researched ${def.name}.`);
  return { ok: true };
}

export function spawnCoins(state, plot, amount, smoke = false) {
  const x = 120 + (plot.id % 8) * 118 + 59;
  const y = 90 + Math.floor(plot.id / 8) * 128 + 50;
  for (let i = 0; i < (smoke ? 8 : 5); i++) {
    state.coins.push({ x: x + (Math.random() - 0.5) * 40, y: y + (Math.random() - 0.5) * 20, vy: -1.2 - Math.random(), life: 50, smoke, amount });
  }
  if (state.coins.length > 200) state.coins.splice(0, state.coins.length - 200);
}

