# Security

**What this is.** What the package protects you from, and what is left to you, when CMS content becomes part of a
Docusaurus site. **When to use it.** Before the first production build, and in reviews of export scripts and site
config.

Quick example, the safe configuration:

```js
// docusaurus.config.js: no key in options; the build environment holds EXPONENTIAL_API_KEY
import { exponentialDocusaurusPlugin } from '@exponentialcms/docusaurus';

export default {
  plugins: [[exponentialDocusaurusPlugin, { url: 'https://www.example.com', apiKeyEnv: 'EXPONENTIAL_API_KEY', parentId: 120, selection: 'name' }]],
};
```

## Threats and what the package does

| Threat | Protection |
|---|---|
| a key in plugin options ends up in every visitor's browser | there is no `apiKey` option; `apiKeyEnv` holds a name; a `client`'s auth is a function the serialized config leaves out |
| CMS text runs JavaScript or JSX in the site (MDX) | bodies are MDX-safe: `{`, `}`, `<` escaped, `import`/`export` neutralized, admonitions blocked |
| CMS text breaks or injects frontmatter | values are quoted YAML scalars with every special character escaped; keys must be identifiers |
| a URL alias like `../../etc/passwd` writes outside the docs folder | slugs are safe segments; every path, also from the manifest, is checked against `outDir` |
| a symbolic link redirects writes | any link below `outDir` on the way to a file stops the export |
| the exporter deletes your files | only files of its own manifest are replaced or removed |
| a half-read site deletes docs | nothing is written or removed until the walk reached the end |
| a manipulated query | values travel as variables; the selection is checked (no comments, block strings or unbalanced braces) |

## What is left to you

- **The selection is code, not input.** It goes into the query as written. Never build it from anything a visitor or
  editor controls.
- **Global data is public.** Whatever `transform` returns is in the built site. Drop internal fields.
- **The key's owner decides what is published.** A build with an editor's key publishes drafts and internal pages the
  editor may read. Give the build a user with read-only roles fit for the public site.
- **Links in rich text** are rendered by `@exponentialcms/richtext`, which keeps only safe schemes; use a current
  version (older ones could end a Markdown link early at a `)`).
- **Webhooks** that trigger builds must be verified ([rebuild-on-webhooks.md](rebuild-on-webhooks.md)); never expose a
  raw build hook.
- **Hand-written MDX** around exported docs is yours: escaping applies only to what the exporter writes and what you pass
  through `mdxSafeMarkdown`.

## Reporting a vulnerability

Report privately to the maintainers (the repository's security policy, or info@se7enx.com), not in a public issue.
