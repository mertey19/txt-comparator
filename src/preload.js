const { contextBridge, ipcRenderer, webUtils } = require('electron');
const { compareTexts } = require('./diffEngine');

contextBridge.exposeInMainWorld('txtCompare', {
  compareTexts,
  getPathForFile(file) {
    return webUtils.getPathForFile(file);
  },
  readTextFile(filePath) {
    return ipcRenderer.invoke('file:read-text', filePath);
  },
  selectTextFile(side) {
    return ipcRenderer.invoke('dialog:open-text', side);
  },
  showInFolder(filePath) {
    return ipcRenderer.invoke('file:show-in-folder', filePath);
  }
});
