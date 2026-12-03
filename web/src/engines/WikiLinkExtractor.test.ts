import { describe, expect, it } from 'vitest';
import { WikiLinkExtractor } from './WikiLinkExtractor';
import type { CanvasNode } from '../types/canvas';

const card = (id: string, title: string, contentSnippet: string): CanvasNode => ({
  id,
  filePath: title,
  title,
  contentSnippet,
  posX: 0,
  posY: 0,
  width: 320,
  height: 240,
  colorHex: '#3B82F6',
  tags: [],
});

describe('WikiLinkExtractor', () => {
  it('extracts plain, aliased and labelled links', () => {
    const links = WikiLinkExtractor.extractLinks('[[Target|Alias]]\n[[uses]] SessionDB.md');
    expect(links).toContainEqual({ targetTitle: 'Target', label: 'Alias' });
    expect(links).toContainEqual({ targetTitle: 'SessionDB', label: 'uses' });
  });

  it('wires cards by title or file name, case-insensitively, without self-links', () => {
    const nodes = [
      card('a', 'UserAuth.md', '# UserAuth\n[[uses]] SessionDB.md\n[[userauth]]'),
      card('b', 'SessionDB.md', '# SessionDB'),
      card('c', '한글메모.md', '[[sessiondb]] - sync'),
    ];
    const edges = WikiLinkExtractor.buildEdgesFromNodes(nodes);
    expect(edges.map((e) => [e.fromNodeId, e.toNodeId, e.label])).toEqual([
      ['a', 'b', 'uses'],
      ['c', 'b', 'sync'],
    ]);
  });

  it('ignores links to cards that do not exist', () => {
    expect(WikiLinkExtractor.buildEdgesFromNodes([card('a', 'A.md', '[[Missing]]')])).toEqual([]);
  });
});
