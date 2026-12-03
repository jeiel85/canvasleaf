import { describe, expect, it, vi } from 'vitest';
import { isMarkdownFileName, readTextFiles } from './FileImport';

describe('readTextFiles', () => {
  it('keeps the files it could read when one file fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const files = [
      { name: 'a.md', text: async () => 'A' },
      { name: 'gone.md', text: async () => Promise.reject(new DOMException('moved', 'NotFoundError')) },
      { name: 'c.md', text: async () => 'C' },
    ];
    const { read, failed } = await readTextFiles(files);
    expect(read.map((r) => [r.file.name, r.text])).toEqual([
      ['a.md', 'A'],
      ['c.md', 'C'],
    ]);
    expect(failed).toEqual(['gone.md']);
  });
});

describe('isMarkdownFileName', () => {
  it('accepts upper-case extensions', () => {
    expect(isMarkdownFileName('NOTES.MD', ['.md'])).toBe(true);
    expect(isMarkdownFileName('Plan.Markdown', ['.md', '.markdown'])).toBe(true);
  });

  it('rejects other files', () => {
    expect(isMarkdownFileName('image.png', ['.md'])).toBe(false);
    expect(isMarkdownFileName('md', ['.md'])).toBe(false);
  });
});
