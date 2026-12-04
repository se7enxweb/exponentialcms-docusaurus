# 04: What the exporter refuses

**Shows:** every refusal of `writeMarkdownDocs()` and that each leaves the output folder as it was.

```bash
npm run build && npm run examples -- 04
```

| Situation | Error message contains | Files touched |
|---|---|---|
| the walk cannot reach the end (a repeated cursor, a missing cursor, `maxPages`, a failed request) | `repeated the cursor`, `HTTP 503` ... | none |
| a file the exporter did not write is in the way | `exists and was not written by this exporter` | none |
| two contents map to one file | `would both be written to` | none |
| a `slug` function returns an unsafe path | `is not a safe path` | none |
| a symbolic link below `outDir` on the way to a file | `is a symbolic link` | none |
| `manifest` is not a plain file name | `manifest is a file name in outDir` | none |
| `extension` other than `md`/`mdx` | `extension is md or mdx` | none |

The symlink check needs a file system with symbolic links; on Windows without the right to create them, the example's
step 5 fails at `symlinkSync`, not in the package.
