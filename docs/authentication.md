# Authentication

**What this is.** How the plugin and the exporter sign in to Exponential, why there is no `apiKey` option, and how to
read protected content safely at build time. **When to use it.** Before exporting anything the role *Anonymous* may not
read.

Quick example, the two safe ways:

```ts
import { apiKey, createClient } from '@exponentialcms/client';
import { exponentialDocusaurusPlugin, writeMarkdownDocs } from '@exponentialcms/docusaurus';

// 1. a client of yours (export scripts, or a docusaurus.config.ts that builds the client)
const build = createClient({ url: 'https://www.example.com', auth: apiKey(process.env['EXPONENTIAL_API_KEY'] ?? 'expk_missing') });
await writeMarkdownDocs({ client: build, parentId: 120, outDir: 'docs/handbook', selection: 'name' });

// 2. the NAME of the environment variable (plugin options in docusaurus.config.js)
const plugin = exponentialDocusaurusPlugin({}, { url: 'https://www.example.com', apiKeyEnv: 'EXPONENTIAL_API_KEY', parentId: 120, selection: 'name' });
```

## Anonymous by default

Without `client` and `apiKeyEnv`, requests run as the anonymous user of the siteaccess and read what the role
*Anonymous* allows. For a public site that is exactly right: the docs then show what visitors of the CMS may see.

## Why there is no `apiKey` option

Docusaurus serializes the site configuration, **plugin options included**, into the JavaScript every visitor
downloads (`useDocusaurusContext().siteConfig`). A key in the options would be public. So:

- `apiKey` in the options is refused with a `TypeError`, by the plugin at once and by the exporter when called;
- `apiKeyEnv` holds only the variable's **name**, which is harmless to publish; the key is read when content is loaded,
  in Node;
- a `client` carries its key inside its auth strategy, a function, which that serialization leaves out.

## Which key

A personal API key (`expk_...`) with the scope `graphql:read`, made on My account > API access of the user it runs as.
The key reads with that user's policies, so:

- give the build its own user whose roles allow exactly what the site should show;
- never use an editor's or administrator's key: drafts and internal content they may read would end up in a public site;
- limit the key to the siteaccess you export (`exp:graphql:keys --key-siteaccess=site`).

## Where the key lives

| Where the build runs | Put the key in |
|---|---|
| GitHub Actions | a repository or environment secret, mapped to `EXPONENTIAL_API_KEY` in the job |
| Netlify, Vercel, Cloudflare Pages | the site's environment variables (build scope) |
| your own CI or server | the CI's secret store, or a file only the build user reads |
| a developer machine | a local `.env` that is never committed |

Never commit it, never print it, never put it into `customFields` or any other part of the site config.

## Errors

| Message | Cause |
|---|---|
| `exponential: there is no apiKey option ...` | a key in the options |
| `exponential: the environment variable X is not set` | `apiKeyEnv` names a variable the build environment lacks |
| `exponential: X is not an environment variable name` | `apiKeyEnv` holds the key itself, or a name with spaces or dashes |
| `An Exponential API key starts with expk_` | the variable holds something else (a token, quotes) |
| `ExponentialHttpError` 401, or `ExponentialGraphQLError` | the key was revoked, lacks `graphql:read`, or is limited to other siteaccesses |

## Global data is public too

Whatever the plugin loads becomes global data, which is in the built site for every visitor. Even with a key, load
only what pages show; `transform` is the place to drop internal fields.
