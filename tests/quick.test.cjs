'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const { chromium } = require('playwright');

let browser;
before(async () => {
  browser = await chromium.launch({ channel: 'chrome', args: ['--disable-background-networking'] });
});
after(async () => browser?.close());

async function open(t) {
  const p = await browser.newPage({
    locale: 'fi-FI', offline: true, isMobile: true, hasTouch: true, viewport: { width: 360, height: 740 }
  });
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  t.after(async () => {
    await p.close();
    assert.deepEqual(errors, []);
  });
  p.setDefaultTimeout(3000);
  await p.clock.setFixedTime(new Date('2026-12-22T10:00:00Z'));
  await p.goto(pathToFileURL(path.resolve(__dirname, '../assets/index.html')).href);
  const act = name => p.locator('[data-do="' + name + '"]:visible').first().click();
  const press = async (...keys) => {
    for (const key of keys) await p.click('[data-q="' + key + '"]');
  };
  const budget = async (limit, reserved = '0') => {
    await act('settings');
    await p.click('#panel [data-do="plan"]');
    await p.fill('#budget', limit);
    await p.fill('#reserved', reserved);
    await p.click('#planForm .primary');
  };
  const panel = async () => (await p.innerText('#panel')).replace(/\s+/g, ' ');
  return { p, act, press, budget, panel };
}

test('Oston vaikutus erottaa päivän käyttövaran loppukuun keskiarvosta ja huomioi varaukset', async t => {
  const { p, act, press, budget, panel } = await open(t);
  await budget('350', '50');
  await act('new');
  await press('8', '0');
  const preview = await panel();
  assert.match(preview, /Kuukaudelle.*300 € → 220 €/);
  assert.match(preview, /22\.12\.–31\.12\..*30 € → 22 €\/pv/);
  assert.match(preview, /Yli päivärajan 50,00 €/);
  await act('close');
  await p.reload();
  await act('new');
  assert.match(await panel(), /Käytettävissä tänään 30,00 €/);
  assert.equal(await p.locator('main [data-do^="edit:"]').count(), 0);
});

test('Ilman kulurajaa ei luvata varoja, valuuttaoston ylitys näkyy euroina', async t => {
  const { p, act, press, budget, panel } = await open(t);
  await act('new');
  await press('5');
  assert.match(await panel(), /Kulurajaa ei ole asetettu/);
  assert.doesNotMatch(await panel(), /€\/pv/);
  await act('close');
  await budget('5');
  await act('new');
  await press('3', '4', '5', 'fx');
  await p.fill('#fxSearch', 'Vietnam');
  await p.click('[data-fx="VND"]');
  await press('extra');
  assert.match(await panel(), /≈ 12,42 €/);
  assert.match(await panel(), /5 € → ylitys 7,42 €/);
  assert.match(await panel(), /0,50 € → 0 €\/pv/);
  await press('clear');
  assert.doesNotMatch(await panel(), /ylitys 7,42 €/);
});

