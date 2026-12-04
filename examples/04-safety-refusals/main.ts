// What the exporter refuses, and that a refused export leaves the folder exactly as it was.
import assert from 'node:assert/strict';
import { readdirSync, symlinkSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@exponentialcms/client';
import { writeMarkdownDocs } from '@exponentialcms/docusaurus';
import { demoHandbook, handbookSite } from '../_mock/handbook.js';
import { outDir } from '../_mock/out.js';

const base = { parentId: 120, depth: 5, stripPrefix: 'handbook', selection: 'name' };
const client = (fetch = handbookSite().fetch) => createClient({ url: 'https://www.example.com', fetch, retry: { attempts: 2, baseDelayMs: 1 } });

// 1. an incomplete walk writes nothing: here the server repeats a cursor on page 2 (pageSize 1)
const a = outDir('04-walk');
await assert.rejects(
  writeMarkdownDocs({ ...base, outDir: a, pageSize: 1, client: client(handbookSite(undefined, { repeatCursorOnPage: 2 }).fetch) }),
  /repeated the cursor/,
);
assert.deepEqual(readdirSync(a), []);

// ... and a failing site too
await assert.rejects(writeMarkdownDocs({ ...base, outDir: a, client: client(handbookSite(undefined, { failFromRequest: 1 }).fetch) }), /HTTP 503/);
assert.deepEqual(readdirSync(a), []);

// 2. a file the exporter did not write stands where a doc would go
const b = outDir('04-foreign');
writeFileSync(join(b, 'getting-started.md'), '# hand written\n');
await assert.rejects(writeMarkdownDocs({ ...base, outDir: b, client: client() }), /exists and was not written by this exporter/);
assert.deepEqual(readdirSync(b), ['getting-started.md']);

// 3. two contents would land in one file
const twins = demoHandbook().map((p) => (p.id === 503 ? { ...p, urlAlias: 'handbook/Getting Started' } : p));
await assert.rejects(writeMarkdownDocs({ ...base, outDir: outDir('04-twins'), client: client(handbookSite(twins).fetch) }), /would both be written to getting-started\.md/);

// 4. a slug function that returns an unsafe path
await assert.rejects(
  writeMarkdownDocs({ ...base, outDir: outDir('04-slug'), client: client(), slug: () => '../escape' }),
  /is not a safe path/,
);

// 5. a symbolic link below outDir (a folder on the way to a doc)
const c = outDir('04-link');
mkdirSync(join(c, '..', '04-elsewhere'), { recursive: true });
symlinkSync(join(c, '..', '04-elsewhere'), join(c, 'templates-and-components'));
await assert.rejects(writeMarkdownDocs({ ...base, outDir: c, client: client() }), /is a symbolic link/);
assert.deepEqual(readdirSync(join(c, '..', '04-elsewhere')), []);

// 6. options that are refused before any request
await assert.rejects(writeMarkdownDocs({ ...base, outDir: outDir('04-opt'), client: client(), manifest: '../m.json' }), /manifest is a file name/);
await assert.rejects(
  writeMarkdownDocs({ ...base, outDir: outDir('04-opt'), client: client(), extension: 'txt' as 'md' }),
  /extension is md or mdx/,
);
