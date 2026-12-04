import { test } from 'node:test';
import assert from 'node:assert/strict';
import { posix } from 'node:path';
import { mkdtemp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { exponentialDocusaurusPlugin, frontmatter, mdxSafeMarkdown, writeMarkdownDocs, yamlScalar, type FsLike } from '../src/index.js';

const page = (nodes: unknown[], next: string | null) => ({ children: { pageInfo: { hasNextPage: next !== null, endCursor: next }, nodes } });
const node = (id: number, urlAlias: string | null, extra: Record<string, unknown> = {}) => ({ id, remoteId: `r${id}`, modified: '2026-01-01T00:00:00Z', location: { id: id + 10 }, urlAlias, name: `N${id}`, ...extra });

function clientOf(pages: unknown[]) {
  const calls: Record<string, unknown>[] = [];
  return { calls, request: async <T>(document: string, variables?: Record<string, unknown>) => (calls.push({ document, ...variables }), pages.shift() as T) };
}

function fakeFs(initial: Record<string, string> = {}, links: string[] = []): FsLike & { files: Map<string, string>; log: string[]; links: Set<string> } {
  const files = new Map(Object.entries(initial));
  const linkSet = new Set(links);
  const log: string[] = [];
  const enoent = () => Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
  const dirs = () => new Set([...files.keys(), ...linkSet].flatMap((f) => f.split('/').slice(1, -1).map((_, i, parts) => `/${parts.slice(0, i + 1).join('/')}`)));
  return {
    files,
    log,
    links: linkSet,
    readFile: async (path) => {
      const text = files.get(path);
      if (text === undefined) throw enoent();
      return text;
    },
    writeFile: async (path, data, options) => {
      log.push(`write ${path}${options.flag ? ` ${options.flag}` : ''}`);
      if (options.flag === 'wx' && (files.has(path) || linkSet.has(path))) throw Object.assign(new Error('EEXIST'), { code: 'EEXIST' });
      files.set(path, data);
    },
    mkdir: async () => undefined,
    unlink: async (path) => {
      log.push(`unlink ${path}`);
      if (!files.delete(path)) throw enoent();
    },
    rename: async (from, to) => {
      const text = files.get(from);
      if (text === undefined) throw enoent();
      log.push(`rename ${from} ${to}`);
      files.delete(from);
      files.set(to, text);
    },
    lstat: async (path) => {
      if (linkSet.has(path)) return { isSymbolicLink: () => true };
      if (files.has(path) || dirs().has(path)) return { isSymbolicLink: () => false };
      throw enoent();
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
  assert.deepEqual(result, { written: ['getting-started.md', 'index.md', 'etc/passwd.md'], removed: [], removedFolders: [] });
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
  assert.deepEqual(result, { written: ['a.mdx'], removed: ['b.mdx'], removedFolders: [] });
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

test('review: no apiKey option, apiKeyEnv reads the environment when content is loaded', async () => {
  assert.throws(() => exponentialDocusaurusPlugin({}, { url: 'https://x', apiKey: 'expk_1_x', parentId: 1, selection: 'name' } as never), /no apiKey option .*browser/);
  await assert.rejects(writeMarkdownDocs({ fs: fakeFs(), path, url: 'https://x', apiKey: 'expk_1_x', parentId: 1, outDir: 'docs', selection: 'name' } as never), /no apiKey option/);
  const plugin = exponentialDocusaurusPlugin({}, { url: 'https://x', apiKeyEnv: 'EXPONENTIAL_DOCS_TEST_KEY', parentId: 1, selection: 'name' });
  await assert.rejects(plugin.loadContent(), /EXPONENTIAL_DOCS_TEST_KEY is not set/);
  await assert.rejects(exponentialDocusaurusPlugin({}, { url: 'https://x', apiKeyEnv: 'bad-name', parentId: 1, selection: 'name' }).loadContent(), /not an environment variable name/);
  const seen: string[] = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (_input, init) => {
    seen.push(new Headers(init?.headers).get('authorization') ?? '');
    return new Response(JSON.stringify({ data: page([node(1, 'a')], null) }), { headers: { 'content-type': 'application/json' } });
  };
  try {
    process.env['EXPONENTIAL_DOCS_TEST_KEY'] = 'expk_1_env';
    assert.equal((await plugin.loadContent()).length, 1);
  } finally {
    globalThis.fetch = realFetch;
    delete process.env['EXPONENTIAL_DOCS_TEST_KEY'];
  }
  assert.deepEqual(seen, ['Bearer expk_1_env']);
});

test('review: the manifest lists old and new files before any doc is written, and is replaced atomically', async () => {
  const fs = fakeFs();
  const base = { fs, path, parentId: 1, outDir: 'docs', selection: 'name' };
  await writeMarkdownDocs({ ...base, client: clientOf([page([node(1, 'a')], null)]) });
  fs.log.length = 0;
  const failing: FsLike = { ...fs, writeFile: async (p, d, o) => (p.endsWith('c.md') ? Promise.reject(new Error('disk full')) : fs.writeFile(p, d, o)) };
  await assert.rejects(writeMarkdownDocs({ ...base, fs: failing, client: clientOf([page([node(2, 'b'), node(3, 'c')], null)]) }), /disk full/);
  assert.deepEqual(JSON.parse(fs.files.get('/site/docs/.exponential-manifest.json') ?? '{}').files, ['a.md', 'b.md', 'c.md'], 'the export that stopped still owns what it may have written');
  assert.match(fs.log[0] ?? '', /^write \/site\/docs\/\.exponential-manifest\.json\.[0-9a-f]{16}\.tmp wx$/);
  assert.match(fs.log[1] ?? '', /^rename .*\.tmp \/site\/docs\/\.exponential-manifest\.json$/);
  assert.equal(fs.log[2], 'write /site/docs/b.md');
  // the next complete run removes a.md, keeps b.md as its own, and ends with the exact list
  const result = await writeMarkdownDocs({ ...base, client: clientOf([page([node(2, 'b')], null)]) });
  assert.deepEqual(result, { written: ['b.md'], removed: ['a.md'], removedFolders: [] });
  assert.deepEqual(JSON.parse(fs.files.get('/site/docs/.exponential-manifest.json') ?? '{}').files, ['b.md']);
  assert.ok(![...fs.files.keys()].some((f) => f.endsWith('.tmp')));
});

test('review: symbolic links below outDir are refused before anything is written', async () => {
  for (const link of ['/site/docs/guide', '/site/docs/guide/a.md', '/site/docs/.exponential-manifest.json', '/site/docs/old.md']) {
    const fs = fakeFs({ '/site/docs/.exponential-manifest.json': JSON.stringify({ v: 1, files: ['old.md'] }) }, [link]);
    fs.log.length = 0;
    await assert.rejects(writeMarkdownDocs({ fs, path, client: clientOf([page([node(1, 'guide/a')], null)]), parentId: 1, outDir: 'docs', selection: 'name' }), /is a symbolic link/, link);
    assert.deepEqual(fs.log, [], link);
  }
});

test('review: YAML escapes invisible and noncharacter code points; MDX escapes leading colons', () => {
  for (const char of ['\u007f', '\u0085', '\u009f', '\ufeff', '\ufffe', '\uffff', '\u2029']) {
    const out = yamlScalar(`a${char}b`);
    assert.equal(out, `"a\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}b"`);
    assert.equal(JSON.parse(out), `a${char}b`);
  }
  assert.equal(mdxSafeMarkdown(':::danger\n  :x\n```\n:::code\n```'), '\\:::danger\n  \\:x\n```\n:::code\n```');
});

test('mdxSafeMarkdown leaves inline code spans as they are and escapes the text around them', () => {
  assert.equal(mdxSafeMarkdown('Use `{props}` and {x} with `<Tag>`'), 'Use `{props}` and \\{x\\} with `<Tag>`');
  // a span opened by two backticks closes only at two backticks; a single backtick inside it is code
  assert.equal(mdxSafeMarkdown('``a ` {b}`` then {c}'), '``a ` {b}`` then \\{c\\}');
  // a backtick run that never closes is text, so the brace after it is escaped
  assert.equal(mdxSafeMarkdown('a ` {b}'), 'a ` \\{b\\}');
  // an escaped backtick opens no span
  assert.equal(mdxSafeMarkdown('\\`{a}`'), '\\`\\{a\\}`');
  // line rules still apply outside code
  assert.equal(mdxSafeMarkdown('import `x`'), '&#105;mport `x`');
});

test('the walk passes the signal to every request, and an aborted export writes and removes nothing', async () => {
  const seen: unknown[] = [];
  const controller = new AbortController();
  const client = {
    request: async <T>(_document: string, _variables?: Record<string, unknown>, options?: { signal?: AbortSignal }) => {
      seen.push(options?.signal);
      controller.abort(new Error('stopped'));
      return page([node(1, 'a')], 'c1') as T;
    },
  };
  const fs = fakeFs({ '/out/.exponential-manifest.json': JSON.stringify({ v: 1, files: ['old.md'] }), '/out/old.md': 'x' });
  await assert.rejects(writeMarkdownDocs({ client, parentId: 2, selection: 'name', outDir: '/out', fs, path: posix, signal: controller.signal }), /stopped/);
  assert.equal(seen.length, 1);
  assert.equal(seen[0], controller.signal);
  assert.deepEqual(fs.log, []);
  assert.equal(fs.files.get('/out/old.md'), 'x');
  // already aborted: not a single request
  const again = clientOf([page([node(1, 'a')], null)]);
  await assert.rejects(writeMarkdownDocs({ client: again, parentId: 2, selection: 'name', outDir: '/out', fs, path: posix, signal: AbortSignal.abort(new Error('early')) }), /early/);
  assert.equal(again.calls.length, 0);
});

test('folders that removing files left empty are removed, inside outDir only, never one with other files', async () => {
  const root = await mkdtemp(join(tmpdir(), 'exp-docusaurus-'));
  try {
    const outDir = join(root, 'docs');
    const run = (nodes: unknown[]) => writeMarkdownDocs({ client: clientOf([page(nodes, null)]), parentId: 2, selection: 'name', outDir });
    await run([node(1, 'guide/deep/a'), node(2, 'guide/b'), node(3, 'notes/c')]);
    await writeFile(join(outDir, 'notes', 'mine.md'), 'not written by the exporter');
    const result = await run([node(2, 'guide/b')]);
    assert.deepEqual(result.removed.sort(), ['guide/deep/a.md', 'notes/c.md']);
    // guide/deep emptied and removed; guide still holds b.md; notes holds a file of someone else
    assert.deepEqual(result.removedFolders, ['guide/deep']);
    assert.deepEqual((await readdir(join(outDir, 'guide'))).sort(), ['b.md']);
    assert.deepEqual(await readdir(join(outDir, 'notes')), ['mine.md']);
    // outDir itself is never removed, even when the export leaves it with only its manifest
    await mkdir(join(outDir, 'guide'), { recursive: true });
    const last = await run([]);
    assert.deepEqual(last.removedFolders, ['guide']);
    assert.ok((await readdir(outDir)).includes('.exponential-manifest.json'));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
