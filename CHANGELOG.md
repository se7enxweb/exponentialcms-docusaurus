# Changelog

## 1.0.0 (not released yet)
- Updated: `mdxSafeMarkdown()` leaves inline code spans as they are, so MDX no longer shows backslashes in them.
- Added: a `signal` option: it cancels the walk, reaches every request, and an aborted export writes and removes
  nothing.
- Updated: `writeMarkdownDocs()` removes the folders that removing docs left empty (`removedFolders`; `FsLike.rmdir`).

- Updated: documentation: a guide per topic, deep dives on the exporter, the plugin, MDX safety and rebuilds, an API
  reference generated from TSDoc with an example for every export, and 10 runnable examples against a mock site; CI
  checks every code block of the documentation and runs the examples.
- Added: `exponentialDocusaurusPlugin()`: `loadContent` on `collectChildren`, `contentLoaded` with `setGlobalData`.
- Added: `writeMarkdownDocs()`: Markdown docs with escaped frontmatter and MDX-safe bodies, written only after a
  complete walk, never outside `outDir`, removing only files of its manifest.
- Added: `mdxSafeMarkdown()`, `frontmatter()`, `yamlScalar()`, `safeSlug()`.
- Updated: no `apiKey` option any more (plugin options ship to the browser); `apiKeyEnv` names the environment
  variable, read when content is loaded.
- Updated: the manifest lists old and new files before any doc is written and is replaced atomically; symbolic links
  below `outDir` stop the export; YAML escapes DEL, the C1 controls, U+FEFF, U+FFFE and U+FFFF; leading colons are
  escaped; `@docusaurus/core` is an optional peer.
