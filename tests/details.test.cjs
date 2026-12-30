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

async function open(t, previous) {
  const context = previous?.context() ?? await browser.newContext({
    locale: 'fi-FI', timezoneId: 'Europe/Helsinki', offline: true,
    isMobile: true, hasTouch: true, viewport: { width: 360, height: 740 }
  });
  if (previous) await previous.close();
  else t.after(() => context.close());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  page.setDefaultTimeout(4000);
  await page.clock.setFixedTime(new Date('2026-12-29T10:00:00Z'));
  await page.goto(pathToFileURL(path.resolve(__dirname, '../assets/index.html')).href);
  return page;
}

const button = (page, name) => page.getByRole('button', { name, exact: true });

async function expense(page, category, amount, date, name = '') {
  await button(page, 'Lisää meno').click();
  await button(page, 'Lisätiedot').click();
  await page.fill('#raw', amount);
  await button(page.getByRole('dialog'), category).click();
  await page.fill('#day', date);
  await page.fill('#desc', name);
  await button(page, 'Tallenna kulu').click();
  await button(page, 'Sulje ilmoitus').click();
}

async function breakdown(page, category, total, expected) {
  const legend = page.getByTitle(category, { exact: true });
  assert.equal(await legend.getByText(total + ' €', { exact: true }).count(), 1);
  await legend.tap();
  const list = page.locator('#list');
  assert.equal(await list.getByText('Menot ' + total + ',00 €', { exact: true }).count(), 1);
  const rows = list.getByRole('button');
  assert.equal(await rows.count(), expected.length);
  for (const [name, date, amount] of expected) {
    const row = rows.filter({ has: page.getByText(name, { exact: true }) });
    assert.ok((await row.innerText()).split(/\s+/).includes(date), name + ' · ' + date);
    assert.equal(await row.getByText('−' + amount + ' €', { exact: true }).count(), 1, name);
  }
  return rows;
}

test('Kaavion 200 € sisältää vain valitun kuukauden tilaukset, myös nimettömän menon', async t => {
  const page = await open(t);
  await expense(page, 'Tilaukset', '15', '2026-11-30', 'Edellinen kuukausi');
  await expense(page, 'Ruokakauppa', '9', '2026-12-01', 'Maito');
  await expense(page, 'Tilaukset', '11', '2026-12-01', '🎬 Netflix');
  await expense(page, 'Tilaukset', '22,50', '2026-12-05', '🤖 ChatGPT');
  await expense(page, 'Tilaukset', '89,90', '2026-12-09', 'Lehti');
  await expense(page, 'Tilaukset', '76,60', '2026-12-14');

  const rows = await breakdown(page, 'Tilaukset', '200', [
    ['🎬 Netflix', '1.12.', '11,00'],
    ['🤖 ChatGPT', '5.12.', '22,50'],
    ['Lehti', '9.12.', '89,90'],
    ['Tilaukset', '14.12.', '76,60']
  ]);
  await rows.filter({ hasText: '🎬 Netflix' }).tap();
  assert.equal(await page.inputValue('#desc'), '🎬 Netflix');
  assert.equal(await page.inputValue('#raw'), '11');
  assert.equal(await page.inputValue('#day'), '2026-12-01');
});

test('Oma luokka säilyy, ja sen erittelyyn kuuluvat myös uudelleenavauksen jälkeen kirjatut menot', async t => {
  const page = await open(t);
  await button(page, 'Lisää meno').click();
  await button(page, '7').click();
  await button(page, 'Kaikki luokat').click();
  await button(page, 'Oma luokka').click();
  await page.getByLabel('Uuden luokan nimi').fill('Soittimet');
  await button(page, 'Lisää luokka').click();
  await button(page, 'Soittimet').click();
  await button(page, 'Sulje ilmoitus').click();

  const reopened = await open(t, page);
  await expense(reopened, 'Soittimet', '13', '2026-12-28', '🎸 Kielet');
  await expense(reopened, 'Tilaukset', '5', '2026-12-28', 'Muu luokka');
  await reopened.reload();
  await breakdown(reopened, 'Soittimet', '20', [
    ['Soittimet', 'Tänään', '7,00'],
    ['🎸 Kielet', '28.12.', '13,00']
  ]);
});
