'use strict';

const {
  test,
  before,
  after
} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  execFileSync
} = require('node:child_process');
const JSZip = require('../assets/lib/jszip.min.js');
const {
  chromium
} = require('playwright');
const {
  apk,
  java,
  sdk
} = require('../tools/config.cjs');
const url = 'https://appassets.androidplatform.net';
const policy = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; frame-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'";
let browser, zip;
before(async () => {
  zip = await JSZip.loadAsync(fs.readFileSync(apk));
  browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--disable-background-networking']
  });
});
after(async () => {
  if (browser) await browser.close();
});
const market = (rate, date = '2026-12-28') => [{
  base: 'EUR',
  quote: 'VND',
  rate,
  date
}];
const initial = process.env.VIRTA_FIXTURE ? JSON.parse(fs.readFileSync(process.env.VIRTA_FIXTURE, 'utf8')) : market(27770);

// Load the files from the signed APK and replace only the network and Android boundaries.
async function run(t, offline = false, width = 393, day = '2026-12-28') {
  const ctx = await browser.newContext({
    locale: 'fi-FI',
    timezoneId: 'Asia/Ho_Chi_Minh',
    isMobile: true,
    hasTouch: true,
    viewport: {
      width,
      height: 820
    }
  });
  const p = await ctx.newPage(),
    error = [],
    api = {
      payload: initial,
      count: 0
    };
  p.setDefaultTimeout(4000);
  p.on('pageerror', e => error.push(e.message + ' ' + e.stack?.slice(0, 320)));
  p.on('console', m => {
    if (m.type() === 'error' && m.text().includes('Content Security')) error.push(m.text());
  });
  const setDate = d => p.clock.setFixedTime(new Date(d + 'T10:00:00Z'));
  await setDate(day);
  await ctx.route('**/*', async r => {
    const u = new URL(r.request().url()),
      filepath = 'assets' + u.pathname;
    if (u.origin !== url) {
      error.push(u.origin);
      return r.abort();
    }
    if (u.pathname === '/fx/eur') {
      api.count++;
      if (api.payload === null) return r.fulfill({
        status: 503,
        body: 'Unavailable'
      });
      return r.fulfill({
        json: api.payload
      });
    }
    if (!zip.file(filepath)) return r.fulfill({
      status: 404
    });
    const body = await zip.file(filepath).async('nodebuffer');
    return r.fulfill({
      body,
      contentType: filepath.endsWith('.html') ? 'text/html; charset=utf-8' : filepath.endsWith('.css') ? 'text/css' : 'application/javascript',
      headers: {
        'Content-Security-Policy': policy
      }
    });
  });
  t.after(async () => {
    await ctx.close();
    assert.deepEqual(error, []);
  });
  const idle = () => p.waitForFunction(() => window.document.querySelector('.phoneNav') && !rateJob);
  const tap = s => p.locator(s + ':visible').first().click();
  const act = k => tap('[data-do="' + k + '"]'),
    q = k => tap('[data-q="' + k + '"]');
  const cost = async (pay = 'Käteinen') => {
    await act('new');
    await q('fx');
    await p.fill('#fxSearch', 'viet');
    await tap('[data-fx="VND"]');
    await q('pay:' + pay);
    for (const n of ['6', '0', 'extra', 'cat:8']) await q(n);
  };
  const state = () => p.evaluate(() => ({
    day: dstr(todayDay),
    rows,
    left: stats().todayLeft,
    month: plans.month,
    rate: rates.VND.rate,
    checked: lastCheck,
    status: currentStatus('VND'),
    spent: stats().spent
  }));
  await ctx.setOffline(offline);
  await p.goto(url + '/index.html');
  await idle();
  return {
    ctx,
    p,
    api,
    tap,
    act,
    q,
    cost,
    state,
    idle,
    setDate
  };
}
async function switchProfile(p, act) {
  if (!await p.locator('[data-do="profile"]:visible').count()) await act('settings');
  await act('profile');
}