test('Toinen samanlainen ostos antaa muokattavan ehdotuksen, jonka voi vahvistaa ja kumota', async t => {
  const { p, act, press, budget } = await open(t);
  await budget('305');
  const repeat = p.getByRole('button', { name: /Toista.*Kahvi.*2,50/ });
  for (let i = 0; i < 2; i++) {
    await act('new');
    assert.equal(await repeat.count(), 0);
    await press('2', 'extra', '5', 'label');
    await p.fill('#labelText', 'Kahvi');
    await p.click('#labelDone');
    await press('cat:15');
    await act('dismiss');
  }
  await p.reload();
  await act('new');
  for (const [width, height] of [[320, 640], [360, 740], [393, 820], [412, 915]]) {
    await p.setViewportSize({ width, height });
    // Measure the keyboard only after the sheet has finished sliding into view.
    await p.locator('#panel').evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
    const pad = p.getByRole('group', { name: 'Numeronäppäimistö' });
    const keys = await pad.boundingBox();
    const last = await p.getByRole('button', { name: 'Kaikki luokat' }).boundingBox();
    assert.ok(last.y + last.height <= height, 'Luokat mahtuvat näytölle ' + width);
    await press('1');
    assert.ok(Math.abs((await pad.boundingBox()).y - keys.y) < 1, 'Näppäimet pysyvät paikoillaan ' + width);
    await press('clear');
  }
  await repeat.click();
  assert.match(await p.innerText('.q-review'), /Kahvila/);
  assert.match(await p.innerText('.q-amount'), /2,5\s€/);
  await press('edit', 'back', '8');
  assert.match(await p.innerText('.q-amount'), /2,8\s€/);
  assert.equal(await p.innerText('.q-label'), 'Kahvi');
  await act('close');
  assert.equal(await p.locator('main [data-do^="edit:"]').count(), 2);
  await act('new');
  await press('1');
  assert.equal(await repeat.count(), 0);
  await press('clear');
  await repeat.click();
  await press('save');
  assert.equal(await p.locator('main [data-do^="edit:"]').count(), 3);
  await act('undo');
  await p.reload();
  assert.equal(await p.locator('main [data-do^="edit:"]').count(), 2);
});

test('Käteisosto käyttää uudelleen alkuperäistä valuuttaa ja nykyistä kurssia vain omassa profiilissa', async t => {
  const { p, act, press, panel } = await open(t);
  const repeat = p.getByRole('button', { name: /Toista.*Mehu.*USD/ });
  for (let i = 0; i < 2; i++) {
    await act('new');
    await press('pay:Käteinen', '6', 'fx');
    await p.fill('#fxSearch', 'USD');
    await p.click('[data-fx="USD"]');
    await press('rates');
    await p.fill('#fxRate', '2');
    await p.click('#fxForm .primary');
    await press('label');
    await p.fill('#labelText', 'Mehu');
    await p.click('#labelDone');
    await press('cat:8');
    await act('dismiss');
  }
  await act('new');
  await press('cur:USD', 'rates');
  await p.fill('#fxRate', '3');
  await p.click('#fxForm .primary');
  await act('close');
  await act('settings');
  await act('profile');
  await act('new');
  assert.equal(await repeat.count(), 0);
  await act('close');
  await act('profile');
  await act('new');
  await repeat.click();
  assert.match(await panel(), /6 USD.*≈ 2,00 €/);
  assert.match(await p.innerText('.q-review'), /Ruokakauppa.*Käteinen/);
  await press('save');
  await act('dismiss');
  await act('edit:3');
  assert.equal(await p.inputValue('#raw'), '6');
  assert.match(await p.innerText('#convert'), /2,00\s€/);
});

test('Sama luokka ja summa riittävät toistoon ilman erillistä nimeä', async t => {
  const { p, act, press } = await open(t);
  for (let i = 0; i < 2; i++) {
    await act('new');
    await press('2', 'extra', '5', 'cat:15');
    await act('dismiss');
  }
  await act('new');
  const repeat = p.getByRole('button', { name: /Toista.*Kahvila.*2,50/ });
  assert.equal(await repeat.count(), 1);
  await repeat.click();
  await act('close');
  assert.equal(await p.locator('main [data-do^="edit:"]').count(), 2);
});

test('Automaattisesti erääntyvät laskut eivät ole pikavalintoja', async t => {
  const { p, act, panel } = await open(t);
  await act('go:budgets');
  await act('budgetTab:bills');
  await act('bill:new');
  await p.fill('#billName', 'Kotinetti');
  await p.fill('#billAmount', '24');
  await p.click('#billForm .primary');
  await p.clock.setFixedTime(new Date('2027-01-22T10:00:00Z'));
  await p.reload();
  assert.match(await p.innerText('main'), /Kotinetti/);
  await act('new');
  assert.doesNotMatch(await panel(), /Kotinetti/);
});
