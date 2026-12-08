/** The scene cuts from src/Root.tsx, so stills and thumbnails follow any re-cut instead of pointing at old frames. */
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../src/Root.tsx', import.meta.url), 'utf8');
const get = (name) => Function(`return ${src.match(new RegExp(`${name} = (\\{[^}]*\\})`))[1]}`)();
export const W = get('CUTS_16x9'), T = get('CUTS_9x16');
