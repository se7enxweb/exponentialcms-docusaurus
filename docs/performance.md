# Performance

**What this is.** What an export or a plugin load costs, how long builds take with large trees, and the settings that
matter. **When to use it.** Builds got slow, or a walk fails with `COMPLEXITY_LIMIT` or a rate limit.

Quick example, a lean export:

```ts
import { writeMarkdownDocs } from '@exponentialcms/docusaurus';

await writeMarkdownDocs({
  client,
  parentId: 120,
  depth: 5,
  classes: ['documentation_page'],              // skip folders and images
  pageSize: 50,                                  // lower when the selection is rich
  outDir: 'docs/handbook',
  selection: 'name ... on documentation_page { body { xml } }', // only what the docs show
  richText: (node: { body?: { xml: string } | null }) => node.body,
});
```

## What a walk costs

One request per page: `ceil(contents / pageSize)` requests, one after the other (each needs the cursor of the one
before). On the server each page is one subtree fetch with batched loading, typically tens of milliseconds for 100
items. A 2 000-page handbook with `pageSize: 100` is 20 requests: seconds, not minutes.

The exporter then renders every body in memory (about a millisecond per page of rich text) and writes one file per
content. All files are held in memory until written: thousands of pages are fine; hundreds of thousands need a lot of
memory.

## Page size and complexity

The server refuses a query whose complexity passes `MaxComplexity` (1000): every field counts once, times the page
size. A selection of 8 fields at `pageSize: 100` is about 1 000. Rough guide:

| Fields in the selection (incl. the 5 always read) | Largest safe `pageSize` |
|---|---|
| up to 9 | 100 |
| 10 to 19 | 50 |
| 20 to 40 | 25 |
| more, or nested lists | 10 |

`COMPLEXITY_LIMIT` in the error says it is time to lower `pageSize`.

## Rate limits

A build reads anonymously from one IP address, which the CMS limits to 120 requests a minute by default; with a key,
600. A walk of 20 pages is far below either. Many parallel exports from one CI runner (one per language, one per
section) add up: run them one after the other, or use a key.

## Build time in Docusaurus

The plugin's data is part of every page's bundle that reads it. Keep global data small (`transform` to the fields
shown). Exported docs are ordinary docs: Docusaurus's build time grows with their number as with any docs.

## Skipping work

- Filter webhooks so unrelated changes do not rebuild ([rebuild-on-webhooks.md](rebuild-on-webhooks.md)).
- `classes` and `depth` keep the walk to what the site shows.
- A committed docs folder plus deterministic output gives small diffs and fast deploys.
