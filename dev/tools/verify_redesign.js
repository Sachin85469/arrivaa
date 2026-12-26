const { spawn } = require('child_process');
const http = require('http');
const path = require('path');
const os = require('os');
const fs = require('fs');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const firebaseCfg = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', '..', 'firebase.json'), 'utf8'));
const cspHeader = firebaseCfg.hosting.headers[0].headers.find(h => h.key === 'Content-Security-Policy').value;
const websiteDir = path.resolve(__dirname, '..', '..', 'website');
const screenshotsDir = path.resolve(__dirname, '..', '..', 'screenshots');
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
    const relativePath = reqPath.replace(/^\/+/, '');
    let filePath = path.resolve(resolvedRoot, relativePath);
    if (filePath !== resolvedRoot && !filePath.startsWith(resolvedRoot + path.sep)) {
      res.writeHead(403, { 'Content-Security-Policy': cspHeader });
      return res.end('Forbidden');
    }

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
  console.log('--- Step 1: Starting static HTTP server on port ' + httpPort + ' ---');
  const server = await createStaticServer(websiteDir, httpPort);

  console.log('\n--- Step 2: Testing route resolution ---');
  const routes = [
    '/', '/products/', '/releases/', '/about/', '/support/',
    '/voxa/', '/voxa/privacy/',
    '/tourist-guide/', '/tourist-guide/privacy/', '/tourist-guide/delete-account/',
    '/nexus/', '/nexus/privacy/',
    '/orvix/', '/orvix/privacy/',
    '/privacy/', '/terms/', '/contact/', '/srushti-birthday/',
    '/privacy.html', '/404.html',
    '/products', '/releases', '/about', '/support', '/terms',
    '/voxa', '/voxa/privacy',
    '/tourist-guide', '/tourist-guide/privacy', '/tourist-guide/delete-account',
    '/nexus', '/nexus/privacy', '/orvix', '/orvix/privacy',
    '/privacy', '/contact', '/srushti-birthday'
  ];

  let routeFailures = 0;
  for (const r of routes) {
    const res = await checkUrl(`http://localhost:${httpPort}${r}`);
    if (res.statusCode >= 200 && res.statusCode < 400) {
      console.log(`OK: ${r} -> ${res.statusCode}${res.location ? ' -> ' + res.location : ''}`);
    } else {
      console.error(`FAIL: ${r} -> ${res.statusCode} ${res.error || ''}`);
      routeFailures++;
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
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      consoleErrors.push(msg.params.args.map(a => a.value || a.description).join(' '));
    }
    if (msg.method === 'Log.entryAdded' && msg.params.entry?.level === 'error') {
      consoleErrors.push(msg.params.entry.text);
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

  const pagesToTest = [
    { name: 'home', url: `http://localhost:${httpPort}/` },
    { name: 'products', url: `http://localhost:${httpPort}/products/` },
    { name: 'releases', url: `http://localhost:${httpPort}/releases/` },
    { name: 'about', url: `http://localhost:${httpPort}/about/` },
    { name: 'support', url: `http://localhost:${httpPort}/support/` },
    { name: 'voxa', url: `http://localhost:${httpPort}/voxa/` },
    { name: 'voxa-privacy', url: `http://localhost:${httpPort}/voxa/privacy/` },
    { name: 'tourist-guide', url: `http://localhost:${httpPort}/tourist-guide/` },
    { name: 'tourist-guide-privacy', url: `http://localhost:${httpPort}/tourist-guide/privacy/` },
    { name: 'tourist-guide-delete', url: `http://localhost:${httpPort}/tourist-guide/delete-account/` },
    { name: 'nexus', url: `http://localhost:${httpPort}/nexus/` },
    { name: 'nexus-privacy', url: `http://localhost:${httpPort}/nexus/privacy/` },
    { name: 'orvix', url: `http://localhost:${httpPort}/orvix/` },
    { name: 'orvix-privacy', url: `http://localhost:${httpPort}/orvix/privacy/` },
    { name: 'studio-privacy', url: `http://localhost:${httpPort}/privacy/` },
    { name: 'terms', url: `http://localhost:${httpPort}/terms/` },
    { name: 'contact', url: `http://localhost:${httpPort}/contact/` },
    { name: '404', url: `http://localhost:${httpPort}/404.html` },
    { name: 'srushti-birthday', url: `http://localhost:${httpPort}/srushti-birthday/` }
  ];

  const viewports = [
    { width: 360, height: 740, label: '360' },
    { width: 768, height: 1024, label: '768' },
    { width: 1280, height: 800, label: '1280' }
  ];

  const shotPages = new Set(['home', 'products', 'voxa', 'tourist-guide', 'tourist-guide-privacy', 'releases', 'support']);

  console.log('\n--- Step 4: Auditing 19 pages across 360, 768, 1280 ---');
  for (const p of pagesToTest) {
    await send('Page.navigate', { url: p.url });
    await wait(350);

    await send('Runtime.evaluate', {
      awaitPromise: true,
      expression: `(async () => {
        for (const img of document.querySelectorAll('img')) {
          img.loading = 'eager';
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
    await wait(200);

    const audit = await send('Runtime.evaluate', {
      returnByValue: true,
      expression: `(() => ({
        h1Count: document.querySelectorAll('h1').length,
        brokenImgs: [...document.querySelectorAll('img')].filter(i => !i.complete || i.naturalWidth === 0).map(i => i.getAttribute('src')),
        missingAlts: [...document.querySelectorAll('img')].filter(i => i.getAttribute('alt') === null).map(i => i.getAttribute('src')),
        hasTgInNav: [...document.querySelectorAll('.main-nav a')].some(a => a.textContent.trim() === 'Tourist Guide'),
        hasHomeInNav: [...document.querySelectorAll('.main-nav a')].some(a => a.textContent.trim() === 'Home' && a.getAttribute('href') === '/'),
        homeCurrent: [...document.querySelectorAll('.main-nav a')].some(a => a.textContent.trim() === 'Home' && a.getAttribute('aria-current') === 'page')
      }))()`
    });
    const a = audit.result.value;
    if (a.h1Count !== 1) functionalIssues.push(`${p.name}: expected 1 h1, found ${a.h1Count}`);
    if (a.brokenImgs.length) assetIssues.push(`${p.name}: broken images: ${a.brokenImgs.join(', ')}`);
    if (a.missingAlts.length) assetIssues.push(`${p.name}: missing alt: ${a.missingAlts.join(', ')}`);
    if (a.hasTgInNav) functionalIssues.push(`${p.name}: Tourist Guide still hardcoded in top nav`);
    if (p.name !== 'srushti-birthday' && !a.hasHomeInNav) functionalIssues.push(`${p.name}: Home link missing from top nav`);
    if (p.name === 'home' && !a.homeCurrent) functionalIssues.push('home: Home nav link missing aria-current="page"');

    for (const vp of viewports) {
      await send('Emulation.setDeviceMetricsOverride', {
        width: vp.width, height: vp.height, deviceScaleFactor: 1, mobile: vp.width <= 768
      });
      await wait(180);
      const ov = await send('Runtime.evaluate', { expression: 'document.documentElement.scrollWidth > window.innerWidth' });
      if (ov.result?.value) {
        overflowIssues.push(`${p.name} at ${vp.width}px`);
        console.error(`  FAIL overflow: ${p.name} at ${vp.width}px`);
      }
      if (shotPages.has(p.name)) {
        const shot = await send('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(screenshotsDir, `redesign-${p.name}-${vp.label}.png`), Buffer.from(shot.data, 'base64'));
      }
    }
    console.log(`PASS: ${p.name}`);
  }

  console.log('\n--- Step 4b: Interactive Warm Matte Studio Checks ---');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

  // Home 3D Stage Switcher + live 3D hover tilt check on button & stage
  await send('Page.navigate', { url: `http://localhost:${httpPort}/` });
  await wait(350);
  const stageCheck = await send('Runtime.evaluate', {
    returnByValue: true,
    expression: `(() => {
      document.querySelector('.stage-pill[data-stage-pick="tourist"]').click();
      return document.getElementById('stage-rig').getAttribute('data-focus');
    })()`
  });
  if (stageCheck.result.value !== 'tourist') functionalIssues.push('Home 3D stage switcher failed');

  const stageRect = (await send('Runtime.evaluate', {
    returnByValue: true,
    expression: `(() => { const r = document.querySelector('[data-tilt-stage]').getBoundingClientRect(); return { x: r.left + r.width * 0.8, y: r.top + r.height * 0.25 }; })()`
  })).result.value;
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: stageRect.x, y: stageRect.y });
  await wait(320);
  const stageTiltCheck = (await send('Runtime.evaluate', {
    returnByValue: true,
    expression: `document.getElementById('stage-rig').style.transform`
  })).result.value;
  if (!stageTiltCheck || !stageTiltCheck.includes('rotate')) {
    functionalIssues.push(`Home 3D stage tilt did not activate: "${stageTiltCheck}"`);
  }
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 40, y: 40 });
  await wait(140);
  const stageReturnCheck = (await send('Runtime.evaluate', {
    returnByValue: true,
    expression: `document.getElementById('stage-rig').style.transform`
  })).result.value;
  if (!stageReturnCheck || !stageReturnCheck.includes('rotateY(')) {
    functionalIssues.push(`Home 3D stage snapped back instead of easing out: "${stageReturnCheck}"`);
  }
  const zHover = parseFloat((stageTiltCheck.match(/translateZ\(([\d.]+)px\)/) || [])[1] || '0');
  const zReturn = parseFloat((stageReturnCheck.match(/translateZ\(([\d.]+)px\)/) || [])[1] || '0');
  if (!(zHover > 34 && zReturn < zHover && zReturn > 28)) {
    functionalIssues.push(`Expected smooth Z approach & slow retreat, got hover=${zHover}px return=${zReturn}px`);
  }
  console.log(`  Stage tilt hover:  ${stageTiltCheck}`);
  console.log(`  Stage tilt return: ${stageReturnCheck}`);

  const ctaRect = (await send('Runtime.evaluate', {
    returnByValue: true,
    expression: `(() => { const r = document.querySelector('.btn-primary').getBoundingClientRect(); return { x: r.left + r.width * 0.78, y: r.top + r.height * 0.3 }; })()`
  })).result.value;
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: ctaRect.x, y: ctaRect.y });
  await wait(120);
  const btnTiltCheck = (await send('Runtime.evaluate', {
    returnByValue: true,
    expression: `document.querySelector('.btn-primary').style.transform`
  })).result.value;
  if (!btnTiltCheck || !btnTiltCheck.includes('rotate')) {
    functionalIssues.push(`3D button magnetic lean did not activate: "${btnTiltCheck}"`);
  }

  // Products Catalog filtering + universal 3D card tilt
  await send('Page.navigate', { url: `http://localhost:${httpPort}/products/` });
  await wait(350);
  const cardRect = (await send('Runtime.evaluate', {
    returnByValue: true,
    expression: `(() => { const r = document.querySelector('.card-3d').getBoundingClientRect(); return { x: r.left + r.width * 0.75, y: r.top + r.height * 0.3 }; })()`
  })).result.value;
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cardRect.x, y: cardRect.y });
  await wait(220);
  const cardTiltCheck = (await send('Runtime.evaluate', {
    returnByValue: true,
    expression: `(() => { const c = document.querySelector('.card-3d'); return { tilt: c.classList.contains('tilt-3d'), tf: c.style.transform, mx: c.style.getPropertyValue('--mx') }; })()`
  })).result.value;
  if (!cardTiltCheck.tilt || !cardTiltCheck.tf.includes('rotate') || !cardTiltCheck.mx) {
    functionalIssues.push(`Products universal 3D card tilt failed: ${JSON.stringify(cardTiltCheck)}`);
  }
  const catCheck = await send('Runtime.evaluate', {
    returnByValue: true,
    expression: `(() => {
      document.querySelector('[data-plat="windows"]').click();
      const vis = [...document.querySelectorAll('#catalog-grid [data-platform]')].filter(el => !el.hidden).length;
      return vis;
    })()`
  });
  if (catCheck.result.value !== 1) functionalIssues.push(`Products filter expected 1 Windows card, got ${catCheck.result.value}`);

  // Releases Copy SHA-256 -> sculpted 3D toast check
  await send('Page.navigate', { url: `http://localhost:${httpPort}/releases/` });
  await wait(350);
  await send('Browser.grantPermissions', {
    origin: `http://localhost:${httpPort}`,
    permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite']
  });
  const toastCheck = (await send('Runtime.evaluate', {
    returnByValue: true,
    userGesture: true,
    awaitPromise: true,
    expression: `(async () => {
      const btn = document.querySelector('[data-copy-target]');
      if (btn) btn.click();
      await new Promise(r => setTimeout(r, 150));
      const toast = document.getElementById('arrivaa-toast');
      return !!(toast && toast.classList.contains('is-visible'));
    })()`
  })).result.value;
  if (!toastCheck) functionalIssues.push('Sculpted 3D copy toast did not appear on /releases/');

  // Support FAQ tabs
  await send('Page.navigate', { url: `http://localhost:${httpPort}/support/` });
  await wait(300);
  const faqCheck = await send('Runtime.evaluate', {
    returnByValue: true,
    expression: `(() => {
      document.querySelector('[data-faq-tab="tourist"]').click();
      const vis = [...document.querySelectorAll('#faq-list [data-cat]')].filter(el => !el.hidden).length;
      return vis;
    })()`
  });
  if (faqCheck.result.value < 1) functionalIssues.push('Support FAQ tab switch failed');

  // Contact topic selector & copy
  await send('Page.navigate', { url: `http://localhost:${httpPort}/contact/` });
  await wait(300);
  await send('Browser.grantPermissions', {
    origin: `http://localhost:${httpPort}`,
    permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite']
  });
  const contactCheck = await send('Runtime.evaluate', {
    returnByValue: true,
    userGesture: true,
    expression: `(() => {
      document.querySelector('[data-topic="Bug Report"]').click();
      document.getElementById('copy-email-btn').click();
      return {
        subj: document.getElementById('subject-preview').textContent,
        href: document.getElementById('mailto-btn').getAttribute('href')
      };
    })()`
  });
  if (contactCheck.result.value.subj !== 'ARRIVAA: Bug Report') {
    functionalIssues.push('Contact topic selector failed');
  }

  // Tourist Guide 3D phone switcher + sticky TOC
  await send('Page.navigate', { url: `http://localhost:${httpPort}/tourist-guide/` });
  await wait(300);
  const tgCheck = await send('Runtime.evaluate', {
    returnByValue: true,
    expression: `(() => {
      document.querySelector('.stage-pill[data-tg-pick="phrasebook"]').click();
      return document.getElementById('tg-rig').getAttribute('data-focus');
    })()`
  });
  if (tgCheck.result.value !== 'phrasebook') functionalIssues.push('Tourist Guide phone switcher failed');

  await send('Page.navigate', { url: `http://localhost:${httpPort}/tourist-guide/privacy/` });
  await wait(300);
  await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 640, y: 400, deltaX: 0, deltaY: 900 });
  await wait(350);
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

  // Mobile drawer open + Escape focus return
  await send('Emulation.setDeviceMetricsOverride', { width: 360, height: 740, deviceScaleFactor: 1, mobile: true });
  await send('Page.navigate', { url: `http://localhost:${httpPort}/` });
  await wait(300);
  await send('Runtime.evaluate', { expression: `document.getElementById('menu-toggle').click();` });
  await wait(150);
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  const drawerOk = await send('Runtime.evaluate', {
    returnByValue: true,
    expression: `!document.getElementById('main-nav').classList.contains('is-open') && document.activeElement?.id === 'menu-toggle'`
  });
  if (!drawerOk.result.value) functionalIssues.push('Mobile drawer Escape close/focus return failed');

  console.log('\n--- Step 5: External Requests & CSP Audit ---');
  console.log(externalRequests.length === 0 ? 'PASS: Zero external third-party network requests!' : `FAIL external: ${externalRequests.join(', ')}`);
  console.log(consoleErrors.length === 0 ? 'PASS: Zero console or CSP errors!' : `FAIL console/CSP: ${consoleErrors.join(' | ')}`);

  ws.close();
  chromeProc.kill();
  server.close();
  await wait(300);
  try { fs.rmSync(tempUserData, { recursive: true, force: true }); } catch (e) {}

  if (routeFailures || overflowIssues.length || assetIssues.length || functionalIssues.length || externalRequests.length || consoleErrors.length) {
    console.error('\nVerification FAILED:', { routeFailures, overflowIssues, assetIssues, functionalIssues });
    process.exit(1);
  }
  console.log('\nVerification complete (ALL PASSED)!');
}

run().catch(err => {
  console.error('Verification error:', err);
  process.exit(1);
});
