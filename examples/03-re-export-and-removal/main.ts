// Exporting again: changed pages are overwritten, pages gone from the site are removed, nothing else is touched.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@exponentialcms/client';
import { writeMarkdownDocs } from '@exponentialcms/docusaurus';
import { demoHandbook, handbookSite } from '../_mock/handbook.js';
import { outDir } from '../_mock/out.js';
import { show } from '../_mock/site.js';

const dir = outDir('03');
const options = { parentId: 120, depth: 5, outDir: dir, stripPrefix: 'handbook', selection: 'name' };

// first export: three docs
const first = await writeMarkdownDocs({ ...options, client: createClient({ url: 'https://www.example.com', fetch: handbookSite().fetch }) });
assert.equal(first.written.length, 3);

// a page of your own next to the exported ones: never touched
writeFileSync(join(dir, 'my-notes.md'), '# Mine\n');

// the site changes: "Über Caching" is deleted, "Getting started" is renamed
const pages = demoHandbook()
  .filter((p) => p.id !== 504)
  .map((p) => (p.id === 502 ? { ...p, name: 'Getting started fast', modified: '2026-12-04T08:00:00+00:00' } : p));
const second = await writeMarkdownDocs({ ...options, client: createClient({ url: 'https://www.example.com', fetch: handbookSite(pages).fetch }) });
show(second);

assert.deepEqual(second.removed, ['templates-and-components/uber-caching.md']);
assert.equal(existsSync(join(dir, 'templates-and-components/uber-caching.md')), false);
assert.match(readFileSync(join(dir, 'getting-started.md'), 'utf8'), /title: "Getting started fast"/);
assert.equal(readFileSync(join(dir, 'my-notes.md'), 'utf8'), '# Mine\n');
const manifest = JSON.parse(readFileSync(join(dir, '.exponential-manifest.json'), 'utf8')) as { files: string[] };
assert.deepEqual(manifest.files.sort(), ['getting-started.md', 'templates-and-components.md']);

// the folder its last doc left empty is removed too
assert.deepEqual(second.removedFolders, ['templates-and-components']);
assert.equal(existsSync(join(dir, 'templates-and-components')), false);
