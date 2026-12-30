'use strict';

const {test, before, after} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require('playwright');

const origin = 'https://appassets.androidplatform.net';
let browser;
before(async () => {
  browser = await chromium.launch({channel: 'chrome', args: ['--disable-background-networking']});
});
after(async () => browser?.close());

// Keep the report data readable at both Android ports. No network or personal data.
async function open(t) {
  const p = await browser.newPage({
    locale: 'fi-FI', timezoneId: 'Europe/Helsinki', isMobile: true, hasTouch: true,
    viewport: {width: 320, height: 720}, offline: true
  });
  const errors = [];
  p.setDefaultTimeout(4000);
  p.on('pageerror', e => errors.push(e.message));
  t.after(async () => {
    await p.close();
    assert.deepEqual(errors, []);
  });
  await p.clock.setFixedTime(new Date('2026-12-29T12:30:00Z'));
  await p.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) {
      errors.push(url.pathname);
      return route.abort();
    }
    if (url.pathname === '/fx/eur') return route.fulfill({json: []});
    if (url.pathname === '/js/annual.js') return route.fulfill({
      contentType: 'application/javascript',
      body: `async function makeAnnualWorkbook(data) {
        if (window.failNext) {
          window.failNext = false;
          throw new Error('Kirjoitus epäonnistui');
        }
        if (window.holdNext) {
          window.holdNext = false;
          await new Promise(resolve => { window.release = resolve; });
        }
        return new Blob([JSON.stringify(data)]);
      }`
    });
    if (url.pathname === '/favicon.ico') return route.fulfill({status: 204});
    return route.fulfill({path: path.join(__dirname, '../assets', url.pathname)});
  });
  await p.goto(origin + '/index.html');
  const act = name => p.locator('[data-do="' + name + '"]:visible').first().click();
  const purchase = async value => {
    await act('new');
    for (const key of [...value, 'cat:8']) await p.locator('[data-q="' + key + '"]').click();
  };
  const report = async () => {
    await act('settings');
    await p.getByRole('button', {name: /12 kuukauden raportti/}).click();
  };
  return {p, act, purchase, report};
}

const decode = message => JSON.parse(Buffer.from(message.b64, 'base64').toString('utf8'));

async function queued(p, index) {
  const result = await p.waitForFunction(i => commands.filter(m => m.action === 'queue')[i], index);
  return result.jsonValue();
}

async function android(p, initial = {}) {
  await p.evaluate(initial => {
    const channel = new MessageChannel();
    window.commands = [];
    window.pushStateToApp = next => {
      Object.assign(state, next);
      channel.port1.postMessage(JSON.stringify(state));
    };
    const off = {enabled: false, state: 'off', last: 0, key: ''};
    const state = {...off, ...initial};
    channel.port1.onmessage = event => {
      const request = JSON.parse(event.data);
      commands.push(request);
      if (request.action === 'connect') pushStateToApp({enabled: true, state: 'pending'});
      if (request.action === 'disconnect') pushStateToApp(off);
      if (request.action === 'retry') pushStateToApp({state: 'syncing'});
      if (request.action === 'queue' && !window.deferAck) pushStateToApp({key: request.key, state: 'pending'});
      if (request.action === 'status') pushStateToApp({});
    };
    window.postMessage('virta:sync', location.origin, [channel.port2]);
  }, initial);
  await p.waitForFunction(() => commands.some(m => m.action === 'status'));
  return next => p.evaluate(next => pushStateToApp(next), next);
}

test('12 kuukauden raportin voi tallentaa lentotilassa ilman Microsoft-tiliä', async t => {
  const {p, act, purchase} = await open(t);
  await p.evaluate(() => {
    const channel = new MessageChannel();
    channel.port1.onmessage = event => {
      window.saved = JSON.parse(event.data);
      channel.port1.postMessage('saved');
    };
    window.postMessage('virta:export', location.origin, [channel.port2]);
  });
  await purchase('14');
  await act('settings');
  await p.click('#panel [data-do="plan"]');
  await p.fill('#reserved', '62.50');
  await p.click('#planForm .primary');
  await act('settings');
  await act('export');
  await p.getByRole('button', {name: /12 kuukauden raportti/}).click();
  await p.getByRole('button', {name: /Tallenna puhelimeen/}).click();
  await p.waitForFunction(() => window.saved && !document.querySelector('dialog').open);
  const saved = await p.evaluate(() => window.saved);
  const data = decode(saved);
  assert.equal(saved.name, 'Virta-12kk.xlsx');
  assert.equal(data.generated, '29.12.2026 14.30');
  assert.equal(data.today, '2026-12-29');
  assert.equal(data.reserved, 62.50);
  assert.deepEqual(data.rows.map(row => row.eur), [14]);
});

