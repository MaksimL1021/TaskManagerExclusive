const { app, BrowserWindow } = require('electron');
const path = require('path');
const { spawn } = require('child_process');

let mainWindow;
let pythonProcess;

const isDev = !!process.env.ELECTRON_RENDERER_URL;
const NOTE_BACKEND_PORT = process.env.NOTE_BACKEND_PORT || 5174;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 700,
    title: 'Notes App',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
    backgroundColor: '#0f172a',
  });

  const rendererUrl = isDev 
    ? process.env.ELECTRON_RENDERER_URL 
    : `file://${path.join(__dirname, '..', 'frontend', 'dist', 'index.html')}`;
  
  console.log('[Electron] Loading:', rendererUrl);
  mainWindow.loadURL(rendererUrl);
}

function startPythonBackend() {
  if (isDev) {
    console.log('[Electron] Skipping Python backend (dev mode)');
    return;
  }

  const scriptPath = path.join(__dirname, '..', 'backend', 'main.py');
  const pythonCmd = process.platform === 'win32' ? 'python' : 'python3';
  
  pythonProcess = spawn(pythonCmd, [scriptPath], {
    env: {
      ...process.env,
      NOTE_BACKEND_PORT: NOTE_BACKEND_PORT,
      PYTHONUNBUFFERED: '1',
    },
  });

  pythonProcess.stdout.on('data', (data) => {
    console.log(`[Python] ${data}`);
  });

  pythonProcess.stderr.on('data', (data) => {
    console.error(`[Python Error] ${data}`);
  });

  pythonProcess.on('exit', (code) => {
    console.log(`[Python] Process exited with code ${code}`);
    pythonProcess = null;
  });
}

app.whenReady().then(() => {
  startPythonBackend();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('quit', () => {
  if (pythonProcess) {
    pythonProcess.kill();
  }
});
