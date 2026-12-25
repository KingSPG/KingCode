const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("novaKernel", {
  invoke: (method, params = {}) => ipcRenderer.invoke("novaos:kernel", { method, params }),
  platform: process.platform,
});
