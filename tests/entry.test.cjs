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

async function open(t, width = 360) {
  const p = await browser.newPage({
    locale: 'fi-FI', offline: true, isMobile: true, hasTouch: true, viewport: { width, height: 740 }
  });
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  t.after(async () => {
    await p.close();
    assert.deepEqual(errors, []);
  });
  p.setDefaultTimeout(3000);
  await p.goto(pathToFileURL(path.resolve(__dirname, '../assets/index.html')).href);
  const act = name => p.locator('[data-do="' + name + '"]:visible').first().click();
  const press = async (...keys) => {
    for (const key of keys) await p.click('[data-q="' + key + '"]');
  };
  return { p, act, press };
}

test('Maahaku ilman verkkoa, alkuperäinen summa, euroarvio ja seuraavan kirjauksen valuutta', async t => {
  const { p, act, press } = await open(t, 320);
  await act('new');
  await press('3', '4', '5', 'fx');
  await p.fill('#fxSearch', 'Vietnam');
  await p.click('[data-fx="VND"]');
  await press('extra');
  assert.match(await p.innerText('.q-amount'), /345\s000\s₫/);
  assert.match(await p.innerText('.q-rate'), /12,42\s€/);
  await press('cat:8');
  await p.reload();
  await act('new');
  assert.equal(await p.innerText('.q-fx'), 'EUR');
  await press('cur:VND', '2', 'extra');
  assert.match(await p.innerText('.q-amount'), /2\s000\s₫/);
  await act('close');
  await act('edit:1');
  assert.equal(await p.inputValue('#raw'), '345000');
  assert.match(await p.innerText('#convert'), /12,42\s€/);
  assert.equal(await p.locator('#trip').count(), 0);
  await p.fill('#desc', 'Lounas');
  await p.click('#entryForm .primary');
  await act('undo');
  await act('edit:1');
  assert.equal(await p.inputValue('#desc'), 'Ruokakauppa');
  assert.equal(await p.inputValue('#raw'), '345000');
});

test('Suosikkien järjestys, lisäys ja poisto säilyttävät keskeneräisen summan', async t => {
  const { p, act, press } = await open(t);
  await act('new');
  await press('7', 'allCats', 'favorites');
  await p.getByRole('button', { name: 'Siirrä ylemmäs, Ravintolat' }).click();
  await p.getByRole('switch', { name: 'Liikkuminen' }).click();
  await p.getByRole('switch', { name: 'Hyvinvointi' }).click();
  await p.getByRole('button', { name: 'Valmis' }).click();
  const names = await p.locator('.q-cats button').allTextContents();
  assert.equal(names[0], 'Ravintolat');
  assert.ok(names.includes('Hyvinvointi'));
  assert.ok(!names.includes('Liikkuminen'));
  assert.match(await p.innerText('.q-amount'), /7\s€/);
  await press('cat:11');
  await act('dismiss');
  await act('edit:1');
  assert.equal(await p.inputValue('#desc'), 'Hyvinvointi');
  assert.equal(await p.inputValue('#raw'), '7');
  await p.reload();
  await act('new');
  assert.deepEqual(await p.locator('.q-cats button').allTextContents(), names);
});

test('Sadan euron meno vahvistetaan myös lisätiedoista, ja summan voi vielä korjata', async t => {
  const { p, act, press } = await open(t);
  await act('new');
  await press('1', '0', '0', 'cat:8');
  assert.match(await p.innerText('.q-review'), /Tarkista suuri summa/);
  await press('expand');
  await p.fill('#desc', 'Ruokaostokset');
  await p.click('#entryForm .primary');
  assert.match(await p.innerText('#panel'), /Vahvista meno/);
  assert.match(await p.innerText('#panel'), /100,00\s€/);
  await p.getByRole('button', { name: 'Muokkaa', exact: true }).click();
  assert.equal(await p.inputValue('#desc'), 'Ruokaostokset');
  await p.fill('#raw', '101,50');
  await p.click('#entryForm .primary');
  await p.getByRole('button', { name: 'Tallenna meno' }).click();
  await act('dismiss');
  await act('edit:1');
  assert.equal(await p.inputValue('#raw'), '101.5');
  assert.equal(await p.inputValue('#desc'), 'Ruokaostokset');
});

test('Valuuttahaku lisätiedoissa tunnistaa maan ja tunnuksen ilman summan menetystä', async t => {
  const { p, act, press } = await open(t);
  await act('new');
  await press('6', 'expand');
  await act('fxEntry');
  await p.click('#fxLookup summary');
  await p.fill('#fxSearch', 'ruotsi');
  assert.equal(await p.locator('#fxResults button').first().getAttribute('data-fx'), 'SEK');
  await p.fill('#fxSearch', 'chf');
  await p.press('#fxSearch', 'Enter');
  assert.equal(await p.inputValue('#fxCode'), 'CHF');
  await p.click('#fxForm .primary');
  assert.equal(await p.inputValue('#raw'), '6');
  assert.match(await p.innerText('#convert'), /≈ .*€/);
});

