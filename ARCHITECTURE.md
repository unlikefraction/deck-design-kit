# Architecture

Internals of deck-design-kit — how the viewer, renderer, and deck format fit together.
For *using* the tool, see [README.md](./README.md).

---

## Big picture

There are two surfaces over the same content, and one shared core that guarantees they
agree:

```
                       ┌─────────────────────────┐
   .deck files ──────► │  src/shared (the core)   │
   deck/ assets        │  parser · paths · slide  │
                       │  template                │
                       └─────────┬───────────────┘
                                 │ same parse + same template
                  ┌──────────────┴───────────────┐
                  ▼                               ▼
        ┌───────────────────┐           ┌───────────────────┐
        │  VIEWER            │           │  RENDERER          │
        │  Vite + React SPA  │           │  Puppeteer + pdf-  │
        │  iframe per slide  │           │  lib, headless     │
        │  (live reload)     │           │  Chrome → PDF      │
        └───────────────────┘           └───────────────────┘
```

Both render a slide by calling the **same** `buildSlideDoc()` and pointing `@/` at a
file source. The viewer uses an `<iframe srcdoc>` and an HTTP route; the renderer uses
headless Chrome and a tiny static server. Same engine (Chromium), same template, same
1920×1080 stage → the PDF is pixel-faithful to the preview. That is the whole WYSIWYG
contract, and it lives in one file.

---

## Source layout

```
bin/
  deck.js              CLI entry — dispatches view / kit / render

src/
  shared/              used by BOTH viewer and renderer (pure, no I/O assumptions)
    paths.js           deckRoot(), toolRoot(), resolveInDeck(), deckKind/Name(), file-type tests
    parser.js          parseDeck(source, filename) → { name, kind, slides[], warnings[] }
    slideTemplate.js   STAGE_W/H, buildSlideDoc(), buildSpeakerDoc()  ← the WYSIWYG core
  server/
    plugin.js          Vite plugin: /api/* + /__deck__/* + WS live-reload
    scan.js            scanFolder(), readView()/writeView()  (view.json)
    static.js          serveStatic(rootDir) — minimal file server for the renderer
  cli/
    view.js            boots Vite programmatically with the plugin, root = viewer/
    render.js          puppeteer → per-slide PDF → pdf-lib merge → versioned output

viewer/                the SPA (Vite root). Its CSS is fully separate from deck CSS.
  index.html  main.jsx  App.jsx
  components/  Tabs · Home · DeckView · SlideStage · AssetView
  lib/api.js           fetch wrappers + onDeckChange() live-reload subscription
  styles/viewer.css    TikTok Sans, neutral greys, no radii
  assets/fonts/        TikTokSans.ttf (UI font; never used by decks)

deck/                  default content root (override with DECK_ROOT)
```

**Why `src/shared` is separate:** the parser, path rules, and slide template must be
identical across the live preview and the export. Duplicating them would let the two
drift. They are plain ES modules with no Node-only dependencies, so the browser SPA
imports `slideTemplate.js` directly (`viewer/components/SlideStage.jsx`) and so does the
Node renderer.

---

## The slide template (WYSIWYG core)

`src/shared/slideTemplate.js` turns one parsed slide into a complete HTML document.

- `STAGE_W = 1920`, `STAGE_H = 1080` — the fixed coordinate system.
- A small reset wraps the author's markup in `.deck-stage` (1920×1080, `overflow:hidden`).
- `@/` is rewritten to a caller-supplied `urlBase`:
  - **viewer** → `/__deck__/` (served by the plugin)
  - **renderer** → `http://127.0.0.1:<port>/` (the static server over the deck root)
- `buildSlideDoc(slide, {urlBase})` — the presentation document (author HTML only).
- `buildSpeakerDoc(slide, notesHtml, {urlBase})` — the speaker-study document: a
  dedicated inline-styled background layer (`background`), the author HTML dimmed to 15%,
  and the markdown notes centered on top (`text_color`). The background lives on its own
  layer because the slide's own `main.css` re-styles `.deck-stage` and would otherwise
  win the cascade.

Each slide is its own document, so one slide's CSS can never leak into another — in the
viewer (separate iframes) or the PDF (separate render passes, merged after).

---

## Viewer

`deck view <folder>` → `src/cli/view.js` calls Vite's `createServer()` with:
- `root = viewer/`, the React plugin, and `deckPlugin({ folder })`.
- `server.fs.allow` widened to the tool root and the deck root (so the SPA can import
  `src/shared/slideTemplate.js` and the plugin can serve deck files).

### Dev plugin API (`src/server/plugin.js`)

