// Ambient names the documentation's code blocks may use without setting them up first (scripts/check-doc-blocks.mjs
// type-checks every block with these files). Each stands for something your own Docusaurus site has.
import type { ExponentialClient } from '@exponentialcms/client';

declare global {
  /** A client of your site, as `createClient({ url, siteaccess })` makes it. */
  const client: ExponentialClient;
  /** The Web Request a route (your webhook function) received. */
  const request: Request;
  /** Your host's build hook (Netlify, Vercel, Cloudflare Pages ...): starts `npm run build`. */
  const startBuild: () => Promise<void>;
}

export {};
