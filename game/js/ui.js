// ui.js — Wonder Park Tycoon: every DOM panel (HUD, build menu, staff, finance, research, guests).
// One job: turn state into readable panels and turn clicks into game actions.

import { RIDE_DEFS, STAFF_DEFS, RESEARCH_DEFS, rideDef, weatherOf, seasonOf, WIN_GUESTS, LOSE_DEBT } from './state.js';
import { dailyWages, dailyUpkeep, buildRide, demolishRide, hireStaff, takeLoan, repayLoan, buyResearch, ticketPrice } from './economy.js';

const $ = (id) => document.getElementById(id);
const money = (n) => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString();

export function buildStaticPanels(state, handlers) {
  // Left nav.
  const nav = $('nav');
  const pages = [['build', '🏗 Build'], ['staff', '👷 Staff'], ['finance', '💰 Finance'], ['research', '🔬 Research'], ['guests', '🎡 Guests']];
  nav.innerHTML = pages.map(([id, label]) =>
    `<button class="navbtn" data-page="${id}" id="nav-${id}">${label}</button>`).join('') +
    `<div class="navhint">Keys: 1–5 panels<br>Space pause<br>B build · F finance</div>`;
  nav.querySelectorAll('.navbtn').forEach((b) => b.addEventListener('click', () => handlers.setPanel(b.dataset.page)));
  // Speed controls.
  $('speed').innerHTML = ['⏸ Pause', '▶ 1×', '⏩ 3×'].map((l, i) =>
    `<button class="chip" data-speed="${i}">${l}</button>`).join('');
  $('speed').querySelectorAll('.chip').forEach((b) => b.addEventListener('click', () => handlers.setSpeed(+b.dataset.speed)));
}

export function renderAll(state, handlers) {
  renderHud(state);
  renderPanel(state, handlers);
  renderLedgerStrip(state);
  renderTitle(state, handlers);
  renderGameOver(state, handlers);
}

export function renderHud(state) {
  $('hud-money').textContent = money(state.money);
  $('hud-money').className = state.money < 0 ? 'neg' : 'pos';
  $('hud-day').textContent = `Day ${state.day}`;
  $('hud-season').textContent = `${seasonOf(state).label} · ${weatherOf(state).icon} ${weatherOf(state).label}`;
  $('hud-guests').textContent = `👥 ${state.guestsServed.toLocaleString()} / 10,000`;
  $('hud-happy').textContent = `😊 ${state.happiness}%`;
  $('hud-safety').textContent = `🛡 ${state.safety}%`;
  $('hud-stars').textContent = '★'.repeat(state.stars) + '☆'.repeat(5 - state.stars);
  $('hud-staff').textContent = `👷 ${Object.values(state.staff).reduce((a, b) => a + b, 0)} staff · $${dailyWages(state)}/d`;
  $('hud-loan').textContent = state.loan > 0 ? `🏦 Loan $${state.loan.toLocaleString()}` : '🏦 No loan';
  document.querySelectorAll('.navbtn').forEach((b) => b.classList.toggle('active', b.dataset.page === state.panel));
  document.querySelectorAll('#speed .chip').forEach((b, i) => b.classList.toggle('active', (state.paused ? 0 : state.speed) === (i === 0 ? 0 : i)));
}

function panelHead(title, sub) { return `<h2>${title}</h2><p class="sub">${sub}</p>`; }