test('Lentotila heti ensiavauksesta, uusi osto ja uudelleenavaus', async t => {
  const {
    p,
    state,
    api,
    cost,
    idle
  } = await run(t, true);
  const start = await state();
  assert.equal(start.day, '2026-12-28');
  assert.equal(start.rows.length, 0);
  assert.equal(start.left, 0);
  assert.match(start.status, /Ei verkkoyhteyttä/);
  await p.screenshot({
    path: 'build/home.png'
  });
  await cost();
  await p.reload();
  await idle();
  const s = await state();
  assert.equal(api.count, 0);
  assert.equal(s.rows.length, 1);
  assert.equal(s.rows[0].amount, 60000);
  assert.equal(s.rows[0].cur, 'VND');
  assert.equal(s.rows[0].eur, 216);
  assert.equal(s.spent, 216);
  assert.match(await p.innerText('.monthAmount'), /2,16/);
});
test('Päiväkurssi, katko, virheelliset kurssit, seuraava päivä ja yhteyden paluu', async t => {
  const {
    p,
    ctx,
    state,
    api,
    cost,
    idle,
    setDate,
    act,
    tap
  } = await run(t);
  assert.equal(api.count, 1);
  assert.ok((await state()).checked);
  await cost('Kortti');
  await act('dismiss');
  await act('settings');
  await act('fx');
  api.payload = market(30000);
  const refresh = async () => {
    await tap('#fxRefresh');
    await idle();
  };
  await refresh();
  assert.equal((await state()).rate, 30000);
  for (const payload of [null, market(0), market(31000, '2026-12-27'), market(40000, '2030-01-01'), [...market(28000), ...market(32000)]]) {
    api.payload = payload;
    await refresh();
    assert.equal((await state()).rate, 30000);
    assert.match((await state()).status, /epäonnistui/);
  }
  await tap('#fxBack');
  if (await p.locator('#panel[open]').count()) await act('close');
  await ctx.setOffline(true);
  await p.reload();
  await idle();
  assert.equal((await state()).rate, 30000);
  await cost('Kortti');
  await setDate('2027-01-02');
  await p.evaluate(() => window.virtaResume());
  await idle();
  assert.match((await state()).status, /yli 3 päivää/);
  api.payload = market(25000, '2027-01-02');
  await ctx.setOffline(false);
  await p.waitForFunction(() => rates.VND.rate === 25000);
  await idle();
  await cost('Kortti');
  const s = await state();
  assert.deepEqual(s.rows.map(r => r.eur), [216, 200, 240]);
  assert.equal(s.day, '2027-01-02');
  assert.equal(s.rows.reduce((total,row) => total + row.eur, 0), 656);
  assert.equal(s.spent, 240);
  assert.equal(await p.evaluate(() => stats('month').spent), 240);
  await setDate('2027-01-03');
  api.payload = market(29000, '2027-01-03');
  await p.evaluate(() => window.virtaResume());
  await idle();
  assert.equal((await state()).rate, 29000);
});
test('Käteiselle oma kurssi, kortille viitekurssi ja toteutunut veloitus', async t => {
  const {
    p,
    state,
    act,
    tap,
    cost,
    idle
  } = await run(t);
  await act('settings');
  await act('fx');
  await tap('[data-code="VND"]');
  await p.fill('#fxRate', '25000');
  await p.fill('#fxAmount', '60000');
  assert.match(await p.textContent('#fxResult'), /2,40/);
  await tap('#fxForm .primary');
  if (await p.locator('#panel[open]').count()) await act('close');
  await cost();
  await act('dismiss');
  await cost('Kortti');
  await act('dismiss');
  assert.deepEqual((await state()).rows.map(r => r.eur), [240, 216]);
  await act('edit:2');
  await p.fill('#actual', '2.29');
  await p.fill('#desc', 'Phở & kahvi');
  await tap('#entryForm .primary');
  await p.reload();
  await idle();
  const s = await state();
  assert.equal(s.spent, 469);
  assert.equal(s.rows[1].confirmed, true);
  assert.equal(s.rows[1].amount, 60000);
  assert.equal(s.rows[1].name, 'Phở & kahvi');
  assert.equal(s.rows[1].rate, 27770);
  await p.screenshot({
    path: 'build/purchases.png'
  });
  await act('settings');
  await switchProfile(p, act);
  assert.ok((await state()).rows.length > 20);
  await act('settings');
  await tap('#panel [data-do="profile"]');
  assert.deepEqual((await state()).rows, s.rows);
});
test('Karkauskuukauden budjetti ja puhelimen takaisin-toiminto', async t => {
  const {
    p,
    act,
    state,
    tap,
    idle
  } = await run(t, true, 360, '2028-02-29');
  assert.equal((await state()).month.duration, 29);
  await tap('.monthAmount[data-do="plan"]');
  await p.fill('#budget', '720');
  assert.equal(await p.locator('#tripStart, #tripEnd').count(), 0);
  await tap('#planForm .primary');
  await p.reload();
  await idle();
  assert.equal((await state()).month.duration, 29);
  assert.equal((await state()).left, 72000);
  const back = () => p.evaluate(() => window.virtaBack());
  await act('new');
  assert.equal(await back(), true);
  for (const route of ['analysis', 'budgets', 'goals']) {
    if (route === 'goals') await act('go:budgets');
    await act('go:' + route);
    if (route === 'goals') await act('goaltab:cash');
    assert.match(await p.innerText('.mobilehead'), /Helmikuu 2028/);
    assert.doesNotMatch(await p.innerText('main'), /NaN|undefined|Infinity/);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), route);
    assert.equal(await back(), true);
  }
  assert.equal(await back(), false);
});
test('Excel-vienti lentotilassa, käyttäjän peruutus ja uuden viennin sisältö', async t => {
  const {
    p,
    act,
    cost
  } = await run(t, true);
  await cost();
  await act('settings');
  await act('export');
  await p.evaluate(() => {
    const channel = new MessageChannel();
    window.exported = [];
    channel.port1.onmessage = e => {
      exported.push(JSON.parse(e.data));
      channel.port1.postMessage(exported.length === 1 ? 'cancel' : 'saved');
    };
    window.postMessage('virta:export', location.origin, [channel.port2]);
  });
  await act('xlsx:month');
  await p.waitForFunction(() => exported.length === 1);
  await p.waitForFunction(() => document.querySelector('[data-do="xlsx:month"]')?.disabled === false);
  await act('xlsx:month');
  await p.waitForFunction(() => exported.length === 2 && !document.querySelector('dialog').open);
  const data = await p.evaluate(() => exported[1]);
  assert.match(data.name, /^Virta-Joulukuu-2026-12-28\.xlsx$/);
  const bytes = Buffer.from(data.b64, 'base64'),
    book = await JSZip.loadAsync(bytes);
  const sheet = await book.file('xl/worksheets/sheet2.xml').async('text');
  assert.match(sheet, /60000/);
  assert.match(sheet, /VND/);
  assert.match(sheet, /27770/);
  assert.match(sheet, />2\.16</);
  assert.match(sheet, /Frankfurter/);
  fs.writeFileSync('build/check.xlsx', bytes);
  const classes = fs.mkdtempSync(path.resolve('build/book-test-'));
  const android = path.join(sdk, 'platforms', 'android-36', 'android.jar');
  const dir = 'src/fi/virta/kulut/';
  execFileSync(java('javac'), ['--release', '8', '-Xlint:-options', '-classpath', android, '-encoding', 'UTF-8', '-d', classes, dir + 'ExcelSave.java', dir + 'LocalClient.java', 'tests/WorkbookTest.java'], {
    windowsHide: true
  });
  execFileSync(java('java'), ['-ea', '-cp', classes + path.delimiter + android, 'fi.virta.kulut.WorkbookTest', 'xlsx'], {
    input: data.b64 + '\n',
    windowsHide: true
  });
});
test('Tallennetun maksutavan korjaus ja muuttumaton historiallinen kurssi', async t => {
  const {
    p,
    state,
    act,
    tap,
    cost,
    api,
    idle
  } = await run(t);
  await act('settings');
  await act('fx');
  await tap('[data-code="VND"]');
  await p.fill('#fxRate', '25000');
  await tap('#fxForm .primary');
  if (await p.locator('#panel[open]').count()) await act('close');
  await cost();
  await act('dismiss');
  await act('edit:1');
  await p.selectOption('#pay', 'Kortti');
  await tap('#entryForm .primary');
  assert.equal((await state()).rows[0].eur, 216);
  await act('dismiss');
  await act('settings');
  await act('fx');
  api.payload = market(30000);
  await tap('#fxRefresh');
  await idle();
  await tap('#fxBack');
  if (await p.locator('#panel[open]').count()) await act('close');
  await act('edit:1');
  await p.fill('#desc', 'Kahvi');
  await tap('#entryForm .primary');
  const saved = (await state()).rows[0];
  assert.equal(saved.eur, 216);
  assert.equal(saved.rate, 27770);
  await act('dismiss');
  await act('edit:1');
  await p.selectOption('#pay', 'Käteinen');
  await tap('#entryForm .primary');
  assert.equal((await state()).rows[0].eur, 240);
});
test('Kirjoitusvirhe ei hävitä kirjausta näkymän vaihdossa', async t => {
  const {
    p,
    state,
    act,
    cost
  } = await run(t, true);
  await p.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('Full', 'QuotaExceededError');
    };
  });
  await cost();
  assert.match(await p.innerText('#storageNote'), /Tallennus/);
  await act('settings');
  await switchProfile(p, act);
  assert.equal((await state()).rows.length, 1);
  assert.equal(await p.evaluate(() => isDemo), false);
  assert.match(await p.innerText('body'), /Exceliin/);
});
test('Yhteyden palatessa kurssi tarkistetaan myös saman päivän aikana', async t => {
  const {
    ctx,
    p,
    api,
    state,
    idle
  } = await run(t);
  await ctx.setOffline(true);
  await p.waitForFunction(() => !navigator.onLine);
  api.payload = market(28500);
  await ctx.setOffline(false);
  await p.waitForFunction(() => navigator.onLine);
  await idle();
  await p.waitForTimeout(100);
  assert.equal((await state()).rate, 28500);
  assert.equal(api.count, 2);
});
test('Päättyneen kuukauden toteuma, päivien määrä ja Excelin ennuste', async t => {
  const {
    p,
    act,
    state,
    tap,
    cost,
    setDate
  } = await run(t, true);
  await cost('Kortti');
  await setDate('2026-12-29');
  await p.evaluate(() => window.virtaResume());
  await cost('Kortti');
  await setDate('2027-01-03');
  await p.evaluate(() => window.virtaResume());
  await act('period');
  await act('month:2026-12');
  assert.equal((await state()).spent, 432);
  assert.deepEqual(await p.evaluate(() => [stats().done, stats().left, stats().forecast, exportData('month').forecast]), [31, 0, 432, '–']);
  assert.match(await p.innerText('.mobilehead'), /Joulukuu/);
  assert.doesNotMatch(await p.innerText('main'), /NaN|undefined|Infinity|Tänään käytettävissä/);
});
test('Sama kurssi näyttää tarkistusajan, valuutan vaihto ja euromäärä säilyvät', async t => {
  const {
    p,
    state,
    act,
    tap,
    idle,
    q,
    api,
    ctx
  } = await run(t);
  await act('settings');
  await act('fx');
  await tap('#fxRefresh');
  await idle();
  assert.match(await p.textContent('#fxSync'), /Tarkistettu .*klo 17\.00\.00/);
  assert.equal(api.count, 2);
  await p.selectOption('#fxCode', 'USD');
  await p.fill('#fxAmount', '100');
  const estimate = await p.textContent('#fxResult');
  assert.match(estimate, /^\d+,\d{2}$/);
  await tap('#fxReverse');
  await tap('#fxReverse');
  assert.equal(Number((await p.inputValue('#fxAmount')).replace(',', '.')), 100);
  await tap('#fxForm .primary');
  if (await p.locator('#panel[open]').count()) await act('close');
  await ctx.setOffline(true);
  await p.reload();
  await idle();
  await act('new');
  assert.match(await p.innerText('.q-fx'), /EUR/);
  for (const key of ['4', 'extra', '5', '0', 'cat:8']) await q(key);
  const row = (await state()).rows[0];
  assert.equal(row.eur, 450);
  assert.equal(row.cur, 'EUR');
});

