// How a content's URL alias becomes a file path: safeSlug, stripPrefix, index, the id fallback and a slug function.
import assert from 'node:assert/strict';
import { createClient } from '@exponentialcms/client';
import { safeSlug, writeMarkdownDocs } from '@exponentialcms/docusaurus';
import { demoHandbook, handbookSite } from '../_mock/handbook.js';
import { outDir } from '../_mock/out.js';
import { show } from '../_mock/site.js';

// safeSlug on its own
assert.equal(safeSlug('Showcase/Article Test'), 'showcase/article-test');
assert.equal(safeSlug('Über/Café Crème'), 'uber/cafe-creme');
assert.equal(safeSlug('../../etc/passwd'), 'etc/passwd');
assert.equal(safeSlug('%2e%2e'), null);
assert.equal(safeSlug(''), null); // the root's alias
assert.equal(safeSlug('a//b\\c'), 'a/b/c');
assert.equal(safeSlug('.hidden/file.'), 'hidden/file');
assert.equal(safeSlug('x'.repeat(120))?.length, 100);
assert.equal(safeSlug(null), null);

// walking from the root (node 2): the handbook itself maps to index.md under stripPrefix, a content without an alias
// gets its location id
const pages = [...demoHandbook(), { id: 505, nodeId: 124, parentNodeId: 120, name: 'No alias', urlAlias: null, classIdentifier: 'documentation_page', modified: '2026-12-03T10:00:00+00:00' }];
const client = createClient({ url: 'https://www.example.com', fetch: handbookSite(pages).fetch });
const fromRoot = await writeMarkdownDocs({ client, parentId: 2, depth: 5, outDir: outDir('05-root'), stripPrefix: 'handbook', selection: 'name' });
show(fromRoot.written);
assert.deepEqual(fromRoot.written.sort(), ['124.md', 'getting-started.md', 'index.md', 'templates-and-components.md', 'templates-and-components/uber-caching.md']);

// your own paths: a slug function (safe lower-case segments), null leaves a content out
const custom = await writeMarkdownDocs<{ name: string; priority: number }>({
  client,
  parentId: 120,
  depth: 5,
  outDir: outDir('05-custom'),
  selection: 'name priority',
  slug: (node) => (node.priority === 3 ? null : `chapter-${node.priority}`),
  extension: 'mdx',
});
// priority 3 ("Über Caching") is left out; the page without a priority has 0
assert.deepEqual(custom.written.sort(), ['chapter-0.mdx', 'chapter-1.mdx', 'chapter-2.mdx']);
