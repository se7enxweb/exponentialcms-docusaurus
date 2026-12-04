// The Docusaurus plugin: loadContent walks the content, contentLoaded puts it into global data. This example drives
// the two lifecycle methods the way Docusaurus does during `docusaurus build`.
import assert from 'node:assert/strict';
import { createClient } from '@exponentialcms/client';
import {
  exponentialDocusaurusPlugin,
  type DocusaurusPluginLike,
  type ExponentialNode,
  type ExponentialPluginOptions,
} from '@exponentialcms/docusaurus';
import { handbookSite } from '../_mock/handbook.js';
import { show } from '../_mock/site.js';

const site = handbookSite();
const client = createClient({ url: 'https://www.example.com', fetch: site.fetch });

// 1. the default: global data is the array of nodes
const plain = exponentialDocusaurusPlugin({}, { client, parentId: 120, selection: 'name' });
assert.equal(plain.name, 'exponential-docusaurus-plugin');
const nodes = await plain.loadContent();
assert.equal(nodes.length, 2); // depth 1: the two chapters below the handbook

let globalData: unknown;
await plain.contentLoaded({ content: nodes, actions: { setGlobalData: (data) => (globalData = data) } });
assert.equal(globalData, nodes);

// 2. a second instance with its own name and a transform to what pages need (JSON only)
type Menu = { label: string; to: string }[];
const options: ExponentialPluginOptions<{ name: string }, Menu> = {
  client,
  name: 'exponential-menu',
  parentId: 120,
  depth: 3,
  selection: 'name',
  transform: (list: ExponentialNode<{ name: string }>[]) => list.map((n) => ({ label: n.name, to: `/${n.urlAlias ?? n.id}` })),
};
const menuPlugin: DocusaurusPluginLike<Menu> = exponentialDocusaurusPlugin({}, options);
const menu = await menuPlugin.loadContent();
show(menu);
assert.deepEqual(menu[0], { label: 'Getting started', to: '/handbook/getting-started' });
assert.equal(menu.length, 3);
// global data must survive JSON (Docusaurus writes it into the build)
assert.deepEqual(JSON.parse(JSON.stringify(menu)), menu);

// 3. a failed walk fails the build: loadContent rejects, nothing is set
const broken = exponentialDocusaurusPlugin({}, { client, parentId: 999, selection: 'name' });
await assert.rejects(broken.loadContent(), /node 999 cannot be read/);
