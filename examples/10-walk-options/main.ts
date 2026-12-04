// The walk options both entry points share: classes, depth, language, pageSize, maxPages, sortField, sortOrder, signal.
import assert from 'node:assert/strict';
import { createClient } from '@exponentialcms/client';
import { exponentialDocusaurusPlugin } from '@exponentialcms/docusaurus';
import { handbookSite } from '../_mock/handbook.js';
import { show } from '../_mock/site.js';

const site = handbookSite();
const client = createClient({ url: 'https://www.example.com', fetch: site.fetch });

const plugin = exponentialDocusaurusPlugin({}, {
  client,
  parentId: 120,
  selection: 'name classIdentifier',
  classes: ['documentation_page'],
  depth: 3,
  language: 'ger-DE',
  pageSize: 1,
  maxPages: 10,
  sortField: 'PRIORITY',
  sortOrder: 'DESC',
});
const nodes = await plugin.loadContent();
show(nodes.map((n) => n.name));
assert.equal(nodes.length, 3);
assert.equal(site.requests.length, 3); // one page of one node each

const first = site.requests[0];
assert.deepEqual(first?.variables, { parentId: 120, depth: 3, first: 1, sortField: 'PRIORITY', sortOrder: 'DESC', classes: ['documentation_page'], language: 'ger-DE' });
assert.equal(typeof site.requests[1]?.variables?.['after'], 'string'); // the cursor of the page before
// every node carries id, remoteId, modified, location { id } and urlAlias besides the selection
assert.match(first?.query ?? '', /nodes \{ id remoteId modified location \{ id \} name classIdentifier urlAlias \}/);

// maxPages: a walk longer than that throws (here 3 pages are needed)
await assert.rejects(exponentialDocusaurusPlugin({}, { client, parentId: 120, depth: 3, selection: 'name', pageSize: 1, maxPages: 2 }).loadContent(), /more than 2 pages/);
// invalid numbers are refused before any request
await assert.rejects(exponentialDocusaurusPlugin({}, { client, parentId: 0, selection: 'name' }).loadContent(), /parentId is a node id/);
await assert.rejects(exponentialDocusaurusPlugin({}, { client, parentId: 120, selection: 'name', pageSize: 0 }).loadContent(), /pageSize is a positive integer/);
// a selection that could change the query is refused
await assert.rejects(exponentialDocusaurusPlugin({}, { client, parentId: 120, selection: 'name } evil { x' }).loadContent());

// signal: cancels the walk; an already aborted signal sends no request at all
const before = site.requests.length;
await assert.rejects(
  exponentialDocusaurusPlugin({}, { client, parentId: 120, selection: 'name', signal: AbortSignal.abort(new Error('cancelled')) }).loadContent(),
  /cancelled/,
);
assert.equal(site.requests.length, before);
