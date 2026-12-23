const { app, BrowserWindow } = require("electron");
const path = require("node:path");
const { spawn } = require("node:child_process");
let host;
function createWindow() {
  const win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 820, minHeight: 560,
    backgroundColor: "#071426",
    title: "FOX PARTY",
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false }
  });
  win.loadURL("http://localhost:3000");
}
app.whenReady().then(() => {
  host = spawn(process.execPath, [path.join(__dirname, "..", "server", "index.cjs")], {
    env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" }, stdio: "ignore"
  });
  setTimeout(createWindow, 900);
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
app.on("before-quit", () => { if (host) host.kill(); });
