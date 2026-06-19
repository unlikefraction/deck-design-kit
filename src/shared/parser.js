import { deckKind, deckName } from './paths.js';

// Parse a `.deck` source string into an ordered list of slides.
//
// Format:
//   <slide>
//     <html> ... rendered html ... </html>
//     <reasoning> ... plain text (required) ... </reasoning>
//     <speaker_notes background="#fff" text_color="#181818"> ... markdown ... </speaker_notes>
//   </slide>
//
// `reasoning` is required on every slide. `speaker_notes` is required for
// *.speaker.deck files. We surface these as warnings rather than throwing so
// the live viewer can still render a work-in-progress deck.

function section(block, tag) {
  const re = new RegExp(`<${tag}(\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const m = block.match(re);
  if (!m) return null;
  return { attrs: parseAttrs(m[1] || ''), body: m[2] };
}

function parseAttrs(s) {
  const attrs = {};
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*"([^"]*)"/g;
  let m;
  while ((m = re.exec(s))) attrs[m[1]] = m[2];
  return attrs;
}

function dedent(s) {
  return s.replace(/^\n+/, '').replace(/\s+$/, '');
}

export function parseDeck(source, filename = 'untitled.deck') {
  const kind = deckKind(filename);
  const slides = [];
  const warnings = [];

  const slideRe = /<slide(\s[^>]*)?>([\s\S]*?)<\/slide>/gi;
  let m;
  let index = 0;
  while ((m = slideRe.exec(source))) {
    const block = m[2];
    index += 1;

    const html = section(block, 'html');
    const reasoning = section(block, 'reasoning');
    const speaker = section(block, 'speaker_notes');

    if (!html) warnings.push(`Slide ${index}: missing <html> block.`);
    if (!reasoning) warnings.push(`Slide ${index}: missing required <reasoning> block.`);
    if (kind === 'speaker' && !speaker) {
      warnings.push(`Slide ${index}: speaker deck is missing required <speaker_notes>.`);
    }

    slides.push({
      index,
      html: html ? dedent(html.body) : '',
      reasoning: reasoning ? dedent(reasoning.body) : '',
      speakerNotes: speaker ? dedent(speaker.body) : '',
      speakerBackground: speaker?.attrs.background || '#ffffff',
      speakerTextColor: speaker?.attrs.text_color || '#181818',
    });
  }

  if (slides.length === 0) warnings.push('No <slide> blocks found.');

  return {
    name: deckName(filename),
    filename,
    kind, // 'detailed' | 'speaker'
    slides,
    warnings,
  };
}
