# Testing with the mock

**What this is.** How to test export scripts and plugin configurations without a CMS: a mock site that answers the walk,
a temporary or in-memory output folder, and driving the plugin's lifecycle. **When to use it.** Unit tests, CI, and
trying the package before you have a site.

Quick example:

```ts
import assert from 'node:assert/strict';
import { createClient } from '@exponentialcms/client';
import { exponentialDocusaurusPlugin } from '@exponentialcms/docusaurus';
import { handbookSite } from '../examples/_mock/handbook.js';

const plugin = exponentialDocusaurusPlugin({}, { client: createClient({ url: 'https://test.invalid', fetch: handbookSite().fetch }), parentId: 120, selection: 'name' });
assert.equal((await plugin.loadContent()).length, 2);
```

## The mocks of the examples

| File | What it is |
|---|---|
| [`examples/_mock/site.ts`](../examples/_mock/site.ts) | a fetch that answers like `/api/graphql`, from handlers by operation name; records every request |
| [`examples/_mock/handbook.ts`](../examples/_mock/handbook.ts) | a content tree below node 120 that answers the walk (`ExponentialWalkChildren`) with real cursors, `depth` and `classes`; options to repeat a cursor or fail with 503 |
| [`examples/_mock/out.ts`](../examples/_mock/out.ts) | a fresh output folder below `build-examples/out` |

They are part of the examples, not of the package: copy them into your tests. Pass the mock's `fetch` to the client you
give the plugin or the exporter.

## Testing an export

Export into a temporary folder and read the files:

```ts
import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@exponentialcms/client';
import { writeMarkdownDocs } from '@exponentialcms/docusaurus';
import { handbookSite } from '../examples/_mock/handbook.js';

const dir = await mkdtemp(join(tmpdir(), 'docs-'));
await writeMarkdownDocs({ client: createClient({ url: 'https://test.invalid', fetch: handbookSite().fetch }), parentId: 120, outDir: dir, stripPrefix: 'handbook', selection: 'name' });
assert.match(await readFile(join(dir, 'getting-started.md'), 'utf8'), /title: "Getting started"/);
```

Or pass an in-memory `fs` and `path.posix` and look at the map ([example 09](../examples/09-custom-fs/main.ts)).

## What to test

- the files you expect, and their frontmatter (`exponential_content_id` ties a file to content);
- a second run with changed content: `removed` lists what is gone ([example 03](../examples/03-re-export-and-removal/main.ts));
- refusals you rely on, for example that a hand-written page in the folder stops the export ([example 04](../examples/04-safety-refusals/main.ts));
- your `transform`: its result must survive `JSON.parse(JSON.stringify(x))`.

## Testing the plugin

Call the plugin function, then `loadContent()` and `contentLoaded()` with a fake `actions.setGlobalData`, as
Docusaurus does ([example 02](../examples/02-plugin-global-data/main.ts)). To test the whole site, run
`docusaurus build` in CI against a test CMS (never production).

## Limits of the mock

It does not validate the selection against a real schema, enforce policies or complexity limits, or sort. A test
against a real test site (the repository's live workflow runs one daily) catches what it cannot.