const month = (t, width = 393, date = '2026-12-28') => run(t, true, width, date);
test('Arki avautuu kuukauteen euroissa, myös ilman budjettia', async t => {
  const {p, act, q, state} = await month(t);
  assert.match(await p.innerText('.mobilehead'), /Joulukuu/);
  assert.deepEqual(await p.locator('.phoneNav span').allTextContents(), ['Koti', 'Analyysi', 'Tapahtumat', 'Budjetti']);
  assert.doesNotMatch(await p.innerText('main'), /Vietnam|1.550|800.€|ylitys/i);
  await p.screenshot({path:'build/empty.png'});
  await act('new');
  for (const key of ['1','2','extra','5','0','cat:8']) await q(key);
  const r = (await state()).rows[0];
  assert.deepEqual([r.cur,r.eur,r.trip],['EUR',1250,false]);
  assert.match(await p.innerText('main'), /Ruokakauppa/);
  assert.doesNotMatch(await p.innerText('#toast'), /ylittyi/);
});

test('Kuukauden käyttövara, vuokran eräpäivä ja Excel täsmäävät myös ilman verkkoa', async t => {
  const {p, act, tap, idle, setDate, state} = await month(t);
  for (const [action, amount] of [['income', '2800'], ['move:saving', '300'], ['move:invest', '200']]) {
    await act('go:budgets');
    if (action !== 'income') await act('budgetTab:savings');
    await act(action);
    await p.fill('#raw', amount);
    await tap('#entryForm .primary');
    await act('dismiss');
  }
  await act('go:budgets');
  await act('budgetTab:bills');
  await act('bill:new');
  await p.fill('#billName', 'Vuokra');
  await p.fill('#billAmount', '1650');
  await p.selectOption('#billCat', '6');
  await p.selectOption('#billDay', '31');
  await tap('#billForm .primary');
  await act('dismiss');
  await act('go:home');
  const left = () => p.innerText('.monthAmount strong');
  assert.match(await left(), /650,00/);
  assert.equal((await state()).spent, 0);
  assert.match(await p.innerText('main'), /Tulevat kuukausimenot/);
  await setDate('2026-12-31');
  await p.evaluate(() => window.virtaResume());
  await idle();
  await p.reload();
  await idle();
  assert.match(await left(), /650,00/);
  assert.equal((await state()).spent, 165000);
  const bytes = await p.evaluate(async () => {
    const file = await makeWorkbook(exportData('month'));
    return Array.from(new Uint8Array(await file.arrayBuffer()));
  });
  const workbook = await JSZip.loadAsync(Buffer.from(bytes));
  const summary = await workbook.file('xl/worksheets/sheet1.xml').async('string');
  for (const [cell, value] of Object.entries({B9: 2800, C9: 1650, D9: 300, E9: 200, F9: 650})) {
    assert.ok(summary.includes('r="' + cell + '"') &&
      summary.split('r="' + cell + '"')[1].split('</c>')[0].includes('<v>' + value + '</v>'), cell);
  }
  await setDate('2027-02-28');
  await p.reload();
  await idle();
  await act('go:budgets');
  await act('budgetTab:bills');
  await act('bill:edit:0');
  await act('bill:stop:0');
  await act('bill:confirm:0');
  await setDate('2027-03-31');
  await p.reload();
  await idle();
  assert.equal((await state()).rows.filter(r => r.name === 'Vuokra').length, 3);
  assert.equal((await state()).spent, 0);
});

