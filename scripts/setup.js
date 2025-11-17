const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('Installing dependencies...\n');

try {
  console.log('1/3 Installing root dependencies...');
  execSync('npm install', { stdio: 'inherit' });

  console.log('\n2/3 Installing frontend dependencies...');
  execSync('npm install', { cwd: 'frontend', stdio: 'inherit' });

  console.log('\n3/3 Installing Python dependencies...');
  const pythonCmd = process.platform === 'win32' ? 'pip' : 'pip3';
  execSync(`${pythonCmd} install -r backend/requirements.txt`, { stdio: 'inherit' });

  console.log('\n✅ Setup complete! Run "npm run dev" to start the app.');
} catch (error) {
  console.error('\n❌ Setup failed:', error.message);
  process.exit(1);
}
