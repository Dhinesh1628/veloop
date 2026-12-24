// Browser tests: npm run test:e2e
// Starts the API with a temporary database and the site, then drives a headless Chrome or Edge.
// Set BROWSER to the browser's path if it isn't found. Nothing real is touched.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { audit } from './audit.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const API = 'http://localhost:5056';
const SITE = 'http://localhost:5193';
const browser = [
  process.env.BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((p) => p && existsSync(p));
if (!browser) throw new Error('No Chrome or Edge found. Set BROWSER to its path.');

const env = { ...process.env, PORT: '5056', CLIENT_URL: SITE, VITE_API_URL: API, JWT_SECRET: 'e2e-secret' };
const kids = [];
const output = [];
const start = (cmd, args, cwd, extra) => {
  const kid = spawn(cmd, args, { cwd, env: { ...env, ...extra }, stdio: ['ignore', 'pipe', 'pipe'] });
  for (const stream of [kid.stdout, kid.stderr]) stream.on('data', (d) => output.push(String(d)));
  kids.push(kid);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const failures = [];
const problems = new Set();

let snapshot = async () => '';
async function until(what, fn, ms = 30000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn().catch(() => false)) return true;
    await wait(300);
  }
  failures.push(what);
  console.log('  ✖', what, await snapshot().catch(() => ''));
  return false;
}
const check = async (what, fn, ms) => (await until(what, fn, ms)) && console.log('  ✓', what);

