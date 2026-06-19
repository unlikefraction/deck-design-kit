import fs from 'node:fs';
import path from 'node:path';
import { deckRoot, resolveInDeck } from '../shared/paths.js';
import { parseDeck } from '../shared/parser.js';
import { scanFolder, readView, writeView } from './scan.js';

const MIME = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.html': 'text/html; charset=utf-8',
};

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.statusCode = status;
  res.setHeader('Content-Type', type);
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => (data += c));
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        resolve({});
      }
    });
  });
}

// `folder` is the deck-root-relative folder the viewer was launched against
// (e.g. "kit" or "client1"). Exposed to the SPA via /api/config.
export function deckPlugin({ folder = '' } = {}) {
  return {
    name: 'deck-design-kit',
    configureServer(server) {
      const root = deckRoot();

      // --- @/ static serving: /__deck__/<path-from-deck-root> ---
      server.middlewares.use('/__deck__', (req, res, next) => {
        try {
          const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
          const abs = resolveInDeck(rel);
          if (!fs.existsSync(abs) || fs.statSync(abs).isDirectory()) return next();
          const type = MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream';
          res.setHeader('Cache-Control', 'no-cache');
          send(res, 200, fs.readFileSync(abs), type);
        } catch (e) {
          send(res, 404, { error: String(e.message || e) });
        }
      });

      // --- JSON API ---
      server.middlewares.use('/api', async (req, res, next) => {
        const u = new URL(req.url, 'http://localhost');
        const route = u.pathname; // e.g. /config, /tree
        try {
          if (route === '/config') {
            return send(res, 200, { folder, deckRoot: root });
          }
          if (route === '/tree') {
            return send(res, 200, scanFolder(u.searchParams.get('path') ?? folder));
          }
          if (route === '/deck') {
            const rel = u.searchParams.get('path');
            const abs = resolveInDeck(rel);
            const src = fs.readFileSync(abs, 'utf8');
            return send(res, 200, parseDeck(src, path.basename(abs)));
          }
          if (route === '/view') {
            const f = u.searchParams.get('folder') ?? folder;
            if (req.method === 'POST') {
              const body = await readBody(req);
              return send(res, 200, writeView(f, body));
            }
            return send(res, 200, readView(f));
          }
          return next();
        } catch (e) {
          return send(res, 500, { error: String(e.message || e) });
        }
      });

      // --- live reload: watch the deck root, push a custom WS event ---
      const watcher = server.watcher;
      watcher.add(root);
      const notify = (file) => {
        if (!file.startsWith(root)) return;
        const rel = path.relative(root, file).split(path.sep).join('/');
        server.ws.send({ type: 'custom', event: 'deck:changed', data: { path: rel } });
      };
      watcher.on('change', notify);
      watcher.on('add', notify);
      watcher.on('unlink', notify);
    },
  };
}
