# FAQ

**What this is.** Short answers to common questions about `@exponentialcms/docusaurus`. **When to use it.** Before
opening an issue.

Quick example: *can I use it without TypeScript?* Yes, in `docusaurus.config.js`:

```js
import { exponentialDocusaurusPlugin } from '@exponentialcms/docusaurus';
export default { plugins: [[exponentialDocusaurusPlugin, { url: 'https://www.example.com', parentId: 89, selection: 'name' }]] };
```

**Exporter or plugin?** Docs that should get sidebars, search and versioning: the exporter. Data for components
(menus, lists): the plugin. See [getting-started.md](getting-started.md#two-ways-in).

**Should I commit the exported docs?** Either works. Committed: reviewable diffs, builds without the CMS. Not
committed (in `.gitignore`): always current, the CMS must be reachable at build time. Commit the manifest together with
the docs, or neither.

**Does it support Docusaurus versioning?** The exporter writes into any folder; export into
`versioned_docs/version-x/...` for a version, or let Docusaurus version the exported `docs/` with `docs:version`.

**Can I write `.mdx` with my own components?** The exporter writes MDX-safe text, so CMS content cannot use components.
Wrap exported docs in pages of your own if you need components around them.

**Does it import Docusaurus?** No. The plugin returns the documented plugin shape; `@docusaurus/core` is an optional
peer.

**Why does the build fail when the CMS is down?** On purpose: a site built from half the content is worse than a failed
build, which keeps the last good site online.

**How do I keep drafts out?** Read anonymously, or with a key whose owner may not read drafts. The walk only reads
published versions; drafts are never in `children`.

**Can I export images?** No files are downloaded. Objects embedded in rich text (images, other content) are left out
of the Markdown, since the Markdown renderer has no form for them. For an `ezimage` field, ask for
`variations(aliases: [...]) { url }` in the selection and put the URL into your own frontmatter or component; the
image then loads from the CMS.

**Does it work with Docusaurus 2?** It is built and documented for Docusaurus 3 (MDX 2+). Docusaurus 2 used MDX 1;
not supported.

**Which Exponential versions?** 6.0 and later, with the GraphQL API on.

**License?** MIT, GNU LGPL v2.1 or later, or GNU GPL v2.0 or later, at your choice (see [LICENSING.md](../LICENSING.md)).
