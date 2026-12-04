# 01: Export content as docs

**Shows:** `writeMarkdownDocs()` with `client`, `parentId`, `depth`, `outDir`, `stripPrefix`, `selection`,
`richText`, `frontmatter`; the result `WriteMarkdownDocsResult` (`written`, `removed`); `ExponentialNode`; the
manifest file.

```bash
npm run build && npm run examples -- 01
```

In a real Docusaurus site this runs before the build, from `package.json`:

```json
{ "scripts": { "prebuild": "node scripts/export-docs.mjs", "build": "docusaurus build" } }
```

What to look at:

- every file starts with frontmatter: `title`, your keys, then `exponential_content_id`, `exponential_location_id`
  and `exponential_modified`;
- `handbook/templates-and-components/Über Caching` becomes `templates-and-components/uber-caching.md` (safe
  slugs, the prefix cut);
- `.exponential-manifest.json` lists the files written, so the next export may replace or remove exactly those.
