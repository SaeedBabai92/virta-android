'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function ledger() {
  const saved = new Map();
  const panel = { dataset: {}, showModal() { this.open = true; } };
  const app = vm.createContext({
    document: {
      querySelector: id => id === '#panel' ? panel : {},
      documentElement: { dataset: {} }, body: { classList: { add() {} } }
    },
    window: { addEventListener() {} },
    localStorage: { getItem: key => saved.get(key) ?? null },
    Date: class extends Date {
      constructor(...args) { super(...(args.length ? args : ['2027-01-26T12:00:00'])); }
    }
  });
  for (const file of ['bills', 'model', 'categories', 'fx', 'net', 'calendar', 'forms']) {
    const source = fs.readFileSync(path.join(__dirname, '../assets/js', file + '.js'), 'utf8');
    vm.runInContext(source, app, { filename: file + '.js' });
  }
  vm.runInContext("seed(); rows = []; nextId = 0; context = 'month'", app);
  return {
    add(first, day, eur = 2599) {
      app.input = { name: 'Puhelin', cat: 1, eur, day, next: app.parseDay(first) };
      vm.runInContext('bills.push(input)', app);
    },
    open(date, viewed = date) {
      app.useCalendar(app.parseDay(date), app.parseDay(viewed));
      app.applyBills();
      return app.pendingBills();
    },
    entries() {
      return JSON.parse(vm.runInContext('JSON.stringify(rows.map(r => [r.id, dstr(r.day), r.eur]))', app));
    },
    app, saved, panel
  };
}

test('eräpäivänä tuleva lasku muuttuu yhdeksi kiinteäksi euromääräiseksi menoksi', () => {
  const { add, open, entries, app } = ledger();
  add('2027-01-19', 19);
  add('2027-02-01', 1, 1200);
  assert.equal(open('2027-01-18'), 2599);
  assert.deepEqual(entries(), []);
  assert.equal(open('2027-01-19'), 0);
  open('2027-01-19');
  assert.deepEqual(entries(), [[1, '2027-01-19', 2599]]);
  const s = app.stats();
  assert.equal(s.fixed, 2599);
  assert.equal(s.byCat[1].amount, 2599);
  assert.equal(s.cost[0].name, 'Puhelin');
  assert.equal(s.cost[0].amount, 25.99);
  assert.equal(s.cost[0].cur, 'EUR');
  assert.equal(s.cash.cost, 2599);
});

test('ennen päivitystä matkalle kirjattu meno sisältyy kuukauteen kerran ja vanhat luokat säilyvät', () => {
  const { app, saved } = ledger();
  app.openLedger();
  assert.equal(app.stats().byCat.at(-1).name, 'Kahvila');
  const data = JSON.parse(vm.runInContext(`JSON.stringify({
    schema: 2, todayDay: 24, nextId: 1, context: 'trip', mode: 'variable', customNames: [], bills: [],
    plans, goal, challenge, fxRates, fxForeign, lastCurrency, lastPay,
    rows: [{ id: 1, day: 24, kind: 'cost', name: 'Taksi', eur: 210, amount: 63000,
             cur: 'VND', rate: 30000, cat: 1, trip: true, pay: 'Kortti' }]
  })`, app));
  for (const plan of Object.values(data.plans)) plan.limits.length = 15;
  saved.set('virta.fi.own.v1', JSON.stringify(data));
  app.openLedger();
  const s = app.stats();
  assert.equal(s.label, 'Tammikuu');
  assert.equal(vm.runInContext('mode', app), 'all');
  assert.equal(s.spent, 210);
  assert.equal(s.cash.cost, 210);
  assert.deepEqual(JSON.parse(JSON.stringify(s.cost)), data.rows);
  assert.equal(s.byCat.length, 15);
});

