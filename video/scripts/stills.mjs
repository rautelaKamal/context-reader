/** Renders review stills at the busiest moment of each scene that matters. */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { W, T } from './cuts.mjs';

const STILLS = [
  ['Film', W.aha + 68, '16x9-1-aha'], ['Film', W.answer + 160, '16x9-2-answer'], ['Film', W.any + 170, '16x9-3-any'], ['Film', W.end + 70, '16x9-4-end'],
  ['Vertical', 80, '9x16-1-hook'], ['Vertical', T.aha + 35, '9x16-2-aha'], ['Vertical', T.answer + 150, '9x16-3-answer'], ['Vertical', T.end + 70, '9x16-4-end'],
  ['FilmHinglish', 85, 'hinglish-1-hook'], ['FilmHinglish', W.answer + 160, 'hinglish-2-answer'], ['FilmHinglish', W.trust + 100, 'hinglish-3-trust'], ['FilmHinglish', W.end + 70, 'hinglish-4-end'],
];
const only = process.argv[2];
mkdirSync('out/stills', { recursive: true });
for (const [comp, frame, name] of STILLS) {
  if (only && !name.startsWith(only)) continue;
  execFileSync('npx', ['remotion', 'still', 'src/index.ts', comp, `out/stills/${name}.png`, `--frame=${frame}`, '--log=error'], { stdio: 'inherit' });
  console.log(`  ${name}.png  (${comp} @ frame ${frame})`);
}
