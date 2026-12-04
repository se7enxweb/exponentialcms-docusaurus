# 09: Your own file system

**Shows:** the `fs` and `path` options of `writeMarkdownDocs()` with the `FsLike` and `PathLike` interfaces: an
in-memory file system that records every call.

```bash
npm run build && npm run examples -- 09
```

| `FsLike` method | Called for | Must |
|---|---|---|
| `readFile(path, 'utf8')` | the manifest; every target that is not in the manifest | reject with `code: 'ENOENT'` for a missing file |
| `writeFile(path, data, { encoding, flag? })` | each doc; the temporary manifest with `flag: 'wx'` | refuse an existing file for `wx` |
| `mkdir(path, { recursive: true })` | `outDir` and each doc's folder | succeed when it exists |
| `unlink(path)` | removed docs; a failed temporary manifest | reject with `ENOENT` when missing |
| `rename(from, to)` | temporary manifest over the real one | replace the target in one step |
| `lstat(path)` | every segment below `outDir` on the way to a file | reject with `ENOENT` when missing; report links |

`node:fs/promises` and `node:path` are used when you pass nothing. They are loaded only when the exporter runs, so a
site bundle that imports this package for the plugin never pulls them in.
