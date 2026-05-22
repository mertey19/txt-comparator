const fs = require('node:fs/promises');
const path = require('node:path');

const iconPath = path.join(__dirname, '..', 'build', 'icon.ico');

async function exists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function applyIcon(exePath) {
  const { rcedit } = await import('rcedit');

  await rcedit(exePath, {
    icon: iconPath,
    'version-string': {
      FileDescription: 'TXT Comparator',
      ProductName: 'TXT Comparator'
    }
  });

  console.log(`Applied icon: ${exePath}`);
}

module.exports = async function applyIconHook(context) {
  if (process.platform !== 'win32') {
    return;
  }

  const targets = [];

  if (context.appOutDir && context.packager?.appInfo?.productFilename) {
    targets.push(path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.exe`));
  }

  for (const target of [...new Set(targets)]) {
    if (await exists(target)) {
      await applyIcon(target);
    }
  }
};
