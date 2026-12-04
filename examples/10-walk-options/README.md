# 10: Walk options

**Shows:** the `ExponentialWalkOptions` both `exponentialDocusaurusPlugin()` and `writeMarkdownDocs()` take:
`classes`, `depth`, `language`, `pageSize`, `maxPages`, `sortField`, `sortOrder`, `signal`, and what is refused.

```bash
npm run build && npm run examples -- 10
```

| Option | Default | Sent as |
|---|---|---|
| `parentId` | (required) | `parentId` |
| `selection` | (required) | the fields of `nodes { ... }`, after `id remoteId modified location { id }`, before `urlAlias` |
| `classes` | all | `classes` |
| `depth` | 1 | `depth` |
| `language` | the siteaccess's | `language` |
| `pageSize` | 100 | `first` |
| `maxPages` | 10 000 | (a walk longer than this throws) |
| `sortField` / `sortOrder` | `PATH` / `ASC` | `sortField` / `sortOrder` |
