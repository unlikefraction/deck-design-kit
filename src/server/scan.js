import fs from 'node:fs';
import path from 'node:path';
import { resolveInDeck, isDeckFile, isImageFile, deckKind, deckName } from '../shared/paths.js';

// List the contents of a folder inside the deck root, classified for the
// home navigator: decks, sub-folders, images, and other files.
export function scanFolder(relFolder) {
  const abs = resolveInDeck(relFolder || '.');
  if (!fs.existsSync(abs) || !fs.statSync(abs).isDirectory()) {
    return { folder: relFolder, exists: false, decks: [], folders: [], images: [], files: [] };
  }

  const decks = [];
  const folders = [];
  const images = [];
  const files = [];

  for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const rel = path.posix.join(relFolder || '', entry.name).replace(/^\/+/, '');
    if (entry.isDirectory()) {
      folders.push({ name: entry.name, path: rel, type: 'folder' });
    } else if (isDeckFile(entry.name)) {
      decks.push({
        name: deckName(entry.name),
        filename: entry.name,
        path: rel,
        type: 'deck',
        kind: deckKind(entry.name), // 'detailed' | 'speaker'
      });
    } else if (isImageFile(entry.name)) {
      images.push({ name: entry.name, path: rel, type: 'image' });
    } else {
      files.push({ name: entry.name, path: rel, type: 'file' });
    }
  }

  const byName = (a, b) => a.name.localeCompare(b.name);
  decks.sort(byName);
  folders.sort(byName);
  images.sort(byName);
  files.sort(byName);

  return { folder: relFolder || '', exists: true, decks, folders, images, files };
}
