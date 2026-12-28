'use strict';

const fs = require('node:fs'),
  path = require('node:path');
const {
  execFileSync
} = require('node:child_process');
const {
  randomBytes
} = require('node:crypto');
const {
  sdk,
  java,
  sdkTool,
  apk
} = require('./config.cjs');
const root = path.join(__dirname, '..');
process.chdir(root);

function run(bin, ...args) {
  execFileSync(bin, args, {
    stdio: 'inherit',
    windowsHide: true,
    env: process.env
  });
}
const jar = java('jar'),
  j = java('java'),
  aapt = sdkTool('aapt2');
const target = path.join(sdk, 'platforms', 'android-36', 'android.jar');
if (!fs.existsSync(target) || !fs.existsSync(aapt)) throw Error('Tarvitaan Android SDK 36 ja Build Tools 36.0.0.');
fs.mkdirSync('build', {
  recursive: true
});
const temp = fs.mkdtempSync(path.resolve('build/run-'));
const classes = path.join(temp, 'classes'),
  dex = path.join(temp, 'dex'),
  manifest = 'AndroidManifest.xml';
for (const f of [classes, dex, '.local']) fs.mkdirSync(f, {
  recursive: true
});
const resources = path.join(temp, 'resources.zip'),
  unsigned = path.join(temp, 'unsigned.apk'),
  aligned = path.join(temp, 'aligned.apk');
run(aapt, 'compile', '--dir', 'res', '-o', resources);
run(aapt, 'link', '--manifest', manifest, '-I', target, '-o', unsigned, resources);
const sources = fs.readdirSync('src', {
  recursive: true
}).filter(n => n.endsWith('.java')).map(n => path.join('src', n));
run(java('javac'), '--release', '8', '-classpath', target, '-encoding', 'UTF-8', '-d', classes, ...sources);
const input = path.join(temp, 'program.jar');
run(jar, 'cf', input, '-C', classes, '.');
run(j, '-cp', sdkTool('lib/d8.jar'), 'com.android.tools.r8.D8', '--min-api', '26', '--release', '--lib', target, '--output', dex, input);
// jar keeps forward slashes in asset paths even when building on Windows.
run(jar, 'uf', unsigned, '-C', dex, 'classes.dex', '-C', root, 'assets');
run(sdkTool('zipalign'), '-f', '-p', '4', unsigned, aligned);
const store = path.resolve('.local/virta-test.p12'),
  pass = path.resolve('.local/virta-test.pass');
if (fs.existsSync(store) !== fs.existsSync(pass)) throw Error('Allekirjoitusavaimen ja salasanan tulee olla samasta parista.');
if (!fs.existsSync(store)) {
  const secret = randomBytes(32).toString('hex');
  process.env.VIRTA_LOCAL_PASS = secret;
  run(java('keytool'), '-genkeypair', '-keystore', store, '-storetype', 'PKCS12', '-alias', 'virta', '-storepass:env', 'VIRTA_LOCAL_PASS', '-keyalg', 'RSA', '-keysize', '3072', '-validity', '7300', '-dname', 'CN=Virta Android Test');
  fs.writeFileSync(pass, secret, {
    flag: 'wx',
    mode: 0o600
  });
}
process.env.VIRTA_LOCAL_PASS = fs.readFileSync(pass, 'utf8').trim();
const signer = sdkTool('lib/apksigner.jar');
run(j, '-jar', signer, 'sign', '--ks', store, '--ks-key-alias', 'virta', '--ks-pass', 'env:VIRTA_LOCAL_PASS', '--v4-signing-enabled', 'false', '--out', apk, aligned);
delete process.env.VIRTA_LOCAL_PASS;
run(j, '-jar', signer, 'verify', '--verbose', apk);
run(sdkTool('zipalign'), '-c', '4', apk);
console.log(apk);
