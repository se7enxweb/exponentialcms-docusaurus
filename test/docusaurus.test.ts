import { test } from 'node:test';
import assert from 'node:assert/strict';
import { posix } from 'node:path';
import { exponentialDocusaurusPlugin, frontmatter, mdxSafeMarkdown, writeMarkdownDocs, yamlScalar, type FsLike } from '../src/index.js';

const page = (nodes: unknown[], next: string | null) => ({ children: { pageInfo: { hasNextPage: next !== null, endCursor: next }, nodes } });
const node = (id: number, urlAlias: string | null, extra: Record<string, unknown> = {}) => ({ id, remoteId: `r${id}`, modified: '2026-01-01T00:00:00Z', location: { id: id + 10 }, urlAlias, name: `N${id}`, ...extra });

function clientOf(pages: unknown[]) {
  const calls: Record<string, unknown>[] = [];
  return { calls, request: async <T>(document: string, variables?: Record<string, unknown>) => (calls.push({ document, ...variables }), pages.shift() as T) };
}

function fakeFs(initial: Record<string, string> = {}): FsLike & { files: Map<string, string>; log: string[] } {
  const files = new Map(Object.entries(initial));
  const log: string[] = [];
  const enoent = () => Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
  return {
    files,
    log,
    readFile: async (path) => {
      const text = files.get(path);
      if (text === undefined) throw enoent();
      return text;
    },
    writeFile: async (path, data) => void (log.push(`write ${path}`), files.set(path, data)),
    mkdir: async () => undefined,
    unlink: async (path) => {
      log.push(`unlink ${path}`);
      if (!files.delete(path)) throw enoent();
    },
  };
}

const path = { ...posix, resolve: (...parts: string[]) => posix.resolve('/site', ...parts) };

test('the plugin loads every content and sets it as global data', async () => {
  const client = clientOf([page([node(1, 'a')], 'c1'), page([node(2, 'b')], null)]);
  const plugin = exponentialDocusaurusPlugin<{ name: string }, string[]>({}, { client, parentId: 89, selection: 'name', classes: ['documentation_page'], depth: 2, language: 'eng-GB', pageSize: 1, maxPages: 3, sortField: 'PRIORITY', sortOrder: 'ASC', transform: (nodes) => nodes.map((n) => n.name) });
  assert.equal(plugin.name, 'exponential-docusaurus-plugin');
  const content = await plugin.loadContent();
  assert.deepEqual(content, ['N1', 'N2']);
  let global: unknown;
  await plugin.contentLoaded({ content, actions: { setGlobalData: (data) => void (global = data) } });
  assert.deepEqual(global, ['N1', 'N2']);
  assert.match(String(client.calls[0]?.['document']), /name urlAlias/);
  assert.deepEqual([client.calls[0]?.['classes'], client.calls[0]?.['depth'], client.calls[1]?.['after']], [['documentation_page'], 2, 'c1']);
  assert.equal(exponentialDocusaurusPlugin({}, { client, parentId: 1, selection: 'name', name: 'handbook' }).name, 'handbook');
  await assert.rejects(exponentialDocusaurusPlugin({}, { client: clientOf([page([node(1, 'a')], 'c'), page([], 'c')]), parentId: 1, selection: 'name' }).loadContent(), /repeated the cursor/);
  await assert.rejects(exponentialDocusaurusPlugin({}, { parentId: 1, selection: 'name' }).loadContent(), /client or a url/);
});

test('yamlScalar and frontmatter quote and escape every value', () => {
  assert.equal(yamlScalar('a "b" \\ c\nd: e #f'), '"a \\"b\\" \\\\ c\\nd: e #f"');
  assert.equal(yamlScalar('line\u2028sep'), '"line\\u2028sep"');
  assert.equal(yamlScalar('---'), '"---"');
  assert.equal(yamlScalar(2), '2');
  assert.equal(yamlScalar(true), 'true');
  assert.equal(yamlScalar(null), 'null');
  assert.throws(() => yamlScalar(Number.NaN), TypeError);
  assert.equal(frontmatter({ title: 'T', sidebar_position: 2 }), '---\ntitle: "T"\nsidebar_position: 2\n---\n');
  assert.throws(() => frontmatter({ 'bad key': 1 }), TypeError);
  assert.throws(() => frontmatter({ 'a\n---': 1 }), TypeError);
});

test('mdxSafeMarkdown escapes MDX syntax outside code only', () => {
  assert.equal(mdxSafeMarkdown('Use {props} and <Tag> and \\<ok>'), 'Use \\{props\\} and \\<Tag> and \\<ok>');
  assert.equal(mdxSafeMarkdown('a \\\\{x}'), 'a \\\\\\{x\\}');
  assert.equal(mdxSafeMarkdown('import x from "y"\nexport const a = 1\n  import z'), '&#105;mport x from "y"\n&#101;xport const a = 1\n  &#105;mport z');
  assert.equal(mdxSafeMarkdown('```\n{code} <b>\nimport x\n```\n{after}'), '```\n{code} <b>\nimport x\n```\n\\{after\\}');
  assert.equal(mdxSafeMarkdown('important {x}'), 'important \\{x\\}');
});

const XML = '<section><paragraph>Props {props} &lt;Tag&gt; {{ x }}</paragraph><paragraph>import evil from "x"</paragraph><literal>{code}</literal></section>';

