// Export the content below a node as Markdown docs with frontmatter, the way a `prebuild` script does.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@exponentialcms/client';
import { writeMarkdownDocs, type ExponentialNode, type WriteMarkdownDocsResult } from '@exponentialcms/docusaurus';
import { handbookSite } from '../_mock/handbook.js';
import { outDir } from '../_mock/out.js';
import { show } from '../_mock/site.js';

// The mock answers like a site; drop `fetch` to export from a real one.
const site = handbookSite();
const client = createClient({ url: 'https://www.example.com', siteaccess: 'site', fetch: site.fetch });
const dir = outDir('01');

type Page = { name: string; priority: number; body: { xml: string } | null };

const result: WriteMarkdownDocsResult = await writeMarkdownDocs<Page>({
  client,
  parentId: 120,                      // the handbook folder
  depth: 5,                           // the whole subtree
  outDir: dir,                        // e.g. docs/handbook in a real site
  stripPrefix: 'handbook',            // handbook/getting-started -> getting-started.md
  selection: 'name priority classIdentifier ... on documentation_page { body { xml } }',
  richText: (node: ExponentialNode<Page>) => node.body,
  frontmatter: (node) => ({ sidebar_position: node.priority }),
});
show(result);

assert.deepEqual(result.written.sort(), ['getting-started.md', 'templates-and-components.md', 'templates-and-components/uber-caching.md']);
assert.deepEqual(result.removed, []);

const doc = readFileSync(join(dir, 'getting-started.md'), 'utf8');
show(doc);
assert.match(doc, /^---\ntitle: "Getting started"\nsidebar_position: 1\nexponential_content_id: 502\nexponential_location_id: 121\nexponential_modified: "2026-12-01T09:00:00\+00:00"\n---\n/);
assert.match(doc, /^# Install$/m); // a first-level header; pass headingOffset: 1 to start at ##
assert.match(doc, /\[the administration\]\(https:\/\/www\.example\.com\/admin\)/);

// the manifest lists exactly the files this export wrote
const manifest = JSON.parse(readFileSync(join(dir, '.exponential-manifest.json'), 'utf8')) as { v: number; files: string[] };
assert.deepEqual(manifest, { v: 1, files: result.written });
assert.ok(readdirSync(dir).includes('.exponential-manifest.json'));
