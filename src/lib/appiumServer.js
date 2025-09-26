const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs-extra');

function resolveAppiumBin() {
  // Try local node_modules/.bin/appium first, then fallback to global 'appium'
  const local = path.join(process.cwd(), 'node_modules', '.bin', process.platform === 'win32' ? 'appium.cmd' : 'appium');
  if (fs.existsSync(local)) return local;
  return 'appium';
}

async function startAppium({ port=4723, logFile }) {
  const bin = resolveAppiumBin();
  await fs.ensureFile(logFile);
  const out = fs.createWriteStream(logFile, { flags: 'a' });
  const err = fs.createWriteStream(logFile, { flags: 'a' });

  const proc = spawn(bin, ['--port', String(port)], { stdio: ['ignore', 'pipe', 'pipe'] });
  proc.stdout.pipe(out);
  proc.stderr.pipe(err);

  let started = false;
  await new Promise((resolve, reject) => {
    const to = setTimeout(() => reject(new Error('Appium start timeout')), 15000);
    proc.stdout.on('data', (buf) => {
      const s = String(buf);
      if (!started && /Appium REST http interface listener/.test(s)) {
        started = true;
        clearTimeout(to);
        resolve();
      }
    });
    proc.on('error', reject);
    proc.on('exit', (code) => {
      if (!started) reject(new Error('Appium exited early: ' + code));
    });
  });

  return {
    port,
    proc,
    stop: () => new Promise((resolve) => {
      if (!proc || proc.killed) return resolve();
      proc.once('exit', () => resolve());
      proc.kill();
      setTimeout(() => resolve(), 3000);
    })
  };
}

module.exports = { startAppium };
