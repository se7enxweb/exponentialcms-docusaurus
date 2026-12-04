# Caching

**What this is.** Where caching happens in a Docusaurus site fed by Exponential, and how to keep it correct: static
pages, the CDN in front of them, and the CMS's own response cache. **When to use it.** Planning deploys, or wondering
why a change does not show.

Quick example, a CI job that rebuilds only when the CMS's content changed (using the dates the exporter writes):

```ts
import { readFile } from 'node:fs/promises';

// the newest exponential_modified of the exported docs, kept as a build artifact
const docs = ['docs/handbook/getting-started.md'];
const newest = (await Promise.all(docs.map((d) => readFile(d, 'utf8'))))
  .map((text) => /exponential_modified: "([^"]+)"/.exec(text)?.[1] ?? '')
  .sort()
  .at(-1);
console.log('content as of', newest);
```

## The layers

| Layer | Holds | Refreshed by |
|---|---|---|
| the built site | every page as HTML, the global data as JSON | a new build |
| your host's CDN | the built files | the host on every deploy |
| the browser | assets by content hash | new hashes on every build |
| the CMS's response cache | answers of persisted queries only | the CMS on every publish |

The plugin and the exporter cache **nothing** themselves: every build reads every content again, from the first page.
This is deliberate. A static site cannot purge single pages; a full read makes every build correct, also after a missed
webhook.

## Cache tags do not apply

`@exponentialcms/client` returns cache tags for each answer, for front ends that purge single pages. A Docusaurus site
is rebuilt as a whole, so this package ignores them. If a CDN with tag purging sits in front of your docs, purge
everything on deploy (hosts do).

## Keeping builds fast

- export into a folder that is committed: unchanged content gives byte-identical files, so diffs and deploys stay small;
- read only the fields pages need (see [performance.md](performance.md));
- skip builds that change nothing: filter webhooks by class or subtree ([rebuild-on-webhooks.md](rebuild-on-webhooks.md)).

## The dev server

`docusaurus start` loads content when it starts and when the config changes, not when the CMS changes. Restart it, or
run the export script again in another terminal (the docs folder is watched by Docusaurus, so exported docs do reload).
