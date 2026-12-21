const { spawn } = require('child_process');
const http = require('http');
const path = require('path');
const os = require('os');
const fs = require('fs');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const firebaseCfg = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', '..', 'firebase.json'), 'utf8'));
const cspHeader = firebaseCfg.hosting.headers[0].headers.find(h => h.key === 'Content-Security-Policy').value;
const websiteDir = fs.existsSync(path.resolve(__dirname, '..', '..', 'website'))
  ? path.resolve(__dirname, '..', '..', 'website')
  : path.resolve(__dirname, '..', 'website');
const screenshotsDir = fs.existsSync(path.resolve(__dirname, '..', '..', 'screenshots'))
  ? path.resolve(__dirname, '..', '..', 'screenshots')
  : path.resolve(__dirname, '..', 'screenshots');
const cdpPort = 9444;
const httpPort = 8089;
const tempUserData = path.join(os.tmpdir(), 'chrome-verify-' + Date.now());

fs.mkdirSync(tempUserData, { recursive: true });
fs.mkdirSync(screenshotsDir, { recursive: true });

function wait(ms) { return new Promise(r => setTimeout(r, ms)); }

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => { try { resolve(JSON.parse(data)); } catch (e) { reject(e); } });
    }).on('error', reject);
  });
}

function checkUrl(url) {
  return new Promise((resolve) => {
    http.get(url, res => {
      resolve({ statusCode: res.statusCode, location: res.headers.location });
    }).on('error', err => resolve({ error: err.message }));
  });
}

// Simple native Node static server with trailing slash & index.html support
function createStaticServer(rootDir, port) {
  const mimeTypes = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.woff2': 'font/woff2',
    '.txt': 'text/plain; charset=utf-8',
    '.xml': 'application/xml; charset=utf-8'
  };

  const resolvedRoot = path.resolve(rootDir);
  const server = http.createServer((req, res) => {
    let reqPath;
    try {
      reqPath = decodeURI(req.url.split('?')[0]);
    } catch (e) {
      res.writeHead(400, { 'Content-Security-Policy': cspHeader });
      return res.end('Bad Request');
    }
    let relativePath = reqPath.replace(/^\/+/, '');
    let filePath = path.resolve(resolvedRoot, relativePath);
    if (filePath !== resolvedRoot && !filePath.startsWith(resolvedRoot + path.sep)) {
      res.writeHead(403, { 'Content-Security-Policy': cspHeader });
      return res.end('Forbidden');
    }

    // If directory, check trailing slash
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      if (!reqPath.endsWith('/')) {
        res.writeHead(301, { Location: reqPath + '/' });
        return res.end();
      }
      filePath = path.join(filePath, 'index.html');
    }

    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      const notFoundPath = path.join(rootDir, '404.html');
      if (fs.existsSync(notFoundPath)) {
        res.writeHead(404, { 'Content-Security-Policy': cspHeader, 'Content-Type': 'text/html; charset=utf-8' });
        fs.createReadStream(notFoundPath).pipe(res);
      } else {
        res.writeHead(404, { 'Content-Security-Policy': cspHeader });
        res.end('Not Found');
      }
      return;
    }

    const ext = path.extname(filePath);
    const contentType = mimeTypes[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Security-Policy': cspHeader, 'Content-Type': contentType });
    fs.createReadStream(filePath).pipe(res);
  });

  return new Promise((resolve) => {
    server.listen(port, () => resolve(server));
  });
}

