const path = require('node:path'),
  os = require('node:os');
const {version} = require('../package.json');
const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || path.join(os.homedir(), 'AppData', 'Local', 'Android', 'Sdk');
const suffix = process.platform === 'win32' ? '.exe' : '';
const sdkTool = name => path.join(sdk, 'build-tools', process.env.VIRTA_BUILD_TOOLS || '36.0.0', name + (name.endsWith('.jar') ? '' : suffix));
const java = name => process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin', name + suffix) : name + suffix;
module.exports = {
  sdk,
  java,
  sdkTool,
  apk: path.resolve(__dirname, `../build/Virta-${version}.apk`)
};
