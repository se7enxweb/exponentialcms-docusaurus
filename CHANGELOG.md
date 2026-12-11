# Changelog

## 1.0.3 (2026-12-10)

- Updated: Published from GitHub Actions with npm provenance: the package page on npmjs.com links the commit
  and the workflow run that built this version. The code is the same as in 1.0.2.

## 1.0.2 (2026-12-09)

The first release on npm. The GitHub tag v1.0.0 marks an earlier state of this work and was never published
to npm; everything since the start of the package is listed here.

- Updated: The license expression is `MIT OR LGPL-2.1-or-later OR GPL-2.0-or-later`, in that order everywhere.
  LICENSING.md explains the choice, the texts are in the root (LICENSE-*) and in LICENSES/ with REUSE.toml, so
  GitHub and npm both detect the licenses.
- Added: CONTRIBUTING.md, and the release workflow: a tag `v<version>` on main publishes the package to npm with
  provenance after the release gates (metadata, license, docs, npm pack contents, publint, Are the types wrong?).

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
- Added: `@exponentialcms/docusaurus/react` for pages, swizzled theme components and MDX imports: `RichText`, `ExpImage` and `safeImageUrl` of `@exponentialcms/react` (React elements from the stored XML, unsafe link and image addresses dropped, width, height, srcset, sizes and lazy loading). `@exponentialcms/react` and `react` are optional peers; the root entry imports neither.
- Updated: the README follows the shared standard of the SDK: install with peers, rendering in pages, configuration and errors tables, a runtime table that says what CI really runs (Docusaurus itself is not installed; React 19 is rendered), security and related packages; the API reference covers both entry points.
- Updated: CI runs the release gates as blocking checks.

