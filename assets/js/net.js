const serviceURL = '/fx/eur';
const cacheKey = 'virta.fi.rates.eur.v2';
let ledgerKey;
const rates = structuredCloneSafe(bundledFx);

function structuredCloneSafe(value) {
  return JSON.parse(JSON.stringify(value));
}
const goodCode = c => typeof c === 'string' && Object.hasOwn(bundledFx, c);
const two = v => String(v).padStart(2, '0');

function localDay(d = new Date()) {
  return [d.getFullYear(), two(d.getMonth() + 1), two(d.getDate())].join('-');
}

function dateOK(d, historic = false) {
  if (typeof d !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(d) || d < '1999-01-01') return false;
  const n = Date.parse(d + 'T00:00:00Z');
  return Number.isFinite(n) && new Date(n).toISOString().slice(0, 10) === d && (historic || d <= localDay());
}

function dateFI(d, year = false) {
  if (!d) return '';
  const [y, m, a] = d.split('-');
  return +a + '.' + +m + '.' + (year ? y : '');
}
const stale = d => !dateOK(d) || Date.parse(localDay()) - Date.parse(d) > 3 * 86400000;
let lastCheck = '',
  lastSuccessCodes = [],
  rateJob = null,
  attemptTime = 0,
  netError = '',
  storeProblem = '',
  ledgerPrevious = '',
  ledgerLocked = false;
const storedText = () => storeProblem || 'Kirjaukset tallentuvat tähän puhelimeen.';
const networkOff = () => navigator.onLine === false;

function quoteFor(c, pay = 'Kortti') {
  if (c === 'EUR') return {
    rate: 1,
    fxDate: '',
    fxSource: 'Euro'
  };
  const cash = pay === 'Käteinen' ? fxRates[c] : null;
  if (cash && fxRateGood(cash.rate)) return {
    rate: cash.rate,
    fxDate: cash.date,
    fxSource: 'Käteiskurssi'
  };
  const q = rates[c];
  return {
    rate: q?.rate,
    fxDate: q?.date || '',
    fxSource: 'Frankfurter'
  };
}

function quoteLabel(q, full = false) {
  if (!q || !fxRateGood(q.rate)) return 'Kurssi puuttuu';
  if (q.demo) return 'Esimerkkikurssi';
  if (q.fxSource === 'Euro') return 'Euro';
  let source = q.fxSource === 'Frankfurter' ? stale(q.fxDate) ? 'Vanha kurssi' : full ? 'Frankfurter' : 'Viitekurssi' : q.fxSource || 'Oma kurssi';
  return source + (q.fxDate ? ' ' + dateFI(q.fxDate, full) : '');
}

function getSaved(k) {
  try {
    return localStorage.getItem(k);
  } catch {
    storeProblem = 'Tallennus on estetty. Tiedot säilyvät vain tämän avauksen ajan.';
    return null;
  }
}

function putSaved(k, text) {
  try {
    localStorage.setItem(k, text);
    return true;
  } catch {
    storeProblem = 'Tallennus ei onnistu laitteella. Vie ostokset Exceliin ennen sulkemista.';
    return false;
  }
}

// A bad quote should not discard a valid update for another currency.
function mergeQuotes(data, cache = false) {
  const updates = new Map(),
    doubles = new Set();
  if (!Array.isArray(data) || data.length > 1200) return [];
  for (const r of data) {
    if (!r || r.base !== 'EUR' || !goodCode(r.quote) || r.quote === 'EUR') continue;
    const c = r.quote;
    if (updates.has(c)) {
      doubles.add(c);
      continue;
    }
    if (!dateOK(r.date) || !fxRateGood(r.rate) || r.date < rates[c].date || !Number.isSafeInteger(Math.round(r.rate * 1e8))) continue;
    if (!cache && stale(r.date) && r.date <= rates[c].date) continue;
    if (r.rate / rates[c].rate > 5 || r.rate / rates[c].rate < .2) continue;
    updates.set(c, {
      rate: r.rate,
      date: r.date
    });
  }
  for (const c of doubles) updates.delete(c);
  for (const [code, record] of updates) rates[code] = record;
  return [...updates.keys()];
}

function restoreMarket() {
  try {
    const c = JSON.parse(getSaved(cacheKey));
    if (!c || typeof c.checked !== 'string' || !Number.isFinite(Date.parse(c.checked)) || Date.parse(c.checked) > Date.now() + 60000) return;
    const valid = mergeQuotes(c.data, true);
    lastSuccessCodes = Array.isArray(c.codes) ? c.codes.filter(k => valid.includes(k)) : [];
    if (lastSuccessCodes.length) lastCheck = c.checked;
  } catch {}
}