test('OneDrive kertoo yhteyden tilan, viimeisen onnistumisen ja katkaisun vaikutukset', async t => {
  const {p, report} = await open(t);
  const push = await android(p);
  const button = name => p.getByRole('button', {name, exact: true}).click();
  const visible = pattern => p.locator('#panel').getByText(pattern).first().waitFor();
  await report();
  await button('Yhdistä OneDriveen');
  await queued(p, 0);
  await visible(/Odottaa verkkoyhteyttä/);
  await visible(/Lähetys jatkuu automaattisesti/);
  assert.equal(await p.getByRole('button', {name: 'Yritä uudelleen'}).count(), 0);
  await p.context().setOffline(false);
  await visible(/Odottaa lähetystä/);
  await p.context().setOffline(true);
  await visible(/Odottaa verkkoyhteyttä/);
  await p.context().setOffline(false);
  await visible(/Odottaa lähetystä/);
  await push({state: 'error'});
  await visible(/Päivitys epäonnistui/);
  await button('Yritä uudelleen');
  await visible(/Päivitetään/);
  await push({state: 'synced', last: Date.parse('2026-12-29T12:31:00Z')});
  await visible(/Ajan tasalla/);
  await visible(/29\.12\.2026 14\.31/);
  await push({state: 'auth', enabled: false});
  await button('Yhdistä uudelleen');
  await button('Katkaise yhteys');
  await visible(/OneDrivessa oleva tiedosto/);
  await button('Vahvista katkaisu');
  await visible(/Ei yhdistetty/);
  assert.deepEqual(await p.evaluate(() => commands.map(m => m.action).filter(a => !['status', 'queue'].includes(a))),
    ['connect', 'retry', 'connect', 'disconnect']);
});

test('Yhdistäminen, uusi kirjaus, korjaus ja poisto päivittävät koko raportin myös ilman verkkoa', async t => {
  const {p, act, purchase, report} = await open(t);
  await android(p);
  await purchase('15');
  await report();
  assert.equal(await p.evaluate(() => commands.some(m => m.action === 'queue')), false);
  await p.getByRole('button', {name: 'Yhdistä OneDriveen'}).click();
  const first = await queued(p, 0);
  assert.deepEqual(decode(first).rows.map(r => r.eur), [15]);
  assert.match(first.key, /^[a-f0-9]{64}$/);
  await act('close');
  await purchase('3');
  const added = await queued(p, 1);
  assert.deepEqual(decode(added).rows.map(r => r.eur), [15, 3]);
  assert.notEqual(added.key, first.key);
  await act('edit:1');
  await p.fill('#raw', '11');
  await p.click('#entryForm .primary');
  assert.deepEqual(decode(await queued(p, 2)).rows.map(r => r.eur), [11, 3]);
  await act('edit:1');
  await act('delete:1');
  await act('confirm:1');
  assert.deepEqual(decode(await queued(p, 3)).rows.map(r => r.eur), [3]);
  await act('edit:2');
  await act('delete:2');
  await act('confirm:2');
  assert.deepEqual(decode(await queued(p, 4)).rows, []);
});

test('Hitaasti valmistuva raportti ei korvaa uudempaa kirjausta', async t => {
  const {p, purchase} = await open(t);
  await android(p, {enabled: true, state: 'pending'});
  await queued(p, 0);
  await p.evaluate(() => { window.holdNext = true; });
  await purchase('2');
  await p.waitForFunction(() => window.release);
  await purchase('8');
  await p.evaluate(() => window.release());
  await purchase('4');
  const messages = await p.waitForFunction(() => {
    const queued = commands.filter(m => m.action === 'queue');
    return queued.length >= 3 && queued;
  });
  const versions = (await messages.jsonValue()).map(m => decode(m).rows.map(r => r.eur));
  assert.deepEqual(versions, [[], [2, 8], [2, 8, 4]]);
});

test('Kumoa palauttaa raportin, vaikka uuden kirjauksen kuittaus viivästyisi', async t => {
  const {p, act, purchase} = await open(t);
  await android(p, {enabled: true, state: 'pending'});
  const first = await queued(p, 0);
  await p.evaluate(() => { window.deferAck = true; });
  await purchase('2');
  await queued(p, 1);
  await act('undo');
  assert.equal((await queued(p, 2)).key, first.key);
});

