# Installation

**What this is.** How to add `@exponentialcms/docusaurus` and its peers to a Docusaurus 3 site with each package
manager, and what runtimes and versions are supported. **When to use it.** Setting up a site, or checking a version.

Quick example:

```bash
npm install @exponentialcms/client @exponentialcms/query @exponentialcms/richtext @exponentialcms/docusaurus
```

## Package managers

| Tool | Command |
|---|---|
| npm | `npm install @exponentialcms/client @exponentialcms/query @exponentialcms/richtext @exponentialcms/docusaurus` |
| pnpm | `pnpm add @exponentialcms/client @exponentialcms/query @exponentialcms/richtext @exponentialcms/docusaurus` |
| Yarn | `yarn add @exponentialcms/client @exponentialcms/query @exponentialcms/richtext @exponentialcms/docusaurus` |
| Bun | `bun add @exponentialcms/client @exponentialcms/query @exponentialcms/richtext @exponentialcms/docusaurus` |
| Deno | `deno add npm:@exponentialcms/docusaurus npm:@exponentialcms/client npm:@exponentialcms/query npm:@exponentialcms/richtext` (for an export script run by Deno) |

### Peer dependencies

| Peer | Range | Why |
|---|---|---|
| `@exponentialcms/client` | `^1.0.0` | the requests (`createClient`, `apiKey`) |
| `@exponentialcms/query` | `^1.0.0` | the walk with cursors (`collectChildren`) |
| `@exponentialcms/richtext` | `^1.0.0` | rich text to Markdown (`parseRichText`, `toMarkdown`) |
| `@docusaurus/core` | `^3.0.0`, optional | the site itself; the package never imports it |
| `@exponentialcms/react` | `^1.0.0`, optional | only the `/react` entry (`RichText`, `ExpImage`) imports it |
| `react` | 18 or later, optional | only through `/react`; every Docusaurus site has it |

Install the three `@exponentialcms/*` peers yourself (npm 7+ installs peers automatically, pnpm and Yarn warn). Use
current versions: link addresses containing `(` or `)` are written correctly in Markdown only by a current
`@exponentialcms/richtext`.

### Before the first npm release

Until 1.0.0 is on the npm registry, install from GitHub; every package builds itself on install (`prepare`):

```bash
npm install github:se7enxweb/exponentialcms-client github:se7enxweb/exponentialcms-query \
            github:se7enxweb/exponentialcms-richtext github:se7enxweb/exponentialcms-docusaurus
```

Pin commits for reproducible builds: `github:se7enxweb/exponentialcms-docusaurus#<commit>`.

## Versions and runtimes

| | Version | Tested in CI | Notes |
|---|---|---|---|
| Node.js | 20, 22, 24 | yes, every push | the plugin runs in Docusaurus's Node process; the exporter uses `node:fs/promises` and `node:path` |
| Docusaurus | 3.x | no | the plugin returns the documented `{ name, loadContent, contentLoaded }` shape; examples drive those methods the way Docusaurus does |
| Bun | current | no | as Node for an export script |
| Deno | 2.x | no | the exporter's `node:` imports work in Deno 2 |
| Browsers, edge runtimes | | not supported | both entry points run at build time, in Node |

## Module formats

ESM (`import`) and CommonJS (`require`) builds, both with types. `docusaurus.config.js` may be either:

```js
// docusaurus.config.js (CommonJS)
const { exponentialDocusaurusPlugin } = require('@exponentialcms/docusaurus');
module.exports = { plugins: [[exponentialDocusaurusPlugin, { url: 'https://www.example.com', parentId: 89, selection: 'name' }]] };
```

The package is `sideEffects: false` and loads `node:fs/promises` and `node:path` only inside `writeMarkdownDocs()`,
so importing it into a client bundle never pulls in Node modules.

## Checking the installation

```bash
node --input-type=module -e "import('@exponentialcms/docusaurus').then(m => console.log(m.safeSlug('Getting Started')))"
# getting-started
```
