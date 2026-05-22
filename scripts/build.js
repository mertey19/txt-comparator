const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const iconPath = path.join(__dirname, '..', 'build', 'icon.ico');

if (!fs.existsSync(iconPath)) {
  const iconResult = spawnSync(process.execPath, [path.join(__dirname, 'generate-icon.js')], {
    stdio: 'inherit'
  });

  if (iconResult.status !== 0) {
    process.exit(iconResult.status ?? 1);
  }
}

const executable = path.join(
  __dirname,
  '..',
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'electron-builder.cmd' : 'electron-builder'
);

const result = spawnSync(executable, process.argv.slice(2), {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: {
    ...process.env,
    CSC_IDENTITY_AUTO_DISCOVERY: 'false',
    ELECTRON_BUILDER_DISABLE_BUILD_CACHE: 'true'
  }
});

if (result.error) {
  console.error(result.error.message);
}

process.exit(result.status ?? 1);
