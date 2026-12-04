# Getting started

**What this is.** A guided first hour with `@exponentialcms/docusaurus`: from a Docusaurus 3 site to a handbook
exported from Exponential, a menu loaded as global data, and a rebuild when content changes. **When to use it.** You
have (or are about to create) a Docusaurus 3 site and an Exponential site with the GraphQL API on. Stop after any step.

Quick example, the whole export in one script:

```ts
// scripts/export-docs.mts
import { createClient } from '@exponentialcms/client';
import { writeMarkdownDocs } from '@exponentialcms/docusaurus';

const site = createClient({ url: 'https://www.example.com', siteaccess: 'site' });
const { written } = await writeMarkdownDocs({ client: site, parentId: 120, outDir: 'docs/handbook', selection: 'name' });
console.log(`${written.length} docs written`);
```

## Two ways in

| | Export as docs (`writeMarkdownDocs`) | Global data (`exponentialDocusaurusPlugin`) |
|---|---|---|
| What you get | `.md`/`.mdx` files in a docs folder | data in the build, read by React components |
| When it runs | before `docusaurus build` (a `prebuild` script) | during `docusaurus build` and `docusaurus start` |
| Docusaurus features | sidebars, versioning, search, edit dates, like any doc | whatever your components render |
| Best for | handbooks, manuals, knowledge bases | menus, teaser lists, release notes, team pages |
| Shipped to the browser | the rendered pages | the global data itself, as JSON |

Many sites use both.

## Before you start

| You need | Check |
|---|---|
| Node.js 20 or later | `node --version` |
| Docusaurus 3 | `npx docusaurus --version` |
| an Exponential 6 site with the GraphQL API on in a siteaccess | `curl -s https://<host>/api/graphql -H 'Content-Type: application/json' -d '{"query":"{siteaccess{name}}"}'` |
| the node id of the folder to export | the administration shows it on the folder's page (Details) |
| (protected content only) a personal API key with `graphql:read` | My account > API access |

## Step 1: install

```bash
npm install @exponentialcms/client @exponentialcms/query @exponentialcms/richtext @exponentialcms/docusaurus
```

The first three are peer dependencies: the package uses the copies your site has. Other package managers:
[installation.md](installation.md).

## Step 2: export a folder as docs

Create `scripts/export-docs.mjs`:

```js
import { createClient } from '@exponentialcms/client';
import { writeMarkdownDocs } from '@exponentialcms/docusaurus';

const client = createClient({ url: 'https://www.example.com', siteaccess: 'site' });
const { written, removed } = await writeMarkdownDocs({
  client,
  parentId: 120,               // the folder "Handbook"
  depth: 5,                    // and everything below it
  outDir: 'docs/handbook',
  stripPrefix: 'handbook',     // handbook/getting-started -> getting-started.md
  selection: 'name ... on documentation_page { body { xml } }',
  richText: (node) => node.body,
  headingOffset: 1,            // the title is the page's h1; body headers start at h2
});
console.log(`${written.length} docs written, ${removed.length} removed`);
```

Run it before every build:

```json
{
  "scripts": {
    "prebuild": "node scripts/export-docs.mjs",
    "build": "docusaurus build",
    "start": "node scripts/export-docs.mjs && docusaurus start"
  }
}
```

Each content becomes a file such as `docs/handbook/getting-started.md`:

```markdown
---
title: "Getting started"
exponential_content_id: 502
exponential_location_id: 121
exponential_modified: "2026-12-01T09:00:00+00:00"
---

## Install

Run the installer, then open [the administration](https://www.example.com/admin).
```

## Step 3: order the sidebar

Docusaurus orders docs by `sidebar_position`. Read the content's priority and pass it as frontmatter:

```js
await writeMarkdownDocs({
  // ... as above, plus:
  selection: 'name priority ... on documentation_page { body { xml } }',
  frontmatter: (node) => ({ sidebar_position: node.priority }),
});
```

## Step 4: a menu as global data

```js
// docusaurus.config.js
import { exponentialDocusaurusPlugin } from '@exponentialcms/docusaurus';

export default {
  // ...
  plugins: [[exponentialDocusaurusPlugin, {
    url: 'https://www.example.com',
    siteaccess: 'site',
    parentId: 2,
    selection: 'name',
    transform: (nodes) => nodes.map((n) => ({ label: n.name, to: `/${n.urlAlias ?? ''}` })),
  }]],
};
```

```jsx
// src/components/CmsMenu.jsx
import { usePluginData } from '@docusaurus/useGlobalData';

export default function CmsMenu() {
  const items = usePluginData('exponential-docusaurus-plugin');
  return <ul>{items.map((i) => <li key={i.to}><a href={i.to}>{i.label}</a></li>)}</ul>;
}
```

## Step 5: protected content

Content the role *Anonymous* may not read needs a key. Never put the key in `docusaurus.config.js`: Docusaurus ships
plugin options to every browser. Name the environment variable instead:

```js
[exponentialDocusaurusPlugin, { url: 'https://www.example.com', apiKeyEnv: 'EXPONENTIAL_API_KEY', parentId: 120, selection: 'name' }]
```

and set `EXPONENTIAL_API_KEY` in your build environment (CI secret, hosting settings). See
[authentication.md](authentication.md).

## Step 6: rebuild when content changes

A Docusaurus site is static: it changes only when it is rebuilt. Point an Exponential webhook at a small function that
verifies the signature and triggers your host's build hook: [rebuild-on-webhooks.md](rebuild-on-webhooks.md).

## Where next

| You want to | Read |
|---|---|
| every option of the exporter | [configuration.md](configuration.md#writemarkdowndocs) |
| how the exporter keeps your folder safe | [exporter.md](exporter.md) |
| how MDX escaping and frontmatter work | [mdx-and-frontmatter.md](mdx-and-frontmatter.md) |
| the plugin in depth | [plugin.md](plugin.md) |
| test without a site | [testing.md](testing.md) |
| copy-paste programs | [examples](../examples/README.md) |
