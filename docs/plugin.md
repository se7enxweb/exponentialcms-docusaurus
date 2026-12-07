# The plugin in depth: exponentialDocusaurusPlugin

**What this is.** How the Docusaurus plugin loads content into global data: its lifecycle, naming, several instances,
`transform`, reading the data in components, and what ends up in the browser. **When to use it.** Menus, teaser lists
and any page that shows CMS content without being a doc.

Quick example:

```js
// docusaurus.config.js
import { exponentialDocusaurusPlugin } from '@exponentialcms/docusaurus';

export default {
  plugins: [[exponentialDocusaurusPlugin, { url: 'https://www.example.com', siteaccess: 'site', parentId: 89, selection: 'name' }]],
};
```

## Lifecycle

Docusaurus calls a plugin's lifecycle methods on every `docusaurus build` and `docusaurus start`:

| Method | When | What this plugin does |
|---|---|---|
| (the plugin function) | when the config is loaded | refuses an `apiKey` option; returns the plugin |
| `loadContent()` | once per build (and on every reload of `start`) | walks every content below `parentId`; applies `transform` |
| `contentLoaded({ content, actions })` | after all plugins loaded content | `actions.setGlobalData(content)` |

The plugin does nothing else: no routes, no webpack changes, no files, no watch paths. `docusaurus start` therefore
does not reload when content changes in the CMS; restart it (or touch the config).

**A failed walk fails the build.** `loadContent()` rejects, Docusaurus stops, and no site with a partial list is
built. That is deliberate: a menu with half the entries is worse than a failed deploy that keeps the last good site.

## Reading the data

```jsx
import { usePluginData } from '@docusaurus/useGlobalData';

export default function Chapters() {
  const nodes = usePluginData('exponential-docusaurus-plugin');
  return <ul>{nodes.map((n) => <li key={n.id}><a href={`/${n.urlAlias}`}>{n.name}</a></li>)}</ul>;
}
```

| Hook | Reads |
|---|---|
| `usePluginData('exponential-docusaurus-plugin')` | the data of the default instance |
| `usePluginData('exponential-menu', 'menu')` | the instance with `name: 'exponential-menu'` and `id: 'menu'` |
| `useGlobalData()` | everything, by plugin name and id |

Without `transform`, every element is an `ExponentialNode`: the fields of `selection` plus `id`, `remoteId`,
`modified`, `location { id }` and `urlAlias`.

## Rendering rich text and images

The data is plain JSON: a rich text field is its stored XML (`intro { xml }`), an image its variations
(`image { alt variations(aliases: ["i480"]) { alias url width height } }`). Render them with
`@exponentialcms/docusaurus/react` (the components of `@exponentialcms/react`), never with
`dangerouslySetInnerHTML`:

```tsx
import { ExpImage, RichText, type ImageValue } from '@exponentialcms/docusaurus/react';

export function Teaser({ name, intro, image }: { name: string; intro: { xml: string | null } | null; image: ImageValue | null }) {
  return (
    <div>
      <ExpImage image={image} alias="i480" />
      <h3>{name}</h3>
      <RichText xml={intro?.xml} headingOffset={2} />
    </div>
  );
}
```

`RichText` drops unsafe link addresses and adds `rel="noopener noreferrer"` to new windows; `ExpImage` writes width,
height, `srcset`, `sizes` and `loading="lazy"`, and renders nothing for an unsafe address.

## Several instances

Docusaurus requires a unique `id` for each instance of one plugin; this package also needs a unique `name`, because
the name is what `usePluginData` looks up:

```js
import { exponentialDocusaurusPlugin } from '@exponentialcms/docusaurus';

export default {
  plugins: [
    [exponentialDocusaurusPlugin, { url: 'https://www.example.com', parentId: 2, selection: 'name' }],
    [exponentialDocusaurusPlugin, { id: 'news', name: 'exponential-news', url: 'https://www.example.com', parentId: 556,
      selection: 'name published', sortField: 'PUBLISHED', sortOrder: 'DESC', pageSize: 10, maxPages: 1 }],
  ],
};
```

Note `maxPages: 1` with `pageSize: 10`: a folder with more than ten items then **fails** the walk ("more than 1
pages"). The walk always reads to the end; to keep only the newest ten, read them all and cut in `transform`.

## transform

`transform(nodes)` turns the nodes into exactly what pages need. It may be async. Its result is written into the build
as JSON, so it must not contain functions, `Date` objects (they become strings), `undefined` (dropped), `Map`/`Set`,
or cycles.

```js
const options = {
  url: 'https://www.example.com',
  parentId: 556,
  selection: 'name',
  transform: (nodes) => nodes
    .filter((n) => n.urlAlias)
    .map((n) => ({ label: n.name, to: `/${n.urlAlias}` }))
    .slice(0, 10),
};
```

## What ships to the browser

| Thing | Shipped to every visitor |
|---|---|
| the plugin options (`url`, `parentId`, `selection`, `apiKeyEnv` ...) | yes, in `siteConfig` |
| the global data (`transform`'s result) | yes, in the build |
| the key behind `apiKeyEnv` | no |
| a `client` object's auth function | no (functions are left out of the serialized config) |

Keep internal fields out of the selection or drop them in `transform`.

## Typed use in TypeScript configs

```ts
// docusaurus.config.ts
import { exponentialDocusaurusPlugin, type ExponentialPluginOptions } from '@exponentialcms/docusaurus';

type Item = { label: string; to: string };
const menu: ExponentialPluginOptions<{ name: string }, Item[]> = {
  url: 'https://www.example.com',
  parentId: 2,
  selection: 'name',
  transform: (nodes) => nodes.map((n) => ({ label: n.name, to: `/${n.urlAlias ?? ''}` })),
};

export default { plugins: [[exponentialDocusaurusPlugin, menu]] };
```
