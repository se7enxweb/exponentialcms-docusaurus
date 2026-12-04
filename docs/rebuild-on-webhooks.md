# Rebuilding on webhooks

**What this is.** How a static Docusaurus site follows content changes: an Exponential webhook, a small function that
verifies it, and your host's build hook. **When to use it.** As soon as editors expect their changes to appear
without a developer.

Quick example, the verifying function (any runtime that hands you a Web `Request`):

```ts
import { createWebhookReceiver, webhookResponse } from '@exponentialcms/client';

const receive = createWebhookReceiver({
  secret: process.env['EXPONENTIAL_WEBHOOK_SECRET'] ?? 'set-me',
  invalidate: async () => startBuild(), // a whole rebuild: the tags do not matter here
});

export async function POST(incoming: Request): Promise<Response> {
  return webhookResponse(await receive(incoming));
}
```

## Why not a direct build hook

Every host gives you a build hook URL (Netlify, Vercel, Cloudflare Pages, GitHub `repository_dispatch`). Pointing the
Exponential webhook straight at it works, but then **anybody** who learns the URL can start builds. A small function in
between verifies the signature first, de-duplicates deliveries, and can skip events that do not concern the site.

## Set-up

1. Deploy the function above (a Netlify or Vercel function, a Cloudflare Worker, an Express route ...).
2. On the CMS, add the webhook (a dry run first, then `--apply`, which prints the signing secret once):

   ```bash
   ./console exp:graphql:webhooks --add=docs --url=https://docs.example.com/api/rebuild \
       --events=publish,update,move,hide,reveal,trash,delete --apply
   ```

3. Put the secret into the function's environment as `EXPONENTIAL_WEBHOOK_SECRET`.
4. Test: `./console exp:graphql:webhooks --test=docs --apply` sends a `ping` (answered 204, no build).

## Only what concerns the site

A whole rebuild for every comment on a blog is wasteful. Filter on the server (`--classes=documentation_page`,
`SubtreeList[]`) or in the function:

```ts
import { createWebhookReceiver } from '@exponentialcms/client';

const receive = createWebhookReceiver({
  secret: process.env['EXPONENTIAL_WEBHOOK_SECRET'] ?? 'set-me',
  invalidate: async (_tags, event) => {
    if (event.classIdentifier === 'documentation_page') await startBuild();
  },
});
```

## Debouncing

An editor publishing ten pages sends ten webhooks. Most hosts queue or cancel duplicate builds themselves; if yours
does not, start the build after a quiet period (for example a queue message with a 60-second delay).

## What the build does

The build runs your `prebuild` export, which reads the content again from the start (the exporter never updates single
files from an event: it always reads the whole subtree, so a missed webhook is healed by the next build). Content that
was trashed disappears because the exporter removes the docs of contents it no longer sees.

## Failures

| Situation | What happens |
|---|---|
| the function answers non-2xx | Exponential retries the delivery (30 s, doubling, up to 8 times) |
| the build fails (a walk error, a refused export) | the host keeps the last good site; the next webhook or a manual build retries |
| a delivery arrives twice | the receiver answers `200 duplicate` within one function instance |
