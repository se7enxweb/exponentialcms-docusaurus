# Errors and retries

**What this is.** Every error the plugin and the exporter can throw, what causes it, and what to do; and how retries of
the underlying client apply. **When to use it.** A build failed, or you are writing a script that should handle
failures.

Quick example, an export script that fails the build with a clear message:

```ts
import { ExponentialError } from '@exponentialcms/client';
import { writeMarkdownDocs } from '@exponentialcms/docusaurus';

try {
  await writeMarkdownDocs({ client, parentId: 120, outDir: 'docs/handbook', selection: 'name' });
} catch (error) {
  if (error instanceof ExponentialError) {
    console.error(`the CMS did not answer: ${error.kind} (request ${error.requestId ?? '-'})`);
  } else {
    console.error(error instanceof Error ? error.message : error);
  }
  process.exitCode = 1;
}
```

## The rule

Both entry points fail **loudly and early**: the plugin by rejecting `loadContent()` (Docusaurus stops the build), the
exporter by throwing before it touches a file whenever possible. Nothing is ever half done silently.

## Configuration errors (TypeError)

| Message | Cause | Fix |
|---|---|---|
| `exponential: there is no apiKey option (plugin options ship to the browser); use apiKeyEnv or a client` | `apiKey` in the options | use `apiKeyEnv` or a `client` |
| `exponential: give a client or a url` | neither | add one |
| `exponential: X is not an environment variable name` | `apiKeyEnv` is not `[A-Za-z_][A-Za-z0-9_]*` | give the variable's name, not the key |
| `exponential: the environment variable X is not set` | the build environment lacks it | set it (CI secret, host settings) |
| `An Exponential API key starts with expk_` | the variable holds something else | copy the key exactly |
| `parentId is a node id (a positive integer)` | `parentId` missing, 0, negative or not an integer | give the node id |
| `pageSize is a positive integer`, `depth is ...`, `maxPages is ...` | | |
| `A selection names at least one field`, `A selection may not hold a comment or an unclosed string`, ... | the selection fails the check | fix the selection; class fields go into `... on <class> { }` |
| `extension is md or mdx` | exporter | |
| `manifest is a file name in outDir` | exporter: a path, `.`, `..` or other characters | a plain file name |
| `X is not a frontmatter key`, `A frontmatter number must be finite` | your `frontmatter()` returned such a key or value | identifier keys, finite numbers |

## Walk errors (Error)

The walk reads every page with cursors and must reach the end:

| Message | Cause | Fix |
|---|---|---|
| `exponential: node N cannot be read` | the node does not exist, or the user may not read it (anonymous without a key) | check `parentId`, the siteaccess and the key |
| `exponential: more than N pages below node M` | more content than `pageSize` x `maxPages` | raise `maxPages`, or narrow with `classes`/`depth` |
| `exponential: the server repeated the cursor ...` | a broken server or proxy cache | check the server; a proxy must not cache `/api/graphql` POSTs |
| `exponential: content N came twice at the same place (the tree changed during the walk)` | content moved while the walk ran | build again |
| `exponential: the server said there is a next page but gave no cursor` | a broken answer | report it with the request id |
| `ExponentialGraphQLError` (codes `VALIDATION`, `COMPLEXITY_LIMIT` ...) | the query does not fit the schema, or is too complex | see below |
| `ExponentialHttpError`, `ExponentialNetworkError`, `ExponentialTimeoutError`, `ExponentialRateLimitError` | the site could not answer | see retries below |

`VALIDATION` usually means a field name that does not exist on `Content`: class fields belong into an inline fragment
(`... on documentation_page { body { xml } }`), and the naming style of the siteaccess decides the names
(`documentation_page` or `DocumentationPage`).

`COMPLEXITY_LIMIT`: every field of the selection counts `pageSize` times. With a rich selection, lower `pageSize`
(see [performance.md](performance.md#page-size-and-complexity)).

## Export errors (Error), before any file is written

| Message | Cause | Fix |
|---|---|---|
| `exponential: "x" is not a safe path (content N)` | your `slug` function returned something unsafe | lower-case segments of `a-z 0-9 . _ -` |
| `exponential: file.md would be outside /abs/outDir` | cannot happen with safe slugs; a guard | |
| `exponential: content A and B would both be written to file.md` | two aliases normalize to one slug | a `slug` function |
| `exponential: the manifest cannot be read` | the manifest was edited or broken | restore it, or start from an empty `outDir` |
| `exponential: file.md exists and was not written by this exporter; it is left alone ...` | a file of yours is in the way | move it, change `outDir`, or give that content another slug |
| `exponential: path is a symbolic link; the exporter never writes or removes through links` | a link below `outDir` | replace the link with a real folder |

## Errors while writing

File system errors (`EACCES`, `ENOSPC` ...) are passed on as they are. By then the manifest already lists every file the
run may write, so the next run cleans up. See [exporter.md](exporter.md#a-crash-in-the-middle).

## Retries

The package has no retry logic of its own; requests are made by the client:

| Client | Retries |
|---|---|
| your `client` | whatever you configured (`retry`, `timeoutMs`) |
| made from `url` | the client defaults: 3 attempts for network errors, timeouts, 502/503/504 and short rate limits; 30 s timeout per attempt |

A build that should survive a CMS deploy can raise the attempts:

```ts
import { createClient } from '@exponentialcms/client';
import { writeMarkdownDocs } from '@exponentialcms/docusaurus';

const patient = createClient({ url: 'https://www.example.com', retry: { attempts: 8, baseDelayMs: 500, maxDelayMs: 8_000 } });
await writeMarkdownDocs({ client: patient, parentId: 120, outDir: 'docs/handbook', selection: 'name' });
```

A failed walk is never resumed: the next run starts again from the first page.

To cancel, pass `signal`. It goes to every request of the walk, so the page in flight stops too, and it is checked
before each page and once more before the first file is written. An aborted export throws the signal's reason and
writes and removes nothing; once writing has begun, the export finishes.

```ts
import { writeMarkdownDocs } from '@exponentialcms/docusaurus';

await writeMarkdownDocs({
  url: 'https://www.example.com',
  parentId: 120,
  outDir: 'docs/handbook',
  selection: 'name',
  signal: AbortSignal.timeout(120_000), // the whole export, every page included
});
```
