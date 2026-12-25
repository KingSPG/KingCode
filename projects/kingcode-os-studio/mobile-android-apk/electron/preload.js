const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("pulseDaemon", {
  invoke: (method, params = {}) => ipcRenderer.invoke("pulse:daemon", { method, params }),
});
