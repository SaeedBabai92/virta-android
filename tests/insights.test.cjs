'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function dashboard(date, entries = [], period = 'month', storage = new Map()) {
  const app = vm.createContext({
    localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v) },
    window: {},
    document: { querySelector: () => null },
    date, entries, period
  });
  for (const name of ['model', 'categories', 'bills', 'fx', 'net', 'calendar', 'dashboard', 'insights', 'month', 'charts', 'pages']) {
    const file = path.join(__dirname, '../assets/js', name + '.js');
    if (['categories', 'bills'].includes(name) && !fs.existsSync(file)) continue;
    vm.runInContext(fs.readFileSync(file, 'utf8'), app, { filename: file });
  }
  vm.runInContext(`
    seed();
    context = period;
    useCalendar(parseDay(date));
    rows = entries.map(([iso, eur, cat = 0, kind = 'cost', fixed = false], i) => ({ day: parseDay(iso), eur, cat, kind, fixed, id: i, name: 'Kirjaus ' + i, cur: 'EUR', pay: 'Kortti' }));
  `, app);
  return app;
}

function analysis(date, entries = [], summary = {}, period = 'month') {
  const app = dashboard(date, entries, period);
  return app.monthInsights({ ...vm.runInContext('plans[context]', app), ...summary });
}

