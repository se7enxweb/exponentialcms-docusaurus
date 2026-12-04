# Maintainer guide

**What this is.** How `@exponentialcms/docusaurus` is built, tested and released: architecture, scripts, CI, how to
add an option, a frontmatter rule or a field, following server changes, and the release checklist. **When to use it.**
Before your first pull request and before every release.

Quick example, everything CI runs:

```bash
npm ci
npm run lint && npm run typecheck && npm test && npm run build && npm run check:cjs && npm run docs:check && npm run examples && npm pack --dry-run
```

## Architecture

```text
src/
  index.ts      the public API: every export, nothing else
  plugin.ts     exponentialDocusaurusPlugin, writeMarkdownDocs, the walk and client set-up, FsLike/PathLike
  markdown.ts   mdxSafeMarkdown, frontmatter, yamlScalar, RichTextInput (and documentOf, internal)
  slug.ts       safeSlug
test/           unit tests (node:test) with fake fetch and fake fs
contract/       tests against a real site (live workflow)
examples/       runnable examples; _mock/ holds the mock site, the handbook tree and the output folder helper
scripts/        build, tests, API reference, doc-block check, examples runner
docs/           these documents; api-reference.md is generated
```

Design rules:

- **No import of `@docusaurus/*`.** The plugin is a structural `{ name, loadContent, contentLoaded }`.
- **Node modules only when exporting.** `node:fs/promises` and `node:path` are imported dynamically inside
  `writeMarkdownDocs()`, by variable specifiers, so bundling the package for a site never pulls them in.
- **Nothing half done.** Read everything, check everything, then write; a manifest that always covers what may exist.
- **Never a key in options.** Keep `apiKey` refused in both entry points.
- **Peers, not dependencies.** client, query and richtext are peers, so a site has one copy of each.

## Scripts

| Script | Does |
|---|---|
| `npm run build` | ESM and CommonJS builds into `dist/` |
| `npm run check:cjs` | the CommonJS build loads with `require()` |
| `npm run typecheck`, `npm run lint`, `npm test` | as named |
| `npm run docs:api` | regenerates `docs/api-reference.md` from TSDoc |
| `npm run docs:check` | fails on a stale API reference, an export without an example, an unclosed example fence; type-checks every TypeScript block, parses JavaScript (also JSX) and JSON blocks of the README, docs and example READMEs |
| `npm run examples` | compiles `examples/` and runs each `main.ts`; each asserts its results; output goes to `build-examples/out/` |
| `npm run test:contract` | against a live site (`live.yml`) |

Run builds niced on a shared host: `nice -n 15 npm run build`.

## CI

| Workflow | When | Runs |
|---|---|---|
| `ci.yml` | push to `main`, pull requests, manual | Node 20, 22, 24: lint, typecheck, test, build, check:cjs, docs:check, examples, pack |
| `live.yml` | daily, manual | the contract tests against an Exponential 6 site |

## Documentation rules

- Every export has a TSDoc summary and a ` ```ts ` `@example`; `npm run docs:api` after changing one.
- Every Markdown code block names its language. TypeScript blocks may use `client`, `request`, `startBuild` from
  `scripts/doc-globals.d.ts`. `jsx` blocks are parsed, not type-checked (React types are not installed).
- Every page opens with "What this is / When to use it" and a quick example; terms as in [glossary.md](glossary.md).
- The README's top block (title, badges, intro, status, install, quick start) is maintained with the other SDK
  packages; extend the README below it.

## Adding things

### An option of the walk

1. Add it to `ExponentialWalkOptions` (with TSDoc stating the default) and pass it on in `walk()`.
2. It must exist in `@exponentialcms/query`'s `WalkOptions`; raise the peer range if it is new there.
3. Document it in [configuration.md](configuration.md#walk-options-exponentialwalkoptions) and show it in example 10.

### An option of the exporter

1. Add it to `WriteMarkdownDocsOptions`; keep the order of the four steps (walk, build in memory, check, write).
2. Anything that can fail must fail before step 4.
3. Test with a fake fs (test/) and a real folder (an example).

### A frontmatter rule or a new escape

1. Change `yamlScalar` or `mdxSafeMarkdown`; add the case to the tables in
   [mdx-and-frontmatter.md](mdx-and-frontmatter.md) and to example 06 or 07.
2. Output changes rewrite every exported file on the next run: say so in the CHANGELOG.

### A new datatype or field

Fields come from the selection, so a new datatype needs no change here. Rich text is rendered by
`@exponentialcms/richtext`: a new element or datatype for bodies is added there. A field that should become
frontmatter is the user's `frontmatter()` function.

### Following the server's schema

The walk query lives in `@exponentialcms/query`. When the server's `children` arguments change, update that package
and raise the peer range here. Regenerating types from a schema is `@exponentialcms/codegen`'s job; a site can type its
`selection` results with them.

## Release checklist

Releases are made by a maintainer, by hand. **A published version is permanent**: never changed, replaced or withdrawn,
on npm or as a git tag. A mistake is fixed by the next version.

1. Choose the version ([upgrading.md](upgrading.md)); check what exists: `git tag -l 'v*' --sort=version:refname | tail -5`
   and `npm view @exponentialcms/docusaurus versions`.
2. Update `version` and the CHANGELOG heading in one commit.
3. A clean checkout of it passes everything CI runs; CI is green on `main`.
4. `npm pack` and inspect: `dist/`, `src/`, `docs/`, README, LICENSE, CHANGELOG; no `build-*`.
5. Tag `v<version>`, publish, create the GitHub release from the CHANGELOG section.
6. Never move or re-create a tag; never re-publish a version.