test('Oma luokka ja summa säilyvät. Tapahtumalajin vaihto ja esimerkit toimivat erillään', async t => {
  const {p, act, tap, q, state, idle} = await month(t, 320);
  await act('new');
  await q('2');
  await q('4');
  await q('allCats');
  await q('newCat');
  await p.fill('#qCatName', '  RUOKAKAUPPA  ');
  await q('addCat');
  assert.match(await p.innerText('#qCatError'), /jo olemassa/);
  await p.fill('#qCatName', 'Harrastukset');
  await q('addCat');
  await tap('.q-cats button:has-text("Harrastukset")');
  await p.reload();
  await idle();
  assert.match(await p.innerText('.legendRow'), /Harrastukset/);
  assert.equal((await state()).spent, 2400);
  await act('new');
  await q('9');
  await p.selectOption('#qKind', 'income');
  assert.equal(await p.inputValue('#raw'), '9');
  await tap('#entryForm .primary');
  await act('dismiss');
  assert.match(await p.innerText('.monthAmount'), /Alijäämä/);
  await act('settings');
  await tap('#panel [data-do="profile"]');
  await act('new');
  assert.doesNotMatch(await p.innerText('.q-cats'), /Harrastukset/);
  await p.evaluate(() => window.virtaBack());
  await switchProfile(p, act);
  assert.equal((await state()).rows.length, 2);
  assert.match(await p.innerText('.legendRow'), /Harrastukset/);
});

