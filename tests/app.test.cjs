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
    await q('pay:' + pay);
    for (const n of ['6', '0', 'extra', 'cat:0']) await q(n);
  };
  const state = () => p.evaluate(() => ({
    day: dstr(todayDay),
    rows,
    left: stats().todayLeft,
    plan: plans.trip,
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
  assert.equal(start.left, 2666);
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
  assert.equal(s.left, 2450);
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
  assert.equal(s.spent, 656);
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
  await act('fx');
  await p.fill('#fxRate', '25000');
  await p.fill('#fxAmount', '60000');
  assert.match(await p.textContent('#fxResult'), /2,40/);
  await tap('#fxForm .primary');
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
  await act('profile');
  assert.ok((await state()).rows.length > 20);
  await act('settings');
  await tap('#panel [data-do="profile"]');
  assert.deepEqual((await state()).rows, s.rows);
});
test('Jakso, muokattu budjetti, kuukausi ja puhelimen takaisin-toiminto', async t => {
  const {
    p,
    act,
    state,
    tap,
    idle
  } = await run(t, true, 360, '2028-02-29');
  assert.equal((await state()).month.duration, 29);
  await act('plan');
  await p.fill('#budget', '720');
  await p.fill('#tripStart', '2028-02-28');
  await p.fill('#tripEnd', '2028-03-08');
  await tap('#planForm .primary');
  await p.reload();
  await idle();
  assert.equal((await state()).plan.duration, 10);
  assert.equal((await state()).left, 8000);
  const back = () => p.evaluate(() => window.virtaBack());
  await act('new');
  assert.equal(await back(), true);
  for (const route of ['analysis', 'budgets', 'goals']) {
    await act('go:' + route);
    if (route === 'goals') await act('goaltab:cash');
    assert.doesNotMatch(await p.innerText('main'), /NaN|undefined|Infinity|Tammikuu/);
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
  await act('xlsx:trip');
  await p.waitForFunction(() => exported.length === 1);
  await p.waitForFunction(() => document.querySelector('[data-do="xlsx:trip"]')?.disabled === false);
  await act('xlsx:trip');
  await p.waitForFunction(() => exported.length === 2 && !document.querySelector('dialog').open);
  const data = await p.evaluate(() => exported[1]);
  assert.match(data.name, /^Virta-Vietnam-2026-12-28\.xlsx$/);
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
  await act('fx');
  await p.fill('#fxRate', '25000');
  await tap('#fxForm .primary');
  await cost();
  await act('dismiss');
  await act('edit:1');
  await p.selectOption('#pay', 'Kortti');
  await tap('#entryForm .primary');
  assert.equal((await state()).rows[0].eur, 216);
  await act('dismiss');
  await act('fx');
  api.payload = market(30000);
  await tap('#fxRefresh');
  await idle();
  await tap('#fxBack');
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
  await act('profile');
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
test('Päättyneen matkan toteuma, päivien määrä ja Excelin ennuste', async t => {
  const {
    p,
    act,
    state,
    tap,
    cost,
    setDate
  } = await run(t, true);
  await act('plan');
  await p.fill('#tripEnd', '2026-12-29');
  await tap('#planForm .primary');
  await cost('Kortti');
  await setDate('2026-12-29');
  await p.evaluate(() => window.virtaResume());
  await cost('Kortti');
  await setDate('2027-01-03');
  await p.evaluate(() => window.virtaResume());
  await act('period');
  await act('ctx:trip');
  assert.equal((await state()).spent, 432);
  assert.deepEqual(await p.evaluate(() => [stats().done, stats().left, stats().forecast, exportData('trip').forecast]), [2, 0, 432, '–']);
  assert.match(await p.innerText('main'), /Matka päättynyt/);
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
  await ctx.setOffline(true);
  await p.reload();
  await idle();
  await act('new');
  assert.match(await p.innerText('.q-fx'), /USD/);
  await q('cur:EUR');
  for (const key of ['4', 'extra', '5', '0', 'cat:0']) await q(key);
  const row = (await state()).rows[0];
  assert.equal(row.eur, 450);
  assert.equal(row.cur, 'EUR');
});
