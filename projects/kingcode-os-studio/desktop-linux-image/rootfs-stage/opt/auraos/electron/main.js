const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("node:path");
const { spawn } = require("node:child_process");

let pyInit = null;
let reqId = 0;
const pending = new Map();

function startInitDaemon() {
  const scriptPath = path.join(__dirname, "..", "python", "aura_init.py");
  pyInit = spawn("python3", [scriptPath], { stdio: ["pipe", "pipe", "pipe"] });

  let buf = "";
  pyInit.stdout.on("data", (chunk) => {
    buf += chunk.toString("utf8");
    const lines = buf.split("\n");
    buf = lines.pop() || "";
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const msg = JSON.parse(line);
        const cb = pending.get(msg.id);
        if (cb) {
          pending.delete(msg.id);
          cb.resolve(msg.result);
        }
      } catch {
        // ignore non-JSON stderr/logs
      }
    }
  });
}

function callInit(method, params = {}) {
  return new Promise((resolve, reject) => {
    if (!pyInit || pyInit.killed) {
      return reject(new Error("AuraOS Python init daemon not running"));
    }
    const id = ++reqId;
    pending.set(id, { resolve, reject });
    pyInit.stdin.write(JSON.stringify({ id, method, params }) + "\n");
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1320,
    height: 820,
    title: "AuraOS Live (.image)",
    backgroundColor: "#0a0e13",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.loadFile(path.join(__dirname, "..", "ui", "index.html"));
}

ipcMain.handle("aura:init", async (_event, payload) => {
  return callInit(payload.method, payload.params || {});
});

app.whenReady().then(() => {
  startInitDaemon();
  createWindow();
});

app.on("window-all-closed", () => {
  if (pyInit && !pyInit.killed) pyInit.kill();
  if (process.platform !== "darwin") app.quit();
});
