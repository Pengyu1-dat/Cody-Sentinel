const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('petApi', {
  close: () => ipcRenderer.invoke('window:close'),
  toggleTop: () => ipcRenderer.invoke('window:toggle-top'),
  getStatus: () => ipcRenderer.invoke('status:get'),
  setStatus: (status) => ipcRenderer.invoke('status:set', status),
  onSay: (callback) => {
    ipcRenderer.on('pet:say', (_event, text) => callback(text));
  },
  onStatus: (callback) => {
    ipcRenderer.on('pet:status', (_event, status) => callback(status));
  },
  onMode: (callback) => {
    ipcRenderer.on('pet:mode', (_event, mode) => callback(mode));
  },
});