test('karkaushelmikuun selaus ei muuta maaliskuun varausta eikä kirjaa laskua kahdesti', () => {
  const { add, open, entries, app } = ledger();
  add('2028-02-29', 31, 1600);
  open('2028-03-03', '2028-02-04');
  const past = app.stats();
  assert.equal(past.spent, 1600);
  assert.equal(past.duration, 29);
  assert.equal(past.ended, true);
  assert.equal(past.pending, 0);
  assert.equal(past.reserved, 0);
  assert.equal(app.currentReserved(), 7600);
  assert.match(vm.runInContext('billCard()', app), /Maaliskuu 2028/);
  assert.equal(app.dstr(app.defaultEntryDay()), '2028-02-29');
  assert.equal(app.dstr(app.ledgerPlans().month.start), '2028-03-01');
  open('2028-03-03');
  assert.equal(app.stats().pending, 1600);
  assert.equal(app.dstr(app.defaultEntryDay()), '2028-03-03');
  open('2028-03-31', '2028-02-29');
  assert.equal(app.currentReserved(), 6000);
  open('2028-03-31');
  assert.deepEqual(entries(), [[1, '2028-02-29', 1600], [2, '2028-03-31', 1600]]);
});

test('kuukausivalikossa näkyvät vuodenvaihde ja myös vanhat kirjaukset sisältävä kuukausi', () => {
  const { app, open, panel } = ledger();
  open('2027-01-26', '2026-12-10');
  vm.runInContext("rows = [{day: parseDay('2021-04-04')}, {day: parseDay('2021-04-05')}]", app);
  app.choosePeriod();
  const html = panel.innerHTML;
  assert.match(html, /Valitse kuukausi/);
  assert.match(html, /Tammikuu 2027/);
  assert.match(html, /Joulukuu 2026 · valittu/);
  assert.equal(html.match(/data-do="month:2021-04"/g)?.length, 1);
  assert.doesNotMatch(html, /Matka|Vietnam|Helmikuu 2027/);
});

test('väliin jääneet erät kirjataan lyhyen kuukauden viimeiselle päivälle ja alkuperäinen päivä säilyy', () => {
  const { add, open, entries } = ledger();
  add('2027-12-31', 31);
  assert.equal(open('2028-05-30'), 2599);
  assert.deepEqual(entries(), [
    [1, '2027-12-31', 2599],
    [2, '2028-01-31', 2599],
    [3, '2028-02-29', 2599],
    [4, '2028-03-31', 2599],
    [5, '2028-04-30', 2599]
  ]);
  assert.equal(open('2028-05-31'), 0);
  assert.deepEqual(entries().at(-1), [6, '2028-05-31', 2599]);
});

test('poistettua erää ei luoda palautuksen jälkeen uudelleen', () => {
  const { add, open, entries, app } = ledger();
  add('2027-01-31', 31);
  open('2027-01-31');
  vm.runInContext('rows = []; bills = JSON.parse(JSON.stringify(bills))', app);
  assert.equal(open('2027-02-27'), 2599);
  assert.deepEqual(entries(), []);
  open('2027-02-28');
  assert.deepEqual(entries(), [[2, '2027-02-28', 2599]]);
});

test('palautus hyväksyy vain kelvolliset summat, luokat ja eräpäivät', () => {
  const { app } = ledger();
  const valid = { name: 'Sähkö', day: 31, eur: 990, cat: 7, next: app.parseDay('2027-02-28') };
  assert.equal(app.validBills([valid], 8), true);
  assert.equal(app.validBills([], 8), true);
  assert.equal(app.validBills([null], 8), false);
  assert.equal(app.validBills({}, 8), false);
  for (const invalid of [{ day: 0 }, { day: 32 }, { day: 29.5 }, { cat: 8 }, { cat: -1 },
    { name: ' ' }, { name: 7 }, { eur: 0 }, { eur: 0.1 }, { eur: 1e15 },
    { next: -1e15 }, { next: app.parseDay('2027-02-27') }]) {
    assert.equal(app.validBills([{ ...valid, ...invalid }], 8), false);
  }
});
