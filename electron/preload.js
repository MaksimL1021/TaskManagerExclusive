const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  backendPort: Number(process.env.NOTE_BACKEND_PORT) || 5174,
});
