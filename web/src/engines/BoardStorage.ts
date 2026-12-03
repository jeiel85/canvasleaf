import { CanvasNode, ViewportTransform } from '../types/canvas';

/**
 * Keeps the open board (cards, positions, edits, viewport) in localStorage so a
 * reload or a closed tab does not throw away the user's work. Files opened from
 * disk are kept as their in-board copy; nothing is written back to disk.
 */
export interface SavedBoard {
  version: 1;
  nodes: CanvasNode[];
  vaultName: string;
  viewport: ViewportTransform;
}

const KEY = 'canvasleaf_board_v1';

const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function isNode(v: unknown): v is CanvasNode {
  const n = v as CanvasNode;
  return (
    !!n &&
    typeof n.id === 'string' &&
    typeof n.title === 'string' &&
    typeof n.filePath === 'string' &&
    typeof n.contentSnippet === 'string' &&
    isFiniteNumber(n.posX) &&
    isFiniteNumber(n.posY) &&
    isFiniteNumber(n.width) &&
    isFiniteNumber(n.height) &&
    typeof n.colorHex === 'string' &&
    Array.isArray(n.tags)
  );
}

export const BoardStorage = {
  load(storage: Pick<Storage, 'getItem'> | null = safeStorage()): SavedBoard | null {
    try {
      const raw = storage?.getItem(KEY);
      if (!raw) return null;
      const data = JSON.parse(raw) as Partial<SavedBoard>;
      const vp = data.viewport;
      if (
        data.version !== 1 ||
        !Array.isArray(data.nodes) ||
        !data.nodes.every(isNode) ||
        typeof data.vaultName !== 'string' ||
        !vp ||
        !isFiniteNumber(vp.x) ||
        !isFiniteNumber(vp.y) ||
        !isFiniteNumber(vp.scale) ||
        vp.scale <= 0
      ) {
        return null; // unknown or damaged: start from the sample board instead of crashing
      }
      return data as SavedBoard;
    } catch {
      return null;
    }
  },

  /** False when the browser refused to store it (quota, private mode). */
  save(board: Omit<SavedBoard, 'version'>, storage: Pick<Storage, 'setItem'> | null = safeStorage()): boolean {
    try {
      if (!storage) return false;
      storage.setItem(KEY, JSON.stringify({ version: 1, ...board }));
      return true;
    } catch {
      return false;
    }
  },

  clear(storage: Pick<Storage, 'removeItem'> | null = safeStorage()) {
    try {
      storage?.removeItem(KEY);
    } catch {
      // nothing stored
    }
  },
};

export function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