function persistMarket() {
  const data = Object.entries(rates).map(([quote, r]) => ({
    quote,
    base: 'EUR',
    ...r
  }));
  putSaved(cacheKey, JSON.stringify({
    data,
    checked: lastCheck,
    codes: lastSuccessCodes
  }));
}

function validLedger(d) {
  if (!d || !Array.isArray(d.rows) || !['trip', 'month'].includes(d.context) || !Number.isInteger(d.todayDay) || !Number.isSafeInteger(d.nextId) || !d.goal || !d.challenge || !d.fxRates) return false;
  const legacy = d.schema === undefined;
  if (!legacy && (d.schema !== 2 || !validCustomNames(d.customNames))) return false;
  const count = legacy ? 6 : builtInCount + d.customNames.length;
  if (!legacy && !validBills(d.bills, count)) return false;
  const categoryOK = id => Number.isInteger(id) && id >= 0 && id < count;
  const cent = n => Number.isSafeInteger(n) && n >= 0;
  if (!Number.isInteger(d.plans.trip.start) || d.plans.trip.start < -11000 || d.plans.trip.start > 30000 || !Number.isInteger(d.plans.trip.duration) || d.plans.trip.duration < 1 || d.plans.trip.duration > 366) return false;
  const periods = d.plans.month.periods;
  if (periods !== undefined && (!periods || typeof periods !== 'object' || Array.isArray(periods) ||
      !Object.entries(periods).every(([key, p]) => /^\d{4}-(0[1-9]|1[0-2])$/.test(key) &&
        cent(p?.budget) && cent(p?.reserved)))) return false;
  if (!cent(d.goal.saving) || !cent(d.goal.invest)) return false;
  if (d.goal.longTerm !== undefined && longGoalError(d.goal.longTerm)) return false;
  if (d.rows.some(r => r.forGoal !== undefined && (r.forGoal !== true || r.kind !== 'saving' || !d.goal.longTerm))) return false;
  if (!Object.entries(d.fxRates).every(([c, r]) => goodCode(c) && c !== 'EUR' && fxRateGood(r?.rate) && dateOK(r.date, true))) return false;
  if (!d.rows.every(r => Number.isInteger(r.id) && r.id > 0 && r.id <= d.nextId && Number.isInteger(r.day) && r.day >= -11000 && r.day <= 30000 && goodCode(r.cur) && cent(r.eur) && Number.isFinite(r.amount) && fxRateGood(r.rate) && categoryOK(r.cat) && Object.hasOwn(types, r.kind) && ['Käteinen', 'Kortti', 'Tili'].includes(r.pay) && (!r.fxDate || dateOK(r.fxDate, true)) && (!r.fxSource || ['Frankfurter', 'Euro', 'Käteiskurssi', 'Oma kurssi', 'Esimerkki'].includes(r.fxSource)))) return false;
  return ['trip', 'month'].every(k => {
    const p = d.plans[k],
      ch = d.challenge[k];
    return goodCode(d.lastCurrency[k]) && goodCode(d.fxForeign[k]) && ['Käteinen', 'Kortti', 'Tili'].includes(d.lastPay[k]) && cent(p.budget) && cent(p.reserved) && p.limits.length === count && p.limits.every(cent) && (!ch || categoryOK(ch.cat) && cent(ch.amount));
  });
}

function restoreLedger() {
  const raw = getSaved(ledgerKey);
  ledgerPrevious = raw;
  if (raw === null) return;
  try {
    const d = JSON.parse(raw);
    if (!validLedger(d)) throw Error();
    ({
      rows,
      nextId,
      goal,
      challenge,
      fxRates,
      fxForeign,
      lastCurrency,
      lastPay,
      context,
      todayDay
    } = d);
    // The first six category indexes and the original transaction IDs never change.
    resetCategories(d.schema ? d.customNames : []);
    bills = d.schema ? d.bills : [];
    resetFavorites(d.favoriteCats);
    plans = clone(tpl);
    for (const k of ['trip', 'month']) {
      const {
        budget,
        reserved,
        limits
      } = d.plans[k];
      Object.assign(plans[k], {
        budget,
        reserved,
        limits
      });
      // Version 0.1.0 pre-filled a sample budget even in a new, empty personal ledger.
      const defaults = [33000, 15000, 17000, 13000, 78000, 8000];
      if (!d.schema && !isDemo && !rows.length && k === 'month' && !reserved &&
          budget === 155000 && limits.every((value, i) => value === defaults[i])) {
        plans.month.budget = 0;
        plans.month.limits.fill(0);
      }
      extendLimits(plans[k]);
    }
    plans.month.periods = d.plans.month.periods;
    if (!isDemo) Object.assign(plans.trip, {
      start: d.plans.trip.start,
      duration: d.plans.trip.duration
    });
    setTheme(!!d.dark);
    mode = d.schema && d.mode === 'variable' ? 'variable' : 'all';
    localMoney = !!d.localMoney;
    simulated = false;
    snap = null;
  } catch {
    ledgerLocked = true;
    storeProblem = 'Tallennettujen tietojen lukeminen epäonnistui. Niitä ei korvattu.';
  }
}

