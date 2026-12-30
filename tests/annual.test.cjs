'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const JSZip = require('../assets/lib/jszip.min.js');

async function report(rows, reserved = 0, today = '2027-01-19') {
  const app = vm.createContext({ JSZip });
  for (const file of ['fx', 'export', 'annual']) {
    const source = fs.readFileSync(path.join(__dirname, '../assets/js', file + '.js'), 'utf8');
    vm.runInContext(source, app, { filename: file + '.js' });
  }
  const blob = await app.makeAnnualWorkbook({
    rows, today, reserved, generated: '19.1.2027 9.05', title: 'Kaikki kuukaudet · Virta', period: 'Koko historia'
  });
  assert.equal(blob.type, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  const book = await JSZip.loadAsync(await blob.arrayBuffer());
  const xml = file => book.file(file + '.xml').async('text');
  return { xml, comparison: await xml('xl/worksheets/sheet1'), ledger: await xml('xl/worksheets/sheet2') };
}

function table(xml) {
  return [...xml.matchAll(/<row [^>]+>(.*?)<\/row>/gs)].map(row =>
    [...row[1].matchAll(/<v>(.*?)<\/v>|<t [^>]+>(.*?)<\/t>/gs)].map(cell =>
      cell[1] == null ? cell[2] : Number(cell[1])));
}

test('Vertailussa on 12 kalenterikuukautta vuodenvaihteen yli ja koko historia säilyy Tapahtumissa', async () => {
  const entry = (date, name, eur) => ({ date, name, eur, currency: 'EUR', type: 'Meno', category: 'Ruoka' });
  const { xml, comparison, ledger } = await report([
    entry('2026-01-31', 'Ennen jaksoa', 81),
    entry('2026-02-01', 'Ensimmäinen', 1.21),
    entry('2027-01-19', 'Tänään', 3),
    entry('2027-01-20', 'Tuleva', 12)
  ]);
  assert.match(await xml('xl/workbook'), /name="Vertailu".*name="Tapahtumat"/s);
  assert.match(comparison, /19\.1\.2027 9\.05/);
  const months = table(comparison).filter(([first]) => /^\d{1,2}\/\d{4}$/.test(first));
  assert.equal(months.length, 12);
  assert.deepEqual(months[0], ['2/2026', 0, 1.21, 0, 0, 0, -1.21]);
  assert.deepEqual(months[10], ['12/2026', 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(months[11], ['1/2027', 0, 3, 0, 0, 0, -3]);
  assert.deepEqual(table(ledger).slice(3).map(row => row[1]), ['Ennen jaksoa', 'Ensimmäinen', 'Tänään', 'Tuleva']);
});

test('Käyttövarasta vähennetään menot, säästöt, sijoitukset ja vain tämän kuun varaukset', async () => {
  const entry = (type, eur) => ({ date: '2027-01-01', type, eur, amount: eur, currency: 'EUR', category: 'Ruoka' });
  const { comparison, ledger } = await report([
    { ...entry('Tulo', 203.4), date: '2026-12-31' },
    entry('Tulo', 240.35), entry('Säästö', 110), entry('Sijoitus', 75), entry('Siirto', 501),
    entry('Meno', 0.1), entry('Meno', 0.2), entry('Kiinteä meno', 16),
    {
      ...entry('Meno', 2.16), name: '=2+2 & <ruoka>', amount: 60000, currency: 'VND', rate: 27770,
      status: 'Vahvistettu', id: 'V-5', originalRate: 30000
    }
  ], 50);
  const rows = table(comparison);
  assert.deepEqual(rows.find(r => r[0] === '12/2026'), ['12/2026', 203.4, 0, 0, 0, 0, 203.4]);
  assert.deepEqual(rows.find(r => r[0] === '1/2027'), ['1/2027', 240.35, 18.46, 110, 75, 50, -13.11]);
  assert.deepEqual(rows.find(r => r[0] === '12 kk yhteensä'), ['12 kk yhteensä', 443.75, 18.46, 110, 75, 50, 190.29]);
  assert.deepEqual(table(ledger).at(-1).slice(6), [60000, 'VND', 27770, 2.16, 'Vahvistettu', 'V-5', '', '', 30000]);
  assert.match(ledger, />=2\+2 &amp; &lt;ruoka&gt;</);
  assert.doesNotMatch(ledger, /<f[ >]/);
});

test('Menot ryhmitellään kululuokittain jakson mukaan, myös karkauspäivänä', async () => {
  const cost = (date, type, category, eur) => ({ date, type, category, eur, amount: eur, currency: 'EUR' });
  const { comparison } = await report([
    cost('2023-02-28', 'Meno', 'Vanha', 11),
    cost('2023-03-01', 'Meno', 'Ruoka', 30),
    cost('2024-01-31', 'Kiinteä meno', 'Asuminen', 60),
    cost('2024-02-01', 'Meno', 'Asuminen', 30),
    cost('2024-02-29', 'Säästö', 'Säästö', 70)
  ], 0, '2024-02-29');
  assert.match(comparison, /Menoja \(kpl\)/);
  const rows = table(comparison);
  assert.deepEqual(rows.find(r => r[0] === '2/2024'), ['2/2024', 0, 30, 70, 0, 0, -100]);
  const categories = rows.slice(-2);
  assert.deepEqual(categories, [
    ['Asuminen', 90, 0.75, 2, 60, 30, -30],
    ['Ruoka', 30, 0.25, 1, 0, 0, 0]
  ]);
  assert.doesNotMatch(comparison, /Vanha/);
});

test('Kaksi Excel-kaaviota käyttää kuukausitaulukon soluja ja sisältää valmiit arvot offline-avausta varten', async () => {
  const { comparison, xml } = await report([
    { date: '2027-01-19', type: 'Tulo', currency: 'EUR', eur: 420 },
    { date: '2027-01-19', type: 'Meno', currency: 'EUR', eur: 150.25, category: 'Ruoka' },
    { date: '2027-01-19', type: 'Säästö', currency: 'EUR', eur: 140 },
    { date: '2027-01-19', type: 'Sijoitus', currency: 'EUR', eur: 100 }
  ], 50);
  assert.match(comparison, /<drawing r:id="rId1"/);
  const drawing = await xml('xl/drawings/drawing1');
  assert.match(drawing, /<c:chart r:id="rId1".*<c:chart r:id="rId2"/s);
  const incomeAndCosts = await xml('xl/charts/chart1');
  const balance = await xml('xl/charts/chart2');
  assert.match(incomeAndCosts, /<c:barChart>/);
  assert.match(balance, /<c:lineChart>/);
  function points(chart) {
    assert.match(chart, /<c:numFmt formatCode="0"/);
    const labels = chart.match(/<c:cat>(.*?)<\/c:cat>/s)[1];
    assert.deepEqual([...labels.matchAll(/<c:v>(.*?)<\/c:v>/g)].map(m => m[1]),
      ['02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12', '01']);
    return [...chart.matchAll(/<c:ser>(.*?)<\/c:ser>/gs)].map(([, series]) => {
      const [, column, first, last] = series.match(/<c:val>.*?Vertailu!\$([A-H])\$(\d+):\$\1\$(\d+)/s);
      assert.equal(last - first, 11);
      const values = [...series.matchAll(/<c:pt idx="11"><c:v>(.*?)<\/c:v>/g)].map(m => m[1]);
      return [column, ...values];
    });
  }
  assert.deepEqual(points(incomeAndCosts), [['C', '01', '420'], ['D', '01', '150.25']]);
  assert.deepEqual(points(balance), [['E', '01', '140'], ['F', '01', '100'], ['H', '01', '-20.25']]);
});

test('Tyhjässä historiassa pelkkä varaus pienentää vain kuluvan kuukauden käyttövaraa', async () => {
  const { comparison, ledger } = await report([], 1.15);
  assert.match(comparison, /Ei kirjattuja menoja/);
  assert.doesNotMatch(comparison, /NaN|Infinity|<conditionalFormatting/);
  assert.deepEqual(table(comparison).find(r => r[0] === '1/2027'), ['1/2027', 0, 0, 0, 0, 1.15, -1.15]);
  assert.deepEqual(table(ledger).at(-1), ['Päivä', 'Tapahtuma', 'Kategoria', 'Tyyppi', 'Maksutapa', 'Kuukausi',
    'Summa', 'Valuutta', 'Kurssi / EUR', 'Euroina', 'Tila', 'Tunniste', 'Kurssipäivä', 'Kurssin lähde', 'Alkuperäinen kurssi']);
});
