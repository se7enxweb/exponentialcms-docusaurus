# @exponentialcms/docusaurus

[![CI](https://github.com/se7enxweb/exponentialcms-docusaurus/actions/workflows/ci.yml/badge.svg)](https://github.com/se7enxweb/exponentialcms-docusaurus/actions/workflows/ci.yml) [![Live integration](https://github.com/se7enxweb/exponentialcms-docusaurus/actions/workflows/live.yml/badge.svg)](https://github.com/se7enxweb/exponentialcms-docusaurus/actions/workflows/live.yml) [![License: MIT OR LGPL-2.1-or-later OR GPL-2.0-or-later](https://img.shields.io/badge/license-MIT%20OR%20LGPL--2.1--or--later%20OR%20GPL--2.0--or--later-blue)](LICENSING.md) ![npm: not published yet](https://img.shields.io/badge/npm-not%20published%20yet-lightgrey)

[Docusaurus](https://docusaurus.io) 3 integration for the [Exponential CMS](https://github.com/se7enxweb/exponential):
a plugin that loads content into global data, and an exporter that writes content as Markdown docs with escaped
frontmatter and MDX-safe bodies. Both read every page with cursors; the exporter writes nothing until the walk is
complete and removes only files it wrote itself. TypeScript, ESM and CommonJS, Node 20+, no runtime dependencies, no
import of `@docusaurus/*`.

> Status: 1.0.0, not published yet. Peers: `@exponentialcms/client`, `@exponentialcms/query`, `@exponentialcms/richtext`.

> New here? The [5-minute Hello World](https://github.com/se7enxweb/create-exponentialcms/blob/main/docs/getting-started.md) runs Exponential 6 in a container and puts a typed query on a page.

```sh
npm install @exponentialcms/client @exponentialcms/query @exponentialcms/richtext @exponentialcms/docusaurus
```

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

## API

| Export | What it does |
|---|---|
| `exponentialDocusaurusPlugin(context, { client? \| url, siteaccess?, apiKeyEnv?, parentId, selection, ..., name?, transform? })` | `{ name, loadContent, contentLoaded }`: reads the content, `setGlobalData` |
| `writeMarkdownDocs({ client? \| url, siteaccess?, apiKeyEnv?, parentId, selection, outDir, extension?, title?, richText?, frontmatter?, slug?, stripPrefix?, resolveLink?, headingOffset?, manifest? })` | writes `.md`/`.mdx` files; returns `{ written, removed }` |
| `mdxSafeMarkdown(markdown)` | escapes `{`, `}`, `<` and leading `import`/`export` outside code |
| `frontmatter(values)`, `yamlScalar(value)` | a frontmatter block with quoted, escaped values |
| `safeSlug(urlAlias)` | safe path segments of a URL alias, or `null` |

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
- Values travel as GraphQL variables; selections are checked with `checkSelection`. Global data ends up in the client
  bundle: put only what pages show into it, never a key.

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
- **Testable:** inject a file system and a client; no import of `@docusaurus/*`.

## Compatibility

| | Supported | Tested in CI |
|---|---|---|
| Node.js | 20, 22, 24 | yes |
| Docusaurus | 3.x | no (the lifecycle is driven by the examples) |
| Peers | `@exponentialcms/client`, `@exponentialcms/query`, `@exponentialcms/richtext` ^1.0.0 | yes |
| Module formats | ESM and CommonJS, typed | yes |
| Exponential | 6.0 and later, GraphQL API on | daily live job |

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

## Development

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