| Route | Method | Returns |
|---|---|---|
| `/api/config` | GET | `{ folder, deckRoot }` — which folder the viewer was launched against |
| `/api/tree?path=` | GET | `scanFolder()` output: `{ decks, folders, images, files, exists }` |
| `/api/deck?path=` | GET | `parseDeck()` output for one `.deck` file |
| `/__deck__/<path>` | GET | a file from the deck root (CSS, images, fonts, PDFs…) — this is what `@/` resolves to |

### Live reload

The plugin adds the deck root to Vite's file watcher and, on any change, pushes a custom
WS event: `server.ws.send({ type:'custom', event:'deck:changed', data:{ path } })`.
`viewer/lib/api.js#onDeckChange` subscribes via `import.meta.hot.on('deck:changed', …)`;
`App.jsx` bumps a `reloadKey` that makes the open deck/tree refetch. (CSS/JSX changes use
Vite's normal HMR.)

### Rendering a slide on screen (`SlideStage.jsx`)

The iframe holds a real 1920×1080 document; a `ResizeObserver` computes
`scale = min(availW/1920, availH/1080)` and applies `transform: scale()` with
`transform-origin: top left`, letterboxed inside `.stage-wrap`. The `mode` prop chooses
`buildSlideDoc` vs `buildSpeakerDoc` (the speaker-notes toggle).

### Tabs & state

- Tab model: `{ id, type, title, kind? }` where `type ∈ home | deck | image | pdf | file`.
  `id` is the deck-root-relative path (e.g. `client1/onboarding.detailed.deck`); the
  displayed label is its basename.
- **Home** is always tab 0, implicit, never closed/moved/persisted.
- All viewer state is **session-only** and lives in `sessionStorage`, scoped per launched
  folder — nothing is written to `deck/`. It survives viewer reloads and resets when the
  browser tab closes:
  - open tabs + order + active tab → `deckkit:tabs:<folder>` (managed in `App.jsx`)
  - Home folder-tree expand state → `deckkit:tree-open:<folder>` (managed in `Home.jsx`)

---

## Renderer

`deck render <target>` → `src/cli/render.js`:

1. Resolve the target to a list of `.deck` files (a single file, or every deck in a folder).
2. Start `serveStatic(deckRoot)` on a random port; `urlBase = http://127.0.0.1:<port>/`.
3. Launch headless Chrome, one page at `1920×1080`, `deviceScaleFactor: 2`.
4. For each slide: `page.setContent(buildSlideDoc(...))`, await `document.fonts.ready` and
   `networkidle0`, then `page.pdf({ width:'1920px', height:'1080px', printBackground:true,
   margin:0, pageRanges:'1' })` → a one-page buffer.
5. Merge the per-slide buffers with **pdf-lib** into the final document.

Per-slide rendering (rather than one tall HTML doc) preserves the same isolation the
viewer has. `1920px @ 96dpi = 1440pt × 810pt`, i.e. exact 16:9.

**Speaker decks emit two PDFs:** the presentation (`buildSlideDoc`) and the speaker study
(`buildSpeakerDoc` with `marked`-rendered notes).

### Hashing & versioning

`<folder>/renders/version.json`, keyed by deck filename:

```jsonc
{
  "onboarding.detailed.deck": {
    "current": 3,
    "history": [
      {
        "version": 3,
        "hash": "<sha256 of the .deck source>",
        "date": "2026-06-19T05:33:09.522Z",
        "kind": "detailed",
        "slides": 3,
        "outputs": ["client1-onboarding-v3-detailed.pdf"]
      }
    ]
  }
}
```

On render, the source is SHA-256'd. If the hash already appears in `history`, the existing
version is reused (no new file, no bump). Otherwise `current + 1` is the new version,
PDFs are written as `<folder>-<name>-v<version>-<kind>.pdf`, and a history entry is added.
The CLI is non-interactive throughout.

---

## Data schemas

The only file written under `deck/` is `renders/version.json` — see *Hashing &
versioning* above. All viewer UI state is session-only (`sessionStorage`):

**`sessionStorage["deckkit:tabs:<folder>"]`** — open tabs for the session:
```jsonc
{
  "tabs": [ { "id": "client1/onboarding.detailed.deck", "type": "deck",
              "title": "onboarding", "kind": "detailed" } ],
  "active": "client1/onboarding.detailed.deck"   // or "home"
}
```
The implicit `home` tab is never stored.

**`sessionStorage["deckkit:tree-open:<folder>"]`** — JSON array of expanded folder paths.

---

## Tech stack

| Concern | Choice |
|---|---|
| Dev server + HMR | **Vite 6** (driven programmatically), `@vitejs/plugin-react` |
| UI | **React 18** |
| PDF | **Puppeteer** (headless Chrome) + **pdf-lib** (merge) |
| Markdown (speaker notes) | **marked** |
| Icons | **@phosphor-icons/react** |
| UI font | **TikTok Sans** (variable TTF, self-hosted) |

Decks bring their own CSS/fonts/libraries; the viewer's stack above never touches deck
rendering.
