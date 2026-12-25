const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("node:path");
const { spawn } = require("node:child_process");

let pyDaemon = null;
let reqId = 0;
const pending = new Map();

function startMobileDaemon() {
  const script = path.join(__dirname, "..", "python", "pulse_mobile_daemon.py");
  pyDaemon = spawn("python3", [script], { stdio: ["pipe", "pipe", "pipe"] });

  let buf = "";
  pyDaemon.stdout.on("data", (chunk) => {
    buf += chunk.toString("utf8");
    const lines = buf.split("\n");
    buf = lines.pop() || "";
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const msg = JSON.parse(line);
        const handler = pending.get(msg.id);
        if (handler) {
          pending.delete(msg.id);
          handler.resolve(msg.result);
        }
      } catch {
        // ignore non-JSON logs
      }
    }
  });
}

function callDaemon(method, params = {}) {
  return new Promise((resolve, reject) => {
    if (!pyDaemon || pyDaemon.killed) {
      return reject(new Error("PulseOS Python daemon is not running"));
    }
    const id = ++reqId;
    pending.set(id, { resolve, reject });
    pyDaemon.stdin.write(JSON.stringify({ id, method, params }) + "\n");
  });
}

function createPhoneWindow() {
  const win = new BrowserWindow({
    width: 410,
    height: 860,
    resizable: false,
    title: "PulseOS Mobile Simulator (.apk Target)",
    backgroundColor: "#060811",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.loadFile(path.join(__dirname, "..", "ui", "index.html"));
}

ipcMain.handle("pulse:daemon", async (_event, payload) => {
  return callDaemon(payload.method, payload.params || {});
});

app.whenReady().then(() => {
  startMobileDaemon();
  createPhoneWindow();
});

app.on("window-all-closed", () => {
  if (pyDaemon && !pyDaemon.killed) pyDaemon.kill();
  if (process.platform !== "darwin") app.quit();
});
