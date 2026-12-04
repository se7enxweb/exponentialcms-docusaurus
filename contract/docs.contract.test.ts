/** The plugin and the exporter against a real Exponential: EXPONENTIAL_CONTRACT_URL (a demo or test site, read only). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { posix } from 'node:path';
import { createClient } from '@exponentialcms/client';
import { exponentialDocusaurusPlugin, writeMarkdownDocs, type FsLike } from '../src/index.js';

const url = process.env['EXPONENTIAL_CONTRACT_URL'];

test('the plugin and the exporter read the children of the root of the siteaccess', { skip: url ? false : 'EXPONENTIAL_CONTRACT_URL is not set' }, async () => {
  const client = createClient({ url: url ?? '' });
  const root = await client.request<{ siteaccess: { rootNodeId: number } }>('{ siteaccess { rootNodeId } }');
  const parentId = root.siteaccess.rootNodeId;
  const plugin = exponentialDocusaurusPlugin({}, { url: url ?? '', parentId, selection: 'name', pageSize: 5 });
  const content = await plugin.loadContent();
  assert.ok(Array.isArray(content) && content.length > 0, 'the root has children');
  // the exporter writes into memory only: the contract test never touches the disk
  const files = new Map<string, string>();
  const fs: FsLike = {
    readFile: async (path) => {
      const text = files.get(path);
      if (text === undefined) throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
      return text;
    },
    writeFile: async (path, data) => void files.set(path, data),
    rename: async (from, to) => {
      const text = files.get(from);
      if (text !== undefined) files.set(to, text);
      files.delete(from);
    },
    lstat: async () => ({ isSymbolicLink: () => false }),
    mkdir: async () => undefined,
    unlink: async (path) => void files.delete(path),
  };
  const path = { ...posix, resolve: (...parts: string[]) => posix.resolve('/contract', ...parts) };
  const result = await writeMarkdownDocs({ client, fs, path, parentId, outDir: 'docs', selection: 'name', pageSize: 5 });
  assert.equal(result.written.length, content.length);
  for (const file of result.written) {
    assert.match(file, /^[a-z0-9_-][a-z0-9._-]*(\/[a-z0-9_-][a-z0-9._-]*)*\.md$/);
    assert.match(files.get(`/contract/docs/${file}`) ?? '', /^---\ntitle: ".*"\n/);
  }
});
