const { app, BrowserWindow } = require("electron");
const path = require("node:path");

app.whenReady().then(() => {
  app.setAppUserModelId("com.doksandakika.manager2027");
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 850,
    minHeight: 600,
    icon: path.join(__dirname, "../dist/icon.ico"),
    backgroundColor: "#080f0c",
    autoHideMenuBar: true,
    title: "DOKSAN DAKİKA 2027",
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  });
  win.webContents.setWindowOpenHandler(() => ({action:"deny"}));
  win.webContents.on("will-navigate", e => e.preventDefault());
  win.loadFile(path.join(__dirname, "../dist/index.html"));
});
app.on("window-all-closed", () => app.quit());