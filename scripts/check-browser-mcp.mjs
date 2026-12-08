import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

// Verify protocol startup without opening a browser or accessing any website.
const child = spawn(process.execPath, [
  'node_modules/@playwright/mcp/cli.js', '--browser', 'chrome',
  '--headless', '--isolated', '--no-webmcp',
], { stdio: ['pipe', 'pipe', 'pipe'] });
const lines = createInterface({ input: child.stdout });
let stderr = '';
child.stderr.on('data', chunk => { stderr += String(chunk).slice(0, 4096); });
const send = message => child.stdin.write(`${JSON.stringify(message)}\n`);

try {
  const names = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('MCP startup timed out')), 20_000);
    child.once('error', reject);
    child.once('exit', code => reject(new Error(`MCP exited ${code}: ${stderr}`)));
    lines.on('line', line => {
      let message;
      try { message = JSON.parse(line); } catch { return; }
      if (message.error) return reject(new Error(message.error.message));
      if (message.id === 1) {
        send({ jsonrpc: '2.0', method: 'notifications/initialized' });
        send({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
      } else if (message.id === 2) {
        clearTimeout(timeout);
        resolve(message.result.tools.map(tool => tool.name));
      }
    });
    send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {
      protocolVersion: '2025-03-26', capabilities: {},
      clientInfo: { name: 'company-day-check', version: '1.0.0' },
    } });
  });
  if (!names.includes('browser_navigate') || !names.includes('browser_snapshot')) {
    throw new Error('Expected browser tools were not returned.');
  }
  console.log(`PASS: Playwright MCP started and exposed ${names.length} browser tools.`);
} finally {
  lines.close();
  child.kill();
}
