# SSG, SSR and the edge

**What this is.** Where this package runs: Docusaurus builds static sites, so everything happens at build time.
**When to use it.** Deciding where the export runs, and what to do when you need live content.

Quick example, the build order:

```json
{ "scripts": { "prebuild": "node scripts/export-docs.mjs", "build": "docusaurus build" } }
```

## Static generation (SSG): the only mode

| Step | Runs | Uses |
|---|---|---|
| `prebuild` | Node, in your CI or host | `writeMarkdownDocs()` writes `docs/...` |
| `docusaurus build` | Node | the plugin's `loadContent()`/`contentLoaded()`; Docusaurus renders every page to HTML |
| serving | a static host or CDN | nothing of this package |

Both entry points need Node APIs (the exporter uses the file system; the plugin runs in Docusaurus's Node process).
Neither runs in a browser or at the edge.

## SSR

Docusaurus has no server rendering per request. Content can change only with a new build:
[rebuild-on-webhooks.md](rebuild-on-webhooks.md).

## Live content in a static site

For parts that must be current to the minute (a status line, the latest news), fetch them in the browser with
`@exponentialcms/client` (or the React bindings, `@exponentialcms/react`) from a component, anonymously, with CORS
allowed on the CMS:

```jsx
import { useEffect, useState } from 'react';
import { createClient } from '@exponentialcms/client';

const live = createClient({ url: 'https://www.example.com', siteaccess: 'site' });

export default function LatestNews() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    live.request('{ children(parentId: 556, limit: 3, sortField: PUBLISHED, sortOrder: DESC) { nodes { name url } } }')
      .then((data) => setItems(data.children.nodes));
  }, []);
  return <ul>{items.map((n) => <li key={n.url}><a href={n.url}>{n.name}</a></li>)}</ul>;
}
```

Never use a key there: the browser shows it to everybody.

## Edge

Nothing of this package runs at the edge. A webhook function that triggers rebuilds may run at the edge (it uses only
`@exponentialcms/client`).