test('Esimerkit pysyvät erillään, vaikka yhteys valmistuu esimerkkinäkymässä', async t => {
  const {p, act, purchase} = await open(t);
  const push = await android(p);
  await purchase('41');
  await act('settings');
  await act('profile');
  await push({enabled: true, state: 'pending'});
  await purchase('8');
  await act('settings');
  assert.doesNotMatch(await p.innerText('#panel'), /OneDrive/);
  await act('export');
  assert.doesNotMatch(await p.innerText('#panel'), /OneDrive/);
  await act('close');
  assert.equal(await p.evaluate(() => commands.some(m => m.action === 'queue')), false);
  await act('profile');
  assert.deepEqual(decode(await queued(p, 0)).rows.map(r => r.eur), [41]);
});

test('Uudelleenavaus ja teema eivät lähetä samaa raporttia uudelleen, kuun vaihde päivittää sen', async t => {
  const {p, act, purchase} = await open(t);
  await purchase('41');
  await android(p, {enabled: true, state: 'pending'});
  const {key} = await queued(p, 0);
  await p.clock.setFixedTime(new Date('2026-12-29T17:00:00Z'));
  await p.reload();
  await android(p, {enabled: true, state: 'synced', key});
  await act('settings');
  await act('theme');
  await act('close');
  await p.clock.setFixedTime(new Date('2027-01-01T10:00:00Z'));
  await p.evaluate(() => window.virtaResume());
  const report = decode(await queued(p, 0));
  assert.equal(report.today, '2027-01-01');
  assert.deepEqual(report.rows.map(r => r.eur), [41]);
});

test('Vioittunutta tallennusta ei korvata tyhjällä raportilla puhelimessa eikä OneDrivessa', async t => {
  const {p, report} = await open(t);
  for (const raw of ['{', '']) {
    await p.evaluate(value => localStorage.setItem('virta.fi.own.v1', value), raw);
    await p.reload();
    await android(p, {enabled: true, state: 'synced', key: 'a'.repeat(64)});
    await report();
    assert.match(await p.innerText('#panel'), /lukeminen epäonnistui/);
    assert.doesNotMatch(await p.innerText('#panel'), /Ajan tasalla/);
    assert.equal(await p.evaluate(() => commands.some(m => m.action === 'queue')), false);
    assert.equal(await p.evaluate(() => localStorage.getItem('virta.fi.own.v1')), raw);
  }
});

test('Paikallisen tallennuksen epäonnistuessa kirjausta ei lähetetä OneDriveen', async t => {
  const {p, purchase, report} = await open(t);
  await android(p, {enabled: true, state: 'pending'});
  await queued(p, 0);
  await p.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException('Full', 'QuotaExceededError'); };
  });
  await purchase('43');
  await report();
  assert.match(await p.innerText('#panel'), /Päivitys keskeytetty/);
  assert.equal(await p.evaluate(() => commands.filter(m => m.action === 'queue').length), 1);
});

test('Jos raportin luonti keskeytyy, käyttäjä voi yrittää uudelleen lähettämättä vanhaa raporttia', async t => {
  const {p, report, purchase} = await open(t);
  await android(p, {enabled: true, state: 'pending'});
  await queued(p, 0);
  await p.evaluate(() => { window.failNext = true; });
  await purchase('3');
  await report();
  await p.getByText('Raportin luonti epäonnistui').waitFor();
  await p.getByRole('button', {name: 'Yritä uudelleen'}).click();
  assert.deepEqual(decode(await queued(p, 1)).rows.map(r => r.eur), [3]);
  assert.equal(await p.evaluate(() => commands.some(m => m.action === 'retry')), false);
});

test('Jos Android hylkää uuden tiedoston, uudelleenyritys muodostaa tuoreen raportin', async t => {
  const {p, report, purchase} = await open(t);
  const push = await android(p, {enabled: true, state: 'pending'});
  const first = await queued(p, 0);
  await p.evaluate(() => { window.deferAck = true; });
  await purchase('32');
  const failed = await queued(p, 1);
  await push({state: 'error', key: first.key});
  await p.evaluate(() => { window.deferAck = false; });
  await p.clock.setFixedTime(new Date('2026-12-29T13:00:00Z'));
  await report();
  await p.getByRole('button', {name: 'Yritä uudelleen'}).click();
  const retry = await queued(p, 2);
  assert.equal(retry.key, failed.key);
  assert.equal(decode(retry).generated, '29.12.2026 15.00');
  assert.deepEqual(decode(retry).rows.map(r => r.eur), [32]);
  assert.equal(await p.evaluate(() => commands.some(m => m.action === 'retry')), false);
});
