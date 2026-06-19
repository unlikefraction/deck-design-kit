// Builds the full, self-contained HTML document for a single slide.
//
// This is the ONE place a slide's markup gets wrapped, so the live viewer
// (inside an <iframe srcdoc>) and the PDF renderer (Puppeteer page) produce
// byte-identical layout: same 1920x1080 stage, same reset, same @/ resolution.
//
// `urlBase` is what `@/` rewrites to:
//   - viewer:   "/__deck__/"   (served by the dev plugin)
//   - renderer: "http://127.0.0.1:PORT/"  (tiny static server over deck root)

export const STAGE_W = 1920;
export const STAGE_H = 1080;

function rewriteImports(html, urlBase) {
  // `@/` => deck root. Appears in href/src attributes, url(...) and bare paths.
  return html.replace(/@\//g, urlBase);
}

const RESET = `
  *, *::before, *::after { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  html, body { width: ${STAGE_W}px; height: ${STAGE_H}px; }
  body { overflow: hidden; }
  .deck-stage {
    position: relative;
    width: ${STAGE_W}px;
    height: ${STAGE_H}px;
    overflow: hidden;
    background: #ffffff;
  }
`;

// The presentation document: exactly the author's html on a clean stage.
export function buildSlideDoc(slide, { urlBase = '/__deck__/' } = {}) {
  const body = rewriteImports(slide.html || '', urlBase);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=${STAGE_W}, height=${STAGE_H}">
<style>${RESET}</style>
</head>
<body>
<div class="deck-stage" data-slide="${slide.index}">
${body}
</div>
</body>
</html>`;
}

// The speaker-study document: the slide faded to 15% under centered notes,
// on the slide's chosen background. Used only for the *.speaker study render.
export function buildSpeakerDoc(slide, notesHtml, { urlBase = '/__deck__/' } = {}) {
  const body = rewriteImports(slide.html || '', urlBase);
  const bg = slide.speakerBackground || '#ffffff';
  const fg = slide.speakerTextColor || '#181818';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=${STAGE_W}, height=${STAGE_H}">
<style>${RESET}
  /* the faded slide loads its own main.css which re-styles .deck-stage, so the
     study background lives on a dedicated inline-styled layer it can't override. */
  .deck-bg { position:absolute; inset:0; z-index:0; }
  .deck-faded { position:absolute; inset:0; z-index:1; opacity:0.15; pointer-events:none; }
  .deck-notes {
    position:absolute; inset:0; z-index:2;
    display:flex; align-items:center; justify-content:center;
    padding: 96px 160px;
    color: ${fg};
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, Helvetica, Arial, sans-serif;
    font-size: 34px; line-height: 1.5; text-align: left;
  }
  .deck-notes .notes-inner { max-width: 1400px; }
  .deck-notes h1,.deck-notes h2,.deck-notes h3 { margin: 0 0 0.4em; line-height:1.2; }
  .deck-notes p { margin: 0 0 0.7em; }
  .deck-notes ul,.deck-notes ol { margin: 0 0 0.7em 1.2em; }
  .deck-notes code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size:0.9em; }
  .deck-notes strong { font-weight: 700; }
</style>
</head>
<body>
<div class="deck-stage" data-slide="${slide.index}">
  <div class="deck-bg" style="background:${bg}"></div>
  <div class="deck-faded">${body}</div>
  <div class="deck-notes"><div class="notes-inner">${notesHtml || ''}</div></div>
</div>
</body>
</html>`;
}