test('Vanhat tapahtumat, alkuperäinen kurssi ja omat rajat säilyvät 0.1.0-päivityksessä', async t => {
  const {p, act, q, state, idle} = await month(t);
  const limits = [20000, 9000, 13000, 8000, 20000, 10000];
  const purchase = {id: 1, day: -3, kind: 'cost', name: 'Phở', amount: 60000,
    eur: 216, cur: 'VND', rate: 27770, cat: 0, pay: 'Kortti', trip: true,
    fixed: false, confirmed: false, fxSource: 'Frankfurter', fxDate: '2026-12-28'};
  const old = {
    todayDay: -3, nextId: 1, context: 'trip', rows: [purchase],
    plans: {
      trip: {start: -3, duration: 30, budget: 80000, reserved: 0, limits},
      month: {budget: 120000, reserved: 0, limits}
    },
    goal: {saving: 0, invest: 0}, challenge: {}, fxRates: {},
    lastCurrency: {trip: 'VND', month: 'EUR'}, lastPay: {trip: 'Käteinen', month: 'Kortti'},
    fxForeign: {trip: 'VND', month: 'EUR'}
  };
  await p.evaluate(data => localStorage.setItem('virta.fi.own.v1', JSON.stringify(data)), old);
  await p.reload();
  await idle();
  assert.match(await p.innerText('.mobilehead'), /Joulukuu/);
  assert.equal((await state()).month.budget, 120000);
  assert.deepEqual((await state()).month.limits.slice(0, 6), limits);
  await act('new');
  await q('4');
  await q('allCats');
  await q('cat:14');
  await p.reload();
  await idle();
  const saved = await state();
  assert.deepEqual(saved.rows.find(r => r.id === 1), purchase);
  assert.equal(saved.spent, 616);
  await act('period');
  assert.doesNotMatch(await p.innerText('#panel'), /Vietnam|Matka/);
  await act('month:2026-12');
  assert.equal((await state()).spent, 616);
});

