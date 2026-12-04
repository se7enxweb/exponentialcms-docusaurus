# Examples

**What this is.** Runnable programs, one topic each, that cover every export of `@exponentialcms/docusaurus`. Each runs
against the mock site in [`_mock/`](_mock/), writes into `build-examples/out/`, asserts what it produced, and runs in
CI. **When to use it.** Copy the one closest to your need.

Quick example, run them all:

```bash
npm ci && npm run build && npm run examples
```

One by number: `npm run examples -- 04`. See the output: `EXAMPLES_QUIET=0 node build-examples/01-export-docs/main.js`
after a run, and the files in `build-examples/out/`.

| # | Example | Shows |
|---|---|---|
| 01 | [export-docs](01-export-docs/) | `writeMarkdownDocs`, `WriteMarkdownDocsResult`, `ExponentialNode`, the manifest |
| 02 | [plugin-global-data](02-plugin-global-data/) | `exponentialDocusaurusPlugin`, `ExponentialPluginOptions`, `DocusaurusPluginLike`, `transform`, a failing walk |
| 03 | [re-export-and-removal](03-re-export-and-removal/) | a second export: overwrite, remove, keep your files |
| 04 | [safety-refusals](04-safety-refusals/) | every refusal, and that nothing is touched |
| 05 | [slugs-and-paths](05-slugs-and-paths/) | `safeSlug`, `stripPrefix`, `index`, id fallback, `slug`, `extension` |
| 06 | [mdx-safety](06-mdx-safety/) | `mdxSafeMarkdown`, every form of `RichTextInput` |
| 07 | [frontmatter](07-frontmatter/) | `frontmatter`, `yamlScalar`, `title`, the frontmatter option |
| 08 | [credentials](08-credentials/) | `ExponentialWalkOptions`: `client`, `url`, `siteaccess`, `apiKeyEnv`, refusals |
| 09 | [custom-fs](09-custom-fs/) | `FsLike`, `PathLike`: an in-memory file system |
| 10 | [walk-options](10-walk-options/) | `classes`, `depth`, `language`, `pageSize`, `maxPages`, sorting, refusals |

## Against a real site

Replace `fetch: site.fetch` (or `handbookSite().fetch`) by nothing and set `url` and `parentId` to your site; the
assertions then need your content. Export into a scratch folder first.

## How they are checked

`npm run examples` compiles `examples/**/*.ts` with `tsconfig.examples.json` and runs each `main.js`; an example passes
when it exits 0. The code blocks of these READMEs are checked by `npm run docs:check`.
