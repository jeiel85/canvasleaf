import type { CanvasNode } from '../types/canvas';

/**
 * Picks the number for a new card's file name (`<prefix>_<n>.md`).
 *
 * Starting from `cards + 1` alone repeats a name once a card has been deleted
 * (cards 1..4, delete one, add one -> a second `<prefix>_4.md`), and two cards with the
 * same name make `[[<prefix>_4]]` links point at only one of them. Skip taken names.
 */
export function nextCardNumber(prefix: string, nodes: Pick<CanvasNode, 'title' | 'filePath'>[]): number {
  const taken = new Set<string>();
  for (const n of nodes) {
    taken.add(baseName(n.title));
    taken.add(baseName(n.filePath));
  }
  let num = nodes.length + 1;
  while (taken.has(baseName(`${prefix}_${num}.md`))) num++;
  return num;
}

function baseName(name: string): string {
  return (name.split(/[\/]/).pop() ?? name).replace(/\.md$/i, '').toLowerCase();
}
