const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const yaml = require('js-yaml');
const { buildWingetManifests, wingetFileNames } = require('../src/shared/winget');

const root = path.join(__dirname, '..');
const pkg = require('../package.json');
const version = String(pkg.version || '').replace(/^v/i, '');
const installerPath = path.join(root, 'dist', `AB-Runner-Setup-${version}.exe`);

if (!fs.existsSync(installerPath)) {
  console.error(`Installer not found: ${installerPath}`);
  console.error('Run "npm run build:win" first.');
  process.exit(1);
}

const sha256 = crypto.createHash('sha256').update(fs.readFileSync(installerPath)).digest('hex');
const installerUrl = `https://github.com/DIGSON-2/ab-runner/releases/download/v${version}/AB-Runner-Setup-${version}.exe`;
const manifests = buildWingetManifests({ version, installerUrl, sha256 });
const files = wingetFileNames();

const outDir = path.join(root, 'dist', 'winget', version);
fs.mkdirSync(outDir, { recursive: true });
Object.entries(files).forEach(([kind, fileName]) => {
  const content = yaml.dump(manifests[kind], { lineWidth: -1, noRefs: true });
  fs.writeFileSync(path.join(outDir, fileName), content, 'utf8');
});

console.log(`Winget manifests for ${version} written to ${outDir}`);
console.log(`SHA256: ${sha256}`);
console.log('Next: wingetcreate submit --token <PAT> ' + outDir);
