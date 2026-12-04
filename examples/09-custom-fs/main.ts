// The exporter's file operations are injectable (FsLike, PathLike): an in-memory file system for tests or dry runs.
import assert from 'node:assert/strict';
import * as nodePath from 'node:path';
import { createClient } from '@exponentialcms/client';
import { writeMarkdownDocs, type FsLike, type PathLike } from '@exponentialcms/docusaurus';
import { handbookSite } from '../_mock/handbook.js';
import { show } from '../_mock/site.js';

/** A minimal in-memory file system with the six operations the exporter calls. */
function memoryFs(): FsLike & { files: Map<string, string>; calls: string[] } {
  const files = new Map<string, string>();
  const calls: string[] = [];
  const missing = (path: string) => Object.assign(new Error(`ENOENT: ${path}`), { code: 'ENOENT' });
  return {
    files,
    calls,
    async readFile(path) {
      calls.push(`read ${path}`);
      const text = files.get(path);
      if (text === undefined) throw missing(path);
      return text;
    },
    async writeFile(path, data, options) {
      calls.push(`write ${path}${options.flag ? ` (${options.flag})` : ''}`);
      if (options.flag === 'wx' && files.has(path)) throw Object.assign(new Error('EEXIST'), { code: 'EEXIST' });
      files.set(path, data);
    },
    async mkdir(path) {
      calls.push(`mkdir ${path}`);
    },
    async unlink(path) {
      calls.push(`unlink ${path}`);
      if (!files.delete(path)) throw missing(path);
    },
    async rename(from, to) {
      calls.push(`rename ${from} -> ${to}`);
      const text = files.get(from);
      if (text === undefined) throw missing(from);
      files.delete(from);
      files.set(to, text);
    },
    async lstat(path) {
      if (!files.has(path) && ![...files.keys()].some((f) => f.startsWith(`${path}/`))) throw missing(path);
      return { isSymbolicLink: () => false };
    },
  };
}

const fs = memoryFs();
const path: PathLike = nodePath.posix;
const result = await writeMarkdownDocs({
  client: createClient({ url: 'https://www.example.com', fetch: handbookSite().fetch }),
  parentId: 120,
  depth: 5,
  outDir: '/virtual/docs',
  stripPrefix: 'handbook',
  selection: 'name',
  fs,
  path,
});
show([...fs.files.keys()]);
assert.deepEqual([...fs.files.keys()].sort(), [
  '/virtual/docs/.exponential-manifest.json',
  '/virtual/docs/getting-started.md',
  '/virtual/docs/templates-and-components.md',
  '/virtual/docs/templates-and-components/uber-caching.md',
]);
assert.equal(result.written.length, 3);
// the manifest is written twice, each time to a new temporary file ('wx') and renamed over the real one
assert.equal(fs.calls.filter((c) => c.startsWith('rename')).length, 2);
assert.ok(fs.calls.some((c) => /\.tmp \(wx\)$/.test(c)));
