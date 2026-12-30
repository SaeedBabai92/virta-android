'use strict';

const $ = s => document.querySelector(s),
  root = $('#root'),
  dlg = $('#panel'),
  notify = $('#toast');
const icon = (name, size = 21, extra = '') => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" class="i ${extra}" aria-hidden="true"><use href="#i${name}"/></svg>`;
const esc = s => String(s ?? '').replace(/[<>"'&]/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[c]);
const fi = (n, d = 0) => Number(n).toLocaleString('fi-FI', {
    minimumFractionDigits: d,
    maximumFractionDigits: d
  }),
  euro = (x, full = false) => fi(x / 100, full || x % 100 ? 2 : 0) + '\u00a0€',
  dong = x => fi(x) + '\u00a0₫',
  pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const cats = [['Ruoka', 'Utensils', '#ff8952'], ['Liikkuminen', 'Bike', '#0daf9c'], ['Vapaa-aika', 'Ticket', '#d968a5'], ['Ostokset', 'ShoppingBag', '#4598eb'], ['Majoitus', 'BedDouble', '#3685bb'], ['Muut', 'Shapes', '#8491a8']].map(([name, ic, color], i) => ({
  name,
  ic,
  color,
  i
}));
const types = {
  cost: 'Meno',
  income: 'Tulo',
  saving: 'Säästö',
  invest: 'Sijoitus',
  transfer: 'Siirto'
};
let fxRates = {},
  fxForeign = {};
let todayDay = 25,
  simulated = false,
  dark = false,
  localMoney = false,
  goalPanel = 'week',
  viewHistory = 'all',
  snap = null;
const pageNames = {
  home: 'Koti',
  analysis: 'Analyysi',
  budgets: 'Budjetti',
  goals: 'Tavoitteet',
  history: 'Tapahtumat',
  forecast: 'Ennuste'
};
const navIcons = {
  home: 'House',
  analysis: 'ChartPie',
  budgets: 'Wallet',
  goals: 'Target',
  history: 'ReceiptText',
  forecast: 'ChartSpline'
};
const screens = ['home', 'analysis', 'history', 'budgets', 'goals'];
const tpl = {
  trip: {
    label: 'Vietnam',
    start: 15,
    duration: 30,
    period: '15.1.–13.2.2027',
    budget: 80000,
    reserved: 10000,
    limits: [18000, 9000, 12000, 8000, 18000, 5000]
  },
  month: {
    label: 'Tammikuu',
    start: 1,
    duration: 31,
    period: '1.–31.1.2027',
    budget: 155000,
    reserved: 6000,
    limits: [33000, 15000, 17000, 13000, 78000, 8000]
  }
};
let page = 'home',
  context = 'month',
  plans,
  rows,
  nextId = 0,
  filters,
  mode = 'all',
  draft,
  goal,
  scenario,
  challenge,
  expanded = false,
  lastCurrency = {},
  lastPay = {},
  latestUndo = null,
  activeModal = '',
  toastTimer;
const clone = x => JSON.parse(JSON.stringify(x));

function seed() {
  resetCategories(['Kahvila']);
  if (typeof resetFavorites === 'function') resetFavorites();
  bills = [];
  fxRates = {};
  fxForeign = {
    trip: "VND",
    month: "EUR"
  };
  todayDay = 25;
  simulated = false;
  snap = null;
  nextId = 0;
  plans = clone(tpl);
  for (const plan of Object.values(plans)) extendLimits(plan);
  rows = [];
  filters = {
    q: '',
    cat: 'any',
    kind: 'any'
  };
  challenge = {};
  scenario = -2;
  goal = {
    saving: 30000,
    invest: 20000
  };
  lastCurrency = {
    trip: 'VND',
    month: 'EUR'
  };
  lastPay = {
    trip: 'Käteinen',
    month: 'Kortti'
  };
  function add(day, name, amt, cat = 0, pay = 'Kortti', kind = 'cost', fixed = false, vnd = day >= 15 && kind === 'cost' && !fixed) {
    const cur = vnd ? 'VND' : 'EUR';
    rows.push({
      id: ++nextId,
      day,
      name,
      cat,
      pay,
      kind,
      fixed,
      trip: day >= 15 && kind === 'cost',
      amount: vnd ? Math.round(amt * 30000) : amt,
      cur,
      eur: Math.round(amt * 100),
      confirmed: !vnd,
      rate: vnd ? 30000 : 1,
      demo: vnd
    });
  }
  // Match the first 25 days of the demo month with last month's expenses.
  add(-29, 'Vuokra', 600, 6, 'Tili', 'cost', true);
  add(-26, 'Bussikortti', 42, 1);
  add(-22, 'Kuntosali', 30, 11);
  add(-20, 'Ravintola', 68, 9);
  add(-11, 'Ruokaostokset', 135, 8);
  add(-7, 'Talvitakki', 109, 10);
  add(1, 'Palkka', 2200, 0, 'Tili', 'income');
  add(2, 'Vuokra', 600, 6, 'Tili', 'cost', true);
  add(3, 'Säästötilille', 180, 0, 'Tili', 'saving');
  add(4, 'Sijoitustilille', 120, 0, 'Tili', 'invest');
  const domestic = [16, 12, 23, 11, 8, 7, 9, 15, 12, 10, 6, 9, 21, 5];
  domestic.forEach((v, i) => add(i + 1, i % 3 === 0 ? 'Ruokakauppa' : 'Lounas', v, i % 3 === 0 ? 8 : 9));
  add(5, 'Bussikortti', 42, 1);
  add(9, 'Kuntosali', 30, 11);
  add(13, 'Matkatarvikkeet', 36, 3);
  add(15, 'Asunto · Đà Nẵng', 180, 4, 'Kortti', 'cost', true);
  [7, 10, 6, 9, 12, 8, 6, 9, 10, 7].forEach((v, i) => {
    const day = 15 + i;
    add(day, ['Bánh mì ja mehu', 'Lounas torilla', 'Phở-keitto', 'Illallinen', 'Ravintola', 'Aamiainen', 'Lounas', 'Mì Quảng', 'Katuruoka', 'Bún chả'][i], v - (i % 2 === 1 ? 2 : 0), 0, i % 3 === 0 ? 'Kortti' : 'Käteinen');
    if (i % 2 === 1) add(day, 'Jääkahvi', 2, 0, 'Käteinen');
    if ([0, 2, 4, 6, 7, 9].includes(i)) add(day, 'Grab-kyyti', 4, 1, 'Kortti');
    if ([3, 8].includes(i)) add(day, i === 3 ? 'Museolippu' : 'Elokuvalippu', 6, 2, 'Käteinen');
  });
  add(25, 'Lounas · Phở', 2, 0, 'Käteinen');
}
function extendLimits(plan) {
  while (plan.limits.length < cats.length) plan.limits.push(0);
}

const sum = (list, f = r => r.eur) => list.reduce((a, r) => a + f(r), 0);
const here = r => inPeriod(r.day, plans.month);
const currentRows = () => rows.filter(here).sort((a, b) => b.day - a.day || b.id - a.id);

function cashFlow(entries) {
  const values = {income: 0, cost: 0, saving: 0, invest: 0, transfer: 0};
  for (const r of entries) values[r.kind] += r.eur;
  const {income, cost, saving, invest} = values;
  return {...values, remaining: income - cost - saving - invest};
}

// Round cumulative shares so the category breakdown adds up to the exact estimate in cents.
function allocateForecast(categories, estimate, past) {
  let weight = 0, allocated = 0;
  for (const c of categories) {
    weight += sum(c.past);
    const through = past ? Math.round(estimate * weight / past) : 0;
    c.planned = c.amount + (through - allocated);
    allocated = through;
  }
}

// Use completed days to estimate spending. Fixed costs are counted once.
function stats() {
  return monthStats(plans.month);
}

function monthStats(p) {
  const entries = rows.filter(r => inPeriod(r.day, p)),
    cost = entries.filter(r => r.kind === 'cost'),
    variable = cost.filter(x => !x.fixed),
    spent = sum(cost),
    fixed = spent - sum(variable),
    today = sum(variable.filter(x => x.day === todayDay)),
    past = spent - fixed - today,
    done = Math.max(0, Math.min(p.duration, todayDay - p.start)),
    left = p.duration - done,
    ended = left === 0,
    upcoming = todayDay < p.start,
    through = p.start + done,
    pending = ended ? 0 : pendingBills(),
    reserved = ended ? 0 : currentReserved(pending),
    avg = past / Math.max(1, done),
    free = p.budget - spent - reserved,
    dayBase = left ? Math.max(0, Math.floor((free + today) / left)) : 0,
    todayLeft = dayBase - today,
    remainingToday = ended ? 0 : Math.max(0, avg - today),
    pendingToday = Math.round(remainingToday),
    estimate = Math.round(remainingToday + avg * Math.max(0, left - 1));
  const byCat = cats.map(c => {
    const ar = cost.filter(r => r.cat === c.i),
      past = ar.filter(r => r.day < todayDay && !r.fixed),
      amount = sum(ar),
      limit = p.limits[c.i],
      avg = sum(past) / Math.max(1, done),
      paid = sum(ar.filter(r => r.fixed)),
      now = sum(ar.filter(r => r.day === todayDay && !r.fixed));
    return {
      ...c,
      amount,
      limit,
      avg,
      ar,
      past,
      usage: pct(amount, limit),
      count: ar.length,
      paid,
      now
    };
  });
  allocateForecast(byCat, estimate, past);
  const forecast = spent + reserved + estimate;
  return {
    ...p,
    cash: cashFlow(entries),
    pending,
    reserved,
    ended,
    upcoming,
    through,
    cost,
    variable,
    spent,
    fixed,
    today,
    past,
    done,
    left,
    avg,
    free,
    dayBase,
    todayLeft,
    forecast,
    diff: p.budget - forecast,
    byCat,
    pendingToday,
    future: estimate - pendingToday
  };
}
const catData = s => s.byCat;

function displayDate(d) {
  return daystr(d);
}

function setTheme(next) {
  dark = next;
  document.documentElement.dataset.theme = dark ? 'night' : 'day';
}

function updateDay() {
  if (!isDemo || simulated) return;
  latestUndo = null;
  notify.hidden = true;
  snap = clone({
    customNames,
    favoriteCats,
    bills,
    rows,
    challenge,
    nextId,
    lastPay,
    lastCurrency,
    plans: ledgerPlans(),
    goal,
    fxRates,
    fxForeign
  });
  const demoAdds = [[25, 'Illallinen', 4, 0], [26, 'Aamiainen', 3, 0], [26, 'Lounas', 4, 0], [26, 'Grab-kyyti', 2, 1], [27, 'Ruokatori', 6, 0], [27, 'Museo', 4, 2], [28, 'Lounas', 5, 0], [28, 'Jääkahvi', 2, 0], [28, 'Grab-kyyti', 3, 1], [29, 'Ruokaostokset', 8, 0], [29, 'Bussi', 1, 1], [30, 'Bánh mì', 3, 0], [30, 'Illallinen', 3, 0], [30, 'Juna', 4, 1], [31, 'Ruokaostokset', 5, 0], [31, 'Elokuva', 6, 2]];
  for (const [d, name, n, c] of demoAdds) rows.push({
    id: ++nextId,
    day: d,
    name,
    kind: 'cost',
    pay: 'Käteinen',
    cat: c,
    eur: n * 100,
    amount: n * 30000,
    confirmed: false,
    fixed: false,
    trip: true,
    cur: 'VND',
    rate: 30000,
    demo: true
  });
  useCalendar(31);
  simulated = true;
}

function undoWeek() {
  if (!snap) return;
  resetCategories(snap.customNames);
  resetFavorites(snap.favoriteCats);
  filters = {q: '', cat: 'any', kind: 'any'};
  latestUndo = null;
  notify.hidden = true;
  ({
    bills,
    rows,
    challenge,
    nextId,
    lastPay,
    lastCurrency,
    plans,
    goal,
    fxRates,
    fxForeign
  } = snap);
  snap = null;
  simulated = false;
  todayDay = 25;
}

// Each purchase keeps the rate that was used when it was saved.
function saveMotion(r) {
  const before = rows.slice(),
    previousMonth = plans.month.start,
    curBefore = {
      ...lastCurrency
    },
    foreignBefore = {
      ...fxForeign
    },
    payBefore = {
      ...lastPay
    },
    wasEdit = rows.some(x => x.id === r.id);
  rows = rows.filter(x => x.id !== r.id);
  rows.push(r);
  if (!archive && !here(r)) useCalendar(todayDay, r.day);
  if (!wasEdit) {
    lastCurrency.month = 'EUR';
    if (r.kind === 'cost') lastPay.month = r.pay;
    if (r.cur !== 'EUR') {
      fxForeign.month = r.cur;
    }
  }
  close();
  render();
  const remain = stats().todayLeft;
  const msg = (wasEdit ? 'Korjattu' : r.kind === 'cost' ? cats[r.cat].name : types[r.kind]) + ' ' + euro(r.eur, true) + (stats().budget && r.kind === 'cost' && !r.fixed && r.day === todayDay ? (remain < 0 ? ' · Päiväraja ylittyi ' : ' · Tänään jäljellä ') + euro(Math.abs(remain), true) : '');
  showToast(storeProblem || msg, () => {
    rows = before;
    if (!archive && here(r)) useCalendar(todayDay, previousMonth);
    lastCurrency = curBefore;
    fxForeign = foreignBefore;
    lastPay = payBefore;
    render();
  });
}

function commitQuick({
  name = '',
  raw,
  cur,
  pay,
  cat,
  fixed = false
}) {
  if (activeModal !== 'quick') return;
  const amount = Number(String(raw).replace(',', '.')),
    q = quoteFor(cur, pay),
    eur = fxCents(amount, q.rate);
  if (!Number.isFinite(eur) || eur < 1 || !cats[cat]) return;
  saveMotion({
    id: ++nextId,
    kind: 'cost',
    day: defaultEntryDay(),
    cat,
    pay,
    amount,
    eur,
    name: name.trim() || cats[cat].name,
    trip: false,
    cur,
    fixed,
    ...q,
    demo: false,
    confirmed: cur === 'EUR'
  });
}

function quickExpand({
  name = '',
  kind = 'cost',
  raw,
  cur,
  pay,
  cat = null,
  fixed = false
}) {
  draft = {
    id: null,
    kind,
    raw,
    cur,
    pay,
    cat,
    ...quoteFor(cur, pay),
    demo: false,
    actual: '',
    name,
    day: defaultEntryDay(),
    fixed: kind === 'cost' && fixed,
    trip: false
  };
  expanded = true;
  entry();
}
const logo = () => `<div class="brand"><svg viewBox="0 0 40 40" width="38" height="38" aria-hidden="true"><rect width="40" height="40" rx="13" fill="#6246e5"/><path d="M7 16Q12 11 18 16T32 15M7 23Q12 18 18 23T32 22" fill="none" stroke="white" stroke-width="3.3" stroke-linecap="round"/></svg>Virta</div>`;
const chip = (i, size = 40) => `<span class="chip" style="--chip:${cats[i].color};--size:${size}px">${icon(cats[i].ic, size > 32 ? 20 : 16)}</span>`;
const button = (act, content, cls = '', attrs = '') => `<button type="button" class="${cls}" data-do="${act}" ${attrs}>${content}</button>`;
const ib = (act, ic, label, cls = 'iconBtn', sz = 21) => button(act, icon(ic, sz), cls, `aria-label="${esc(label)}" title="${esc(label)}"`);
const more = (act, label = 'Näytä kaikki') => button(act, label, 'link');
const seg = (a, b, k) => `<div class="seg">${a.map(([v, label]) => button(k + ':' + v, label, b === v ? 'on' : '', `aria-pressed="${v === b}"`)).join('')}</div>`;
const badge = (txt, cls = '') => `<span class="badge ${cls}">${txt}</span>`;

function showToast(str, undo = null) {
  clearTimeout(toastTimer);
  latestUndo = undo;
  notify.innerHTML = `${icon('CircleCheck', 20)}<span>${esc(str)}</span>${undo ? button('undo', 'Kumoa') : ''}${ib('dismiss', 'X', 'Sulje ilmoitus', 'mini', 17)}`;
  notify.hidden = false;
  toastTimer = setTimeout(() => {
    notify.hidden = true;
  }, 8000);
}
let quotesChanged = null;

function close() {
  $('#labelPicker[open]')?.close();
  quotesChanged = null;
  if (activeModal === 'fx' && fxExit) return fxExit();
  if (dlg.open) dlg.close();
  activeModal = '';
  document.body.classList.remove('locked');
}

function modal(id, title, content) {
  quotesChanged = null;
  notify.hidden = true;
  dlg.dataset.sheet = id;
  activeModal = id;
  dlg.innerHTML = `<div class="modalhead"><h2 id="modalTitle">${title}</h2>${ib('close', 'X', 'Sulje')}</div><div class="modalbody">${content}</div>`;
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
  document.body.classList.add('locked');
}
const periodBtn = () => button('period', icon('CalendarDays', 19) + monthLabel() + icon('ChevronDown', 17), 'period');
const primary = () => button('new', icon('Plus', 21) + 'Lisää kulu', 'primary');
const head = (title, extra = '') => `<div class="head"><h2>${title}</h2>${extra}</div>`;
const notes = s => `<p class="muted note">${s}</p>`;
const detail = (label, value) => `<div class="detail"><span>${label}</span><b>${value}</b></div>`;
const rowTile = (act, ic, label, sub = '') => button(act, `${icon(ic, 22)}<span>${label}${sub ? '<small>' + sub + '</small>' : ''}</span>${icon('ChevronRight', 18)}`, 'tile');
