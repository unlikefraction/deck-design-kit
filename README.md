# deck-design-kit by @unlikefraction
(Base Repo: https://github.com/unlikefraction/deck-design-kit)

A landscape (16:9) slide **realtime viewer** and **WYSIWYG PDF exporter**.

Every deck is a fixed **1920 × 1080** stage. What you see in the viewer is exactly
what exports to PDF — same aspect ratio, gaps, fonts, spacing, margins. Slides are
plain, isolated HTML, so a designer (or an agent) builds with whatever CSS and
libraries they like.

```
npm install
npm run view -- kit          # live viewer for the design kit
npm run view -- client1      # live viewer for a client folder
npm run render -- client1/onboarding.detailed.deck   # export a PDF
```

> The CLI is also available as the `deck` binary (`npx deck view kit`). npm scripts
> wrap it because `npm view` collides with npm's own command — pass args after `--`.

> Internals (source layout, dev-server API, render pipeline, data schemas):
> see [ARCHITECTURE.md](./ARCHITECTURE.md).

---

## The `deck/` folder

```
deck/
  static/        shared CSS/JS imported by slides   (@/static/main.css)
  assets/        shared images                       (@/assets/logo.svg)
  kit/           the design guide — example decks to learn from
    foundations.detailed.deck
    walkthrough.speaker.deck
  client1/       a real client's decks
    onboarding.detailed.deck
    onboarding.speaker.deck
    assets/      client-local assets
    renders/     exported PDFs + version.json (generated)
```

`@/` inside any slide resolves to the **deck root**, so a slide in `client1/` can
import `@/static/main.css` (shared) or `@/client1/assets/cover.svg` (its own).

Set `DECK_ROOT=/path/to/deck` to point the tool at a deck folder elsewhere; it
defaults to `./deck`.

### `kit/` is the design guide

`kit/` renders like any other folder, but it holds decks a designer already made
as a reference. A non-designer or an LLM opens the kit, copies a slide that already
works, swaps the words, and ships. The kit *is* the template — new client decks are
built by learning from it. Nothing about the kit is special to the tool.

---

## The `.deck` format

A `.deck` file is a sequence of `<slide>` blocks:

```html
<slide>
<html>
  <link rel="stylesheet" href="@/static/main.css">
  <div class="slide center">
    <h1 class="display">Hello.</h1>
  </div>
</html>

<reasoning>
Required. Plain text. Never rendered. Explains why this slide is the way it is, so
other deck-makers and agents can learn from it.
</reasoning>

<speaker_notes background="#10231d" text_color="#eafaf4">
Required for *.speaker.deck. Markdown. What the presenter should say.
</speaker_notes>
</slide>
```

- **`<html>`** — rendered verbatim on the 1920×1080 stage. Any markup, any CSS, any
  imports. Each slide is its own document, so one slide's styles never leak to another.
- **`<reasoning>`** — required on every slide. Plain text, never shown.
- **`<speaker_notes background text_color>`** — required for speaker decks. Markdown.

### Two kinds of deck

| | `*.detailed.deck` | `*.speaker.deck` |
|---|---|---|
| Purpose | stands alone — share before/after/without the talk | shown live during a talk |
| Copy | complete, reads unattended | sparse, the presenter carries it |
| Renders to | one PDF | **two** PDFs (see below) |
| Viewer accent | blue-grey | tan |

---

## The viewer

`deck view <folder>` opens a live, Figma-neutral web UI:

- **Figma-style tabs** — flush, full-width, divider-separated, no rounded corners,
  showing each file's full name with a close button. The first tab is always **Home**
  and can't be moved or closed. Open tabs and their order are kept for the session
  (`sessionStorage`) — they survive viewer reloads and reset when the browser tab closes.
- **Home** is a **folder tree**: expand folders, click a deck to open it, an image to
  view it, a PDF to render it in-browser. Which folders are expanded is likewise
  remembered for the session, so the tree stays put across reloads.
- **Deck view** is the 16:9 canvas scaled to fit any screen, with page nav (`← / →`
  arrow keys work) and a page counter. Speaker decks add a **speaker-notes toggle** in
  the toolbar — it swaps the slide for the speaker view in place (slide dimmed to 15%
  on its notes background, notes on top), exactly like the speaker PDF.
- **Detailed vs speaker** decks use different icons and accent colours, so kind is
  obvious at a glance.
- **Live render** — edit any `.deck` (or its CSS/assets) and the viewer updates
  instantly. This is the surface designers build on.

The viewer's own styling (TikTok Sans, neutral greys, `#181818` black, Phosphor icons)
is kept entirely separate from the decks, so the chrome never influences how a deck
looks.

---

## Rendering

```
deck render client1/onboarding.detailed.deck   # one deck
deck render client1                            # every deck in the folder
```

Output lands in `<folder>/renders/`:

- A detailed deck → `client1-onboarding-v3-detailed.pdf`
- A speaker deck → **two** files:
  - `…-v3-speaker.pdf` — just the slides, for presenting.
  - `…-v3-speaker-notes.pdf` — each slide faded to 15% on its notes background, with
    the speaker notes centered on top, for the presenter to study.

### Versioning & hashing

`renders/version.json` records every render: version, content **hash**, ISO date,
slide count, and output filenames.

- Render an **unchanged** deck → the hash matches and it points you at the existing
  version (no new file, no version bump).
- Render a **changed** deck → the version increments and the new version is printed.

PDF pages are produced with headless Chrome — the same engine as the viewer iframe —
at exactly 1920×1080 (16:9), so the export is pixel-faithful to what you previewed.

The CLI is fully non-interactive.