async function run() {
  console.log('--- Step 1: Starting native Node.js HTTP server on port ' + httpPort + ' ---');
  const server = await createStaticServer(websiteDir, httpPort);
  console.log('Static server listening on http://localhost:' + httpPort);

  console.log('\n--- Step 2: Testing route resolution ---');
  const routes = [
    '/',
    '/tourist-guide/',
    '/tourist-guide/privacy/',
    '/tourist-guide/delete-account/',
    '/voxa/',
    '/voxa/privacy/',
    '/nexus/',
    '/nexus/privacy/',
    '/orvix/',
    '/orvix/privacy/',
    '/privacy/',
    '/contact/',
    '/srushti-birthday/',
    '/privacy.html',
    '/404.html',
    // Non-trailing slash (should redirect to trailing slash)
    '/tourist-guide',
    '/tourist-guide/privacy',
    '/tourist-guide/delete-account',
    '/voxa',
    '/voxa/privacy',
    '/nexus',
    '/nexus/privacy',
    '/orvix',
    '/orvix/privacy',
    '/privacy',
    '/contact',
    '/srushti-birthday'
  ];

  let routeFailures = 0;
  for (const r of routes) {
    const res = await checkUrl(`http://localhost:${httpPort}${r}`);
    const ok = res.statusCode >= 200 && res.statusCode < 400;
    if (!ok) {
      console.error(`FAIL: ${r} -> ${res.statusCode} ${res.error || ''}`);
      routeFailures++;
    } else {
      console.log(`OK: ${r} -> ${res.statusCode}${res.location ? ' (Redirect to: ' + res.location + ')' : ''}`);
    }
  }

  console.log('\n--- Step 3: Launching Headless Chrome via CDP ---');
  const chromeProc = spawn(chromePath, [
    '--headless=new',
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${tempUserData}`,
    '--disable-gpu',
    '--no-sandbox',
    '--no-first-run',
    `http://localhost:${httpPort}/`
  ]);

  await wait(2000);
  const tabs = await getJson(`http://127.0.0.1:${cdpPort}/json`);
  const targetTab = tabs.find(t => t.url.includes('localhost')) || tabs[0];
  const ws = new WebSocket(targetTab.webSocketDebuggerUrl);

  let idCounter = 1;
  const pending = new Map();
  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const msgId = idCounter++;
      pending.set(msgId, { resolve, reject });
      ws.send(JSON.stringify({ id: msgId, method, params }));
    });
  }

  const externalRequests = [];
  const consoleErrors = [];
  const overflowIssues = [];
  const assetIssues = [];
  const functionalIssues = [];

  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) p.reject(msg.error);
      else p.resolve(msg.result);
    }
    if (msg.method === 'Network.requestWillBeSent') {
      const reqUrl = msg.params.request.url;
      if (!reqUrl.startsWith(`http://localhost:${httpPort}`) && !reqUrl.startsWith('data:') && !reqUrl.startsWith('about:')) {
        externalRequests.push(reqUrl);
      }
    }
    if (msg.method === 'Runtime.consoleAPICalled') {
      if (msg.params.type === 'error') {
        const text = msg.params.args.map(a => a.value || a.description).join(' ');
        consoleErrors.push(text);
      }
    }
    if (msg.method === 'Log.entryAdded') {
      if (msg.params.entry && msg.params.entry.level === 'error') {
        consoleErrors.push(msg.params.entry.text);
      }
    }
  };

  await new Promise((resolve, reject) => {
    if (ws.readyState === 1) return resolve();
    ws.onopen = resolve;
    ws.onerror = reject;
  });

  await send('Page.enable');
  await send('Network.enable');
  await send('Runtime.enable');
  await send('Log.enable');

  console.log('\n--- Step 4: Testing every page in Chrome at 360, 768, 1280 & capturing screenshots ---');
  const pagesToTest = [
    { name: 'home', url: `http://localhost:${httpPort}/` },
    { name: 'tourist-guide', url: `http://localhost:${httpPort}/tourist-guide/` },
    { name: 'tourist-guide-privacy', url: `http://localhost:${httpPort}/tourist-guide/privacy/` },
    { name: 'tourist-guide-delete', url: `http://localhost:${httpPort}/tourist-guide/delete-account/` },
    { name: 'voxa', url: `http://localhost:${httpPort}/voxa/` },
    { name: 'voxa-privacy', url: `http://localhost:${httpPort}/voxa/privacy/` },
    { name: 'nexus', url: `http://localhost:${httpPort}/nexus/` },
    { name: 'nexus-privacy', url: `http://localhost:${httpPort}/nexus/privacy/` },
    { name: 'orvix', url: `http://localhost:${httpPort}/orvix/` },
    { name: 'orvix-privacy', url: `http://localhost:${httpPort}/orvix/privacy/` },
    { name: 'studio-privacy', url: `http://localhost:${httpPort}/privacy/` },
    { name: 'contact', url: `http://localhost:${httpPort}/contact/` },
    { name: '404', url: `http://localhost:${httpPort}/404.html` },
    { name: 'srushti-birthday', url: `http://localhost:${httpPort}/srushti-birthday/` }
  ];

  const viewports = [
    { width: 360, height: 740, label: '360' },
    { width: 768, height: 1024, label: '768' },
    { width: 1280, height: 800, label: '1280' }
  ];

  for (const p of pagesToTest) {
    console.log(`Checking ${p.name}...`);
    await send('Page.navigate', { url: p.url });
    await wait(500);

    // Trigger eager load of lazy images by scrolling each img into view instantly and waiting for load
    await send('Runtime.evaluate', {
      awaitPromise: true,
      expression: `(async () => {
        for (const img of document.querySelectorAll('img')) {
          img.scrollIntoView({ behavior: 'instant', block: 'center' });
          if (!img.complete) {
            await new Promise(r => {
              img.addEventListener('load', r, { once: true });
              img.addEventListener('error', r, { once: true });
              setTimeout(r, 1500);
            });
          }
        }
        window.scrollTo({ top: 0, behavior: 'instant' });
      })()`
    });
    await wait(250);

    const pageAudit = await send('Runtime.evaluate', {
      returnByValue: true,
      expression: `(() => {
        const h1Count = document.querySelectorAll('h1').length;
        const brokenImgs = [...document.querySelectorAll('img')]
          .filter(i => !i.complete || i.naturalWidth === 0)
          .map(i => i.getAttribute('src'));
        const missingAlts = [...document.querySelectorAll('img')]
          .filter(i => i.getAttribute('alt') === null)
          .map(i => i.getAttribute('src'));
        return { h1Count, brokenImgs, missingAlts };
      })()`
    });
    if (pageAudit.result?.value) {
      const { h1Count, brokenImgs, missingAlts } = pageAudit.result.value;
      if (h1Count !== 1) {
        const msg = `${p.name}: expected 1 h1, found ${h1Count}`;
        console.error('  FAIL: ' + msg);
        functionalIssues.push(msg);
      }
      if (brokenImgs.length > 0) {
        const msg = `${p.name}: broken images: ${brokenImgs.join(', ')}`;
        console.error('  FAIL: ' + msg);
        assetIssues.push(msg);
      }
      if (missingAlts.length > 0) {
        const msg = `${p.name}: images missing alt attribute: ${missingAlts.join(', ')}`;
        console.error('  FAIL: ' + msg);
        assetIssues.push(msg);
      }
    }

    for (const vp of viewports) {
      await send('Emulation.setDeviceMetricsOverride', {
        width: vp.width,
        height: vp.height,
        deviceScaleFactor: 1,
        mobile: vp.width <= 768
      });
      await wait(250);

      // Check horizontal overflow (scrollWidth > innerWidth)
      const overflowEval = await send('Runtime.evaluate', {
        expression: 'document.documentElement.scrollWidth > window.innerWidth'
      });
      if (overflowEval.result && overflowEval.result.value) {
        const msg = `Horizontal overflow detected on ${p.name} at width ${vp.width}!`;
        console.error('  FAIL: ' + msg);
        overflowIssues.push(msg);
      }

      // Save screenshot for home, tourist-guide, tourist-guide-privacy, and voxa
      if (['home', 'tourist-guide', 'tourist-guide-privacy', 'voxa'].includes(p.name)) {
        const screenshot = await send('Page.captureScreenshot', { format: 'png' });
        const filePath = path.join(screenshotsDir, `redesign-${p.name}-${vp.label}.png`);
        fs.writeFileSync(filePath, Buffer.from(screenshot.data, 'base64'));
        console.log(`  Saved screenshot: redesign-${p.name}-${vp.label}.png`);
      }
    }
  }

  console.log('\n--- Step 4b: Interactive, Sticky, Map Pin & Focus Trap Audit ---');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `http://localhost:${httpPort}/` });
  await wait(400);
  const homeCheck = await send('Runtime.evaluate', {
    returnByValue: true,
    expression: `(() => {
      const btn = document.getElementById('btn-tidy-route');
      btn.click();
      const tidied = btn.textContent;
      btn.click();
      const reset = btn.textContent;
      document.getElementById('tab-map').click();
      const pins = [...document.querySelectorAll('.map-pin')].map(p => {
        const r = p.getBoundingClientRect();
        return { x: Math.round(r.left), y: Math.round(r.top) };
      });
      return { tidied, reset, pins };
    })()`
  });
  const hc = homeCheck.result.value;
  if (hc.tidied !== 'Route tidied' || hc.reset !== 'Tidy up the route') {
    functionalIssues.push(`Itinerary tidy failed: ${hc.tidied} / ${hc.reset}`);
  }
  if (hc.pins.length !== 3 || (hc.pins[0].x === hc.pins[1].x && hc.pins[0].y === hc.pins[1].y)) {
    functionalIssues.push(`Map pins collapsed or missing: ${JSON.stringify(hc.pins)}`);
  }

  // Sticky header & sticky TOC check
  await send('Page.navigate', { url: `http://localhost:${httpPort}/tourist-guide/privacy/` });
  await wait(400);
  await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 640, y: 400, deltaX: 0, deltaY: 900 });
  await wait(400);
  const stickyCheck = await send('Runtime.evaluate', {
    returnByValue: true,
    expression: `(() => ({
      scrollY: window.scrollY,
      headerTop: Math.round(document.querySelector('.site-header').getBoundingClientRect().top),
      tocTop: Math.round(document.querySelector('.toc').getBoundingClientRect().top)
    }))()`
  });
  const sc = stickyCheck.result.value;
  if (sc.scrollY < 200 || sc.headerTop !== 0 || sc.tocTop < 64 || sc.tocTop > 120) {
    functionalIssues.push(`Sticky positioning failed: ${JSON.stringify(sc)}`);
  }

  // Mobile focus trap check
  await send('Emulation.setDeviceMetricsOverride', { width: 360, height: 740, deviceScaleFactor: 1, mobile: true });
  await send('Page.navigate', { url: `http://localhost:${httpPort}/` });
  await wait(400);
  await send('Runtime.evaluate', { expression: `document.getElementById('menu-toggle').click();` });
  await wait(150);
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers: 8 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers: 8 });
  const trapAfterShiftTab = await send('Runtime.evaluate', { returnByValue: true, expression: `document.activeElement?.id` });
  if (trapAfterShiftTab.result.value !== 'menu-toggle') {
    functionalIssues.push(`Mobile menu Shift+Tab focus trap failed: active=${trapAfterShiftTab.result.value}`);
  }
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  const trapAfterForwardTab = await send('Runtime.evaluate', { returnByValue: true, expression: `document.activeElement?.getAttribute('href')` });
  if (trapAfterForwardTab.result.value !== '/#products') {
    functionalIssues.push(`Mobile menu forward Tab focus trap failed: active=${trapAfterForwardTab.result.value}`);
  }
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  const menuClosedOk = await send('Runtime.evaluate', {
    returnByValue: true,
    expression: `!document.getElementById('main-nav').classList.contains('is-open') && document.activeElement?.id === 'menu-toggle'`
  });
  if (!menuClosedOk.result.value) {
    functionalIssues.push('Mobile menu Escape close/focus return failed');
  }

  // Accordion smooth toggle & copy email check
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `http://localhost:${httpPort}/tourist-guide/` });
  await wait(350);
  await send('Runtime.evaluate', { expression: `document.querySelector('.accordion-item summary').click();` });
  await wait(350);
  const accClosed = await send('Runtime.evaluate', { returnByValue: true, expression: `!document.querySelector('.accordion-item').open` });
  if (!accClosed.result.value) {
    functionalIssues.push('Accordion failed to close on click');
  }
  await send('Page.navigate', { url: `http://localhost:${httpPort}/contact/` });
  await wait(350);
  await send('Browser.grantPermissions', {
    origin: `http://localhost:${httpPort}`,
    permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite']
  });
  await send('Runtime.evaluate', { expression: `document.getElementById('copy-email-btn').click();`, userGesture: true });
  await wait(250);
  const copyStatusText = await send('Runtime.evaluate', { returnByValue: true, expression: `document.getElementById('copy-status').textContent` });
  if (copyStatusText.result.value !== 'Copied!') {
    functionalIssues.push(`Copy email status unexpected: ${copyStatusText.result.value}`);
  }

  console.log('\n--- Step 5: External Network Requests Audit ---');
  if (externalRequests.length === 0) {
    console.log('PASS: Zero external third-party network requests made! (100% self-contained)');
  } else {
    console.error('FAIL: Detected external requests:');
    externalRequests.forEach(u => console.error('  - ' + u));
  }

  console.log('\n--- Step 6: Console & CSP Error Audit ---');
  if (consoleErrors.length === 0) {
    console.log('PASS: Zero console or CSP errors on any page!');
  } else {
    console.error('FAIL: Detected console/CSP errors:');
    consoleErrors.forEach(e => console.error('  - ' + e));
  }

  // Cleanup
  ws.close();
  chromeProc.kill();
  server.close();
  await wait(400);
  try { fs.rmSync(tempUserData, { recursive: true, force: true }); } catch (e) {}

  if (routeFailures > 0 || overflowIssues.length > 0 || assetIssues.length > 0 || functionalIssues.length > 0 || externalRequests.length > 0 || consoleErrors.length > 0) {
    console.error('\nVerification FAILED!');
    if (functionalIssues.length > 0) console.error('Functional issues:', functionalIssues);
    process.exit(1);
  }
  console.log('\nVerification complete (ALL PASSED)!');
}

run().catch(err => {
  console.error('Verification error:', err);
  process.exit(1);
});
