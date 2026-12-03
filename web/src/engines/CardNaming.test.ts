import { describe, expect, it } from 'vitest';
import { nextCardNumber } from './CardNaming';

const card = (name: string) => ({ title: name, filePath: name });

describe('nextCardNumber', () => {
  it('uses cards + 1 when that name is free', () => {
    expect(nextCardNumber('NewNote', [card('A.md'), card('B.md')])).toBe(3);
  });

  it('does not reuse a name after a card was deleted', () => {
    // NewNote_1..4 created, NewNote_1 deleted: 3 cards left, but NewNote_4 already exists
    const nodes = [card('NewNote_2.md'), card('NewNote_3.md'), card('NewNote_4.md')];
    expect(nextCardNumber('NewNote', nodes)).toBe(5);
  });

  it('compares names case-insensitively and with or without .md, like wiki links do', () => {
    expect(nextCardNumber('Idea', [{ title: 'idea_2', filePath: 'x.md' }])).toBe(3);
    expect(nextCardNumber('Idea', [{ title: 'renamed', filePath: 'IDEA_2.MD' }])).toBe(3);
  });
});
