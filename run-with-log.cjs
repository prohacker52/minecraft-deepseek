const fs = require('node:fs');
const { spawn } = require('node:child_process');
const path = require('node:path');
const log = fs.createWriteStream(path.join(__dirname, 'mindcraft-runtime.log'), { flags: 'a' });
log.write(`\n=== Mindcraft start ${new Date().toISOString()} ===\n`);
const child = spawn(process.execPath, ['main.js'], {
  cwd: path.join(__dirname, 'mindcraft-0.1.4'),
  stdio: ['inherit', 'pipe', 'pipe'],
});
child.stdout.on('data', chunk => { process.stdout.write(chunk); log.write(chunk); });
child.stderr.on('data', chunk => { process.stderr.write(chunk); log.write(chunk); });
child.on('error', error => { console.error(error); log.end(String(error)); process.exitCode = 1; });
child.on('exit', (code, signal) => {
  log.end(`\n=== Exit ${code}, signal ${signal} ===\n`);
  process.exitCode = code ?? 1;
});
process.on('SIGINT', () => child.kill('SIGINT'));
