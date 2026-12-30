'use strict';

// Generate a portfolio tour from the packaged interface in an empty, offline profile.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const JSZip = require('../assets/lib/jszip.min.js');
const { apk } = require('./config.cjs');
const { execFileSync } = require('node:child_process');

const out = path.resolve(__dirname, '../build/tour');
const origin = 'https://appassets.androidplatform.net';

async function capture(browser) {
  const zip = await JSZip.loadAsync(fs.readFileSync(apk));
  const page = await browser.newPage({
    locale: 'fi-FI', timezoneId: 'Europe/Helsinki', offline: true,
    viewport: {width: 390, height: 824}, isMobile: true, hasTouch: true, reducedMotion: 'reduce'
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(5000);
  await page.clock.setFixedTime(new Date('2027-01-22T10:00:00Z'));
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    const file = url.origin === origin && zip.file('assets' + url.pathname);
    if (!file) return route.abort();
    const contentType = url.pathname.endsWith('.html') ? 'text/html; charset=utf-8'
      : url.pathname.endsWith('.css') ? 'text/css' : 'application/javascript';
    await route.fulfill({ contentType, body: await file.async('nodebuffer') });
  });
  await page.goto(origin + '/index.html');
  const tap = action => page.locator('[data-do="' + action + '"]:visible').first().click();
  const keys = async (...values) => {
    for (const key of values) await page.locator('[data-q="' + key + '"]:visible').first().click();
  };
  const save = async name => {
    if (await page.locator('[data-do="dismiss"]:visible').count()) await tap('dismiss');
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({path: path.join(out, name + '.png'), animations: 'disabled'});
    console.log(name);
  };
  const expense = async (label, amount, category, day) => {
    await tap('new');
    await keys('expand');
    await page.fill('#raw', String(amount));
    await page.getByRole('dialog').getByRole('button', {name: category, exact: true}).click();
    await page.fill('#day', day);
    await page.fill('#desc', label);
    await page.click('#entryForm .primary');
    if (await page.locator('#confirmExpense').isVisible()) await page.click('#confirmExpense');
    await tap('dismiss');
  };

  await tap('plan');
  await page.fill('#budget', '750');
  await page.click('#planForm .primary');
  await tap('go:budgets');
  await tap('income');
  await page.fill('#raw', '1350');
  await page.click('#entryForm .primary');
  await tap('dismiss');
  await tap('budgetTab:bills');
  await tap('bill:new');
  await page.fill('#billName', 'Internet');
  await page.fill('#billAmount', '50');
  await page.selectOption('#billDay', '28');
  await page.click('#billForm .primary');
  await tap('dismiss');
  await save('bills');
  await tap('go:home');
  await expense('Ruokaostokset', 80, 'Ruokakauppa', '2026-12-12');
  await expense('Ruokaostokset', 120, 'Ruokakauppa', '2027-01-03');
  await expense('🎬 Netflix', 11, 'Tilaukset', '2027-01-05');
  await expense('Bussikortti', 105, 'Liikkuminen', '2027-01-08');
  await expense('Illallinen', 80, 'Ravintolat', '2027-01-10');
  await expense('🤖 ChatGPT', 22, 'Tilaukset', '2027-01-15');
  await expense('☕ Kahvi', 3, 'Kahvila', '2027-01-17');
  await expense('Konsertti', 56, 'Vapaa-aika', '2027-01-19');
  await expense('☕ Kahvi', 3, 'Kahvila', '2027-01-21');
  await page.reload();
  await page.locator('.monthAmount').waitFor();
  assert.deepEqual(await page.evaluate(() => [stats().free, stats().todayLeft]), [30000, 3000]);
  await save('home');
  await tap('new');
  await save('repeat');
  await keys('8', '0');
  assert.match(await page.innerText('.q-budget'), /300\s€ → 220\s€/);
  await save('preview');
  await tap('close');
  await tap('new');
  await keys('fx');
  await page.fill('#fxSearch', 'viet');
  await save('currency');
  await page.click('[data-fx="VND"]');
  await keys('6', '0', 'extra');
  assert.match(await page.innerText('#panel'), /2,16\s€/);
  await save('entry');
  await tap('close');
  await tap('new');
  await keys('1', '1', 'label');
  await save('labels');
  await page.reload();
  await tap('go:analysis');
  await save('insights');
  await page.locator('.spendingNotes').evaluate(el => el.scrollIntoView({block: 'center'}));
  await save('notes');
  await tap('insight:subscriptions');
  assert.equal(await page.locator('#panel [data-do^="edit:"]').count(), 2);
  await save('subscriptions');
  await tap('close');
  await tap('go:history');
  await save('history');
  await tap('go:budgets');
  await save('budget');
  await tap('budgetTab:savings');
  await tap('longGoal:edit');
  await page.fill('#goalName', 'Matkakassa');
  await page.fill('#goalTarget', '1500');
  await page.fill('#goalOpening', '900');
  await page.click('#longGoalForm .primary');
  await page.locator('.longGoal').evaluate(el => el.scrollIntoView({block: 'center'}));
  await save('goal');
  await tap('settings');
  await tap('annual');
  await save('report');
  await tap('close');
  await tap('go:home');
  await tap('settings');
  await tap('theme');
  await tap('close');
  await save('dark');
  assert.deepEqual(errors, []);
  await page.close();
}

