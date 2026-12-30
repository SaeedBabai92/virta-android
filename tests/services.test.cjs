'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const filename = path.join(__dirname, '../assets/js/services.js');
const app = vm.createContext();
vm.runInContext(fs.readFileSync(filename, 'utf8'), app, { filename });
const services = vm.runInContext('expenseServices', app);

test('Pikavalikoima tarjoaa heti tavallisia menoja ja palveluja merkkeineen', () => {
  const first = Array.from(services.slice(0, 8), ([name, emoji]) => emoji + ' ' + name);
  assert.deepEqual(first, [
    '☕ Kahvi', '🎬 Netflix', '🤖 ChatGPT', '🛒 Ruokakauppa',
    '🍽️ Ravintola', '🍲 Lounas', '🚕 Taksi', '🎧 Spotify'
  ]);
});

test('Palveluilla ja arjen menoilla on hakusanoja suomeksi ja englanniksi', () => {
  const terms = new Map(services.map(([name, , keywords]) => [name, keywords.split(' ')]));
  for (const [name, ...words] of [
    ['Kahvi', 'kahvia', 'coffee'],
    ['Ravintola', 'ravintolaa', 'syötävää', 'restaurant'],
    ['Prisma', 'kauppa', 'ruokaa', 'groceries'],
    ['Netflix', 'tilaukset', 'streaming'],
    ['ChatGPT', 'tekoäly', 'ai'],
    ['Grab', 'vietnam', 'kyyti', 'ride']
  ]) {
    for (const word of words) assert.ok(terms.get(name)?.includes(word), name + ' / ' + word);
  }
});

test('Valikoimassa on vähintään 125 eri nimeä, joilla on yksi emoji ja hakusanat', () => {
  const names = new Set();
  for (const [name, emoji, keywords] of services) {
    assert.match(name, /\S/);
    const key = name.trim().normalize().toLocaleLowerCase('fi');
    assert.ok(!names.has(key), 'Nimi esiintyy kahdesti: ' + name);
    names.add(key);
    assert.match(emoji, /^\p{RGI_Emoji}$/v, name);
    assert.match(keywords, /\S/, name);
  }
  assert.ok(names.size >= 125, 'Eri nimiä: ' + names.size);
});
