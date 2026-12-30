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
    locale: 'fi-FI', offline: true, isMobile: true, hasTouch: true, viewport: { width: 320, height: 740 }
  });
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  t.after(async () => {
    await p.close();
    assert.deepEqual(errors, []);
  });
  p.setDefaultTimeout(3000);
  await p.clock.setFixedTime(new Date('2026-12-30T12:00Z'));
  await p.goto(pathToFileURL(path.resolve(__dirname, '../assets/index.html')).href);
  const act = name => p.locator('[data-do="' + name + '"]:visible').first().click();
  const savings = async () => {
    await act('go:budgets');
    await act('budgetTab:savings');
  };
  const submit = () => p.click('#panel button[type=submit]');
  const create = async (opening = '900') => {
    await act('longGoal:edit');
    await p.fill('#goalName', 'Matkakassa');
    await p.fill('#goalTarget', '1500');
    await p.fill('#goalOpening', opening);
    await submit();
  };
  const card = async () => (await p.innerText('.longGoal')).replace(/\s+/g, ' ');
  await savings();
  return { p, act, savings, submit, create, card };
}

test('Matkakassan alkusaldo ei ole kuukausisäästö. Molemmat tavoitteet säilyvät vuodenvaihteessa.', async t => {
  const { p, act, savings, submit, create, card } = await open(t);
  await create();
  assert.match(await card(), /Matkakassa.*900 € \/ 1 500 €.*60 %/);
  await act('goalset');
  await p.fill('#saving', '200');
  await submit();
  await p.clock.setFixedTime(new Date('2027-01-01T12:00Z'));
  await p.reload();
  await savings();
  assert.match(await card(), /Matkakassa.*900 € \/ 1 500 €.*60 %/);
  assert.match(await p.locator('.targetrow').first().innerText(), /0\s€ \/ 200\s€/);
});

test('Vain merkityt säästöt kartuttavat tavoitetta. Muokkaus, kumoaminen ja poisto muuttavat samaa kirjausta.', async t => {
  const { p, act, savings, submit, create, card } = await open(t);
  await act('move:saving');
  await p.fill('#raw', '200');
  await submit();
  await create('899,99');
  await act('longGoal:add');
  await p.fill('#raw', '0,01');
  await submit();
  assert.match(await card(), /900 € \/ 1 500 € 60 %/);
  const monthly = () => p.locator('.targetrow').first().innerText();
  assert.match(await monthly(), /200,01\s€/);
  await act('dismiss');
  await act('edit:2');
  await p.fill('#raw', '20,01');
  await submit();
  assert.match(await card(), /920 € \//);
  await act('undo');
  assert.match(await card(), /900 € \//);
  await p.clock.setFixedTime(new Date('2027-01-02T12:00Z'));
  await p.reload();
  await savings();
  assert.match(await card(), /900 € \//);
  assert.match(await monthly(), /0\s€/);
  await act('period');
  await act('month:2026-12');
  await act('edit:2');
  await act('delete:2');
  await act('confirm:2');
  assert.match(await card(), /899,99 € \//);
  assert.match(await monthly(), /200\s€/);
});

test('Menot vähentävät mahdollista lisäsäästöä. Varaukset, sijoitukset ja kirjatut säästöt huomioidaan kerran.', async t => {
  const { p, act, savings, submit, create, card } = await open(t);
  await create('0');
  assert.match(await card(), /Kirjaa.*tulot/);
  for (const [action, amount] of [['income', '150'], ['move:invest', '20'], ['longGoal:add', '40']]) {
    await act(action);
    await p.fill('#raw', amount);
    await submit();
    await act('dismiss');
  }
  await act('go:budgets');
  await act('plan');
  await p.fill('#reserved', '30');
  await submit();
  await act('dismiss');
  await act('budgetTab:savings');
  assert.match(await card(), /Mahdollinen lisäsäästö 60 €/);
  const spend = async (...keys) => {
    await act('new');
    for (const key of [...keys, 'cat:8']) await p.click('[data-q="' + key + '"]');
    await act('dismiss');
    await savings();
  };
  await spend('1', '2', 'extra', '5');
  assert.match(await card(), /Mahdollinen lisäsäästö 47,50 €/);
  assert.match(await card(), /Menot 12,50 €.*[Ii]lman menoja.*60 €/);
  await spend('5', '0');
  assert.match(await card(), /Mahdollinen lisäsäästö 0 €/);
  assert.match(await card(), /40 € \/ 1 500 €/);
});

test('Tavoitteen poistaminen säilyttää säästökirjaukset ja katkaisee niiden yhteyden seuraavaan tavoitteeseen.', async t => {
  const { p, act, savings, submit, create, card } = await open(t);
  await create('1499,99');
  assert.match(await card(), /99 %.*puuttuu 0,01 €/);
  await act('longGoal:add');
  await p.fill('#raw', '10');
  await submit();
  assert.match(await card(), /1 509,99 € \/ 1 500 € 100 %.*saavutettu/);
  await act('longGoal:edit');
  await p.fill('#goalName', '<b>Uusi</b>');
  await p.fill('#goalTarget', '2000');
  await p.fill('#goalOpening', '500');
  await submit();
  assert.match(await card(), /<b>Uusi<\/b>.*510 € \/ 2 000 €/);
  await act('longGoal:edit');
  await act('longGoal:remove');
  await act('close');
  assert.match(await card(), /510 € \/ 2 000 €/);
  await act('longGoal:edit');
  await act('longGoal:remove');
  await act('longGoal:confirm');
  await p.reload();
  await savings();
  assert.match(await card(), /Luo säästötavoite/);
  await create('0');
  assert.match(await card(), /0 € \/ 1 500 € 0 %/);
  assert.match(await p.locator('.targetrow').first().innerText(), /10\s€/);
});

test('Virheellinen tallennettu tavoite ei saa vääristää säästöjä eikä korvata aiempia kirjauksia.', async t => {
  const { p, create } = await open(t);
  await create();
  const corrupt = await p.evaluate(() => {
    const ledger = JSON.parse(localStorage['virta.fi.own.v1']);
    ledger.goal.longTerm.target = 0;
    return localStorage['virta.fi.own.v1'] = JSON.stringify(ledger);
  });
  await p.reload();
  assert.match(await p.innerText('#storageNote'), /lukeminen epäonnistui/);
  assert.equal(await p.evaluate(() => localStorage['virta.fi.own.v1']), corrupt);
});

test('Virhesyötteet voi korjata ja esimerkkitavoite pysyy erillään omasta taloudesta.', async t => {
  const { p, act, savings, submit, create, card } = await open(t);
  await create('-1');
  assert.match(await p.innerText('.formerr'), /alkusaldo/);
  await p.fill('#goalOpening', '900');
  for (const invalid of ['0', '1,001', '100000000', '-1']) {
    await p.fill('#goalTarget', invalid);
    await submit();
    assert.match(await p.innerText('.formerr'), /tavoitesumma/);
  }
  await p.fill('#goalTarget', '1 500,00');
  await p.fill('#goalName', '   ');
  await submit();
  assert.match(await p.innerText('.formerr'), /nimi/);
  await p.fill('#goalName', 'X'.repeat(50));
  await submit();
  assert.match(await card(), /900 € \/ 1 500 € 60 %/);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await act('settings');
  await act('profile');
  await savings();
  assert.match(await card(), /Luo säästötavoite/);
  await create('50');
  assert.match(await card(), /Matkakassa.*50 € \/ 1 500 €/);
  await act('profile');
  await savings();
  assert.match(await card(), /X{50}.*900 € \/ 1 500 €/);
});
