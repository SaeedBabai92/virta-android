// Count calendar dates in UTC so daylight saving changes do not add or remove a day.
const epoch = Date.UTC(2026, 11, 31),
  msDay = 86400000;

function dstr(day) {
  return new Date(epoch + day * msDay).toISOString().slice(0, 10);
}

function parseDay(iso) {
  return (Date.parse(iso + 'T00:00:00Z') - epoch) / msDay;
}

function daystr(day) {
  return dateFI(dstr(day));
}
const range = (a, b) => daystr(a) + '–' + daystr(b);
let isDemo = false,
  archive = false;
const inPeriod = (day, p) => day >= p.start && day < p.start + p.duration;
const weekStart = () => challenge[context]?.start ?? (isDemo ? 25 : todayDay);
const monthFormat = new Intl.DateTimeFormat('fi-FI', { month: 'long', timeZone: 'UTC' });

function defaultEntryDay() {
  return Math.min(todayDay, plans.month.start + plans.month.duration - 1);
}

function monthKey(day) {
  return dstr(day).slice(0, 7);
}

function monthStart(day, offset = 0) {
  const date = new Date(epoch + day * msDay);
  date.setUTCMonth(date.getUTCMonth() + offset, 1);
  return (date.getTime() - epoch) / msDay;
}

function monthName(day) {
  const name = monthFormat.format(epoch + day * msDay);
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function monthLabel(day = plans.month.start) {
  return monthName(day) + ' ' + dstr(day).slice(0, 4);
}

function monthDates(day) {
  const start = monthStart(day), next = monthStart(day, 1);
  return {
    start, duration: next - start,
    label: monthName(day),
    period: '1.–' + dateFI(dstr(next - 1), true)
  };
}

// Category limits are shared. The spending limit and manual reserve belong to one month.
function monthlyAmounts(day) {
  const { periods, budget, reserved } = plans.month;
  if (!periods) return { budget, reserved };
  const entry = periods[monthKey(day)];
  return { budget: entry?.budget ?? 0, reserved: entry?.reserved ?? 0 };
}

function rememberMonth(day) {
  const { budget, reserved } = plans.month;
  plans.month.periods[monthKey(day)] = { budget, reserved };
}

// A previous release stored only one plan, alongside its last active day.
function initializeMonths() {
  if (plans.month.periods) return;
  plans.month.periods = {};
  if (plans.month.budget || plans.month.reserved) rememberMonth(todayDay);
}

// Browsing never changes the clock used for bills and the rolling annual report.
function useCalendar(day, viewed = day) {
  todayDay = day;
  Object.assign(plans.month, monthDates(viewed), monthlyAmounts(viewed));
}

function ledgerPlans() {
  if (inPeriod(todayDay, plans.month)) return plans;
  return { ...plans, month: { ...plans.month, ...monthDates(todayDay), ...monthlyAmounts(todayDay) } };
}

function openLedger() {
  ledgerKey = isDemo ? 'virta.fi.demo.v1' : 'virta.fi.own.v1';
  ledgerLocked = false;
  ledgerPrevious = '';
  storeProblem = '';
  latestUndo = null;
  archive = false;
  notify.hidden = true;
  context = 'month';
  mode = 'all';
  goalPanel = 'week';
  localMoney = false;
  seed();
  if (!isDemo) {
    rows = [];
    nextId = 0;
    plans.trip.start = parseDay(localDay());
    plans.trip.reserved = plans.month.reserved = 0;
    plans.month.budget = 0;
    plans.month.limits.fill(0);
    plans.trip.limits = [20000, 9000, 13000, 8000, 20000, 10000];
    extendLimits(plans.trip);
    goal = {
      saving: 0,
      invest: 0
    };
  }
  restoreLedger();
  // Keep the old fields for compatibility, but never reopen a second budget.
  if (context === 'trip') mode = 'all';
  context = 'month';
  initializeMonths();
  useCalendar(isDemo ? 25 : parseDay(localDay()));
}

function syncDay() {
  const now = parseDay(localDay());
  if (isDemo || now === todayDay) return;
  // An old undo snapshot must not remove a new day's automatic entries.
  latestUndo = null;
  notify.hidden = true;
  const selected = plans.month.start;
  useCalendar(now, inPeriod(todayDay, plans.month) || selected > now ? now : selected);
  if (dlg.open && activeModal === 'quick') {
    close();
    showToast('Päivä vaihtui. Tarkista päivä ja syötä summa uudelleen.');
  }
  render();
}

function availableMonths() {
  const months = new Set([plans.month.start]);
  for (let i = 0; i < 12; i++) months.add(monthStart(todayDay, -i));
  const first = monthStart(todayDay, -11);
  for (const key of Object.keys(plans.month.periods || {})) {
    if (key < monthKey(first)) months.add(parseDay(key + '-01'));
  }
  for (const r of rows) {
    if (r.day < first) months.add(monthStart(r.day));
  }
  return [...months].sort((a, b) => b - a);
}

function selectMonth(key) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(key) || key < '1999-01' || key > monthKey(todayDay)) return;
  useCalendar(todayDay, parseDay(key + '-01'));
  filters = { q: '', cat: 'any', kind: 'any' };
  archive = false;
  close();
  render(true);
}

window.virtaBack = () => {
  const picker = $('#labelPicker[open]');
  if (picker) {
    picker.close();
    return true;
  }
  if (dlg.open) {
    close();
    return true;
  }
  if (page !== 'home') {
    navTo('home');
    return true;
  }
  return false;
};
window.virtaResume = () => {
  syncDay();
  requestSyncStatus();
  return refreshRates();
};