// If storage changed since we read it, keep the in-memory rows available for export.
function persistLedger() {
  if (ledgerLocked) return false;
  const current = simulated && snap ? {
    ...snap,
    todayDay: 25
  } : {
    customNames,
    favoriteCats,
    bills,
    rows,
    nextId,
    goal,
    challenge,
    plans: ledgerPlans(),
    fxRates,
    fxForeign,
    lastCurrency,
    lastPay,
    todayDay
  };
  const data = JSON.stringify({
    ...current,
    schema: 2,
    context,
    dark,
    mode,
    localMoney
  });
  if (data === ledgerPrevious) return true;
  if (getSaved(ledgerKey) !== ledgerPrevious) {
    ledgerLocked = true;
    storeProblem = 'Tiedot muuttuivat toisessa ikkunassa. Tallenna omat muutokset Exceliin ja avaa sovellus uudelleen.';
    return false;
  }
  if (!putSaved(ledgerKey, data)) return false;
  ledgerPrevious = data;
  storeProblem = '';
  queueAnnualReport();
  return true;
}

function currentStatus(code) {
  const r = rates[code],
    has = code !== 'EUR',
    stamp = lastCheck ? new Date(lastCheck) : null;
  if (rateJob) return 'Haetaan kursseja…';
  if (networkOff()) return 'Ei verkkoyhteyttä · ' + (has && stale(r?.date) ? 'kurssi yli 3 päivää vanha' : has ? 'tallennettu kurssi' : 'offline-tila');
  if (netError) return netError + (has && stale(r?.date) ? ' · yli 3 päivää vanha' : '');
  if (!stamp) return 'Sovelluksen mukana tallennetut kurssit';
  if (has && !lastSuccessCodes.includes(code)) return 'Ei uutta kurssia · aiempi tallessa';
  if (has && stale(r?.date)) return 'Yli 3 päivää vanha kurssi';
  return 'Tarkistettu ' + dateFI(localDay(stamp)) + ' klo ' + two(stamp.getHours()) + '.' + two(stamp.getMinutes()) + '.' + two(stamp.getSeconds());
}

function refreshPanels() {
  const note = $('#storageNote');
  if (note && storeProblem) {
    note.textContent = storeProblem;
    note.hidden = false;
  }
  if (quotesChanged) quotesChanged();
}

// Opening the app can trigger several events. Let them share one request.
async function refreshRates(force = false) {
  if (rateJob) return rateJob;
  if (networkOff()) {
    refreshPanels();
    return false;
  }
  if (!force) {
    if (lastCheck && localDay(new Date(lastCheck)) === localDay() && !netError) return true;
    if (Date.now() >= attemptTime && Date.now() - attemptTime < 300000) return false;
  }
  attemptTime = Date.now();
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), 10000);
  rateJob = (async () => {
    await Promise.resolve();
    try {
      const res = await fetch(serviceURL, {
        cache: 'no-store',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: controller.signal
      });
      if (!res.ok) throw Error();
      const data = await res.json();
      if (controller.signal.aborted) throw Error();
      const codes = mergeQuotes(data);
      if (!codes.length) throw Error();
      lastCheck = new Date().toISOString();
      lastSuccessCodes = codes;
      netError = '';
      persistMarket();
      return true;
    } catch {
      netError = 'Päivitys epäonnistui · aiempi kurssi säilyi';
      return false;
    } finally {
      clearTimeout(timer);
      rateJob = null;
      refreshPanels();
    }
  })();
  refreshPanels();
  return rateJob;
}

function startLocal() {
  restoreMarket();
  openLedger();
  render();
  refreshRates();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) window.virtaResume();
  });
  window.addEventListener('pageshow', () => window.virtaResume());
  window.addEventListener('focus', () => window.virtaResume());
  window.addEventListener('offline', () => {
    refreshPanels();
  });
  window.addEventListener('online', () => {
    attemptTime = 0;
    syncDay();
    refreshPanels();
    refreshRates(true);
  });
  setInterval(() => {
    if (!document.hidden) window.virtaResume();
  }, 60000);
}
