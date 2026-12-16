const http = require('http');
const fs = require('fs');
const path = require('path');

const root = fs.existsSync(path.resolve(__dirname, '..', '..', 'website'))
  ? path.resolve(__dirname, '..', '..', 'website')
  : path.resolve(__dirname, '..', 'website');
const firebasePath = path.resolve(root, '..', 'firebase.json');
const firebaseCfg = fs.existsSync(firebasePath) ? JSON.parse(fs.readFileSync(firebasePath, 'utf8')) : null;
const cspHeader = firebaseCfg
  ? firebaseCfg.hosting.headers[0].headers.find(h => h.key === 'Content-Security-Policy')?.value
  : null;
const port = 8089;

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.m3u8': 'application/vnd.apple.mpegurl',
  '.ts': 'video/mp2t',
  '.bin': 'application/octet-stream'
};

const server = http.createServer((req, res) => {
  const baseHeaders = cspHeader ? { 'Content-Security-Policy': cspHeader } : {};
  let reqPath;
  try {
    reqPath = decodeURI(req.url.split('?')[0]);
  } catch (e) {
    res.writeHead(400, baseHeaders);
    return res.end('Bad Request');
  }
  let filePath = path.resolve(root, reqPath.replace(/^\/+/, ''));
  if (filePath !== root && !filePath.startsWith(root + path.sep)) {
    res.writeHead(403, baseHeaders);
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
    const notFoundPath = path.join(root, '404.html');
    if (fs.existsSync(notFoundPath)) {
      res.writeHead(404, { ...baseHeaders, 'Content-Type': 'text/html; charset=utf-8' });
      return fs.createReadStream(notFoundPath).pipe(res);
    }
    res.writeHead(404, baseHeaders);
    return res.end('Not Found');
  }

  const ext = path.extname(filePath);
  res.writeHead(200, { ...baseHeaders, 'Content-Type': mime[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(port, () => {
  console.log('Serving on http://localhost:' + port);
});
