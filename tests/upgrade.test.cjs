'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const JSZip = require('../assets/lib/jszip.min.js');
const { apk } = require('../tools/config.cjs');

const previous = process.env.VIRTA_PREVIOUS_APK || path.resolve(__dirname, '../build/Virta-2.0.0.apk');
const previous220 = process.env.VIRTA_220_APK || path.resolve(__dirname, '../build/Virta-2.2.0.apk');
const previous230 = process.env.VIRTA_230_APK || path.resolve(__dirname, '../build/Virta-2.3.0.apk');
const current = process.env.VIRTA_CURRENT_APK || apk;
const origin = 'https://appassets.androidplatform.net';
const policy = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; frame-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'";

// Replace the WebView assets while retaining only the browser profile between launches.
async function launch(context, file, day, errors) {
  const zip = await JSZip.loadAsync(fs.readFileSync(file));
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.on('pageerror', e => errors.push(e.message));
  await page.clock.setFixedTime(new Date(day + 'T10:00:00Z'));
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.pathname === '/favicon.ico') return route.fulfill({ status: 204 });
    const asset = url.origin === origin && zip.file('assets' + url.pathname);
    if (!asset) {
      errors.push('Resurssi puuttuu tai verkkopyyntö estettiin: ' + url.pathname);
      return route.abort();
    }
    const contentType = url.pathname.endsWith('.html') ? 'text/html; charset=utf-8'
      : url.pathname.endsWith('.css') ? 'text/css' : 'application/javascript';
    await route.fulfill({
      body: await asset.async('nodebuffer'), contentType,
      headers: { 'Content-Security-Policy': policy, 'Cache-Control': 'no-store' }
    });
  });
  await page.goto(origin + '/index.html');
  await page.locator('.phoneNav').waitFor();
  assert.equal(await page.evaluate(() => navigator.onLine), false);
  const act = name => page.locator('[data-do="' + name + '"]:visible').first().click();
  const press = async (...keys) => {
    for (const key of keys) await page.locator('[data-q="' + key + '"]:visible').first().click();
  };
  const buy = async keys => {
    await act('new');
    await press(...keys);
    await act('dismiss');
  };
  const purchases = () => page.evaluate(() => stats().cost.map(r => ({
    id: r.id, date: dstr(r.day), name: r.name, cat: r.cat, amount: r.amount,
    cur: r.cur, rate: r.rate, eur: r.eur, pay: r.pay, confirmed: r.confirmed
  })));
  return { page, act, press, buy, purchases };
}

async function offlineProfile(t, from) {
  assert.notEqual(path.resolve(from), path.resolve(current), 'Valitse kaksi eri APK-tiedostoa.');
  const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-background-networking'] });
  t.after(() => browser.close());
  return browser.newContext({
    locale: 'fi-FI', timezoneId: 'Europe/Helsinki', offline: true,
    isMobile: true, hasTouch: true, viewport: { width: 393, height: 820 }
  });
}

test('2.3.0-kirjaukset näkyvät päivityksen jälkeen pikavalinnoissa ja tilausten erittelyssä', {
  skip: !fs.existsSync(previous230) && 'Aiempi APK puuttuu. Aseta VIRTA_230_APK.'
}, async t => {
  const context = await offlineProfile(t, previous230);
  const errors = [];
  const old = await launch(context, previous230, '2026-12-29', errors);
  for (let i = 0; i < 2; i++) {
    await old.act('new');
    await old.press('1', '1', 'expand');
    await old.page.locator('.categories button', { hasText: 'Tilaukset' }).click();
    await old.page.fill('#desc', 'Netflix');
    await old.page.click('#entryForm .primary');
    await old.act('dismiss');
  }
  const baseline = await old.purchases();
  assert.equal(baseline.length, 2);
  await old.page.close();

  const next = await launch(context, current, '2026-12-30', errors);
  assert.deepEqual(await next.purchases(), baseline);
  await next.act('new');
  const repeat = next.page.getByRole('button', {name: /Toista.*Netflix/});
  assert.equal(await repeat.count(), 1);
  await repeat.click();
  await next.act('close');
  await next.act('go:analysis');
  const notes = await next.page.innerText('.spendingNotes');
  assert.match(notes, /Tilaukset · 22\s€/);
  assert.match(notes, /vuodessa kuluisi 264\s€/);
  await next.act('insight:subscriptions');
  assert.equal(await next.page.locator('#panel [data-do^="edit:"]', { hasText: 'Netflix' }).count(), 2);
  assert.deepEqual(await next.purchases(), baseline);
  assert.deepEqual(errors, []);
});

