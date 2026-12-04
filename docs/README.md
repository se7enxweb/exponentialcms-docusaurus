# Documentation of @exponentialcms/docusaurus

**What this is.** The map of every page about `@exponentialcms/docusaurus`, the Docusaurus 3 integration of
Exponential: a plugin that loads content into global data, and an exporter that writes content as MDX-safe docs.
**When to use it.** Start here.

Quick example:

```ts
import { writeMarkdownDocs } from '@exponentialcms/docusaurus';

const { written } = await writeMarkdownDocs({ client, parentId: 120, outDir: 'docs/handbook', selection: 'name' });
```

## Start here

| You are | Read, in this order |
|---|---|
| **new to Exponential or to this package** | [getting-started.md](getting-started.md), [exponential-background.md](exponential-background.md), [examples 01 and 02](../examples/README.md), [glossary.md](glossary.md) |
| **a Docusaurus developer** | [configuration.md](configuration.md), [exporter.md](exporter.md), [plugin.md](plugin.md), [mdx-and-frontmatter.md](mdx-and-frontmatter.md), [i18n.md](i18n.md), [testing.md](testing.md) |
| **operations** (CI, hosting, the CMS side) | [authentication.md](authentication.md), [rebuild-on-webhooks.md](rebuild-on-webhooks.md), [security.md](security.md), [performance.md](performance.md), [troubleshooting.md](troubleshooting.md) |
| **a maintainer** | [maintainers.md](maintainers.md), [api-reference.md](api-reference.md), [upgrading.md](upgrading.md) |

## All pages

| Page | What it covers |
|---|---|
| [getting-started.md](getting-started.md) | the first hour: export, sidebar order, global data, keys, rebuilds |
| [installation.md](installation.md) | package managers, peers, versions, module formats |
| [configuration.md](configuration.md) | every option, with type, default and example |
| [api-reference.md](api-reference.md) | every export, generated from the source |
| [exporter.md](exporter.md) | the four steps, file names, the manifest, safety guarantees, your own fs |
| [plugin.md](plugin.md) | lifecycle, several instances, transform, what ships to the browser |
| [mdx-and-frontmatter.md](mdx-and-frontmatter.md) | why and how text is escaped |
| [rebuild-on-webhooks.md](rebuild-on-webhooks.md) | verified webhooks that start builds |
| [authentication.md](authentication.md) | keys, `apiKeyEnv`, where keys live |
| [errors-and-retries.md](errors-and-retries.md) | every error, its cause and fix; retries |
| [caching.md](caching.md) | the layers of a static site |
| [rendering-ssr-ssg-edge.md](rendering-ssr-ssg-edge.md) | build time only; live parts in the browser |
| [i18n.md](i18n.md) | languages and Docusaurus's i18n folders |
| [testing.md](testing.md) | the mocks, testing exports and the plugin |
| [security.md](security.md) | threats and protections |
| [performance.md](performance.md) | costs, page size and complexity, rate limits |
| [troubleshooting.md](troubleshooting.md) | symptom, cause, fix |
| [faq.md](faq.md) | short answers |
| [guide.md](guide.md) | the one-page tour |
| [exponential-background.md](exponential-background.md) | the CMS this talks to |
| [glossary.md](glossary.md) | terms |
| [upgrading.md](upgrading.md) | versions and deprecation |
| [maintainers.md](maintainers.md) | development and releases |