test('Kapean näytön etusivu, pikakirjaus ja analyysi', async t => {
  const {p, act, q} = await month(t);
  await switchProfile(p, act);
  const check = async name => {
    await p.setViewportSize({width: 393, height: 820});
    await p.screenshot({path: 'build/month-' + name + '.png', animations: 'disabled'});
    for (const width of [320, 360, 393]) {
      await p.setViewportSize({width, height: 740});
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name + width);
      assert.doesNotMatch(await p.innerText('main'), /NaN|undefined|Infinity/);
    }
  };
  await check('home');
  await act('new');
  for (const key of ['1','2','extra','5','0']) await q(key);
  await check('entry');
  const amount = await p.locator('.q-amount').boundingBox();
  const header = await p.locator('#panel .modalhead').boundingBox();
  assert.ok(amount.y >= header.y + header.height - 1, 'Summa jää otsikon alle');
  await p.evaluate(() => window.virtaBack());
  await act('go:analysis');
  await check('insights');
  await act('insight:500');
  assert.match((await p.innerText('.savingExample output')).replace(/\s/g, ''), /1825/);
  await act('go:budgets');
  await check('budget');
});

test('Koskemattoman 0.1.0-profiilin esimerkkirajat eivät näy omina rajoina', async t => {
  const {p, state, idle} = await month(t);
  await p.evaluate(() => {
    const key = 'virta.fi.own.v1';
    const old = JSON.parse(localStorage.getItem(key));
    delete old.schema;
    delete old.bills;
    delete old.customNames;
    old.plans.trip.limits.length = 6;
    old.plans.month.budget = 155000;
    old.plans.month.limits = [33000, 15000, 17000, 13000, 78000, 8000];
    localStorage.setItem(key, JSON.stringify(old));
  });
  await p.reload();
  await idle();
  assert.equal((await state()).month.budget, 0);
  assert.ok((await state()).month.limits.every(limit => limit === 0));
});

