/** A fresh output folder for an example, below build-examples/out (removed by `npm run examples` before each run). */
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

export function outDir(name: string): string {
  const dir = resolve('build-examples', 'out', name);
  mkdirSync(dir, { recursive: true });
  return dir;
}
