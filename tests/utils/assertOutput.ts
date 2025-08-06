import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';

export async function assertOutput(dir: string, exts: string[], minSizeBytes = 1024) {
  const files = await readdir(dir);
  const found = [];

  for (const f of files) {
    const lower = f.toLowerCase();
    if (exts.some((ext) => lower.endsWith(ext))) {
      const { size } = await stat(path.join(dir, f));
      if (size >= minSizeBytes) found.push({ file: f, size });
    }
  }

  if (found.length === 0) {
    throw new Error(
      `No files found in ${dir} with extensions ${exts.join(', ')} and size >= ${minSizeBytes} bytes`,
    );
  }

  return found;
}