try {
  // pages load far faster than a person would, so the API skips rate limits; backend tests cover those
  start(process.execPath, ['scripts/devMemory.js'], join(root, 'backend'), { NODE_ENV: 'test' });
  start(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), '--port', '5193', '--strictPort', '--bypass-lock'], root);
  start(browser, ['--headless=new', '--remote-debugging-port=9335', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'e2e-'))}`, '--no-first-run', 'about:blank'], root);
  if (!(await until('the API starts', () => fetch(`${API}/api/health`).then((r) => r.ok), 120000))) throw new Error(`API did not start\n${output.join('').slice(-1500)}`);

  if (!(await until('the site starts', () => fetch(SITE).then((r) => r.ok), 120000))) throw new Error('site did not start');

  let page;
  await until('the browser starts', async () => (page = (await (await fetch('http://127.0.0.1:9335/json')).json()).find((t) => t.type === 'page')), 120000);
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const pending = new Map();
  const send = (method, params = {}) => new Promise((r) => { pending.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    pending.get(m.id)?.(m);
    if (m.method === 'Page.javascriptDialogOpening') send('Page.handleJavaScriptDialog', { accept: true });
    if (m.method === 'Runtime.exceptionThrown') problems.add(m.params.exceptionDetails.exception?.description?.slice(0, 200));
  };
  await send('Runtime.enable');
  await send('Page.enable');

  const run = async (x) => (await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true })).result?.result?.value;
  snapshot = () => run(`location.pathname + ' | h1=' + (document.querySelector('main h1')?.textContent || 'none') + ' | ' + document.body.innerText.replace(/\\s+/g, ' ').slice(0, 220)`);
  const size = (w) => send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: w < 768 });
  const shows = (text) => () => run(`document.body.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())})`);
  const at = (path) => () => run(`location.pathname === ${JSON.stringify(path)}`);
  const loaded = () => run(`Boolean(document.querySelector('main h1')) && !/Bringing your rewards|Loading/.test(document.body.innerText)`);
  const go = async (path) => { await run('window.__old = true'); await send('Page.navigate', { url: SITE + path }); await wait(600); await until(`${path} loads`, async () => !(await run('window.__old')) && loaded()); };
  const click = async (text) => {
    await until(`button "${text}"`, () => run(`(() => { const el = [...document.querySelectorAll('[role=dialog] button, main button, header button')].find((b) => !b.disabled && b.textContent.trim().startsWith(${JSON.stringify(text)})); el?.click(); return Boolean(el); })()`), 15000);
  };
  const fill = (selector, value, n = 0) => run(`(() => { const el = document.querySelectorAll(${JSON.stringify(selector)})[${n}]; if (!el) return false; Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, ${JSON.stringify(value)}); el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  const signOut = async () => { await go('/'); await run('localStorage.clear(); sessionStorage.clear()'); };
  const logIn = async (path, user, password) => {
    await signOut();
    await go(path);
    await fill('main form input:not([type=password]):not([type=checkbox])', user);
    await fill('main form input[type=password]', password);
    await run(`document.querySelector('main form').requestSubmit()`);
  };
  const audited = new Map();
  const inspect = async (name) => {
    await wait(700); // let transitions finish before measuring colours
    for (const issue of (await run(`(${audit})()`)) || []) audited.set(`${name}: ${issue}`, true);
    if (await run('document.documentElement.scrollWidth > document.documentElement.clientWidth')) audited.set(`${name}: scrolls sideways`, true);
  };

  console.log('Visitor');
  await size(1280);
  await go('/wallet');
  await check('wallet asks visitors to log in', at('/login'));
  await go('/admin');
  await check('admin asks visitors to log in', at('/admin/login'));
  for (const width of [1280, 360]) {
    await size(width);
    for (const path of ['/', '/prizes', '/prizes/airpods-pro', '/winners', '/login', '/earn', '/terms', '/draw/GW-2026-12']) {
      await go(path);
      await inspect(`${width}px ${path}`);
    }
  }
  await size(1280);

  console.log('New customer');
  await go('/login');
  await click('Create account');
  await until('the signup form appears', () => run(`Boolean(document.querySelector('#name'))`));
  await wait(500);
  for (const [field, value] of Object.entries({ name: 'Test Person', email: 'e2e@example.test', phone: '9876543210', password: 'firstPass1', confirm: 'firstPass1' })) await fill(`#${field}`, value);
  await run(`document.querySelector('main input[type=checkbox]').click()`);
  await wait(500);
  await run(`document.querySelector('main form').requestSubmit()`);
  await check('can create an account', at('/'));
  await go('/prizes/airpods-pro');
  await click('Join Giveaway');
  await click('Confirm');
  await check('can join a prize', shows('successfully recorded'));
  await go('/my-participations');
  await check('sees a ticket number', shows('Ticket '));
  await inspect('my participations');
  await go('/wallet');
  await inspect('wallet');
  await go('/profile');
  await inspect('profile');
  await fill('input[autocomplete=current-password]', 'wrong-one9');
  await fill('input[autocomplete=new-password]', 'secondPass2');
  await click('Change password');
  await check('a wrong current password is refused', shows('current password is wrong'));
  await fill('input[autocomplete=current-password]', 'firstPass1');
  await click('Change password');
  await check('can change the password', shows('Password changed'));
  await logIn('/login', 'e2e@example.test', 'secondPass2');
  await check('the new password works', at('/'));
  await go('/profile');
  await run(`localStorage.setItem('veloop-token', 'broken')`);
  await fill('#name', 'Other Name');
  await wait(200);
  await click('Save');
  await check('a dead session is sent to log in', at('/login'));
  await logIn('/login', 'VE10025', 'demo1234');
  await check('demo customer logs in', at('/'));
  await go('/admin');
  await check('customers are refused the admin portal', shows('Access denied'));

  console.log('Admin');
  await logIn('/admin/login', 'VE90001', 'demo1234');
  await check('admin logs in', at('/admin'));
  for (const name of ['', 'giveaways', 'prizes', 'participants', 'entries', 'claims', 'fraud', 'transactions', 'audit-logs', 'settings']) {
    await go(`/admin/${name}`);
    await wait(500);
    await inspect(`admin/${name || 'dashboard'}`);
  }
  await go('/admin/giveaways');
  await click('End now');
  await check('can end a giveaway', shows('Giveaway ended'));
  await go('/admin/winners');
  await click('Run selection');
  await check('can draw winners', shows('new winners drawn'));
  await click('Verify all');
  await check('can verify winners', shows('verified,'));
  await click('Publish winners');
  await check('can publish winners', shows('Winners published'));
  await inspect('admin/winners');
  await go('/draw/GW-2026-12');
  await click('Check it in my browser');
  await check('the public draw check passes', () => run(`document.body.innerText.includes('✓ The number matches') && !document.body.innerText.includes('✗')`));
  await inspect('draw revealed');
  ws.close();

  console.log(`\nAccessibility and layout: ${audited.size ? `${audited.size} problem(s)` : 'no problems found'}`);
  [...audited.keys()].slice(0, 40).forEach((line) => console.log('  -', line));
  if (audited.size) failures.push('accessibility');
  if (problems.size) failures.push(...problems);
  console.log(failures.length ? `\nFAILED: ${failures.join('; ')}` : '\nAll browser tests passed');
} finally {
  kids.forEach((k) => k.kill());
}
process.exit(failures.length ? 1 : 0);
