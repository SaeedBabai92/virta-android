const {
  test
} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'),
  path = require('node:path');
const {
  execFileSync
} = require('node:child_process');
const root = path.join(__dirname, '..');
const {
  sdkTool,
  java,
  apk
} = require('../tools/config.cjs');
const invoke = (bin, args) => execFileSync(bin, args, {
  cwd: root,
  encoding: 'utf8',
  windowsHide: true
});
test('Virran APK on allekirjoitettu ja sisältää käynnistysnäkymän sekä paikalliset resurssit', () => {
  assert.ok(fs.existsSync(apk), 'Testi-APK puuttuu');
  const details = invoke(sdkTool('aapt'), ['dump', 'badging', apk]);
  assert.match(details, /package: name='fi\.virta\.kulut' versionCode='6' versionName='2\.4\.0'/);
  assert.match(details, /launchable-activity: name='fi.virta.kulut.MainActivity'/);
  assert.match(details, /application-label:'Virta'/);
  assert.match(details, /targetSdkVersion:'36'/);
  assert.doesNotMatch(details, /application-debuggable/);
  const permissions = [...details.matchAll(/uses-permission: name='([\w.]+)'/g)].map(m => m[1]).sort();
  assert.deepEqual(permissions, ['android.permission.ACCESS_NETWORK_STATE', 'android.permission.INTERNET',
    'android.permission.RECEIVE_BOOT_COMPLETED']);
  const manifest = invoke(sdkTool('aapt'), ['dump', 'xmltree', apk, 'AndroidManifest.xml']);
  assert.match(manifest, /E: service[\s\S]*android\.permission\.BIND_JOB_SERVICE/);
  assert.match(manifest, /E: service[\s\S]*\.SyncJob"/);
  const files = invoke(sdkTool('aapt'), ['list', apk]).split(/\r?\n/);
  for (const f of ['classes.dex', 'assets/index.html', 'assets/js/net.js', 'assets/js/quick.js', 'assets/lib/jszip.min.js', 'assets/js/fx.js', 'assets/css/app.css']) assert.ok(files.includes(f), f);
  for (const file of fs.readdirSync(path.join(root, 'assets'), {
    recursive: true
  })) {
    const rel = path.join('assets', file);
    if (fs.statSync(path.join(root, rel)).isFile()) assert.ok(files.includes(rel.split(path.sep).join('/')), rel);
  }
  assert.ok(!files.some(s => /\.jks|keystore|\.p12|\.env|\.git|test\.cjs|AGENTS|node_modules/.test(s)));
  const out = invoke(java('java'), ['-jar', sdkTool('lib/apksigner.jar'), 'verify', '--verbose', apk]);
  assert.match(out, /v2 scheme [^\n]*true/);
  invoke(sdkTool('zipalign'), ['-c', '4', apk]);
});
