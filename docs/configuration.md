# Configuration reference

**What this is.** Every option of `exponentialDocusaurusPlugin()` and `writeMarkdownDocs()`, with type, default and an
example, plus the parameters of the helper functions. **When to use it.** Whenever you set an option and want to know
exactly what it does.

Quick example, the exporter with every option:

```ts
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { writeMarkdownDocs } from '@exponentialcms/docusaurus';

type Page = { name: string; priority: number; body: { xml: string } | null };

await writeMarkdownDocs<Page>({
  client,                                   // or url + siteaccess + apiKeyEnv
  parentId: 120,
  selection: 'name priority ... on documentation_page { body { xml } }',
  classes: ['documentation_page'],
  depth: 5,
  language: 'eng-GB',
  pageSize: 50,
  maxPages: 1000,
  sortField: 'PRIORITY',
  sortOrder: 'ASC',
  signal: AbortSignal.timeout(120_000),
  outDir: 'docs/handbook',
  extension: 'md',
  title: (node) => node.name,
  richText: (node) => node.body,
  frontmatter: (node) => ({ sidebar_position: node.priority }),
  stripPrefix: 'handbook',
  resolveLink: (link) => (link.nodeId ? `/node/${link.nodeId}` : undefined),
  headingOffset: 1,
  manifest: '.exponential-manifest.json',
  fs,
  path,
});
```

`slug` is left out above on purpose: a `slug` function that returns `null` or `undefined` **skips** that content; the
default path is used only when you give no `slug` function at all.

## Walk options (`ExponentialWalkOptions`)

Both entry points take these. They decide where the content comes from and how it is read.

| Option | Type | Default | Description |
|---|---|---|---|
| `client` | `Pick<ExponentialClient, 'request'>` | none | A client of yours. Wins over `url`, `siteaccess` and `apiKeyEnv`. Recommended when you need a key: its auth is a function, which Docusaurus's serialized config leaves out. |
| `url` | `string` | none | The site (`https://www.example.com`); used when there is no `client`. One of `client` and `url` is required, else `TypeError: give a client or a url` when content is loaded. |
| `siteaccess` | `string` | the host's | Sent as `X-Siteaccess` (only with `url`). |
| `apiKeyEnv` | `string` | none | The **name** of the environment variable that holds a personal API key, read when content is loaded. Must be a valid variable name; the variable must be set. Only with `url`. |
| `parentId` | `number` | (required) | The node the content is below: a positive integer. |
| `selection` | `string` | (required) | The fields of each content. `id`, `remoteId`, `modified`, `location { id }` and `urlAlias` are always read. Class fields go into inline fragments (`... on documentation_page { body { xml } }`). Checked: no comments, block strings or unbalanced braces. |
| `classes` | `string[]` | all classes | Only content of these class identifiers. |
| `depth` | `number` | `1` | How deep below `parentId`: 1 the children, 2 their children too, and so on. A positive integer. |
| `language` | `string` | the siteaccess's | Read in this translation (`ger-DE`); content without it is read in the siteaccess's language. |
| `pageSize` | `number` | `100` | Items per request (the server caps it at 100). A positive integer. |
| `maxPages` | `number` | `10000` | A walk of more pages throws. A positive integer. |
| `sortField` | `SortField` | `'PATH'` | `PATH`, `PUBLISHED`, `MODIFIED`, `SECTION`, `DEPTH`, `CLASS_IDENTIFIER`, `CLASS_NAME`, `PRIORITY`, `NAME`, `NODE_ID`. |
| `sortOrder` | `'ASC' \| 'DESC'` | `'ASC'` | |
| `signal` | `AbortSignal` | none | Cancels the walk: passed to every request and checked before each page. `writeMarkdownDocs` checks it once more before the first file is written; an aborted export writes and removes nothing. |

There is deliberately **no** `apiKey` option. Passing one throws `TypeError: exponential: there is no apiKey option
(plugin options ship to the browser); use apiKeyEnv or a client`: at once for the plugin, when called for the
exporter.

## exponentialDocusaurusPlugin

`exponentialDocusaurusPlugin(context, options)`: Docusaurus calls it with its load context (not used) and the options
of the `plugins` entry. Options: the walk options above, plus:

