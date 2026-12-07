# @exponentialcms/docusaurus

[![CI](https://github.com/se7enxweb/exponentialcms-docusaurus/actions/workflows/ci.yml/badge.svg)](https://github.com/se7enxweb/exponentialcms-docusaurus/actions/workflows/ci.yml) [![Live integration](https://github.com/se7enxweb/exponentialcms-docusaurus/actions/workflows/live.yml/badge.svg)](https://github.com/se7enxweb/exponentialcms-docusaurus/actions/workflows/live.yml) [![License: MIT OR LGPL-2.1-or-later OR GPL-2.0-or-later](https://img.shields.io/badge/license-MIT%20OR%20LGPL--2.1--or--later%20OR%20GPL--2.0--or--later-blue)](LICENSING.md)

[Docusaurus](https://docusaurus.io) 3 integration for the [Exponential CMS](https://github.com/se7enxweb/exponential),
for developers who publish Exponential content in a Docusaurus site: a plugin that loads content into global data, an
exporter that writes content as Markdown docs with escaped frontmatter and MDX-safe bodies, and `RichText` and
`ExpImage` for pages and theme components. Both read every page with cursors; the exporter writes nothing until the walk is
complete and removes only files it wrote itself. TypeScript, ESM and CommonJS, Node 20+, no runtime dependencies, no
import of `@docusaurus/*`.

## Install

```bash
npm i @exponentialcms/docusaurus @exponentialcms/client @exponentialcms/query @exponentialcms/richtext
# for RichText and ExpImage in pages and components:
npm i @exponentialcms/react
```

> Not on npm yet: until the first release, install from GitHub instead:
> `npm i github:se7enxweb/exponentialcms-docusaurus github:se7enxweb/exponentialcms-client github:se7enxweb/exponentialcms-query github:se7enxweb/exponentialcms-richtext`
> (and `github:se7enxweb/exponentialcms-react` for the components).

Peer dependencies: `@exponentialcms/client`, `@exponentialcms/query` and `@exponentialcms/richtext` ^1.0.0
(required); `@docusaurus/core` ^3.0.0 (optional: never imported); `@exponentialcms/react` ^1.0.0 and `react` 18 or
later for the `/react` entry only (optional; every Docusaurus site has React). Exponential 6.0 or later with the
GraphQL API switched on. More: [docs/installation.md](docs/installation.md).

> New here? The [5-minute Hello World](https://github.com/se7enxweb/create-exponentialcms/blob/main/docs/getting-started.md) runs Exponential 6 in a container and puts a typed query on a page.

## Quick start

### Content as docs

```js
// scripts/export-docs.mjs: run before `docusaurus build` ("prebuild": "node scripts/export-docs.mjs")
import { createClient } from '@exponentialcms/client';
import { writeMarkdownDocs } from '@exponentialcms/docusaurus';

const client = createClient({ url: 'https://www.example.com', siteaccess: 'site' });
const { written, removed } = await writeMarkdownDocs({
  client,
  parentId: 120,
  depth: 5,
  outDir: 'docs/handbook',
  stripPrefix: 'handbook',
  selection: 'name ... on documentation_page { body { xml } }',
  richText: (node) => node.body,
  frontmatter: (node) => ({ sidebar_position: node.id }),
});
console.log(`${written.length} docs written, ${removed.length} removed`);
```

### Content as global data

```js
// docusaurus.config.js
import { exponentialDocusaurusPlugin } from '@exponentialcms/docusaurus';

export default {
  plugins: [[exponentialDocusaurusPlugin, { url: 'https://www.example.com', siteaccess: 'site', parentId: 89, selection: 'name urlAlias' }]],
};
```

For protected content, name the environment variable that holds the key (`apiKeyEnv: 'EXPONENTIAL_API_KEY'`) or pass
a `client` made with `apiKey(process.env.EXPONENTIAL_API_KEY)`. There is no option for the key itself: Docusaurus
serializes plugin options into the site configuration that every browser downloads (`useDocusaurusContext()`), so a
key there would be public. `apiKeyEnv` is read only when the content is loaded, in Node; a client's auth is a function,
which that serialization leaves out.

```jsx
import { usePluginData } from '@docusaurus/useGlobalData';
const nodes = usePluginData('exponential-docusaurus-plugin');
```

### Rendering rich text and images

Exported docs get their rich text as MDX-safe Markdown from the exporter (`richText`). Pages, swizzled theme
components and components imported into MDX render fields themselves with `@exponentialcms/docusaurus/react`, which
re-exports `RichText` and `ExpImage` of `@exponentialcms/react`: React elements built from the stored XML (no
`dangerouslySetInnerHTML`), unsafe link addresses dropped, images with width, height, `srcset`, `sizes` and lazy
loading.

```tsx
// src/components/NewsList.tsx: global data of the plugin, rendered in a page
import { ExpImage, RichText, type ImageValue } from '@exponentialcms/docusaurus/react';

interface News {
  id: number;
  name: string;
  intro: { xml: string | null } | null;
  image: ImageValue | null;
}

export function NewsList({ items }: { items: News[] }) {
  return (
    <>
      {items.map((item) => (
        <article key={item.id}>
          <h2>{item.name}</h2>
          <ExpImage image={item.image} alias="i480" srcSetAliases={['i480', 'i1200']} sizes="(min-width: 800px) 50vw, 100vw" />
          <RichText xml={item.intro?.xml} headingOffset={2} />
        </article>
      ))}
    </>
  );
}
```

Select `intro { xml } image { alt variations(aliases: ["i480", "i1200"]) { alias url width height } }` in the
plugin's `selection`. More: [docs/plugin.md](docs/plugin.md).

## Features

- **Two ways in:** content exported as Docusaurus docs (sidebars, search, versioning), or loaded as global data for
  components.
- **Complete or nothing:** every page is read with cursors before anything is written; an incomplete walk fails the
  build instead of publishing half a site.
- **Safe files:** safe slugs, nothing outside `outDir`, no writing through links, only its own files replaced or
  removed (a manifest), a manifest that survives a crash.
- **Safe text:** MDX-safe bodies and quoted YAML frontmatter, so CMS text can never run as JavaScript or JSX.
- **No key in the browser:** no `apiKey` option; `apiKeyEnv` or a client of yours.
- **Every walk option:** classes, depth, language, page size, sorting, `maxPages`.
- **Components for pages:** `RichText` and `ExpImage` (`/react`), without HTML strings.
- **Testable:** inject a file system and a client; no import of `@docusaurus/*`.

## API reference

Every export of both entry points with its full TSDoc and a type-checked example: [docs/api-reference.md](docs/api-reference.md).

| Export | What it does |
|---|---|
| `exponentialDocusaurusPlugin(context, { client? \| url, siteaccess?, apiKeyEnv?, parentId, selection, ..., name?, transform? })` | `{ name, loadContent, contentLoaded }`: reads the content, `setGlobalData` |
| `writeMarkdownDocs({ client? \| url, siteaccess?, apiKeyEnv?, parentId, selection, outDir, extension?, title?, richText?, frontmatter?, slug?, stripPrefix?, resolveLink?, headingOffset?, manifest? })` | writes `.md`/`.mdx` files; returns `{ written, removed }` |
| `mdxSafeMarkdown(markdown)` | escapes `{`, `}`, `<` and leading `import`/`export` outside code |
| `frontmatter(values)`, `yamlScalar(value)` | a frontmatter block with quoted, escaped values |
| `safeSlug(urlAlias)` | safe path segments of a URL alias, or `null` |
| `RichText`, `ExpImage`, `safeImageUrl` (`/react`) | the rich text and image components of `@exponentialcms/react`, for pages and components |

## Configuration

The options in short; every option with its full description: [docs/configuration.md](docs/configuration.md).

| Function | Option | Type | Default |
|---|---|---|---|
| both | `client` or `url` | `Pick<ExponentialClient, 'request'>` or `string` | (one is required) |
| both | `siteaccess`, `apiKeyEnv` | `string` | the host's, none |
| both | `parentId`, `selection` | `number`, `string` | (required) |
| both | `classes`, `depth`, `language` | `string[]`, `number`, `string` | all, `1`, the siteaccess's |
| both | `pageSize`, `maxPages` | `number` | `100`, `10000` |
| both | `sortField`, `sortOrder` | `SortField`, `'ASC' \| 'DESC'` | `'PATH'`, `'ASC'` |
| both | `signal` | `AbortSignal` | none |
| `exponentialDocusaurusPlugin` | `name` | `string` | `'exponential-docusaurus-plugin'` |
| `exponentialDocusaurusPlugin` | `transform` | `(nodes) => R \| Promise<R>` | the nodes as they are |
| `writeMarkdownDocs` | `outDir` | `string` | (required) |
| `writeMarkdownDocs` | `extension` | `'md' \| 'mdx'` | `'md'` |
| `writeMarkdownDocs` | `title`, `richText`, `frontmatter`, `slug` | functions of the node | the `name` field, none, none, the URL alias |
| `writeMarkdownDocs` | `stripPrefix` | `string` | none |
| `writeMarkdownDocs` | `resolveLink`, `headingOffset` | as in `@exponentialcms/richtext` | links as stored, `0` |
| `writeMarkdownDocs` | `manifest` | `string` | `'.exponential-manifest.json'` |
| `writeMarkdownDocs` | `fs`, `path` | `FsLike`, `PathLike` | `node:fs/promises`, `node:path` |

## Errors

The package defines no error classes; it throws `TypeError` for bad options and `Error` (`exponential: ...`) when a
walk or an export cannot be completed safely, and lets the errors of `@exponentialcms/client` through. A failed walk
writes and removes nothing. More: [docs/errors-and-retries.md](docs/errors-and-retries.md).

| Error | Thrown by | When |
|---|---|---|
| `TypeError` | plugin, exporter, `frontmatter`, `yamlScalar` | a bad option (`parentId`, `depth`, `pageSize`, `maxPages`, `extension`, `manifest`), a selection that fails the check, a frontmatter key that is not an identifier, a number that is not finite |
| `Error` (`exponential: ...`) | plugin, exporter | an `apiKey` option (refused: options ship to the browser), no `client` or `url`, an unset key variable, a parent that cannot be read, an incomplete walk |
| `Error` (`exponential: ...`) | exporter | an unsafe or colliding slug, a path outside `outDir`, a symbolic link on the way, a file it did not write, a broken manifest |
| `XmlParseError` (of `@exponentialcms/richtext`) | exporter, `RichText` (during render) | the stored XML does not parse |
| `ExponentialGraphQLError`, `ExponentialHttpError`, `ExponentialNetworkError` ... (of `@exponentialcms/client`) | plugin, exporter | the request failed |

## Runtime compatibility

| Runtime | Supported | Tested in CI |
|---|---|---|
| Node.js 20, 22, 24 (the build) | yes | yes |
| Docusaurus 3.x | yes | not tested in CI: Docusaurus is not installed; the examples drive the plugin's lifecycle (`loadContent`, `contentLoaded`) as Docusaurus does |
| React 19 (`/react`) | yes | yes (the tests render with `react-dom/server`) |
| React 18 (`/react`) | yes | not tested in CI here: the components use only `createElement`, which React 18 has |
| Browsers (the `/react` components) | current | not tested in CI: standard React DOM output, no browser-specific API |
| Bun, Deno | not a target | no: Docusaurus builds run on Node.js |
| ESM and CommonJS | both, typed | yes |
| Exponential | 6.0 or later, GraphQL API on | yes, in the daily live integration job |

## Security

- Nothing is written until the walk reached the end; a failed walk writes and removes nothing.
- Only files listed in the manifest of the last export (`.exponential-manifest.json` in `outDir`) are removed or
  overwritten. A file the exporter did not write stops the export instead of being overwritten. Before the first doc
  is written, the manifest already lists the old and the new files, so an export that stops halfway still owns what
  it wrote; at the end it lists exactly the new files. Both versions replace the manifest in one step (a new
  temporary file, then rename).
- Nothing is written or removed outside `outDir`: file names are safe slugs (`a-z 0-9 . _ -` segments), every path,
  including the ones read from the manifest, is checked against `outDir`, and a symbolic link anywhere below
  `outDir` on the way to a file (a folder or the file itself) stops the export before anything is written.
- Frontmatter values are double-quoted YAML scalars with every special character escaped, including DEL, the C1
  controls, the line separators, the byte order mark and U+FFFE/U+FFFF; keys must be identifiers.
- Docusaurus parses Markdown with MDX: `{`, `}` and `<` are escaped outside code blocks, a line starting with
  `import` or `export` starts with a character reference, and a leading colon is escaped (no `:::` admonitions), so
  content can never run as JavaScript or JSX.
- There is no `apiKey` option: plugin options ship to the browser. Use `apiKeyEnv` or a `client`.
- `RichText` and `ExpImage` (`/react`) build React elements, never HTML strings: unsafe link addresses become plain
  text, `target="_blank"` links get `rel="noopener noreferrer"`, and an unsafe image address renders nothing.
- Values travel as GraphQL variables; selections are checked with `checkSelection`. Global data ends up in the client
  bundle: put only what pages show into it, never a key.

## Related packages

- [@exponentialcms/client](https://github.com/se7enxweb/exponentialcms-client): the GraphQL client the plugin and the exporter use.
- [@exponentialcms/query](https://github.com/se7enxweb/exponentialcms-query): the cursor walk and selection checks.
- [@exponentialcms/richtext](https://github.com/se7enxweb/exponentialcms-richtext): the Markdown renderer of exported bodies.
- [@exponentialcms/react](https://github.com/se7enxweb/exponentialcms-react): the `RichText` and `ExpImage` that `/react` re-exports.
- [@exponentialcms/vitepress](https://github.com/se7enxweb/exponentialcms-vitepress), [@exponentialcms/eleventy](https://github.com/se7enxweb/exponentialcms-eleventy): the same content in other static site generators.

## Documentation

Start at **[docs/README.md](docs/README.md)** (reading paths for beginners, Docusaurus developers, operations and
maintainers).

| | |
|---|---|
| [Getting started](docs/getting-started.md) | the first hour |
| [Configuration](docs/configuration.md) | every option |
| [API reference](docs/api-reference.md) | every export, generated from the source |
| [The exporter](docs/exporter.md), [The plugin](docs/plugin.md), [MDX and frontmatter](docs/mdx-and-frontmatter.md), [Rebuilds](docs/rebuild-on-webhooks.md) | deep dives |
| [Authentication](docs/authentication.md), [Errors](docs/errors-and-retries.md), [Security](docs/security.md), [Performance](docs/performance.md) | operations |
| [Languages](docs/i18n.md), [Testing](docs/testing.md), [Troubleshooting](docs/troubleshooting.md), [FAQ](docs/faq.md) | help |
| [Exponential background](docs/exponential-background.md), [Glossary](docs/glossary.md), [Upgrading](docs/upgrading.md), [Maintainers](docs/maintainers.md) | reference |
| [Examples](examples/README.md) | 10 runnable programs |

Exponential itself: [doc.exponential.earth](https://doc.exponential.earth/) and
[github.com/se7enxweb/exponential](https://github.com/se7enxweb/exponential).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). The checks CI runs:

```bash
npm ci
npm run lint && npm run typecheck && npm test && npm run build && npm run docs:check && npm run examples
```

## License

Available under the MIT License, the GNU Lesser General Public License v2.1 or later, or the GNU General Public
License v2.0 or later, at your choice: `MIT OR LGPL-2.1-or-later OR GPL-2.0-or-later`.

Copyright (c) 2026 7x (se7enx.com); Copyright (C) Exponential Foundation and 7x. See [LICENSING.md](LICENSING.md)
and the license texts [LICENSE-MIT](LICENSE-MIT), [LICENSE-LGPL-2.1-or-later](LICENSE-LGPL-2.1-or-later) and
[LICENSE-GPL-2.0-or-later](LICENSE-GPL-2.0-or-later).
