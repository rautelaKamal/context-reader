import demo from '../../content/demo-outputs.json';

/**
 * The only source of explanation text in the film. Nothing here is typed by
 * hand: each answer is a saved response from the live API.
 */
type Section = { label: string; body: string };
export type Output = {
  id: string;
  request: { selection: string; markedParagraph?: string; precedingParagraph?: string };
  response: { mode: string; summary: string; sections: Section[] };
};

export const out = (id: string): Output => {
  const o = (demo.outputs as Output[]).find((x) => x.id === id);
  if (!o) throw new Error(`no saved output for ${id}`);
  return o;
};

/**
 * A run of a saved selection, from the first word given to the last, so a
 * source line on screen can never drift from what was really sent.
 */
export const excerpt = (id: string, from: string, to: string): string => {
  const s = out(id).request.selection;
  const a = s.indexOf(from), b = a < 0 ? -1 : s.indexOf(to, a);
  if (b < 0) throw new Error(`${id}: "${from} … ${to}" is not in the saved selection`);
  return s.slice(a, b + to.length);
};

/** The real section, found by its heading, so a reorder can never mislabel one. */
export const section = (id: string, label: string): Section => {
  const s = out(id).response.sections.find((x) => x.label === label);
  if (!s) throw new Error(`${id} has no section "${label}"`);
  return s;
};
