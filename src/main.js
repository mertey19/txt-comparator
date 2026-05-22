const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require('electron');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const { TextDecoder } = require('node:util');

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 980,
    minHeight: 660,
    title: 'TXT Comparator',
    icon: path.join(__dirname, '..', 'build', 'icon.ico'),
    backgroundColor: '#f5f6f8',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

function decodeUtf16BE(buffer, offset) {
  const sliced = buffer.subarray(offset);
  const swapped = Buffer.allocUnsafe(sliced.length);

  for (let index = 0; index < sliced.length; index += 2) {
    swapped[index] = sliced[index + 1] ?? 0;
    swapped[index + 1] = sliced[index];
  }

  return swapped.toString('utf16le');
}

function decodeBuffer(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    return {
      text: buffer.subarray(3).toString('utf8'),
      encoding: 'UTF-8',
      bom: 'UTF-8 BOM'
    };
  }

  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    return {
      text: buffer.subarray(2).toString('utf16le'),
      encoding: 'UTF-16 LE',
      bom: 'UTF-16 LE BOM'
    };
  }

  if (buffer.length >= 2 && buffer[0] === 0xfe && buffer[1] === 0xff) {
    return {
      text: decodeUtf16BE(buffer, 2),
      encoding: 'UTF-16 BE',
      bom: 'UTF-16 BE BOM'
    };
  }

  try {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    return {
      text: decoder.decode(buffer),
      encoding: 'UTF-8',
      bom: 'None'
    };
  } catch {
    try {
      const decoder = new TextDecoder('windows-1254');
      return {
        text: decoder.decode(buffer),
        encoding: 'Windows-1254',
        bom: 'None'
      };
    } catch {
      return {
        text: buffer.toString('latin1'),
        encoding: 'Latin-1',
        bom: 'None'
      };
    }
  }
}

function countLineEndings(text) {
  let crlf = 0;
  let lf = 0;
  let cr = 0;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];

    if (char === '\r') {
      if (text[index + 1] === '\n') {
        crlf += 1;
        index += 1;
      } else {
        cr += 1;
      }
    } else if (char === '\n') {
      lf += 1;
    }
  }

  return { crlf, lf, cr };
}

function countDisplayLines(text) {
  if (text.length === 0) {
    return 0;
  }

  const endings = text.match(/\r\n|\r|\n/g) ?? [];
  const endsWithNewline = /\r\n$|\r$|\n$/.test(text);
  return endings.length + (endsWithNewline ? 0 : 1);
}

async function readTextFile(filePath) {
  if (!filePath || typeof filePath !== 'string') {
    throw new Error('Invalid file path.');
  }

  const stat = await fs.stat(filePath);

  if (!stat.isFile()) {
    throw new Error('The selected path is not a file.');
  }

  const buffer = await fs.readFile(filePath);
  const decoded = decodeBuffer(buffer);
  const hash = crypto.createHash('sha256').update(buffer).digest('hex');

  return {
    path: filePath,
    name: path.basename(filePath),
    text: decoded.text,
    meta: {
      bytes: buffer.length,
      chars: decoded.text.length,
      lines: countDisplayLines(decoded.text),
      encoding: decoded.encoding,
      bom: decoded.bom,
      hash,
      lineEndings: countLineEndings(decoded.text),
      modifiedAt: stat.mtime.toISOString()
    }
  };
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);

  ipcMain.handle('dialog:open-text', async (event, side) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const result = await dialog.showOpenDialog(win, {
      title: side === 'right' ? 'Choose the right TXT file' : 'Choose the left TXT file',
      properties: ['openFile'],
      filters: [
        { name: 'Text files', extensions: ['txt', 'log', 'csv', 'md', 'ini', 'json', 'xml', 'html', 'css', 'js'] },
        { name: 'All files', extensions: ['*'] }
      ]
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true };
    }

    return {
      canceled: false,
      file: await readTextFile(result.filePaths[0])
    };
  });

  ipcMain.handle('file:read-text', async (_event, filePath) => {
    return readTextFile(filePath);
  });

  ipcMain.handle('file:show-in-folder', async (_event, filePath) => {
    if (filePath && typeof filePath === 'string') {
      shell.showItemInFolder(filePath);
    }
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
