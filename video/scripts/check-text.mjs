/**
 * Fails the build if the film shows any words it did not get from a real saved
 * answer. Three checks, all against content/demo-outputs.json:
 *
 *   1. Text: every string, template chunk and JSX text of 4+ words in src/ is a
 *      line of src/copy.ts, a verbatim span of a saved request or answer, or an
 *      allowlisted product UI string that really exists in content.js. A leading
 *      or trailing ellipsis is allowed; "N left today" must be a saved quota.
 *   2. Quotes: every quoted span of 3+ words in an answer the film uses is found
 *      in the text that was sent, using the extension's own quotes.js.
 *   3. Exactness: every section('id', 'Label') the film asks for exists, and
 *      every excerpt('id', 'from', 'to') is really in that saved selection.
 *
 *   node scripts/check-text.mjs      (exit 1 on any failure)
 */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const VIDEO = join(dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = join(VIDEO, '..'), SRC = join(VIDEO, 'src');
const read = (p) => readFileSync(p, 'utf8');
const OUTPUTS = JSON.parse(read(join(ROOT, 'content', 'demo-outputs.json'))).outputs;
const CONTENT_JS = read(join(ROOT, 'src', 'extension', 'content.js'));
const MODES = OUTPUTS.flatMap((o) => o.response.modes ?? []).flatMap((m) => [m.label, m.hint]);
const fails = [];
const fail = (msg) => fails.push(msg);

/**
 * Product UI strings the film copies from the extension, not from an answer.
 * Each must still exist in content.js or in the API's modes list, so a
 * renamed button in the product fails here instead of drifting in the film.
 */
const UI = ['Reading the passage…', 'left today', 'Go deeper', 'Close', 'Explain', 'ContextReader',
  'Plain meaning', "What's the point?", 'Line by line', 'How it works', 'The jargon'];
for (const s of UI) if (!CONTENT_JS.includes(s) && !MODES.includes(s)) fail(`allowlist: "${s}" is in neither content.js nor the modes list`);

/* ---------- a small TS/TSX lexer: string literals, template chunks and JSX text, with line numbers ---------- */
const lex = (src, jsx) => {
  const found = [], lineAt = (i) => src.slice(0, i).split('\n').length;
  // `before` is the code leading up to the literal (for a template chunk, up to its backtick).
  const emit = (text, at, kind, from = at) => found.push({ text, line: lineAt(at), kind, before: src.slice(src.lastIndexOf('\n', from) + 1, from) });
  const prev = (i) => { while (i > 0 && /\s/.test(src[i - 1])) i--; return i > 0 ? src[i - 1] : ''; };
  const quoted = (i) => { // i at the opening quote; returns the index after the closing one
    const q = src[i]; let j = i + 1, s = '';
    while (j < src.length && src[j] !== q) { if (src[j] === '\\') s += src[++j]; else s += src[j]; j++; }
    emit(s, i, 'string'); return j + 1;
  };
  const template = (i) => { // i after the backtick
    let s = '', at = i; const from = i - 1;
    while (i < src.length && src[i] !== '`') {
      if (src[i] === '\\') { s += src[i + 1]; i += 2; }
      else if (src[i] === '$' && src[i + 1] === '{') { emit(s, at, 'template', from); i = code(i + 2, '}'); s = ''; at = i; }
      else s += src[i++];
    }
    emit(s, at, 'template', from); return i + 1;
  };
  const element = (i) => { // i at '<' of an opening tag or fragment
    i++; while (/[\w.$-]/.test(src[i])) i++;
    for (;;) { // attributes
      if (src.startsWith('/>', i)) return i + 2;
      if (src[i] === '>') { i++; break; }
      if (src[i] === '{') i = code(i + 1, '}');
      else if (src[i] === '"' || src[i] === "'") i = quoted(i);
      else i++;
    }
    for (let t = ''; i < src.length;) { // children
      if (src[i] === '<' || src[i] === '{') { if (t.trim()) emit(t.trim(), i - t.length + t.search(/\S/), 'jsx'); t = ''; }
      if (src.startsWith('</', i)) return src.indexOf('>', i) + 1;
      if (src[i] === '<') i = element(i);
      else if (src[i] === '{') i = code(i + 1, '}');
      else t += src[i++];
    }
    return i;
  };
  const code = (i, stop) => { // returns the index after `stop`
    for (let depth = 0; i < src.length;) {
      const c = src[i], p = prev(i);
      if (src.startsWith('//', i)) i = src.indexOf('\n', i) + 1 || src.length;
      else if (src.startsWith('/*', i)) i = src.indexOf('*/', i) + 2;
      else if (c === '"' || c === "'") i = quoted(i);
      else if (c === '`') i = template(i + 1);
      else if (c === '/' && (p === '' || '(,=:[!&|?{;'.includes(p))) { // regex literal
        let cls = false; i++;
        while (i < src.length && (cls || src[i] !== '/')) { if (src[i] === '\\') i++; else if (src[i] === '[') cls = true; else if (src[i] === ']') cls = false; i++; }
        i++; while (/[a-z]/.test(src[i])) i++;
      } else if (jsx && c === '<' && /[A-Za-z>]/.test(src[i + 1]) && ('(,=:?{}[;&|>'.includes(p) || /\breturn\s*$/.test(src.slice(0, i)))) i = element(i);
      else if (c === '{') { depth++; i++; }
      else if (c === '}') { if (depth-- === 0 && stop === '}') return i + 1; i++; }
      else i++;
    }
    return i;
  };
  code(0, null);
  return found;
};

/* ---------- 1. every on-screen literal comes from somewhere real ---------- */
const squash = (t) => t.replace(/\s+/g, ' ').trim();
// A word is letters (with ' ’ - . inside) or a plain number; "3px", "rgba(0,0,0)" and "#FFD84D" are not words.
const words = (t) => squash(t).split(' ').map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
  .filter((w) => /^(\p{L}[\p{L}'’.-]*|\p{N}+)$/u.test(w));
// CSS values made only of keywords, like 'left bottom, left top'.
const CSS = new Set('left right top bottom center auto none solid normal bold italic inherit transparent hidden visible flex block inline start end space between around repeat clone cover contain ease in out linear'.split(' '));
const isCss = (t) => words(t).every((w) => CSS.has(w.toLowerCase()));
// Thrown and logged messages never reach the screen.
const isMessage = (before) => /(Error|console\.\w+)\(\s*$/.test(before);
// Prose has at least two real words; SVG paths and viewBoxes ("0 0 26 36") have none.
const alpha = (t) => words(t).filter((w) => /\p{L}{2}/u.test(w)).length;

const files = readdirSync(SRC, { recursive: true }).filter((f) => /\.tsx?$/.test(f)).map((f) => join(SRC, f));
const copyLines = new Set(lex(read(join(SRC, 'copy.ts')), false).map((l) => squash(l.text)));
const saved = OUTPUTS.flatMap(({ request: q, response: r }) => [q.selection, q.markedParagraph?.replace(/[«»]/g, ''),
  q.precedingParagraph, q.title, r.summary, ...r.sections.flatMap((s) => [s.label, s.body])]).filter(Boolean).map(squash);
let checked = 0;

for (const file of files) {
  if (file.endsWith('copy.ts')) continue;
  const at = relative(VIDEO, file);
  for (const { text, line, before } of lex(read(file), file.endsWith('.tsx'))) {
    const t = squash(text);
    const count = /^\d+ left today$/.test(t) && +t.split(' ')[0];
    if (count !== false && !OUTPUTS.some((o) => o.response.quota?.remaining === count))
      fail(`${at}:${line}  "${t}"  (no saved answer had ${count} left)`);
    if (words(t).length < 4 || alpha(t) < 2 || isCss(t) || isMessage(before)) continue;
    checked++;
    // A leading or trailing ellipsis marks an excerpt; the words between must still be verbatim.
    const core = t.replace(/^(…|\.\.\.)\s*|\s*(…|\.\.\.)$/g, '');
    if (copyLines.has(t) || UI.includes(t) || saved.some((s) => s.includes(core))) continue;
    fail(`${at}:${line}  "${t}"  (not in copy.ts, not in a saved answer, not allowlisted UI)`);
  }
}

/* ---------- which saved outputs the film uses ---------- */
const used = new Map(); // id -> Set of section labels asked for
const use = (id, label) => { if (!used.has(id)) used.set(id, new Set()); if (label) used.get(id).add(label); };
const STR = /"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'/g;
const strs = (t) => [...t.matchAll(STR)].map((m) => (m[1] ?? m[2]).replace(/\\(.)/g, '$1'));
for (const file of files) {
  const src = read(file);
  // out('id'), section('id', 'Label'), excerpt('id', 'first words', 'last words'): data.ts's helpers.
  for (const [, fn, args] of src.matchAll(/\b(out|section|excerpt)\(([^()]*)\)/g)) {
    const [id, a, b] = strs(args);
    if (!id) continue; // out(item.id): the ids come from a scene table, read below
    use(id, fn === 'section' ? a : null);
    const sel = OUTPUTS.find((o) => o.id === id)?.request.selection ?? '';
    const from = sel.indexOf(a);
    if (fn === 'excerpt' && (from < 0 || sel.indexOf(b, from) < 0)) fail(`${relative(VIDEO, file)}: excerpt('${id}', '${a}', '${b}') is not in the saved selection`);
  }
  // Scene tables such as ANY: { id: 'poem', ..., label: "Bare ruin'd choirs, ..." }, fed to out(item.id).
  for (const m of src.matchAll(/\bid:\s*['"](\w+)['"]/g)) {
    if (!OUTPUTS.some((o) => o.id === m[1])) continue;
    // This entry's own `label:`, up to the next entry or the end of the table; `label: null` means none.
    const rest = src.slice(m.index + m[0].length).split(/\bid:|\];/)[0], at = rest.search(/\blabel:/);
    const label = at < 0 ? null : rest.slice(at).match(/^label:\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/);
    use(m[1], label && strs(label[1])[0]);
  }
}

/* ---------- 2. quotes, checked by the extension's own quotes.js ---------- */
const scope = {};
vm.runInNewContext(read(join(ROOT, 'src', 'extension', 'quotes.js')), { globalThis: scope });
const Quotes = scope.ContextReaderQuotes;
for (const o of OUTPUTS) {
  const sent = Quotes.sentText(o.request), r = o.response;
  const qs = [r.summary, ...r.sections.map((s) => s.body)].flatMap((t) => Quotes.checkQuotes(t ?? '', sent)).filter((q) => q.counts);
  const bad = qs.filter((q) => !q.verified);
  console.log(`  ${o.id.padEnd(10)} quotes verified ${qs.length - bad.length} of ${qs.length}${used.has(o.id) ? '' : '  (not in the film)'}`);
  for (const q of bad) (used.has(o.id) ? fail : console.log)(`${o.id}: unverified quote "${q.text}"`);
}

/* ---------- 3. every output and section the film asks for exists ---------- */
for (const [id, labels] of used) {
  const o = OUTPUTS.find((x) => x.id === id);
  if (!o) { fail(`film uses out('${id}') but demo-outputs.json has no such output`); continue; }
  if (!o.response.summary?.trim()) fail(`${id}: empty summary`);
  for (const s of o.response.sections) if (!s.label?.trim() || !s.body?.trim()) fail(`${id}: a section is missing its label or body`);
  for (const l of labels) if (!o.response.sections.some((s) => s.label === l)) fail(`${id}: no section labelled "${l}"`);
}

const uses = [...used].map(([id, l]) => (l.size ? `${id} [${[...l].join(' | ')}]` : id)).join(', ');
console.log(`  film uses  ${uses}`);
if (fails.length) {
  console.error(`\ncheck-text: ${fails.length} failure(s)\n${fails.map((f) => `  ${f}`).join('\n')}`);
  process.exit(1);
}
console.log(`check-text: ok. ${checked} on-screen literals of 4+ words traced to copy.ts, saved answers or product UI.`);
