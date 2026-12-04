// Frontmatter: frontmatter() and yamlScalar() on their own, and the title/frontmatter options of the exporter.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@exponentialcms/client';
import { frontmatter, writeMarkdownDocs, yamlScalar } from '@exponentialcms/docusaurus';
import { handbookSite } from '../_mock/handbook.js';
import { outDir } from '../_mock/out.js';
import { show } from '../_mock/site.js';

assert.equal(frontmatter({ title: 'A "quoted" title', sidebar_position: 2, draft: false, description: null }),
  '---\ntitle: "A \\"quoted\\" title"\nsidebar_position: 2\ndraft: false\ndescription: null\n---\n');
assert.throws(() => frontmatter({ 'sidebar-label': 'x' }), /is not a frontmatter key/);

// every special character is quoted or escaped, so no value can end the block or start a new key
assert.equal(yamlScalar('a: b # c\n---'), '"a: b # c\\n---"');
assert.equal(yamlScalar('\u2028\u007f\ufeff'), '"\\u2028\\u007f\\ufeff"');
assert.equal(yamlScalar(1.5), '1.5');
assert.throws(() => yamlScalar(Number.NaN), /must be finite/);

// the exporter: your title and keys, then the three exponential_ keys (which you cannot override)
const dir = outDir('07');
await writeMarkdownDocs<{ name: string; priority: number; classIdentifier: string }>({
  client: createClient({ url: 'https://www.example.com', fetch: handbookSite().fetch }),
  parentId: 120,
  outDir: dir,
  stripPrefix: 'handbook',
  selection: 'name priority classIdentifier',
  title: (node) => node.name.toUpperCase(),
  frontmatter: (node) => ({
    sidebar_position: node.priority,
    sidebar_label: node.name,
    tags: node.classIdentifier, // a string: arrays are not allowed (scalars only)
    exponential_content_id: 0,  // ignored: the exporter's own value comes last and wins
  }),
});
const head = readFileSync(join(dir, 'getting-started.md'), 'utf8').split('\n---\n')[0];
show(head);
assert.equal(head, '---\ntitle: "GETTING STARTED"\nsidebar_position: 1\nsidebar_label: "Getting started"\ntags: "documentation_page"\nexponential_content_id: 502\nexponential_location_id: 121\nexponential_modified: "2026-12-01T09:00:00+00:00"');
