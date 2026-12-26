const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('meridianDesktop', {
  load: () => ipcRenderer.invoke('records:load'),
  save: (data) => ipcRenderer.invoke('records:save', data),
  restore: () => ipcRenderer.invoke('records:restore'),
  xlsx: () => ipcRenderer.invoke('app:xlsx')
});