export function renderPanel(state, handlers) {
  const el = $('panel');
  if (state.panel === 'build') {
    let html = panelHead('🏗 Build Rides', 'Click an empty plot on the park, then pick a ride. Costs, upkeep and ticket price all matter.');
    if (state.selectedPlot != null) {
      const plot = state.plots[state.selectedPlot];
      if (plot.ride) {
        const def = rideDef(plot.ride.defId);
        const price = ticketPrice(state, plot.ride);
        html += `<div class="card sel"><b>${def.name}</b> ${plot.ride.broken ? '<span class="badge bad">⚠ BROKEN</span>' : '<span class="badge ok">OPEN</span>'}
          <div class="row">Ticket $${price} · Thrill ${def.thrill}/10 · Served ${plot.ride.served} · Earned $${plot.ride.earned.toLocaleString()}</div>
          <div class="btnrow">
            <button class="btn" data-act="price-" data-uid="${plot.ride.uid}">− $1 ticket</button>
            <button class="btn" data-act="price+" data-uid="${plot.ride.uid}">+ $1 ticket</button>
            <button class="btn warn" data-act="repair" data-uid="${plot.ride.uid}">🔧 Repair now ($150)</button>
            <button class="btn danger" data-act="demolish">💥 Demolish (40% back)</button>
          </div></div>`;
      } else {
        html += `<div class="card sel"><b>Empty Plot #${state.selectedPlot + 1}</b> — pick a ride to build here.</div>`;
      }
    }
    html += RIDE_DEFS.map((d) => {
      const locked = state.day < d.unlockDay;
      const afford = state.money >= d.cost;
      return `<div class="card ride">
        <div class="ridecolor" style="background:${d.color}"></div>
        <div class="ridebody"><b>${d.name}</b> <span class="thrill">Thrill ${d.thrill}/10 · Cap ${d.capacity}</span>
        <div class="desc">${d.desc}</div>
        <div class="costs">💰 Build $${d.cost.toLocaleString()} · 🔧 $${d.upkeep}/day · Ticket $${d.ticket} ${locked ? `· 🔒 Unlocks Day ${d.unlockDay}` : ''}</div></div>
        <button class="btn build" data-act="build" data-def="${d.id}" ${locked || !afford ? 'disabled' : ''}>${locked ? `Day ${d.unlockDay}` : afford ? 'Build' : 'Too poor'}</button>
      </div>`;
    }).join('');
    el.innerHTML = html;
  } else if (state.panel === 'staff') {
    let html = panelHead('👷 Staff', `Wages $${dailyWages(state)}/day. Operators keep rides open (1 operator runs 2 rides). Mechanics fix breakdowns fast.`);
    html += STAFF_DEFS.map((d) => `<div class="card ride"><div class="ridebody"><b>${d.name}</b> — $${d.wage}/day each
      <div class="desc">${d.desc} · ${d.effect}</div></div>
      <div class="btnrow"><button class="btn" data-act="hire-" data-staff="${d.id}">− Fire</button>
      <span class="count">${state.staff[d.id]}</span>
      <button class="btn" data-act="hire+" data-staff="${d.id}">+ Hire</button></div></div>`).join('');
    const running = state.plots.filter((p) => p.ride && !p.ride.broken).length;
    html += `<div class="card"><b>Coverage:</b> ${state.staff.operator * 2} ride-slots for ${running} running rides. ${state.staff.operator * 2 < running ? '<span class="badge bad">RIDES CLOSED — hire operators!</span>' : '<span class="badge ok">All rides staffed</span>'}</div>`;
    html += `<div class="card"><b>On shift now:</b> ${state.guests.filter((g) => g.state !== 'leaving').length} guests in park · ${state.plots.filter((p) => p.ride && p.ride.broken).length} rides broken</div>`;
    el.innerHTML = html;
  } else if (state.panel === 'finance') {
    const net = state.stats.dayIncome - state.stats.dayExpense;
    let html = panelHead('💰 Finance & Daily Ledger', `Balance ${money(state.money)} · Upkeep $${dailyUpkeep(state)}/day · Wages $${dailyWages(state)}/day · Loan ${money(state.loan)}`);
    html += `<div class="card big"><div class="bigrow"><span>Today's income</span><b class="pos">+$${state.stats.dayIncome.toLocaleString()}</b></div>
      <div class="bigrow"><span>Today's costs</span><b class="neg">−$${state.stats.dayExpense.toLocaleString()}</b></div>
      <div class="bigrow"><span>Net today</span><b class="${net >= 0 ? 'pos' : 'neg'}">${money(net)}</b></div>
      <div class="bigrow"><span>Guests served (all time)</span><b>${state.guestsServed.toLocaleString()} / ${WIN_GUESTS.toLocaleString()}</b></div>
      <div class="bigrow"><span>Park rating</span><b>${'★'.repeat(state.stars)}${'☆'.repeat(5 - state.stars)}</b></div></div>`;
    html += `<div class="card"><b>🏦 Bank loan</b> — borrow $5,000 at 2%/day, repay anytime.
      <div class="btnrow"><button class="btn" data-act="loan" ${state.loan > 0 ? 'disabled' : ''}>Borrow $5,000</button>
      <button class="btn" data-act="repay" ${state.loan <= 0 ? 'disabled' : ''}>Repay $${state.loan.toLocaleString()}</button></div></div>`;
    html += `<h3>📒 Daily profit ledger</h3>` + (state.ledger.length ? state.ledger.slice(0, 14).map((e) =>
      `<div class="ledgerline"><span>Day ${e.day} — ${e.label}</span><b class="${e.amount >= 0 ? 'pos' : 'neg'}">${money(e.amount)}</b></div>`).join('') : '<p class="sub">No entries yet — open a ride!</p>');
    html += `<h3>📰 Park news</h3>` + (state.log.length ? state.log.map((l) => `<div class="ledgerline"><span>${l}</span></div>`).join('') : '<p class="sub">Quiet so far…</p>');
    el.innerHTML = html;
  } else if (state.panel === 'research') {
    let html = panelHead('🔬 Research', 'One-time upgrades that compound. Pick the bottleneck first: queues, crowds, safety or pricing.');
    html += RESEARCH_DEFS.map((d) => `<div class="card ride"><div class="ridebody"><b>${d.name}</b>
      <div class="desc">${d.desc}</div><div class="costs">💰 $${d.cost.toLocaleString()}</div></div>
      <button class="btn build" data-act="research" data-def="${d.id}" ${state.research[d.id] || state.money < d.cost ? 'disabled' : ''}>${state.research[d.id] ? '✓ Done' : 'Research'}</button></div>`).join('');
    html += `<div class="card"><b>Win goal:</b> reach ★★★★★ or serve ${WIN_GUESTS.toLocaleString()} guests. <b>Lose:</b> balance below ${money(LOSE_DEBT)} or safety hits 0%.</div>`;
    el.innerHTML = html;
  } else { // guests
    const inPark = state.guests.filter((g) => g.state !== 'leaving');
    const queued = state.guests.filter((g) => g.state === 'queue').length;
    const riding = state.guests.filter((g) => g.state === 'riding').length;
    let html = panelHead('🎡 Guests', `${inPark.length} guests in the park · ${queued} queueing · ${riding} riding · Happiness ${state.happiness}%`);
    html += `<div class="card big"><div class="bigrow"><span>Demand now</span><b>×${(weatherOf(state).demand * seasonOf(state).demand).toFixed(2)} (${weatherOf(state).label}, ${seasonOf(state).label})</b></div>
      <div class="bigrow"><span>Guests served today</span><b>${state.stats.dayVisitors}</b></div>
      <div class="bigrow"><span>Guests served total</span><b>${state.guestsServed.toLocaleString()}</b></div>
      <div class="bigrow"><span>Average wallet</span><b>$${inPark.length ? Math.round(inPark.reduce((s, g) => s + g.wallet, 0) / inPark.length) : 0}</b></div></div>`;
    html += `<h3>🧍 In the park now</h3>` + inPark.slice(0, 10).map((g) =>
      `<div class="ledgerline"><span><i class="dot" style="background:${g.color}"></i>${g.name} — ${g.state}${g.state === 'queue' ? ` (#${g.queuePos + 1} in line)` : ''} · mood ${Math.round(g.mood)}% · wallet $${Math.round(g.wallet)}</span></div>`).join('');
    html += `<p class="sub">Tip: long queues make guests leave angry. Research FastPass Lanes or raise capacity with more rides.</p>`;
    el.innerHTML = html;
  }
  // Wire buttons.
  el.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => handlers.act(b.dataset.act, b.dataset)));
}