| Option | Type | Default | Description |
|---|---|---|---|
| `name` | `string` | `'exponential-docusaurus-plugin'` | The plugin's name, as `usePluginData(name)` reads it. A second instance needs another `name` (and Docusaurus's own `id` option). |
| `transform` | `(nodes) => R \| Promise<R>` | the nodes as they are | Turns the nodes into the global data. The result must be JSON-serializable. |
| `id` | `string` | `default` | Docusaurus's own option for several instances of one plugin; the package does not read it. |

```js
// docusaurus.config.js: two instances
import { exponentialDocusaurusPlugin } from '@exponentialcms/docusaurus';

export default {
  plugins: [
    [exponentialDocusaurusPlugin, { url: 'https://www.example.com', parentId: 89, selection: 'name' }],
    [exponentialDocusaurusPlugin, { id: 'team', name: 'exponential-team', url: 'https://www.example.com', parentId: 140, selection: 'name ... on person { role }' }],
  ],
};
```

## writeMarkdownDocs

`writeMarkdownDocs(options)`: the walk options above, plus:

| Option | Type | Default | Description |
|---|---|---|---|
| `outDir` | `string` | (required) | The folder the docs go into, resolved against the current directory. Created when missing. Nothing outside it is written or removed. |
| `extension` | `'md' \| 'mdx'` | `'md'` | The file extension. The text is MDX-safe either way. Anything else: `TypeError: extension is md or mdx`. |
| `title` | `(node) => string` | the node's `name` field, or `Content <id>` | The `title` frontmatter. Include `name` in the selection for the default. |
| `richText` | `(node) => RichTextInput` | none (empty body) | The rich text that becomes the body: the XML, a `{ xml }` field, a parsed document, or `null`. |
| `frontmatter` | `(node) => Record<string, string \| number \| boolean \| null>` | none | More frontmatter keys (identifiers) with scalar values. A `title` here replaces the default title; the `exponential_*` keys cannot be replaced. |
| `slug` | `(node) => string \| null \| undefined` | the default path (below) | The file path below `outDir`, without extension: lower-case segments of `a-z 0-9 . _ -` that do not start with `.`, joined by `/`. `null` or `undefined` skips the content. An unsafe value throws. |
| `stripPrefix` | `string` | none | Cut from the default path: `handbook` turns `handbook/getting-started` into `getting-started`; the content at the prefix itself becomes `index`. Made safe with `safeSlug()` first. |
| `resolveLink` | `RenderOptions['resolveLink']` | links kept as stored | Rewrites rich text links (`(link) => string \| null \| undefined`); `null` renders the text without a link. |
| `headingOffset` | `number` | `0` | Added to each rich text header level (a first-level header is `#` with 0, `##` with 1). |
| `manifest` | `string` | `'.exponential-manifest.json'` | The manifest's file name in `outDir`: letters, digits, `. _ -` only. Anything else: `TypeError: manifest is a file name in outDir`. |
| `fs` | `FsLike` | `node:fs/promises` | The file operations. See [exporter.md](exporter.md#your-own-file-system). |
| `path` | `PathLike` | `node:path` | The path functions. |

The default path of a content: `safeSlug(urlAlias)`, minus `stripPrefix`; or, when nothing safe is left, the
location id (else the content id).

Every file holds `title`, your keys, then `exponential_content_id`, `exponential_location_id` and
`exponential_modified`.

## Helper functions

| Function | Parameters | Throws |
|---|---|---|
| `safeSlug(urlAlias)` | `string \| null \| undefined` | never |
| `mdxSafeMarkdown(markdown)` | `string` | never |
| `frontmatter(values)` | `Record<string, string \| number \| boolean \| null>` | `TypeError` for a key that is not an identifier, a number that is not finite |
| `yamlScalar(value)` | `string \| number \| boolean \| null` | `TypeError` for a number that is not finite |

## Environment variables

The package reads exactly one environment variable, and only the one you name with `apiKeyEnv`, only when content is
loaded. The examples use these names by convention:

| Name | Holds |
|---|---|
| `EXPONENTIAL_URL` | the site address |
| `EXPONENTIAL_API_KEY` | a personal API key with `graphql:read` (build environment only) |
| `EXPONENTIAL_WEBHOOK_SECRET` | the signing secret of the rebuild webhook (your webhook function only) |