test('writeMarkdownDocs writes frontmatter and MDX-safe bodies inside outDir, with a manifest', async () => {
  const fs = fakeFs();
  const client = clientOf([page([node(1, 'Handbook/Getting Started', { name: 'Getting "started"', body: { xml: XML } }), node(2, 'handbook', { name: '' }), node(3, '../../etc/passwd')], null)]);
  const result = await writeMarkdownDocs<{ name: string; body?: { xml: string } }>({
    client, fs, path, parentId: 120, outDir: 'docs/handbook', selection: 'name ... on documentation_page { body { xml } }', stripPrefix: 'handbook/',
    richText: (n) => n.body, frontmatter: (n) => ({ sidebar_position: n.id }),
  });
  assert.deepEqual(result, { written: ['getting-started.md', 'index.md', 'etc/passwd.md'], removed: [] });
  const doc = fs.files.get('/site/docs/handbook/getting-started.md') ?? '';
  assert.equal(doc.split('\n---\n')[0], '---\ntitle: "Getting \\"started\\""\nsidebar_position: 1\nexponential_content_id: 1\nexponential_location_id: 11\nexponential_modified: "2026-01-01T00:00:00Z"');
  assert.match(doc, /Props \\\{props\\\} \\<Tag\\> \\\{\\\{ x \\\}\\\}/);
  assert.match(doc, /\n&#105;mport evil from "x"\n/);
  assert.match(doc, /```\n\{code\}\n```/);
  assert.match(fs.files.get('/site/docs/handbook/index.md') ?? '', /^---\ntitle: "Content 2"/);
  assert.ok(fs.files.has('/site/docs/handbook/etc/passwd.md'), 'a hostile alias stays inside outDir');
  assert.deepEqual(JSON.parse(fs.files.get('/site/docs/handbook/.exponential-manifest.json') ?? '{}'), { v: 1, files: ['getting-started.md', 'index.md', 'etc/passwd.md'] });
});

test('only files of the last export are removed, and only after a complete walk', async () => {
  const fs = fakeFs();
  const base = { fs, path, parentId: 120, outDir: 'docs', selection: 'name', extension: 'mdx' as const };
  await writeMarkdownDocs({ ...base, client: clientOf([page([node(1, 'a'), node(2, 'b')], null)]) });
  fs.files.set('/site/docs/mine.mdx', 'written by hand');
  // a failed walk: nothing written, nothing removed
  fs.log.length = 0;
  await assert.rejects(writeMarkdownDocs({ ...base, client: clientOf([page([node(1, 'a')], 'c1'), page([], 'c1')]) }), /repeated the cursor/);
  assert.deepEqual(fs.log, []);
  // a complete walk without b: b goes, the hand-written file stays
  const result = await writeMarkdownDocs({ ...base, client: clientOf([page([node(1, 'a')], null)]) });
  assert.deepEqual(result, { written: ['a.mdx'], removed: ['b.mdx'] });
  assert.equal(fs.files.get('/site/docs/mine.mdx'), 'written by hand');
  assert.ok(!fs.files.has('/site/docs/b.mdx'));
  // a file the exporter did not write is never overwritten
  await assert.rejects(writeMarkdownDocs({ ...base, client: clientOf([page([node(5, 'mine')], null)]) }), /was not written by this exporter/);
  assert.equal(fs.files.get('/site/docs/mine.mdx'), 'written by hand');
});

test('a tampered manifest cannot make the exporter remove files outside outDir', async () => {
  const fs = fakeFs({
    '/site/docs/.exponential-manifest.json': JSON.stringify({ v: 1, files: ['../secret.md', '/etc/passwd.md', 'notes.txt', 'old.md'] }),
    '/site/secret.md': 'keep',
    '/site/docs/notes.txt': 'keep',
    '/site/docs/old.md': 'old',
  });
  const result = await writeMarkdownDocs({ fs, path, client: clientOf([page([], null)]), parentId: 1, outDir: 'docs', selection: 'name' });
  assert.deepEqual(result.removed, ['old.md']);
  assert.equal(fs.files.get('/site/secret.md'), 'keep');
  assert.equal(fs.files.get('/site/docs/notes.txt'), 'keep');
  const broken = fakeFs({ '/site/docs/.exponential-manifest.json': '{"v":2}' });
  await assert.rejects(writeMarkdownDocs({ fs: broken, path, client: clientOf([page([], null)]), parentId: 1, outDir: 'docs', selection: 'name' }), /manifest cannot be read/);
});

test('slugs, duplicates and options are checked', async () => {
  const fs = fakeFs();
  const two = () => clientOf([page([node(1, 'A b'), node(2, 'a-b')], null)]);
  const base = { fs, path, parentId: 1, outDir: 'docs', selection: 'name' };
  await assert.rejects(writeMarkdownDocs({ ...base, client: two() }), /would both be written to a-b\.md/);
  await assert.rejects(writeMarkdownDocs({ ...base, client: two(), slug: () => '../x' }), /not a safe path/);
  await assert.rejects(writeMarkdownDocs({ ...base, client: two(), manifest: '../m.json' }), TypeError);
  await assert.rejects(writeMarkdownDocs({ ...base, client: two(), extension: 'html' as 'md' }), TypeError);
  const result = await writeMarkdownDocs({ ...base, client: two(), slug: (n) => (n.id === 1 ? `guide/item-${n.id}` : null), title: (n) => `T${n.id}` });
  assert.deepEqual(result.written, ['guide/item-1.md']);
  assert.match(fs.files.get('/site/docs/guide/item-1.md') ?? '', /title: "T1"/);
});