function visible(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

test('Luokan vaihtuminen ei kasvata ennustetta, kun päiväkulutus pysyy samana', () => {
  const app = dashboard('2027-01-02', [
    ['2027-01-01', 1000, 0], ['2027-01-02', 1000, 1]
  ]);
  const s = app.stats();
  assert.equal(s.forecast - s.reserved, 31000);
  assert.equal(s.pendingToday, 0);
  assert.equal(s.future, 29000);
});

test('Ennuste täsmää sentilleen myös pienillä summilla ja kiinteillä kuluilla', () => {
  const app = dashboard('2027-01-04', [
    ['2027-01-01', 101, 0], ['2027-01-02', 101, 1], ['2027-01-03', 101, 2],
    ['2027-01-03', 45000, 0, 'cost', true], ['2027-01-04', 25, 3]
  ]);
  const s = app.stats();
  assert.equal(s.pendingToday, 76);
  assert.equal(s.future, 27 * 101);
  assert.equal(s.forecast, 45000 + 31 * 101 + s.reserved);
  assert.equal(s.byCat.reduce((total, c) => total + c.planned, 0), s.forecast - s.reserved);
  for (const c of s.byCat) assert.ok(c.planned >= c.amount);
});

test('Vertailussa ovat vain molempien kuukausien samat päivät ja toteutuneet menot', () => {
  const text = visible(analysis('2027-01-03', [
    ['2026-12-01', 2000], ['2026-12-03', 500, 1], ['2026-12-04', 40000],
    ['2027-01-01', 500], ['2027-01-03', 1001, 1], ['2027-01-03', 230000, 0, 'income']
  ]));
  assert.match(text, /1\.–3\.1\. 15,01 €/);
  assert.match(text, /1\.–3\.12\. 25 €/);
  assert.match(text, /9,99 € vähemmän/);
  assert.match(text, /Ruoka · 15 € vähemmän/);
});

test('Puuttuvaa kirjausta ei tulkita nollan euron kulutukseksi', () => {
  for (const entries of [[], [['2027-05-01', 100]], [['2027-04-01', 100]]]) {
    const text = visible(analysis('2027-05-01', entries));
    assert.match(text, /Ei kirjauksia/);
    assert.doesNotMatch(text, /Suurin muutos|sama summa|0 € vähemmän|1 € enemmän|1 € vähemmän|NaN/i);
  }
});

test('Karkaushelmikuussa vertailu päättyy 29. päivään, samasta summasta ei synny muutosta', () => {
  const text = visible(analysis('2028-03-31', [
    ['2028-02-29', 1090], ['2028-03-29', 1090], ['2028-03-30', 3500]
  ]));
  assert.match(text, /1\.–29\.3\. 10,90 € 1\.–29\.2\. 10,90 €/);
  assert.match(text, /Sama summa/);
  assert.doesNotMatch(text, /Suurin muutos/);
});

test('Kuun lopun ennuste huomioi laskut, säästöt ja sijoitukset vain kerran', () => {
  const summary = {
    done: 9, past: 22000, forecast: 82010, pending: 4233, reserved: 6233, budget: 120000,
    cash: { income: 100000, cost: 22000, invest: 10000, saving: 10000, remaining: 58000 }
  };
  const text = visible(analysis('2027-01-10', [['2027-01-02', 22000]], summary));
  assert.match(text, /Menoennuste 820,10 €/);
  assert.match(text, /Tuloista jäljellä [−-]20,10 €/);
  const noIncome = visible(analysis('2027-01-10', [['2027-01-02', 22000]], {
    ...summary, cash: { income: 0, cost: 22000, invest: 0, saving: 0, remaining: -22000 }
  }));
  assert.match(noIncome, /Menoennuste 820,10 €/);
  assert.doesNotMatch(noIncome, /Tuloista jäljellä/);
});

test('Säästöesimerkki näkyy tyhjässä kuussa ilman henkilökohtaista ennustetta', () => {
  const text = visible(analysis('2027-01-01'));
  assert.match(text, /5 € vähemmän päivässä/);
  assert.match(text, /1 825 € säästöä 365 päivässä/);
  assert.doesNotMatch(text, /Tuloista jäljellä|Menoennuste/);
});

test('Matkan analyysiin ei lisätä kalenterikuukausien vertailua', () => {
  assert.equal(analysis('2027-01-15', [], {}, 'trip'), '');
});


test('Koti erottaa päivän käyttövaran kulurajasta ja listaa kolme viimeistä menoa', () => {
  const app = dashboard('2027-01-30', [
    ['2027-01-01', 90000, 6, 'cost', true], ['2027-01-20', 1000],
    ['2027-01-22', 2000], ['2027-01-30', 1000], ['2027-01-30', 200000, 0, 'income']
  ]);
  const text = visible(app.monthHome(app.stats()));
  assert.match(text, /Päivän budjettia jäljellä 270,00 € Tänään käytetty 10 €/);
  assert.match(text, /Kuukauden budjetista jäljellä 550 €/);
  assert.match(text, /Kirjaus 3.*Kirjaus 2.*Kirjaus 1/);
  assert.doesNotMatch(text, /Kirjaus (0|4)/);
});
test('Koti näyttää ennusteen ja viimeisimmät menot ennen luokkia ja yhteenvetoa', () => {
  const app = dashboard('2027-01-03', [
    ['2027-01-01', 1000], ['2027-01-02', 2000, 6, 'cost', true]
  ]);
  const html = app.monthHome(app.stats());
  const text = visible(html);
  assert.match(text, /Menoennuste Laskelma 235 € 1 315 € alle rajan/);
  assert.match(text, /Menoennuste.*Viimeisimmät menot.*Mihin rahat menivät\?.*Tulot 0 € Menot 30 €/);
  assert.match(html, /data-do="category:0"/);
  assert.match(html, /data-do="kind:income"/);
  assert.doesNotMatch(text, /Arjen menot|NaN|undefined|Infinity/);
});


test('Kotinäkymän järjestys ja näkyvyys säilyvät uudelleen avattaessa vain valitussa profiilissa', () => {
  const storage = new Map();
  const open = () => dashboard('2027-01-03', [], 'month', storage);
  const app = open();
  const home = instance => visible(instance.monthHome(instance.stats()));
  const initial = home(app);
  assert.match(initial, /Päivän budjettia jäljellä.*Menoennuste.*Viimeisimmät menot/);
  const edit = action => app.overviewAction('overview:' + action);
  edit('toggle:recent');
  edit('move:forecast:-1');
  edit('toggle:daily');
  const reopened = home(open());
  assert.doesNotMatch(reopened, /Viimeisimmät menot|Päivän budjettia jäljellä/);
  assert.match(reopened, /Menoennuste.*Kulurajasta jäljellä/);
  const demo = open();
  vm.runInContext('isDemo = true', demo);
  assert.equal(home(demo), initial);
  edit('defaults');
  assert.equal(home(open()), initial);
});


test('Arjen menot noudattavat valitun kuun alkua ja sisältävät myös tämän päivän', () => {
  const app = dashboard('2027-01-03', [
    ['2026-12-31', 800], ['2027-01-01', 423], ['2027-01-02', 50000, 6, 'cost', true],
    ['2027-01-03', 500], ['2027-01-03', 100000, 0, 'income']
  ]);
  const text = visible(app.monthWeek(app.stats()));
  assert.match(text, /Arjen menot 1\.–3\.1\. 9,23 €/);
  assert.doesNotMatch(text, /edeltävällä viikolla|500 €|8 €|NaN|undefined|Infinity/);
});

test('Valmiin helmikuun vertailu ei ulotu maaliskuuhun', () => {
  const app = dashboard('2027-04-04', [
    ['2027-01-31', 8900], ['2027-02-28', 1300], ['2027-03-01', 8000]
  ]);
  vm.runInContext("useCalendar(parseDay('2027-02-28')); todayDay = parseDay('2027-04-04')", app);
  const text = visible(app.monthInsights(app.stats()) + app.monthForecast(app.stats()));
  assert.match(text, /1\.–28\.2\. 13 € 1\.–28\.1\. Ei kirjauksia/);
  assert.match(text, /Kuukauden toteuma Laskelma 13 €/);
  assert.doesNotMatch(text, /Ennuste edellyttää|Menoennuste|93 €/);
});

test('Havainto vertaa saman luokan kirjauksia vain molempiin kuukausiin kuuluvilta päiviltä', () => {
  const app = dashboard('2027-03-31', [
    ['2027-02-05', 2000, 15], ['2027-03-06', 2700, 15], ['2027-03-29', 7000, 15],
    ['2027-03-04', 80000, 6], ['2027-03-07', 25000, 15, 'income']
  ]);
  const text = visible(app.monthAnalysis(app.stats()));
  assert.match(text, /Kahvila · 35 % enemmän/);
  assert.match(text, /1\.–28\.3\. kirjattu 27 €.*1\.–28\.2\. kirjattu 20 €/);
  assert.doesNotMatch(text, /Asuminen · .*enemmän/);
  assert.match(text, /Suurin muutos.*Kahvila · 7 € enemmän/);
});

test('Yksittäinen kirjaus ei väitä luokan nousseen nollasta tai vertaile puuttuvia päiviä', () => {
  const app = dashboard('2027-01-11', [['2026-12-12', 1500], ['2027-01-01', 1200]]);
  const text = visible(app.monthAnalysis(app.stats()));
  assert.doesNotMatch(text, /% (enemmän|vähemmän)|NaN|Infinity/);
});

test('Tilausten vuositaso on ehdollinen ja käyttää vain valitun kuun kirjattuja menoja', () => {
  const app = dashboard('2027-01-20', [
    ['2026-12-28', 9000, 12], ['2027-01-03', 1100, 12], ['2027-01-10', 2135, 12, 'cost', true],
    ['2027-01-11', 6000, 12, 'income'], ['2027-01-13', 1100, 9]
  ]);
  const text = visible(app.monthAnalysis(app.stats()));
  assert.match(text, /Tilaukset · 32,35 €/);
  assert.match(text, /Jos summa pysyy samana, vuodessa kuluisi 388,20 €/);
});

test('Sanallinen ennuste erottaa ylityksen, alituksen ja tasatilanteen ilman uutta laskentamallia', () => {
  const app = dashboard('2027-01-03', [['2027-01-01', 1000]]);
  const actual = app.stats();
  const message = diff => visible(app.monthAnalysis({ ...actual, budget: actual.forecast + diff }));
  assert.match(message(12000), /Alittaisit kulurajan 120 eurolla/);
  assert.match(message(-157), /Ylittäisit kulurajan 1,57 eurolla/);
  assert.match(message(0), /Päätyisit täsmälleen kulurajaan/);
  assert.doesNotMatch(message(-actual.forecast), /[AY][ll]ittäisit|Päätyisit/);
  const blank = dashboard('2027-01-01');
  assert.doesNotMatch(visible(blank.monthAnalysis(blank.stats())), /Huomiot|vuodessa|Päätyisit|[AY]littäisit/);
});

test('Etusivu ei näytä ylitystä positiivisena käyttövarana edes kuun päättyessä', () => {
  const app = dashboard('2026-12-30', [['2026-12-30', 1250, 8]]);
  vm.runInContext('plans.month.budget = 2000; plans.month.reserved = 0', app);
  const text = visible(app.monthHome(app.stats()));
  assert.match(text, /Päivän budjettia jäljellä 0,00 € Päiväraja ylittyi 2,50 €/);
  assert.match(text, /Kuukauden budjetista jäljellä 7,50 €/);
  vm.runInContext('plans.month.budget = 1000', app);
  assert.match(visible(app.monthHome(app.stats())), /Kuluraja ylittynyt [−-]2,50 €/);
  vm.runInContext("todayDay = parseDay('2027-01-03')", app);
  assert.match(visible(app.monthHome(app.stats())), /Kuluraja ylittynyt [−-]2,50 €/);
});