test('Etusivun kaikki luokat sisältävät myös kiinteät kulut vanhasta rajauksesta riippumatta', async t => {
  const {p, act, tap} = await month(t);
  await switchProfile(p, act);
  await act('go:analysis');
  await act('mode:variable');
  await act('go:home');
  const total = await p.innerText('.ring b');
  await act('go:analysis');
  assert.equal(await p.innerText('.ring b'), total);
});

test('Esimerkkiviikon lasku toteutuu kerran ja palautus poistaa väliaikaisen suodattimen', async t => {
  const {p, act, q, tap, state} = await month(t);
  await switchProfile(p, act);
  await act('go:budgets');
  await act('budgetTab:bills');
  await act('bill:new');
  await p.fill('#billName', 'Testilasku');
  await p.fill('#billAmount', '25,60');
  await p.selectOption('#billDay', '28');
  await tap('#billForm .primary');
  await act('dismiss');
  await act('budgetTab:summary');
  await act('go:goals');
  await act('experiment');
  await tap('#testForm .primary');
  await act('previewWeek');
  await act('advance');
  const testBills = async () => (await state()).rows.filter(row => row.name === 'Testilasku');
  assert.equal((await testBills()).length, 1);
  await act('new');
  await q('allCats');
  await q('newCat');
  await p.fill('#qCatName', 'Tilapäinen');
  await q('addCat');
  await p.evaluate(() => window.virtaBack());
  await act('go:history');
  await p.selectOption('#filterCat', {label: 'Tilapäinen'});
  await act('rollback');
  await act('restore');
  assert.equal((await testBills()).length, 0);
  assert.match(await p.innerText('main'), /Phở/);
});

test('Kuukausibudjetin osiot ja hakurajausten nollaus toimivat puhelimella', async t => {
  const {p, act, tap} = await month(t);
  await act('go:budgets');
  assert.deepEqual(await p.locator('.budgetTabs button').allTextContents(), ['Tilanne', 'Rajat', 'Laskut', 'Säästöt']);
  for (const [tab, action] of [['limits','plan'],['bills','bill:new'],['savings','goalset']]) {
    await act('budgetTab:' + tab);
    assert.ok(await p.locator('main [data-do="' + action + '"]').first().isVisible());
  }
  await act('go:history');
  await p.fill('#search', 'viet');
  await p.selectOption('#filterKind', 'income');
  await act('clear');
  assert.equal(await p.inputValue('#filterKind'), 'any');
  assert.equal(await p.inputValue('#search'), '');
  await act('settings');
  await tap('#panel [data-do="profile"]');
  await act('go:history');
  await p.fill('#search', 'VND');
  assert.ok(await p.locator('#list .transaction').count() > 0);
  assert.match(await p.innerText('#list'), /₫|VND/);
  await p.selectOption('#filterKind', 'saving');
  assert.match(await p.innerText('.listTotal'), /Säästöt/);
  await p.selectOption('#filterCat', '0');
  assert.equal(await p.inputValue('#filterKind'), 'cost');
  assert.ok(await p.locator('.dayHeading').count() > 0);
});

