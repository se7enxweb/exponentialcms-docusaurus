// Credentials: a client of yours, or url + apiKeyEnv (the NAME of an environment variable); never a key in options.
import assert from 'node:assert/strict';
import { apiKey, createClient } from '@exponentialcms/client';
import { exponentialDocusaurusPlugin, writeMarkdownDocs, type ExponentialWalkOptions } from '@exponentialcms/docusaurus';
import { handbookSite } from '../_mock/handbook.js';
import { outDir } from '../_mock/out.js';

const site = handbookSite();

// 1. your own client: recommended; it can carry a key, and its auth is a function that a serialized config leaves out
const client = createClient({ url: 'https://www.example.com', fetch: site.fetch, auth: apiKey('expk_1_build') });
await writeMarkdownDocs({ client, parentId: 120, outDir: outDir('08-client'), selection: 'name' });
assert.equal(site.requests.at(-1)?.headers.get('Authorization'), 'Bearer expk_1_build');

// 2. url + apiKeyEnv: the package makes the client and reads the variable when the content is loaded. (The package
//    uses the global fetch then; this example swaps it for the mock to show the request.)
process.env['EXPONENTIAL_API_KEY'] = 'expk_2_from_env';
const realFetch = globalThis.fetch;
globalThis.fetch = ((input: string, init: RequestInit) => site.fetch(input, init)) as typeof fetch;
try {
  const options: ExponentialWalkOptions = { url: 'https://www.example.com', siteaccess: 'site', apiKeyEnv: 'EXPONENTIAL_API_KEY', parentId: 120, selection: 'name' };
  const plugin = exponentialDocusaurusPlugin({}, options);
  await plugin.loadContent();
  const sent = site.requests.at(-1)?.headers;
  assert.equal(sent?.get('Authorization'), 'Bearer expk_2_from_env');
  assert.equal(sent?.get('X-Siteaccess'), 'site');

  // a variable that is not set fails when loading (the build), not when the config is read
  const missing = exponentialDocusaurusPlugin({}, { ...options, apiKeyEnv: 'EXPONENTIAL_KEY_NOT_SET' });
  await assert.rejects(missing.loadContent(), /EXPONENTIAL_KEY_NOT_SET is not set/);
  // a name that is not a variable name
  await assert.rejects(exponentialDocusaurusPlugin({}, { ...options, apiKeyEnv: 'NOT A NAME' }).loadContent(), /is not an environment variable name/);
} finally {
  globalThis.fetch = realFetch;
  delete process.env['EXPONENTIAL_API_KEY'];
}

// 3. refused: a key in the options (Docusaurus ships plugin options to every browser)
assert.throws(
  () => exponentialDocusaurusPlugin({}, { url: 'https://www.example.com', parentId: 120, selection: 'name', apiKey: 'expk_x' } as ExponentialWalkOptions),
  /there is no apiKey option/,
);
await assert.rejects(
  writeMarkdownDocs({ url: 'https://www.example.com', parentId: 120, selection: 'name', outDir: outDir('08-refused'), apiKey: 'expk_x' } as Parameters<typeof writeMarkdownDocs>[0]),
  /there is no apiKey option/,
);
// and neither client nor url
await assert.rejects(exponentialDocusaurusPlugin({}, { parentId: 120, selection: 'name' }).loadContent(), /give a client or a url/);
