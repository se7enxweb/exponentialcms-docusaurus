# Guide: Exponential with Docusaurus 3

**What this is.** The one-page tour of the package: both ways in, the client, the exporter's promises, MDX safety, global
data, rebuilds and common errors, each in brief with links to the deep dives. **When to use it.** For an overview before
the details in [exporter.md](exporter.md), [plugin.md](plugin.md) and [mdx-and-frontmatter.md](mdx-and-frontmatter.md).

Quick example:

```js
import { writeMarkdownDocs } from '@exponentialcms/docusaurus';
await writeMarkdownDocs({ url: 'https://www.example.com', parentId: 120, outDir: 'docs/handbook', selection: 'name' });
```

There are two ways to bring content in:

- **Export as docs** (`writeMarkdownDocs`): content becomes `.md` / `.mdx` files in a docs folder before the build.
  Docusaurus then gives it sidebars, versioning, search and edit history like any doc. Best for handbooks and manuals.
- **Global data** (`exponentialDocusaurusPlugin`): content is loaded during the build and read in React components with
  `usePluginData`. Best for lists, teasers and menus.

## The client

Both take `client` (a client of yours) or `url` with `siteaccess` and `apiKeyEnv` (the name of the environment
variable that holds the key, read when the content is loaded). Public content needs no key. There is deliberately no
option for the key itself: Docusaurus serializes plugin options into the site configuration that every browser
downloads, so `apiKey` is refused. A `client` made with `apiKey(process.env.EXPONENTIAL_API_KEY)` works too: its auth
is a function, which that serialization leaves out.

## Exporting docs

```js
await writeMarkdownDocs({
  url: 'https://www.example.com',
  siteaccess: 'site',
  parentId: 120,                // the folder of the handbook
  depth: 5,
  outDir: 'docs/handbook',
  stripPrefix: 'handbook',      // handbook/getting-started -> getting-started.md
  extension: 'md',              // or 'mdx'
  selection: 'name ... on documentation_page { body { xml } }',
  richText: (node) => node.body,
  frontmatter: (node) => ({ sidebar_position: node.priority ?? 0 }),
  resolveLink: (link) => (link.nodeId ? `/node/${link.nodeId}` : null),
});
```

Each file gets frontmatter (`title`, your keys, `exponential_content_id`, `exponential_location_id`,
`exponential_modified`) and the rich text as Markdown. The file path is the safe URL alias below `stripPrefix`; the
content at the prefix itself becomes `index.md`. Give `slug: (node) => 'guide/intro'` for your own paths (safe
segments only, or `null` to leave a node out).

### What the exporter promises

1. **A complete walk first.** It reads every page before it writes a byte. A missing or repeated cursor, `maxPages`
   or a failed request throws, and the folder stays as it was.
2. **Only its own files.** It keeps the list of files it wrote in `outDir/.exponential-manifest.json`. On the next run,
   files of that list that are gone from the site are removed; nothing else is. A file in the way that is not on the
   list (a page you wrote by hand) stops the export with a message.
3. **Only inside outDir.** Every path, also those read from the manifest, is checked; `../` cannot escape, and a
   symbolic link below `outDir` (a folder on the way, or the file itself) stops the export before anything is written.
4. **A manifest it can trust after a crash.** Before the first doc is written, the manifest lists the old and the new
   files; after the export, exactly the new ones. Each version is written to a new temporary file and renamed over
   the manifest, so it is never half written.

Commit the manifest with the docs, or export into a folder that is not committed (add it to `.gitignore`) and run the
export in CI before each build.

### MDX safety

Docusaurus 3 parses `.md` and `.mdx` with MDX. In MDX, `{` starts a JavaScript expression, `<` a JSX element, and a
line beginning with `import` or `export` is an ES module statement. The exporter therefore escapes `{`, `}` and `<`
outside code blocks, and writes `&#105;mport` / `&#101;xport` at the start of such lines; the rendered text is the
same. A colon at the start of a line is escaped, so content cannot open a `:::note` admonition. Frontmatter values are
double-quoted YAML scalars (invisible and noncharacter code points as `\u` escapes), so `: `, `#`, `---` or a newline in a title cannot break the
block.

## Global data

```js
plugins: [[exponentialDocusaurusPlugin, {
  url: 'https://www.example.com', parentId: 89, depth: 2, selection: 'name urlAlias',
  transform: (nodes) => nodes.map((n) => ({ name: n.name, link: `/${n.urlAlias}` })),
}]]
```

A second instance needs another `name` and Docusaurus's `id` option. `loadContent` throws when the walk is incomplete,
so the build fails instead of showing a partial list.

## Revalidation with webhooks

A Docusaurus site is rebuilt, not revalidated: point the site's webhook at a function that checks the signature with
`createWebhookReceiver()` of the client (read the body raw) and starts your build, which runs the export first. See
[rebuild-on-webhooks.md](rebuild-on-webhooks.md).

## Troubleshooting

- "exists and was not written by this exporter": a file of yours is where an exported doc would go; move it, export
  into another `outDir`, or give that node another `slug`.
- "would both be written to": two aliases normalize to the same file; use a `slug` function.
- "the manifest cannot be read": the manifest was edited by hand; restore it from version control.
- `Cannot query field ... on type "Content"`: class fields belong into an inline fragment (`... on documentation_page { }`).
- A page shows `&#105;mport`: the file was opened as plain text, not MDX; Docusaurus renders it as "import".
