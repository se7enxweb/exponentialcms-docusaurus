# 05: Slugs and file paths

**Shows:** `safeSlug()`, `stripPrefix` (and `index.md` for the content at the prefix), the location-id fallback for a
content without a URL alias, a `slug` function (returning `null` leaves a content out), and `extension: 'mdx'`.

```bash
npm run build && npm run examples -- 05
```

| URL alias | `safeSlug()` | File with `stripPrefix: 'handbook'` |
|---|---|---|
| `handbook` | `handbook` | `index.md` |
| `handbook/getting-started` | `handbook/getting-started` | `getting-started.md` |
| `handbook/templates-and-components/Über Caching` | `handbook/templates-and-components/uber-caching` | `templates-and-components/uber-caching.md` |
| (none) | `null` | `<location id>.md` |
| `../../etc/passwd` | `etc/passwd` | `etc/passwd.md` (inside `outDir`) |

A `slug` function must return lower-case segments of `a-z 0-9 . _ -` (no leading dot) separated by `/`, or `null`.
