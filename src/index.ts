/**
 * @exponentialcms/docusaurus: Exponential content in Docusaurus 3 sites. A plugin that loads content into global
 * data, and an exporter that writes MDX-safe Markdown docs with frontmatter.
 */
export { exponentialDocusaurusPlugin, writeMarkdownDocs } from './plugin.js';
export type {
  DocusaurusPluginLike,
  ExponentialNode,
  ExponentialPluginOptions,
  ExponentialWalkOptions,
  FsLike,
  PathLike,
  WriteMarkdownDocsOptions,
  WriteMarkdownDocsResult,
} from './plugin.js';
export { frontmatter, mdxSafeMarkdown, yamlScalar } from './markdown.js';
export type { RichTextInput } from './markdown.js';
export { safeSlug } from './slug.js';