test('APK-päivitys säilyttää omat ostot, alkuperäiset valuuttasummat ja laskut lentotilassa', {
  skip: !fs.existsSync(previous) && 'Aiempi APK puuttuu. Aseta VIRTA_PREVIOUS_APK.'
}, async t => {
  const context = await offlineProfile(t, previous);
  const errors = [];
  const old = await launch(context, previous, '2026-12-28', errors);
  await old.buy(['1', '2', 'extra', '5', '0', 'cat:8']);
  await old.act('go:budgets');
  await old.act('bill:new');
  await old.page.fill('#billName', 'Puhelin');
  await old.page.fill('#billAmount', '19.90');
  await old.page.selectOption('#billDay', '29');
  await old.page.click('#billForm .primary');
  await old.act('dismiss');
  await old.act('go:home');
  await old.act('period');
  await old.act('ctx:trip');
  await old.buy(['6', '0', 'extra', 'cat:0']);
  await old.act('period');
  await old.act('ctx:month');
  const baseline = await old.purchases();
  assert.deepEqual(baseline.map(r => [r.cur, r.amount, r.eur]), [
    ['EUR', 12.5, 1250], ['VND', 60000, 216]
  ]);
  await old.page.close();

  const next = await launch(context, current, '2026-12-29', errors);
  const restored = await next.purchases();
  assert.deepEqual(restored.slice(0, 2), baseline);
  assert.deepEqual(restored.slice(2).map(r => [r.date, r.name, r.eur]), [['2026-12-29', 'Puhelin', 1990]]);
  await next.buy(['7', 'cat:8']);
  await next.page.reload();
  await next.page.locator('.phoneNav').waitFor();
  const after = await next.purchases();
  assert.deepEqual(after.slice(0, 3), restored);
  assert.deepEqual(after.slice(3).map(r => [r.cur, r.amount, r.eur]), [['EUR', 7, 700]]);
  assert.equal(await next.page.evaluate(() => stats().spent), 4156);
  assert.deepEqual(errors, []);
});

test('Päivitys versiosta 2.2.0 säilyttää ostosten nimet, oman luokan ja valuuttasummat nimeä muokattaessa', {
  skip: !fs.existsSync(previous220) && 'Aiempi APK puuttuu. Aseta VIRTA_220_APK.'
}, async t => {
  const context = await offlineProfile(t, previous220);
  const errors = [];
  const old = await launch(context, previous220, '2026-12-28', errors);
  await old.act('new');
  await old.press('6', '0', 'fx');
  await old.page.fill('#fxSearch', 'Vietnam');
  await old.page.click('[data-fx="VND"]');
  await old.press('extra', 'allCats', 'newCat');
  await old.page.fill('#qCatName', 'Harrastukset');
  await old.press('addCat');
  await old.page.locator('.q-cats button', { hasText: 'Harrastukset' }).click();
  await old.act('dismiss');

  await old.act('new');
  await old.press('1', '1', 'expand');
  await old.page.locator('.categories button', { hasText: 'Tilaukset' }).click();
  await old.page.fill('#desc', 'Netflix');
  await old.page.click('#entryForm .primary');
  await old.act('dismiss');
  const baseline = await old.purchases();
  assert.deepEqual(baseline.map(r => [r.name, r.cur, r.amount, r.eur]), [
    ['Harrastukset', 'VND', 60000, 216], ['Netflix', 'EUR', 11, 1100]
  ]);
  await old.page.close();

  const next = await launch(context, current, '2026-12-29', errors);
  assert.deepEqual(await next.purchases(), baseline);
  const [hobby, subscription] = baseline;
  await next.act('edit:' + subscription.id);
  assert.equal(await next.page.inputValue('#desc'), 'Netflix');
  assert.equal(await next.page.innerText('.categories [aria-pressed="true"]'), 'Tilaukset');
  await next.page.fill('#desc', '🎬 Netflix');
  await next.page.click('#entryForm .primary');
  await next.act('dismiss');
  await next.page.close();

  const reopened = await launch(context, current, '2026-12-29', errors);
  assert.deepEqual(await reopened.purchases(), [hobby, { ...subscription, name: '🎬 Netflix' }]);
  assert.equal(await reopened.page.evaluate(() => stats().spent), 1316);
  assert.match(await reopened.page.innerText('[data-do="edit:' + subscription.id + '"]:visible'), /🎬 Netflix/);
  await reopened.act('edit:' + hobby.id);
  assert.equal(await reopened.page.innerText('.categories [aria-pressed="true"]'), 'Harrastukset');
  assert.deepEqual(errors, []);
});