export function renderLedgerStrip(state) {
  const el = $('ledger-strip');
  const items = state.ledger.slice(0, 6).map((e) => `<span class="stripitem">Day ${e.day} · ${e.label} <b class="${e.amount >= 0 ? 'pos' : 'neg'}">${money(e.amount)}</b></span>`).join('');
  el.innerHTML = `<b>📒 LIVE LEDGER</b> ${items || '<span class="sub">Open the park to start earning…</span>'}`;
}

export function renderTitle(state, handlers) {
  const t = $('title-screen');
  if (state.started) { t.classList.add('hidden'); } else { t.classList.remove('hidden'); }
  const banner = $('cover-banner');
  if (banner) banner.classList.toggle('hidden', !state.showTitleBanner);
}

export function renderGameOver(state, handlers) {
  const el = $('gameover');
  if (!state.gameOver) { el.classList.add('hidden'); return; }
  const win = state.gameOver === 'win';
  el.innerHTML = `<div class="go-card"><h1>${win ? '🏆 5-STAR PARK!' : state.gameOver === 'bankrupt' ? '💸 BANKRUPT' : '🚨 SAFETY SHUTDOWN'}</h1>
    <p>${win ? `Wonder Park served ${state.guestsServed.toLocaleString()} guests and earned its fifth star. You win!` : state.gameOver === 'bankrupt' ? `The park ended Day ${state.day} at ${money(state.money)}. The bank took the keys.` : `Safety hit 0% on Day ${state.day}. The inspectors closed the gates.`}</p>
    <p>Final: ${money(state.money)} · Day ${state.day} · ${state.guestsServed.toLocaleString()} guests · ${'★'.repeat(state.stars)}</p>
    <button class="btn big" id="again">↻ Play again</button></div>`;
  el.classList.remove('hidden');
  $('again').addEventListener('click', () => handlers.restart());
}

export function toast(msg) {
  const t = $('toast');
  t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.add('hidden'), 2600);
}
