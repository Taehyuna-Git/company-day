import { spawn } from 'node:child_process';
import { mkdir, access } from 'node:fs/promises';
import { createServer } from 'node:net';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

// Audit a local, anonymous preview only; never point this script at production.
await access('dist/cloudflare/public/index.html').catch(() => {
  throw new Error('Run npm run build:cloudflare before the Lighthouse audit.');
});
await mkdir('.quality-reports', { recursive: true });

const socket = createServer();
await new Promise((ok, fail) => socket.once('error', fail).listen(0, '127.0.0.1', ok));
const port = socket.address().port;
await new Promise((ok, fail) => socket.close(error => error ? fail(error) : ok()));
const url = `http://127.0.0.1:${port}/`;
const preview = spawn(process.execPath, ['cloudflare/preview.mjs'], {
  env: { ...process.env, PORT: String(port) },
  stdio: 'inherit',
});
let previewError;
preview.on('error', error => { previewError = error; });

try {
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    if (previewError) throw previewError;
    if (preview.exitCode !== null) throw new Error(`Preview exited: ${preview.exitCode}`);
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(1000) });
      if (response.ok) { ready = true; break; }
    } catch {}
    await delay(200);
  }
  if (!ready) throw new Error('Local preview did not start.');

  const report = resolve('.quality-reports/lighthouse.html');
  const lighthouse = spawn(process.execPath, [
    'node_modules/lighthouse/cli/index.js', url,
    '--only-categories=performance,accessibility,best-practices,seo',
    '--output=html', `--output-path=${report}`,
    '--chrome-flags=--headless --disable-gpu',
    '--quiet',
  ], { stdio: 'inherit', env: process.env });
  const code = await new Promise((ok, fail) => {
    lighthouse.once('error', fail);
    lighthouse.once('exit', ok);
  });
  if (code !== 0) throw new Error(`Lighthouse exited: ${code}`);
  console.log(`Lighthouse report: ${report}`);
} finally {
  preview.kill();
}
