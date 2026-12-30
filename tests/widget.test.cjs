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
after(() => browser?.close());

async function open(t) {
  const page = await browser.newPage({
    locale: 'fi-FI', timezoneId: 'Europe/Helsinki', isMobile: true, hasTouch: true,
    viewport: {width: 360, height: 800}, offline: true
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  page.setDefaultTimeout(3000);
  await page.clock.setFixedTime(new Date('2026-12-30T12:00:00Z'));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/favicon.ico') return route.fulfill({status: 204});
    return route.fulfill({path: path.join(__dirname, '../assets', url.pathname)});
  });
  await page.goto(origin + '/index.html');
  await page.evaluate(() => {
    const channel = new MessageChannel();
    window.widget = channel.port1;
    window.received = [];
    widget.onmessage = event => received.push(event.data);
    window.postMessage('virta:widget', location.origin, [channel.port2]);
  });
  const act = name => page.locator('[data-do="' + name + '"]:visible').first().click();
  const press = key => page.locator('[data-q="' + key + '"]:visible').first().click();
  const command = name => page.evaluate(name => widget.postMessage(name), name);
  return {page, act, press, command};
}

test('Kotinäytön pikakirjaus avautuu käynnistyksessä ja uudelleen tyhjentämättä keskeneräistä summaa', async t => {
  const {page, act, command, press} = await open(t);
  await command('quick');
  await page.locator('#panel[open][data-sheet="quick"]').waitFor();
  await press('7');
  await command('quick');
  await command('refresh');
  await page.waitForFunction(() => received.length);
  assert.match(await page.innerText('.q-amount'), /7/);
  assert.equal(await page.evaluate(() => virtaBack()), true);
  await act('go:analysis');
  await command('quick');
  await page.locator('#panel[open][data-sheet="quick"]').waitFor();
  await page.evaluate(() => virtaBack());
  await page.locator('main[data-page="analysis"]').waitFor();
});

test('Widgetin pikakirjaus käyttää omia tietoja ja oikeaa päivää myös esimerkeistä tai menneestä kuusta', async t => {
  const {page, act, command, press} = await open(t);
  await act('settings');
  await act('profile');
  await command('quick');
  await page.locator('#panel[open][data-sheet="quick"]').waitFor();
  assert.equal(await page.locator('.demoBar').count(), 0);
  await act('close');
  await act('period');
  await act('month:2026-11');
  await command('quick');
  await press('7');
  await press('cat:8');
  assert.match(await page.innerText('main'), /Ruokakauppa/);
  assert.match(await page.innerText('.period:visible >> nth=0'), /Joulukuu 2026/);
});

test('Vasta pyydettäessä välitetään pelkkä päivämäärä ja omat jäljellä olevat budjetit sentteinä', async t => {
  const {page, act, command, press} = await open(t);
  await act('go:budgets');
  assert.deepEqual(await page.evaluate(() => received), []);
  await command('refresh');
  const latest = async () => {
    await page.waitForFunction(() => received.length);
    return page.evaluate(() => received.splice(0).at(-1));
  };
  assert.equal(await latest(), '2026-12-30');
  await act('plan');
  await page.fill('#budget', '100');
  await page.fill('#reserved', '10');
  await page.click('#planForm .primary');
  assert.equal(await latest(), '2026-12-30|4500|9000');
  await command('quick');
  for (const key of ['5', '1', 'cat:8']) await press(key);
  assert.equal(await latest(), '2026-12-30|-600|3900');
  await act('dismiss');
  await act('period');
  await act('month:2026-11');
  await command('refresh');
  assert.equal(await latest(), '2026-12-30|-600|3900');
  await act('settings');
  await act('profile');
  await command('refresh');
  assert.equal(await latest(), 'clear');
  await command('quick');
  await page.locator('#panel[open][data-sheet="quick"]').waitFor();
  assert.equal(await latest(), '2026-12-30|-600|3900');
  await page.clock.setFixedTime(new Date('2026-12-31T12:00:00Z'));
  await command('refresh');
  assert.equal(await latest(), '2026-12-31|3900|3900');
});

const fs = require('node:fs');
const {execFileSync} = require('node:child_process');
const {java, sdkTool, apk} = require('../tools/config.cjs');

test('Widget piilottaa summat, hylkää vanhat ja virheelliset tiedot ja välittää pyynnön vain kerran', t => {
  const root = path.resolve(__dirname, '..');
  fs.mkdirSync(path.join(root, 'build'), {recursive: true});
  const temp = fs.mkdtempSync(path.join(root, 'build/widget-test-'));
  t.after(() => fs.rmSync(temp, {recursive: true, force: true}));
  const src = 'src/fi/virta/kulut/';
  const options = {cwd: root, windowsHide: true};
  execFileSync(java('javac'), ['--release', '8', '-Xlint:-options', '-encoding', 'UTF-8',
    '-d', temp, src + 'WidgetBudget.java', src + 'WidgetLaunch.java', 'tests/WidgetTest.java'], options);
  execFileSync(java('java'), ['-ea', '-cp', temp, 'fi.virta.kulut.WidgetTest'], options);
});

test('APK sisältää kotinäytön widgetin, ei-julkisen vastaanottajan sekä näkymän', () => {
  const dump = file => execFileSync(sdkTool('aapt'), ['dump', 'xmltree', apk, file],
    {encoding: 'utf8', windowsHide: true});
  const manifest = dump('AndroidManifest.xml');
  const receiver = manifest.split('E: receiver')[1]?.split('E: activity')[0] || '';
  assert.match(receiver, /\.BudgetWidget"/);
  assert.match(receiver, /android:exported[^\n]*\)0x0/);
  assert.match(receiver, /android\.appwidget\.action\.APPWIDGET_UPDATE/);
  assert.match(receiver, /android\.appwidget\.provider/);
  const quick = manifest.split('E: activity-alias')[1] || '';
  assert.match(quick, /\.WidgetQuick"/);
  assert.match(quick, /android:exported[^\n]*\)0x0/);
  assert.match(quick, /android:targetActivity[^\n]*\.MainActivity"/);
  assert.match(dump('res/xml/budget_widget.xml'), /android:initialLayout/);
  assert.match(dump('res/layout/budget_widget.xml'), /Summat piilossa/);
});
