// state.js — Wonder Park Tycoon: ride/staff/research definitions and the live park state.
// One job: hold every number the game balances on, and the save-shaped state object.

export const RIDE_DEFS = [
  { id: 'coaster',   name: 'Sky Serpent Coaster', cost: 12000, upkeep: 320, ticket: 14, capacity: 24, thrill: 9, unlockDay: 1,  color: '#e63946', shape: 'coaster', desc: 'Flagship thrill ride. Huge draw, huge upkeep.' },
  { id: 'ferris',    name: 'Starlight Ferris Wheel', cost: 8000, upkeep: 180, ticket: 8, capacity: 32, thrill: 4, unlockDay: 1, color: '#f4a261', shape: 'ferris', desc: 'Gentle icon of the skyline. Families love it.' },
  { id: 'haunted',   name: 'Whisper Manor', cost: 6500, upkeep: 150, ticket: 10, capacity: 16, thrill: 7, unlockDay: 3, color: '#6d28d9', shape: 'haunted', desc: 'Spooky walk-through. Big thrill, small footprint.' },
  { id: 'waterslide',name: 'Splash Canyon Slide', cost: 9500, upkeep: 260, ticket: 12, capacity: 20, thrill: 8, unlockDay: 5, color: '#219ebc', shape: 'slide', desc: 'Soaks everyone. Demand doubles on hot days.' },
  { id: 'bumper',    name: 'Bumper Blitz Cars', cost: 4500, upkeep: 120, ticket: 7, capacity: 18, thrill: 6, unlockDay: 2, color: '#ffb703', shape: 'bumper', desc: 'Cheap, cheerful chaos. Great first build.' },
  { id: 'carousel',  name: 'Golden Carousel', cost: 3800, upkeep: 90, ticket: 5, capacity: 28, thrill: 3, unlockDay: 1, color: '#fb8500', shape: 'carousel', desc: 'Classic family favourite. Steady earners.' },
  { id: 'food',      name: 'Snack Shack', cost: 2200, upkeep: 70, ticket: 6, capacity: 12, thrill: 1, unlockDay: 1, color: '#80b918', shape: 'food', desc: 'Sells snacks to hungry guests. No queue, pure profit.' },
  { id: 'giftshop',  name: 'Wonder Gift Shop', cost: 3000, upkeep: 80, ticket: 9, capacity: 10, thrill: 1, unlockDay: 4, color: '#e07a9a', shape: 'giftshop', desc: 'Souvenirs. Earns more when rides thrill guests.' },
];

export const STAFF_DEFS = [
  { id: 'operator', name: 'Ride Operator', wage: 90,  desc: 'Runs rides. Without one, a ride closes.', effect: 'Keeps 2 rides running' },
  { id: 'janitor',   name: 'Janitor',       wage: 60,  desc: 'Keeps paths clean. Dirty parks lose guests.', effect: '+Happiness, -litter' },
  { id: 'mascot',    name: 'Mascot',        wage: 110, desc: 'Waves at guests. Happiness magnet.', effect: '+8 happiness' },
  { id: 'mechanic',  name: 'Mechanic',      wage: 140, desc: 'Fixes breakdowns fast. Rides break less.', effect: '-50% breakdown time' },
];

export const RESEARCH_DEFS = [
  { id: 'fastpass',  name: 'FastPass Lanes',   cost: 4000, desc: 'Queues move 40% faster. Guests ride more per day.' },
  { id: 'marketing', name: 'Billboard Blitz',  cost: 3500, desc: '+25% guest arrivals every day.' },
  { id: 'safety',    name: 'Safety Overhaul',  cost: 5000, desc: '+20 safety rating. Breakdowns 30% rarer.' },
  { id: 'dynamic',   name: 'Dynamic Pricing',  cost: 3000, desc: 'Ticket prices auto-rise on sunny weekends.' },
];

export const WEATHERS = [
  { id: 'sunny',  label: 'Sunny',  icon: '☀', demand: 1.25, color: '#f9c74f' },
  { id: 'cloudy', label: 'Cloudy', icon: '☁', demand: 1.0,  color: '#adb5bd' },
  { id: 'rainy',  label: 'Rainy',  icon: '☂', demand: 0.7,  color: '#4cc9f0' },
  { id: 'storm',  label: 'Storm',  icon: '⚡', demand: 0.45, color: '#7b2cbf' },
];
export const SEASONS = [
  { id: 'spring', label: 'Spring', demand: 1.0 },
  { id: 'summer', label: 'Summer', demand: 1.35 },
  { id: 'autumn', label: 'Autumn', demand: 0.9 },
  { id: 'winter', label: 'Winter', demand: 0.65 },
];

export const GRID_COLS = 8;
export const GRID_ROWS = 4;
export const WIN_GUESTS = 10000;
export const LOSE_DEBT = -5000;

export function freshState() {
  return {
    money: 25000, day: 1, tick: 0, speed: 1, paused: false,
    guestsServed: 0, totalGuests: 0, happiness: 72, safety: 92, stars: 1,
    weatherIdx: 0, seasonIdx: 1, loan: 0, loanTaken: 0,
    plots: Array.from({ length: GRID_COLS * GRID_ROWS }, (_, i) => ({ id: i, ride: null })),
    staff: { operator: 2, janitor: 1, mascot: 0, mechanic: 1 },
    research: {}, // id -> true
    ridePrices: {}, // ride instance id -> ticket override
    ledger: [], // {day, label, amount}
    log: [],
    coins: [], guests: [],
    selectedPlot: null, selectedRide: null, panel: 'build',
    gameOver: null, // 'win' | 'bankrupt' | 'unsafe'
    started: false,
    stats: { dayIncome: 0, dayExpense: 0, dayVisitors: 0 },
  };
}

export function rideDef(id) { return RIDE_DEFS.find((r) => r.id === id); }
export function weatherOf(state) { return WEATHERS[state.weatherIdx % WEATHERS.length]; }
export function seasonOf(state) { return SEASONS[state.seasonIdx % SEASONS.length]; }

export function demandMultiplier(state) {
  const w = weatherOf(state).demand;
  const s = seasonOf(state).demand;
  const weekend = (state.day % 7 === 0 || state.day % 7 === 6) ? 1.2 : 1.0;
  const marketing = state.research.marketing ? 1.25 : 1.0;
  const happy = 0.7 + state.happiness / 200;
  return w * s * weekend * marketing * happy;
}

export function parkRating(state) {
  const built = state.plots.filter((p) => p.ride).length;
  const variety = new Set(state.plots.filter((p) => p.ride).map((p) => p.ride.defId)).size;
  const score = state.happiness * 0.5 + state.safety * 0.3 + variety * 4 + Math.min(built * 2, 16);
  return Math.max(1, Math.min(5, Math.round(score / 22)));
}

export function addLedger(state, label, amount) {
  state.ledger.unshift({ day: state.day, label, amount });
  if (state.ledger.length > 40) state.ledger.length = 40;
  if (amount >= 0) state.stats.dayIncome += amount; else state.stats.dayExpense += -amount;
}

export function addLog(state, text) {
  state.log.unshift(`Day ${state.day}: ${text}`);
  if (state.log.length > 12) state.log.length = 12;
}
