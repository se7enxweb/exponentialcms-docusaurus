# 07: Frontmatter

**Shows:** `frontmatter()`, `yamlScalar()`, and the `title` and `frontmatter` options of `writeMarkdownDocs()`.

```bash
npm run build && npm run examples -- 07
```

| Rule | |
|---|---|
| keys | identifiers (`[A-Za-z_][A-Za-z0-9_]*`): `sidebar_position` yes, `sidebar-label` no (TypeError) |
| strings | double-quoted, JSON escapes, plus `\u` escapes for DEL, the C1 controls, U+2028/U+2029, U+FEFF, U+FFFE, U+FFFF |
| numbers | finite only (TypeError otherwise) |
| booleans, `null` | `true`, `false`, `null` |
| arrays, objects | not allowed (Docusaurus `tags` lists cannot be written; use a string or your own post-processing) |
| order | `title`, your keys, then `exponential_content_id`, `exponential_location_id`, `exponential_modified` |

A key you return twice in one object is impossible in JavaScript; a key you return that the exporter writes too
(`title` or an `exponential_` key) follows the object-spread rule: your `title` replaces the default title, but the
`exponential_` keys always keep the exporter's values.
