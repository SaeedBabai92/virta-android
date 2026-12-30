'use strict';

const {test} = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {sdk, java} = require('../tools/config.cjs');

test('OneDrive säilyttää vain uusimman valtuutetun raportin', t => {
  const root = path.resolve(__dirname, '..');
  const android = path.join(sdk, 'platforms', 'android-36', 'android.jar');
  fs.mkdirSync(path.join(root, 'build'), {recursive: true});
  const temp = fs.mkdtempSync(path.join(root, 'build', 'cloud-test-'));
  t.after(() => fs.rmSync(temp, {recursive: true, force: true}));
  const src = path.join(root, 'src', 'fi', 'virta', 'kulut');
  const files = fs.readdirSync(src).filter(f => f.endsWith('.java')).map(f => path.join(src, f));
  const run = (bin, ...args) => execFileSync(java(bin), args, {
    cwd: root, windowsHide: true, stdio: 'inherit'
  });
  run('javac', '--release', '8', '-Xlint:-options', '-classpath', android, '-encoding', 'UTF-8',
    '-d', temp, ...files, 'tests/CloudTest.java');
  run('java', '-ea', '-cp', temp + path.delimiter + android, 'fi.virta.kulut.CloudTest', temp);
});