// Short, discrete scenes keep the README small. The linked gallery works without motion.
const scenes = [
  ['home', 'Daily budget', 'What can I|spend today?', 'With €50 reserved for a bill, €300 is left for ten days. That’s €30 a day.'],
  ['preview', 'Purchase preview', 'What if I|spend €80?', 'See the impact before saving. That leaves €220 for the month, or €22 a day.'],
  ['entry', 'Currency conversion', 'Pay in dong.|Plan in euros.', 'At the sample rate, 60,000 VND is about €2.16. Each purchase keeps its original rate.'],
  ['insights', 'Spending analysis', 'Where did|€400 go?', 'Groceries rose from €80 to €120 over the same dates. Tap a category for details.'],
  ['subscriptions', 'Subscriptions', 'Two charges.|One category.', 'Netflix and ChatGPT cost €33 this month. At that rate, a year would cost €396.'],
  ['goal', 'Savings goal', 'How close is|the next trip?', 'The travel fund is 60% full. Another €600 would bring it to €1,500.']
];

async function compose(browser) {
  const page = await browser.newPage({ viewport: {width: 984, height: 660}, offline: true });
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>
    * { box-sizing:border-box }
    body { margin:0; color:white; background:#15132f; font-family:"Segoe UI","Liberation Sans",Arial,sans-serif }
    main { height:660px; overflow:hidden; position:relative; isolation:isolate; padding:52px 0 0 58px }
    main::before,main::after { content:''; position:absolute; border-radius:50%; z-index:-1 }
    main::before { width:900px; height:900px; top:-100px; left:535px; background:#37267c; box-shadow:0 0 0 31px #241d50 }
    main::after { width:700px; height:700px; top:40px; left:600px; background:#5437c6 }
    header { display:flex; align-items:center; gap:12px; font-size:32px; font-weight:700; letter-spacing:-1px }
    header svg { background:#6448ee; border-radius:14px; width:48px; height:48px }
    section { position:absolute; top:175px; width:435px }
    #topic { color:#b7afff; font-size:17px; font-weight:700; letter-spacing:2px; text-transform:uppercase }
    h1 { margin:19px 0 0; font-size:58px; line-height:1.04; letter-spacing:-2.7px }
    b { display:block; color:#85f3d9 }
    p { margin:25px 0; font-size:24px; line-height:1.43; color:#e1e1f3 }
    footer { display:flex; align-items:center; position:absolute; bottom:54px; gap:9px; color:#cecaec; font-size:17px; font-weight:600 }
    footer span { margin-right:12px; letter-spacing:2px }
    i { width:40px; height:5px; background:#474264; border-radius:5px }
    i.on { background:#85f3d9 }
    img { position:absolute; right:74px; top:25px; width:296px; border:6px solid #100f21; border-radius:32px; box-shadow:0 0 0 2px #9288c4,0 16px 36px #130a4850 }
  </style><main><header>
    <svg viewBox="0 0 76 76" fill="none" stroke="white" stroke-width="6.4" stroke-linecap="round">
      <path d="M14,31 Q26,21 38,31 T62,31 M14,45 Q26,35 38,45 T62,45"/>
    </svg>Virta</header><section><div id="topic"></div><h1></h1><p></p></section><footer></footer><img alt=""></main>`);
  for (const [index, [name, topic, title, caption]] of scenes.entries()) {
    const data = fs.readFileSync(path.join(out, name + '.png')).toString('base64');
    await page.evaluate(async ({index, count, topic, title, caption, data}) => {
      const $ = tag => document.querySelector(tag);
      const [first, second] = title.split('|');
      $('#topic').textContent = topic;
      $('h1').textContent = first;
      const accent = document.createElement('b');
      accent.textContent = second;
      $('h1').append(accent);
      $('p').textContent = caption;
      $('footer').innerHTML = '<span>0' + (index + 1) + ' / 0' + count + '</span>' +
        Array.from({length: count}, (_, i) => '<i class="' + (i <= index ? 'on' : '') + '"></i>').join('');
      $('img').src = 'data:image/png;base64,' + data;
      await $('img').decode();
      if ($('p').getBoundingClientRect().bottom > $('footer').getBoundingClientRect().top - 14) {
        throw Error('Caption is too long in scene ' + (index + 1));
      }
    }, {index, count: scenes.length, topic, title, caption, data});
    await page.screenshot({path: path.join(out, 'scene-' + index + '.png')});
  }
  await page.close();
  execFileSync('java', [path.resolve(__dirname, 'TourGif.java'), ...scenes.map((_, i) => 'scene-' + i + '.png')],
    {cwd: out, windowsHide: true});
}

async function main() {
  fs.mkdirSync(out, {recursive: true});
  const browser = await chromium.launch({channel: 'chrome', args: ['--disable-background-networking']});
  try {
    await capture(browser);
    await compose(browser);
    if (process.argv.includes('--export-gallery')) printGallery();
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
// One-off handoff of the isolated demo captures during the portfolio review.
// Only the public screenshots are included. No APK, ledger or signing material.
function printGallery() {
  const names = ["home.png","preview.png","repeat.png","currency.png","entry.png","labels.png","insights.png","notes.png","subscriptions.png","history.png","budget.png","bills.png","goal.png","report.png","dark.png","tour.gif"];
  for (const name of names) {
    const data = fs.readFileSync(path.join(out, name));
    if (!data.subarray(1, 4).equals(Buffer.from('PNG')) && data.subarray(0, 3).toString() !== 'GIF') throw Error(name);
    console.log('::group::Demo image ' + name);
    const base64 = data.toString('base64');
    for (let i=0; i<base64.length; i+=4096) console.log('TOUR ' + name + ' ' + i + ' ' + base64.slice(i, i + 4096));
    console.log('ENDTOUR ' + name + ' ' + base64.length);
    console.log('::endgroup::');
  }
}
