import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { marked } from 'marked';
import { PDFDocument } from 'pdf-lib';
import puppeteer from 'puppeteer';
import { deckRoot, resolveInDeck, isDeckFile } from '../shared/paths.js';
import { parseDeck } from '../shared/parser.js';
import { buildSlideDoc, buildSpeakerDoc, STAGE_W, STAGE_H } from '../shared/slideTemplate.js';
import { serveStatic } from '../server/static.js';

const hashSource = (src) => crypto.createHash('sha256').update(src).digest('hex');

function readVersionStore(rendersDir) {
  try {
    return JSON.parse(fs.readFileSync(path.join(rendersDir, 'version.json'), 'utf8'));
  } catch {
    return {};
  }
}
function writeVersionStore(rendersDir, store) {
  fs.mkdirSync(rendersDir, { recursive: true });
  fs.writeFileSync(path.join(rendersDir, 'version.json'), JSON.stringify(store, null, 2) + '\n');
}

// Discover the deck files implied by a target: either a single .deck or a folder.
function resolveTargets(target) {
  const abs = resolveInDeck(target);
  if (fs.existsSync(abs) && fs.statSync(abs).isFile() && isDeckFile(abs)) {
    return [abs];
  }
  if (fs.existsSync(abs) && fs.statSync(abs).isDirectory()) {
    return fs
      .readdirSync(abs)
      .filter(isDeckFile)
      .map((f) => path.join(abs, f))
      .sort();
  }
  throw new Error(`Not a deck or folder: deck/${target}`);
}

async function renderPdf(page, docs, baseUrl) {
  const merged = await PDFDocument.create();
  for (const html of docs) {
    await page.setContent(html, { waitUntil: 'networkidle0' });
    await page.evaluate(async () => {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
    });
    const buf = await page.pdf({
      width: `${STAGE_W}px`,
      height: `${STAGE_H}px`,
      printBackground: true,
      pageRanges: '1',
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
    });
    const part = await PDFDocument.load(buf);
    const [pg] = await merged.copyPages(part, [0]);
    merged.addPage(pg);
  }
  return Buffer.from(await merged.save());
}

export async function runRender(target) {
  const root = deckRoot();
  const targets = resolveTargets(target);

  // The "folder" prefix in output names is the deck file's parent folder name.
  const server = await serveStatic(root);
  const urlBase = `http://127.0.0.1:${server.port}/`;
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: STAGE_W, height: STAGE_H, deviceScaleFactor: 2 });

  try {
    for (const deckPath of targets) {
      await renderOneDeck(deckPath, { root, urlBase, page });
    }
  } finally {
    await browser.close();
    await server.close();
  }
}

async function renderOneDeck(deckPath, { root, urlBase, page }) {
  const src = fs.readFileSync(deckPath, 'utf8');
  const deck = parseDeck(src, path.basename(deckPath));
  const parentDir = path.dirname(deckPath);
  const folderName = path.basename(parentDir);
  const rendersDir = path.join(parentDir, 'renders');
  const hash = hashSource(src);

  const store = readVersionStore(rendersDir);
  const key = deck.filename;
  const record = store[key] || { current: 0, history: [] };

  const existing = record.history.find((e) => e.hash === hash);
  if (existing) {
    console.log(`= ${key}: unchanged (hash match) → v${existing.version}`);
    for (const o of existing.outputs) console.log(`    ${path.join('renders', o)}`);
    return;
  }

  const version = record.current + 1;
  const slug = `${folderName}-${deck.name}-v${version}`;
  const outputs = [];

  if (deck.kind === 'speaker') {
    // 1) presentation deck — just the html
    const presentDocs = deck.slides.map((s) => buildSlideDoc(s, { urlBase }));
    const presentName = `${slug}-speaker.pdf`;
    fs.mkdirSync(rendersDir, { recursive: true });
    fs.writeFileSync(path.join(rendersDir, presentName), await renderPdf(page, presentDocs));
    outputs.push(presentName);

    // 2) speaker-study deck — faded html + centered notes
    const studyDocs = deck.slides.map((s) =>
      buildSpeakerDoc(s, marked.parse(s.speakerNotes || ''), { urlBase })
    );
    const studyName = `${slug}-speaker-notes.pdf`;
    fs.writeFileSync(path.join(rendersDir, studyName), await renderPdf(page, studyDocs));
    outputs.push(studyName);
  } else {
    const docs = deck.slides.map((s) => buildSlideDoc(s, { urlBase }));
    const name = `${slug}-detailed.pdf`;
    fs.mkdirSync(rendersDir, { recursive: true });
    fs.writeFileSync(path.join(rendersDir, name), await renderPdf(page, docs));
    outputs.push(name);
  }

  record.current = version;
  record.history.push({
    version,
    hash,
    date: new Date().toISOString(),
    kind: deck.kind,
    slides: deck.slides.length,
    outputs,
  });
  store[key] = record;
  writeVersionStore(rendersDir, store);

  console.log(`+ ${key}: rendered v${version}`);
  for (const o of outputs) console.log(`    ${path.join('renders', o)}`);
}