test('Yksi kuukausi ja omat etusivun valinnat säilyvät myös offline-tilassa', async t => {
  const {act, p, idle} = await month(t);
  await act('period');
  assert.match(await p.innerText('#panel'), /Valitse kuukausi/);
  assert.doesNotMatch(await p.innerText('#panel'), /[Mm]atka|Vietnam/);
  await act('month:2026-11');
  assert.match(await p.innerText('.mobilehead'), /Marraskuu/);
  await act('period');
  await act('month:2026-12');
  await switchProfile(p, act);
  assert.ok(await p.locator('main [data-do^="edit:"]').count());
  await act('overview:custom');
  await act('overview:toggle:recent');
  await act('close');
  assert.equal(await p.locator('main [data-do^="edit:"]').count(), 0);
  await p.reload();
  await idle();
  await switchProfile(p, act);
  assert.equal(await p.locator('main [data-do^="edit:"]').count(), 0);
  await act('overview:custom');
  await act('overview:defaults');
  await act('close');
  assert.ok(await p.locator('main [data-do^="edit:"]').count());
});

test('Historiakuukauden uusi kirjaus ei muuta nykykuun varausta tai raportin päivää', async t => {
  const {act, p, q, tap, idle, state} = await month(t, 360, '2028-03-03');
  await act('settings');
  await tap('#panel [data-do="plan"]');
  await p.fill('#reserved', '37.25');
  await tap('#planForm .primary');
  await act('period');
  await act('month:2028-02');
  await act('new');
  for (const key of ['1','2','cat:8']) await q(key);
  assert.equal((await state()).spent, 1200);
  const report = await p.evaluate(() => annualData());
  assert.equal(report.today, '2028-03-03');
  assert.equal(report.rows[0].date, '2028-02-29');
  assert.equal(report.reserved, 37.25);
  await p.reload();
  await idle();
  assert.equal((await state()).spent, 0);
  assert.match(await p.innerText('.mobilehead'), /Maaliskuu/);
});

test('Esimerkkitietojen palautuksen jälkeen voi muuttaa kuukausirajaa', async t => {
  const {p, act, tap, state} = await month(t);
  await switchProfile(p, act);
  await act('settings');
  await act('reset');
  await act('resetOK');
  await act('go:budgets');
  await act('plan');
  await p.fill('#budget', '1700');
  await tap('#planForm .primary');
  assert.equal(await p.locator('#panel[open]').count(), 0);
  await act('period');
  await act('month:2026-12');
  assert.equal((await state()).month.reserved, 0);
  await act('period');
  await act('month:2027-01');
  assert.equal((await state()).month.budget, 170000);
});

test('Kuluraja ja varaus kuuluvat valittuun kuukauteen myös vuodenvaihteessa', async t => {
  const {p, act, tap, idle, setDate, state} = await month(t, 360, '2026-12-31');
  const save = async (limit, reserved) => {
    await act('plan');
    await p.fill('#budget', limit);
    await p.fill('#reserved', reserved);
    await tap('#planForm .primary');
  };
  await act('go:budgets');
  await save('400', '37.25');
  assert.equal((await state()).left, 36275);
  await setDate('2027-01-01');
  await p.reload();
  await idle();
  assert.equal((await state()).month.reserved, 0);
  await act('go:budgets');
  await save('500', '25');
  assert.match(await p.innerText('.monthForecast'), /Ennuste näkyy/);
  await act('period');
  await act('month:2026-12');
  assert.equal((await state()).month.budget, 40000);
  assert.match(await p.innerText('.monthForecast'), /Kuukauden toteuma/);
  await act('cash');
  assert.match((await p.innerText('#panel')).replace(/\s+/g,' '), /Muut varaukset 0,00/);
  await act('close');
  await p.reload();
  await idle();
  assert.equal((await state()).month.budget, 50000);
  assert.equal((await state()).month.reserved, 2500);
});
