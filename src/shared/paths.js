import path from 'node:path';
import url from 'node:url';

// The content root that holds assets/ static/ kit/ client folders.
// Defaults to <cwd>/deck, overridable via DECK_ROOT.
export function deckRoot() {
  return path.resolve(process.env.DECK_ROOT || path.join(process.cwd(), 'deck'));
}

// Absolute path to this tool's own install directory (where bin/ src/ viewer/ live).
export function toolRoot() {
  const here = path.dirname(url.fileURLToPath(import.meta.url));
  return path.resolve(here, '..', '..');
}

// Resolve a path that lives inside the deck root, guarding against escapes.
export function resolveInDeck(relPath) {
  const root = deckRoot();
  const abs = path.resolve(root, '.' + path.sep + relPath.replace(/^[/\\]+/, ''));
  if (abs !== root && !abs.startsWith(root + path.sep)) {
    throw new Error(`Path escapes deck root: ${relPath}`);
  }
  return abs;
}

// A `.deck` filename encodes its kind: foo.detailed.deck | foo.speaker.deck
export function deckKind(filename) {
  const base = path.basename(filename);
  if (base.endsWith('.speaker.deck')) return 'speaker';
  if (base.endsWith('.detailed.deck')) return 'detailed';
  return 'detailed';
}

// Human title for a deck file: onboarding.detailed.deck -> "onboarding"
export function deckName(filename) {
  return path.basename(filename).replace(/\.(detailed|speaker)\.deck$/, '').replace(/\.deck$/, '');
}

export function isDeckFile(filename) {
  return filename.endsWith('.deck');
}

const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.avif']);
export function isImageFile(filename) {
  return IMAGE_EXT.has(path.extname(filename).toLowerCase());
}
