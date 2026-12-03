import { describe, expect, it } from 'vitest';
import { BoardStorage } from './BoardStorage';
import type { CanvasNode } from '../types/canvas';

const node: CanvasNode = {
  id: 'n1',
  filePath: '메모.md',
  title: '메모.md',
  contentSnippet: '# 메모\n[[SessionDB]]',
  posX: 10,
  posY: 20,
  width: 320,
  height: 240,
  colorHex: '#3B82F6',
  tags: ['초안'],
};

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

describe('BoardStorage', () => {
  it('round-trips a board', () => {
    const s = memoryStorage();
    const board = { nodes: [node], vaultName: 'Vault', viewport: { x: 1, y: 2, scale: 0.5 } };
    expect(BoardStorage.save(board, s)).toBe(true);
    expect(BoardStorage.load(s)).toEqual({ version: 1, ...board });
    BoardStorage.clear(s);
    expect(BoardStorage.load(s)).toBeNull();
  });

  it('returns null for damaged or unknown data instead of throwing', () => {
    expect(BoardStorage.load({ getItem: () => '{not json' })).toBeNull();
    expect(BoardStorage.load({ getItem: () => JSON.stringify({ version: 2, nodes: [] }) })).toBeNull();
    const badViewport = { version: 1, nodes: [node], vaultName: 'v', viewport: { x: 0, y: 0, scale: 0 } };
    expect(BoardStorage.load({ getItem: () => JSON.stringify(badViewport) })).toBeNull();
  });

  it('reports a refused save (quota, blocked storage)', () => {
    const full = {
      setItem: () => {
        throw new DOMException('quota', 'QuotaExceededError');
      },
    };
    expect(BoardStorage.save({ nodes: [node], vaultName: 'v', viewport: { x: 0, y: 0, scale: 1 } }, full)).toBe(false);
  });
});
