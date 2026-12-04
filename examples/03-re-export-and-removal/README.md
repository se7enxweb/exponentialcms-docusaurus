# 03: Exporting again

**Shows:** the manifest at work over two runs of `writeMarkdownDocs()`: overwriting changed docs, removing docs whose
content is gone (`removed`), keeping files you wrote yourself, and removing the folder its last doc left empty (`removedFolders`).

```bash
npm run build && npm run examples -- 03
```

| File | First run | Second run |
|---|---|---|
| `getting-started.md` | written | overwritten (new title) |
| `templates-and-components.md` | written | overwritten |
| `templates-and-components/uber-caching.md` | written | removed: the content is gone |
| `templates-and-components/` (the folder) | made | removed: its last doc is gone (`removedFolders`) |
| `my-notes.md` (yours) | | untouched |
| `.exponential-manifest.json` | three files | two files |

Folders are never removed, even when empty.
