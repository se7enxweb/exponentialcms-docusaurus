# Changelog

## 1.0.0 (not released yet)

- Added: `exponentialDocusaurusPlugin()`: `loadContent` on `collectChildren`, `contentLoaded` with `setGlobalData`.
- Added: `writeMarkdownDocs()`: Markdown docs with escaped frontmatter and MDX-safe bodies, written only after a
  complete walk, never outside `outDir`, removing only files of its manifest.
- Added: `mdxSafeMarkdown()`, `frontmatter()`, `yamlScalar()`, `safeSlug()`.
