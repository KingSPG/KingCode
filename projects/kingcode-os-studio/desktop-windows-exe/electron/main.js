const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("node:path");
const { spawn } = require("node:child_process");

let mainWindow = null;
let pyKernel = null;
let reqCounter = 0;
const pending = new Map();

function resolvePythonEntry() {
  const packagedBin = path.join(process.resourcesPath || "", "dist-py", "nova_kernel.exe");
  if (app.isPackaged) {
    return { cmd: packagedBin, args: [] };
  }
  const pyCmd = process.platform === "win32" ? "python" : "python3";
  return {
    cmd: pyCmd,
    args: [path.join(__dirname, "..", "python", "nova_kernel.py")],
  };
}

function startPythonKernel() {
  const { cmd, args } = resolvePythonEntry();
  pyKernel = spawn(cmd, args, { stdio: ["pipe", "pipe", "pipe"] });

  let buffer = "";
  pyKernel.stdout.on("data", (chunk) => {
    buffer += chunk.toString("utf8");
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";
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
        // ignore non-JSON kernel logs
      }
    }
  });
}

function callKernel(method, params = {}) {
  return new Promise((resolve, reject) => {
    if (!pyKernel || pyKernel.killed) {
      return reject(new Error("Python OS kernel is not running"));
    }
    const id = ++reqCounter;
    pending.set(id, { resolve, reject });
    pyKernel.stdin.write(JSON.stringify({ id, method, params }) + "\n");
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 620,
    title: "NovaOS Desktop",
    backgroundColor: "#0a0d18",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, "..", "ui", "index.html"));
}

ipcMain.handle("novaos:kernel", async (_event, payload) => {
  return callKernel(payload.method, payload.params || {});
});

app.whenReady().then(() => {
  startPythonKernel();
  createWindow();
});

app.on("window-all-closed", () => {
  if (pyKernel && !pyKernel.killed) {
    pyKernel.kill();
  }
  if (process.platform !== "darwin") app.quit();
});
