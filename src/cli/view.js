import fs from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { createServer } from 'vite';
import { deckPlugin } from '../server/plugin.js';
import { deckRoot, toolRoot } from '../shared/paths.js';

// `deck view <folder>` — launch the live viewer rooted at deck/<folder>.
export async function runView(folder = '') {
  const root = deckRoot();
  const target = path.join(root, folder);
  if (!fs.existsSync(root)) {
    console.error(`No deck root found at ${root}. Create a "deck/" folder or set DECK_ROOT.`);
    process.exit(1);
  }
  if (folder && (!fs.existsSync(target) || !fs.statSync(target).isDirectory())) {
    console.error(`Folder not found: deck/${folder}`);
    process.exit(1);
  }

  const viewerRoot = path.join(toolRoot(), 'viewer');
  const server = await createServer({
    configFile: false,
    root: viewerRoot,
    appType: 'spa',
    plugins: [react(), deckPlugin({ folder })],
    server: { fs: { allow: [toolRoot(), root] }, host: '127.0.0.1' },
    optimizeDeps: { entries: [path.join(viewerRoot, 'index.html')] },
  });

  await server.listen();
  const info = server.config.server;
  const url = `http://${info.host || '127.0.0.1'}:${server.config.server.port || 5173}/`;
  console.log(`\n  deck-design-kit — viewing ${folder ? `deck/${folder}` : 'deck/'}`);
  console.log(`  ${server.resolvedUrls?.local?.[0] || url}\n`);
  console.log('  live render is on — edit any .deck file and the viewer updates.');
  console.log('  press ctrl+c to stop.\n');
}