test('Pikakirjauksessa Netflix löytyy haulla ja nimi näkyy tilauksissa', async t => {
  const {p, act, press} = await open(t);
  await act('new');
  await press('1','1','label');
  await p.fill('#emojiQuery', 'netfl');
  await p.getByRole('button', {name:'🎬 Netflix', exact:true}).click();
  await p.click('#labelDone');
  assert.match(await p.innerText('[data-q="label"]'), /Netflix/);
  await press('allCats','cat:12');
  await p.reload();
  await act('go:analysis');
  await p.click('.legendRow[data-do="category:12"]');
  assert.match(await p.innerText('#list'), /🎬 Netflix/);
  await act('edit:1');
  assert.equal(await p.inputValue('#desc'), '🎬 Netflix');
  assert.equal(await p.inputValue('#raw'), '11');
});

test('Emoji yksin, oma teksti ja peruutus säilyttävät ostoksen sekä valuutan', async t => {
  const {p, act, press} = await open(t, 320);
  await act('new');
  await press('3','4','5','label');
  await p.fill('#emojiQuery', 'kahvi');
  await p.click('[data-emoji="☕"]');
  await p.click('#labelDone');
  await press('fx');
  await p.fill('#fxSearch', 'viet');
  await p.click('[data-fx="VND"]');
  await press('extra','label');
  await p.fill('#labelText', 'Ei tallenneta');
  assert.equal(await p.evaluate(() => window.virtaBack()), true);
  assert.equal(await p.innerText('.q-label'), '☕');
  await press('cat:15');
  await act('dismiss');
  await act('edit:1');
  assert.equal(await p.inputValue('#desc'), '☕');
  assert.equal(await p.inputValue('#raw'), '345000');
  await p.click('#editLabel');
  await p.click('#labelMark');
  await p.fill('#labelText', 'Kahvi & pulla <3');
  await p.click('#labelDone');
  await p.click('#entryForm .primary');
  await p.reload();
  await act('edit:1');
  assert.equal(await p.inputValue('#desc'), 'Kahvi & pulla <3');
  assert.equal(await p.inputValue('#raw'), '345000');
  assert.match(await p.innerText('#convert'), /12,42/);
});

test('ChatGPT omassa luokassa, iso summa, vaihto lisätietoihin ja kumoaminen', async t => {
  const {p, act, press} = await open(t);
  await act('new');
  await press('1','0','0','label');
  await p.fill('#emojiQuery', 'tekoaly');
  await p.getByRole('button', {name:'🤖 ChatGPT', exact:true}).click();
  await p.click('#labelDone');
  await press('addOwn');
  await p.fill('#qCatName', 'Digipalvelut');
  await press('addCat');
  await p.locator('.q-cats button').filter({hasText:'Digipalvelut'}).click();
  assert.match(await p.innerText('.q-review'), /Tarkista suuri summa/);
  await press('expand');
  assert.equal(await p.inputValue('#desc'), '🤖 ChatGPT');
  assert.equal(await p.inputValue('#raw'), '100');
  await p.click('#entryForm .primary');
  assert.match(await p.innerText('#panel'), /🤖 ChatGPT/);
  await p.click('#confirmExpense');
  assert.match(await p.innerText('main'), /🤖 ChatGPT/);
  await act('undo');
  assert.doesNotMatch(await p.innerText('main'), /🤖 ChatGPT/);
});

test('Valitsin näyttää kaikki ryhmät ja löytää myös moniosaiset emojit offline-tilassa', async t => {
  const {p, act, press} = await open(t);
  await act('new');
  await press('label');
  assert.match((await p.innerText('#emojiCount')).replace(/\s/g,''), /3972/);
  assert.equal(await p.locator('[data-preset]').count(), 8);
  await p.click('#allServices');
  assert.equal(await p.locator('[data-preset]').count(), 170);
  await p.click('#allServices');
  for (const [q, symbol] of [['syotavaa','🍽️'],['kahvia','☕'],['kauppa','🛒'],['Vietnam','🇻🇳'],['👩🏽‍💻','👩🏽‍💻']]) {
    await p.fill('#emojiQuery', q);
    assert.ok(await p.locator('[data-emoji="' + symbol + '"]').count(), q);
  }
  await p.fill('#emojiQuery','xxxyyyyzzz');
  assert.ok(await p.locator('#noLabels').isVisible());
  await p.fill('#emojiQuery','');
  await p.selectOption('#emojiGroup', {label:'Ruoka ja juoma'});
  await p.click('#moreEmoji');
  assert.equal(await p.locator('[data-emoji]').count(), 132);
  await p.fill('#emojiQuery', '👩🏽‍💻');
  await p.click('[data-emoji="👩🏽‍💻"]');
  await p.fill('#labelText','x'.repeat(60));
  assert.ok(await p.isDisabled('#labelDone'));
  await p.fill('#labelText', 'Koulutus');
  await p.click('#labelDone');
  await press('8','cat:3');
  await p.reload();
  await act('edit:1');
  assert.equal(await p.inputValue('#desc'),'👩🏽‍💻 Koulutus');
  await p.click('#editLabel');
  assert.equal(await p.inputValue('#labelText'),'Koulutus');
  await p.click('#cancelLabel');
  assert.equal(await p.inputValue('#desc'),'👩🏽‍💻 Koulutus');
});
