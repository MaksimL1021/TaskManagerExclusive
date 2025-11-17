const { spawn } = require('child_process');
const process = require('process');

const pythonCmd = process.platform === 'win32' ? 'python' : 'python3';
const pythonProcess = spawn(pythonCmd, ['backend/main.py'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    NOTE_BACKEND_PORT: '5174',
    PYTHONUNBUFFERED: '1'
  }
});

pythonProcess.on('exit', (code) => {
  process.exit(code);
});
