import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const MIME = {
  '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.avif': 'image/avif', '.svg': 'image/svg+xml',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.html': 'text/html',
};

// Tiny static file server over a root dir, for the renderer to resolve @/ assets.
export function serveStatic(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      try {
        const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
        const abs = path.resolve(rootDir, rel);
        if (!abs.startsWith(path.resolve(rootDir)) || !fs.existsSync(abs) || fs.statSync(abs).isDirectory()) {
          res.statusCode = 404;
          return res.end('not found');
        }
        res.setHeader('Content-Type', MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream');
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.end(fs.readFileSync(abs));
      } catch {
        res.statusCode = 500;
        res.end('error');
      }
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ port, close: () => new Promise((r) => server.close(r)) });
    });
  });
}
