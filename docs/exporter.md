# The exporter in depth: writeMarkdownDocs

**What this is.** Exactly what `writeMarkdownDocs()` does, step by step: the walk, how files are named, what a file
holds, the manifest, every safety check, crashes in the middle, and your own file system. **When to use it.** Before you
point the exporter at a folder that matters, and when an export refuses to run.

Quick example:

```ts
import { writeMarkdownDocs } from '@exponentialcms/docusaurus';

const { written, removed } = await writeMarkdownDocs({
  client,
  parentId: 120,
  depth: 5,
  outDir: 'docs/handbook',
  stripPrefix: 'handbook',
  selection: 'name ... on documentation_page { body { xml } }',
  richText: (node: { body?: { xml: string } | null }) => node.body,
});
```

## The four steps

1. **The whole walk first.** Every page of `children(parentId, depth, ...)` is read with cursors
   (`@exponentialcms/query`'s `collectChildren`). A walk that cannot reach the end throws here, before any file is
   touched: a failed request (after the client's retries), a page without a cursor, a repeated cursor, a content seen
   twice at the same place, more than `maxPages` pages, or a `parentId` that cannot be read.
2. **Every file in memory, checked.** Each content gets its path, frontmatter and body. A path outside `outDir`, an unsafe
   `slug`, or two contents with one path throws. Still nothing is written.
3. **The manifest of the last export** (`.exponential-manifest.json` in `outDir`) is read. Only files listed there may be
   overwritten or removed. A target that exists and is not listed stops the export. Every path on the way to every
   file (and to the manifest) is checked for symbolic links below `outDir`; one link stops the export.
4. **Writing.** `outDir` is created; a manifest listing the old and the new files replaces the old one; every doc is
   written (its folders created); files of the old manifest that are not in the new export are removed; a manifest
   listing exactly the new files replaces the first. Folders that removing files left empty are removed
   too, deepest first. The result lists what was written and removed (`written`, `removed`, `removedFolders`).

## File names

| Situation | Path |
|---|---|
| no `slug` function | `safeSlug(urlAlias)` |
| ... and `stripPrefix` | the alias minus `<prefix>/`; the content at the prefix itself becomes `index` |
| ... and an alias that leaves nothing safe (none, `""`, `..`) | the location id, else the content id |
| a `slug` function | its result, which must match `^[a-z0-9_-][a-z0-9._-]*(/[a-z0-9_-][a-z0-9._-]*)*$`; `null` or `undefined` skips the content |

Then `.md` or `.mdx` is appended. An alias outside `stripPrefix` keeps its full slug: `stripPrefix: 'handbook'` with
the alias `blog/news` gives `blog/news.md`, still inside `outDir`.

`safeSlug()` lowercases, removes accents, turns everything but `a-z 0-9 . _ -` into `-`, collapses dashes, trims
dashes and dots at both ends of each segment, and cuts segments at 100 characters. Two aliases can therefore meet
(`Getting Started` and `getting-started`): the export then stops with `would both be written to`, and a `slug`
function decides.

## What a file holds

```markdown
---
title: "Getting started"
sidebar_position: 1
exponential_content_id: 502
exponential_location_id: 121
exponential_modified: "2026-12-01T09:00:00+00:00"
---

## Install

Run the installer, then open [the administration](https://www.example.com/admin).
```

- `title`: from `title()`, else the `name` field, else `Content <id>`.
- your keys from `frontmatter()`, in order (a `title` there replaces the one above);
- `exponential_content_id`, `exponential_location_id` (or `null`), `exponential_modified` (ISO 8601, or `null`): always
  last, never replaced by yours. Use them to link a doc back to the CMS or to show a "last changed" date.
- the body: `richText(node)` rendered by `toMarkdown()` (with `resolveLink` and `headingOffset`), then made MDX-safe.
  Without `richText` the body is empty.

Files end with a newline. The text is the same on every run for the same content, so a committed docs folder shows
real changes only.

## The manifest

```json
{
  "v": 1,
  "files": ["getting-started.md", "templates-and-components.md", "templates-and-components/uber-caching.md"]
}
```

- It is the exporter's memory: the files it may replace or remove next time.
- Entries that are not `.md`/`.mdx` paths inside `outDir` are ignored, so a tampered manifest cannot point outside.
- A manifest that is not JSON, or not `v: 1` with a `files` array, stops the export (`the manifest cannot be read`):
  restore it from version control, or remove `outDir` and export again.
- Commit it together with the docs, or keep the whole folder out of version control and export on every build.

### A crash in the middle

Before the first doc is written, the manifest already lists the old **and** the new files. An export that stops halfway
(a full disk, a killed process) therefore still owns everything it may have written; the next run finishes the job.
Each manifest is written to a new temporary file (`<manifest>.<random>.tmp`, opened with `wx`, so never an existing
file or a link) and renamed over the old one, so it is never half written. A temporary file of a crashed run may stay
behind; it is harmless and can be deleted.

## Safety guarantees

| Guarantee | How |
|---|---|
| a failed walk changes nothing | the walk ends before step 2 |
| nothing outside `outDir` | every path is resolved and checked, including those read from the manifest |
| no writing through links | every segment below `outDir` on the way to a file is checked with `lstat` |
| your files are safe | only manifest entries are replaced or removed; any other file in the way stops the export |
| no half-written manifest | temporary file plus rename |
| a cancelled export changes nothing | `signal` is checked before each page and before the first write |
| no empty folders left behind | a folder that removing docs left empty is removed (`removedFolders`); never `outDir` itself, never a folder with anything else in it |
| no executable content | bodies are MDX-safe, frontmatter values are quoted YAML ([mdx-and-frontmatter.md](mdx-and-frontmatter.md)) |

Not guaranteed:

- **Atomic docs.** Docs are written one by one; a crash leaves a mix of new and old docs (but a correct manifest).
  Export into a fresh folder and swap it if you need all-or-nothing.
- **Concurrent exports into one folder.** Two exports at once can race on the manifest. Run one at a time.
- **Case-insensitive file systems.** Default slugs are lower case, so they cannot clash by case; your own files with
  upper-case names can still be found by a doc's path on such systems, which then stops the export as "not written by
  this exporter".

## Your own file system

`fs` and `path` replace `node:fs/promises` and `node:path`, for tests, dry runs or another storage:

```ts
import * as path from 'node:path';
import { writeMarkdownDocs, type FsLike } from '@exponentialcms/docusaurus';

const files = new Map<string, string>();
const missing = (p: string) => Object.assign(new Error(p), { code: 'ENOENT' });
const memory: FsLike = {
  async readFile(p) {
    const text = files.get(p);
    if (text === undefined) throw missing(p);
    return text;
  },
  async writeFile(p, data) {
    files.set(p, data);
  },
  async mkdir() {
    return undefined;
  },
  async unlink(p) {
    if (!files.delete(p)) throw missing(p);
  },
  async rename(from, to) {
    files.set(to, files.get(from) ?? '');
    files.delete(from);
  },
  async lstat(p) {
    if (!files.has(p)) throw missing(p);
    return { isSymbolicLink: () => false };
  },
};
await writeMarkdownDocs({ client, parentId: 120, outDir: '/dry-run', selection: 'name', fs: memory, path: path.posix });
console.log([...files.keys()]);
```

The contract of each method is in [example 09](../examples/09-custom-fs/README.md). Missing files must reject with an
error whose `code` is `'ENOENT'`; any other error is passed on and stops the export. `rmdir` is optional: give it
(Node's `rmdir`, which refuses a folder that is not empty) and folders left empty are removed; leave it out and they
stay.

## Limits

| | Limit |
|---|---|
| contents per export | `pageSize` x `maxPages` (100 x 10 000 by default); memory holds every file's text at once |
| path segment | 100 characters (default slugs) |
| body size | what `toMarkdown()` produces; no limit of its own |
| frontmatter values | scalars only |
| runtime | Node (or Deno, Bun) at build time; not in a browser |
