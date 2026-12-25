const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("auraInit", {
  invoke: (method, params = {}) => ipcRenderer.invoke("aura:init", { method, params }),
});
