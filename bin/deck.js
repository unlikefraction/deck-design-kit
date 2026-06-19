#!/usr/bin/env node
import { runView } from '../src/cli/view.js';
import { runRender } from '../src/cli/render.js';

const HELP = `
deck-design-kit — 16:9 deck viewer & WYSIWYG PDF exporter

usage:
  deck view [folder]                 live viewer for deck/<folder> (default: deck root)
  deck kit                           shortcut for: deck view kit
  deck render <folder/file.deck>     render a deck to PDF in <folder>/renders
  deck render <folder>               render every deck in deck/<folder>

examples:
  deck view client1
  deck kit
  deck render client1/onboarding.detailed.deck
  deck render client1

notes:
  - the content root is ./deck (override with DECK_ROOT=/path).
  - @/ inside a slide resolves to the deck root, e.g. @/static/main.css.
`;

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  switch (cmd) {
    case 'view':
      return runView(rest[0] || '');
    case 'kit':
      return runView('kit');
    case 'render':
      if (!rest[0]) {
        console.error('render needs a target, e.g. deck render client1/onboarding.detailed.deck');
        process.exit(1);
      }
      return runRender(rest[0]);
    case 'help':
    case '--help':
    case '-h':
    case undefined:
      console.log(HELP);
      return;
    default:
      console.error(`unknown command: ${cmd}`);
      console.log(HELP);
      process.exit(1);
  }
}

main().catch((e) => {
  console.error(e?.stack || String(e));
  process.exit(1);
});
