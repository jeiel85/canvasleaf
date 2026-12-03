export interface ReadableTextFile {
  name: string;
  text(): Promise<string>;
}

export interface ReadResult<T extends ReadableTextFile> {
  read: { file: T; text: string }[];
  /** Names of the files that could not be read (moved, deleted, permission revoked...). */
  failed: string[];
}

/**
 * Reads every file, one at a time, without letting one unreadable file throw away the
 * ones already read. Callers show `failed` to the user.
 */
export async function readTextFiles<T extends ReadableTextFile>(files: Iterable<T>): Promise<ReadResult<T>> {
  const result: ReadResult<T> = { read: [], failed: [] };
  for (const file of files) {
    try {
      result.read.push({ file, text: await file.text() });
    } catch (err) {
      console.warn('[import] could not read', file.name, err);
      result.failed.push(file.name);
    }
  }
  return result;
}

/** Extension check that also accepts upper-case extensions such as `NOTES.MD`. */
export function isMarkdownFileName(name: string, extensions: readonly string[]): boolean {
  const lower = name.toLowerCase();
  return extensions.some((ext) => lower.endsWith(ext));
}
