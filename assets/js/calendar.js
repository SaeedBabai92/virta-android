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
const calendarRange = p => range(p.start, p.start + p.duration - 1) + dstr(p.start + p.duration - 1).slice(0, 4);
const weekStart = () => challenge[context]?.start ?? (isDemo ? 25 : todayDay);

function useCalendar(day) {
  todayDay = day;
  const iso = dstr(day),
    first = iso.slice(0, 8) + '01',
    d = new Date(first + 'T00:00:00Z');
  const name = d.toLocaleDateString('fi-FI', {
    month: 'long',
    timeZone: 'UTC'
  });
  d.setUTCMonth(d.getUTCMonth() + 1);
  const start = parseDay(first),
    m = plans.month;
  Object.assign(m, {
    start,
    duration: parseDay(d.toISOString().slice(0, 10)) - start,
    label: name.charAt(0).toUpperCase() + name.slice(1)
  });
  m.period = calendarRange(m);
  plans.trip.period = calendarRange(plans.trip);
  if (context === 'trip' && !inPeriod(day, plans.trip)) context = 'month';
}

function openLedger() {
  ledgerKey = isDemo ? 'virta.fi.demo.v1' : 'virta.fi.own.v1';
  ledgerLocked = false;
  ledgerPrevious = '';
  storeProblem = '';
  latestUndo = null;
  archive = false;
  notify.hidden = true;
  context = 'trip';
  mode = 'variable';
  goalPanel = 'week';
  localMoney = false;
  seed();
  if (!isDemo) {
    rows = [];
    nextId = 0;
    plans.trip.start = parseDay(localDay());
    plans.trip.reserved = plans.month.reserved = 0;
    plans.trip.limits = [20000, 9000, 13000, 8000, 20000, 10000];
    goal = {
      saving: 0,
      invest: 0
    };
    useCalendar(plans.trip.start);
  }
  restoreLedger();
  if (!isDemo) useCalendar(parseDay(localDay()));
}

function syncDay() {
  const now = parseDay(localDay());
  if (isDemo || now === todayDay) return;
  useCalendar(now);
  if (dlg.open && activeModal === 'quick') {
    close();
    showToast('Päivä vaihtui. Tarkista päivä ja syötä summa uudelleen.');
  }
  render();
}

function tripFields(s) {
  if (isDemo || context !== 'trip') return '';
  return '<div class="formrow"><label class="field">Alkaa<input id="tripStart" required type="date" min="1999-01-01" max="2099-12-31" value="' + dstr(s.start) + '"></label>' + '<label class="field">Päättyy<input id="tripEnd" required type="date" min="1999-01-01" max="2100-12-31" value="' + dstr(s.start + s.duration - 1) + '"></label></div>';
}

function saveTripDates(p) {
  if (!$('#tripStart')) return true;
  const start = parseDay($('#tripStart').value),
    end = parseDay($('#tripEnd').value),
    duration = end - start + 1;
  if (!Number.isInteger(duration) || duration < 1 || duration > 366) {
    err('Valitse matkan pituudeksi 1–366 päivää.');
    return false;
  }
  if (rows.some(r => r.trip && (r.day < start || r.day > end))) {
    err('Jaksosta jäisi pois matkaostoja. Muuta niiden matkavalintaa ensin.');
    return false;
  }
  Object.assign(p, {
    start,
    duration
  });
  p.period = calendarRange(p);
  if (!inPeriod(todayDay, p)) context = 'month';
  return true;
}
window.virtaBack = () => {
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
  return refreshRates();
};
