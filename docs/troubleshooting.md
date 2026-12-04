# Troubleshooting

**What this is.** Symptoms, causes and fixes for the problems people hit with the plugin and the exporter. **When to
use it.** A build failed or a doc looks wrong.

Quick example, the first check: can the build reach the content at all?

```ts
const data = await client.request<{ node: { name: string } | null }>('query ($id: Int) { node(id: $id) { name } }', { id: 120 });
console.log(data.node ? `ok: ${data.node.name}` : 'node 120 cannot be read: check the id, the siteaccess and the key');
```

## The build fails

| Symptom | Cause | Fix |
|---|---|---|
| `node 120 cannot be read` | wrong `parentId`, wrong siteaccess, or the content needs a key | check all three |
| `Cannot query field "body" on type "Content"` | class fields outside an inline fragment | `... on documentation_page { body { xml } }` |
| `COMPLEXITY_LIMIT` | too many fields x `pageSize` | lower `pageSize` ([performance.md](performance.md#page-size-and-complexity)) |
| `more than N pages` | `maxPages` too low | raise it, or narrow with `classes`/`depth` |
| `exists and was not written by this exporter` | a file of yours is where a doc would go | move it, change `outDir` or the slug |
| `would both be written to` | two aliases normalize to one file name | a `slug` function |
| `is a symbolic link` | a link below `outDir` | use a real folder |
| `the manifest cannot be read` | the manifest was edited | restore it from version control, or export into an empty folder |
| `there is no apiKey option` | a key in the options | `apiKeyEnv` or a `client` |
| `the environment variable X is not set` | the CI job lacks the secret | map the secret into the job's environment |
| MDX compile error in an exported doc | Markdown written by your own code without `mdxSafeMarkdown` | pass it through `mdxSafeMarkdown` |

## A doc looks wrong

| Symptom | Cause | Fix |
|---|---|---|
| two `h1` on a page | the title is the page's `h1`, and the body starts with a first-level header | `headingOffset: 1` |
| backslashes inside inline code | your own Markdown with inline code went through `mdxSafeMarkdown` | keep inline code out of it, or use fenced code |
| `&#105;mport` visible | the file was opened as text, not rendered | it renders as "import" |
| a link points to the CMS | rich text links keep their address | `resolveLink` to rewrite to site paths |
| a link ends early at `)` | an old `@exponentialcms/richtext` | update it |
| the page is in the wrong language | the content has no translation in `language` | read `language` in the selection and filter |
| sidebar order is random | no `sidebar_position` | `frontmatter: (n) => ({ sidebar_position: n.priority })` |
| a page is missing | the content is hidden, not readable anonymously, or not of `classes` | check visibility and the key |
| an old page is still there | it was not written by the exporter (no manifest entry), or the export did not run | check the `prebuild` script ran; check the manifest |

## The plugin's data

| Symptom | Cause | Fix |
|---|---|---|
| `usePluginData` returns `undefined` | wrong name, or the instance has an `id` | `usePluginData(name, id)` with the plugin's `name` |
| two instances conflict | same `name` | give each its own `name` and `id` |
| the data is stale in `docusaurus start` | content is loaded at start only | restart |
| `Date` values are strings | global data is JSON | parse them in the component |

## Getting help

Collect the package versions (`npm ls @exponentialcms/docusaurus @exponentialcms/client @exponentialcms/query
@exponentialcms/richtext`), the full error, and for request failures the error's `requestId`.
