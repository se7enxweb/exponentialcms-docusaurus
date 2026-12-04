/**
 * The Docusaurus 3 plugin and the Markdown exporter.
 *
 *   // docusaurus.config.js
 *   plugins: [[exponentialDocusaurusPlugin, { client, parentId: 89, selection: 'name urlAlias' }]]
 *
 *   // scripts/export-docs.mjs (before `docusaurus build`)
 *   await writeMarkdownDocs({ client, parentId: 120, outDir: 'docs/handbook', selection: 'name ... on documentation_page { body { xml } }',
 *                             richText: (node) => node.body });
 *
 * Docusaurus's own types are not imported: the context and actions are structural, so this package never installs
 * @docusaurus/*.
 */

import { apiKey, createClient, type ClientOptions, type ExponentialClient } from '@exponentialcms/client';
import { collectChildren, type SortField, type SortOrder, type WalkedNode, type WalkOptions } from '@exponentialcms/query';
import { toMarkdown, type RenderOptions } from '@exponentialcms/richtext';
import { documentOf, frontmatter, mdxSafeMarkdown, type RichTextInput } from './markdown.js';
import { safeSlug } from './slug.js';

/**
 * Where the content comes from, for both the plugin and the exporter: the client (or `url`, `siteaccess` and
 * `apiKeyEnv`), the node it is below, the fields to read, and how to walk. Every content always carries `id`,
 * `remoteId`, `modified`, `location { id }` and `urlAlias` besides the selection. There is deliberately no `apiKey`
 * option: Docusaurus ships plugin options to every browser.
 *
 * @example
 * ```ts
 * import type { ExponentialWalkOptions } from '@exponentialcms/docusaurus';
 *
 * const walk: ExponentialWalkOptions = {
 *   url: 'https://www.example.com',
 *   siteaccess: 'site',
 *   apiKeyEnv: 'EXPONENTIAL_API_KEY',
 *   parentId: 120,
 *   selection: 'name ... on documentation_page { body { xml } }',
 *   classes: ['documentation_page'],
 *   depth: 5,
 *   pageSize: 50,
 * };
 * ```
 */
export interface ExponentialWalkOptions {
  /**
   * A client of yours (recommended: it can carry an API key, since its auth is a function that the configuration's
   * JSON leaves out); or url (+ siteaccess, apiKeyEnv) and one is made.
   */
  client?: Pick<ExponentialClient, 'request'>;
  url?: string;
  siteaccess?: string;
  /**
   * The name of the environment variable that holds a personal API key (EXPONENTIAL_API_KEY), read when the content
   * is loaded. There is deliberately no option for the key itself: Docusaurus serializes plugin options into the site
   * configuration that ships to every browser.
   */
  apiKeyEnv?: string;
  /** The node the content is below. */
  parentId: number;
  /** The fields of each content; id, remoteId, modified, location { id } and urlAlias are always read. */
  selection: string;
  classes?: string[];
  depth?: number;
  language?: string;
  pageSize?: number;
  maxPages?: number;
  sortField?: SortField;
  sortOrder?: SortOrder;
  /**
   * Cancels the walk: it is passed to every request and checked before each page. An aborted walk throws the signal's
   * reason; `writeMarkdownDocs` then writes and removes nothing.
   */
  signal?: AbortSignal;
}

/**
 * One content of the walk: the fields of your selection (`T`), plus `id`, `remoteId`, `modified`, `location { id }`
 * and `urlAlias`.
 *
 * @example
 * ```ts
 * import type { ExponentialNode } from '@exponentialcms/docusaurus';
 *
 * type Page = { name: string; body: { xml: string } | null };
 * function describe(node: ExponentialNode<Page>): string {
 *   return `${node.name} (content ${node.id}, location ${node.location?.id ?? '-'}, /${node.urlAlias ?? ''})`;
 * }
 * ```
 */
export type ExponentialNode<T = Record<string, unknown>> = WalkedNode<T & { urlAlias?: string | null }>;

const ENV_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;

function clientOf(options: ExponentialWalkOptions): Pick<ExponentialClient, 'request'> {
  if ((options as { apiKey?: unknown }).apiKey !== undefined) {
    throw new TypeError('exponential: there is no apiKey option (plugin options ship to the browser); use apiKeyEnv or a client');
  }
  if (options.client) return options.client;
  if (!options.url) throw new TypeError('exponential: give a client or a url');
  const settings: ClientOptions = { url: options.url };
  if (options.siteaccess) settings.siteaccess = options.siteaccess;
  if (options.apiKeyEnv !== undefined) {
    if (!ENV_NAME.test(options.apiKeyEnv)) throw new TypeError(`exponential: ${options.apiKeyEnv} is not an environment variable name`);
    const key = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[options.apiKeyEnv];
    if (!key) throw new TypeError(`exponential: the environment variable ${options.apiKeyEnv} is not set`);
    settings.auth = apiKey(key);
  }
  return createClient(settings);
}

function walk<T>(options: ExponentialWalkOptions): Promise<ExponentialNode<T>[]> {
  const walkOptions: WalkOptions = { parentId: options.parentId, selection: `${options.selection} urlAlias` };
  if (options.classes) walkOptions.classes = options.classes;
  if (options.depth !== undefined) walkOptions.depth = options.depth;
  if (options.language !== undefined) walkOptions.language = options.language;
  if (options.pageSize !== undefined) walkOptions.pageSize = options.pageSize;
  if (options.maxPages !== undefined) walkOptions.maxPages = options.maxPages;
  if (options.sortField !== undefined) walkOptions.sortField = options.sortField;
  if (options.sortOrder !== undefined) walkOptions.sortOrder = options.sortOrder;
  const client = clientOf(options);
  const signal = options.signal;
  if (signal) walkOptions.signal = signal;
  // the walk checks the signal between pages; passing it to each request also cancels the page that is in flight
  const requester: Pick<ExponentialClient, 'request'> = signal
    ? { request: (document, variables, requestOptions) => client.request(document, variables, { ...requestOptions, signal }) }
    : client;
  return collectChildren<T & { urlAlias?: string | null }>(requester, walkOptions);
}

/**
 * The options of {@link exponentialDocusaurusPlugin}: the walk options, a `name` for the plugin, and a `transform`
 * from the nodes to the global data (whose result must be JSON).
 *
 * @example
 * ```ts
 * import type { ExponentialPluginOptions } from '@exponentialcms/docusaurus';
 *
 * const options: ExponentialPluginOptions<{ name: string }, { label: string; to: string }[]> = {
 *   url: 'https://www.example.com',
 *   parentId: 89,
 *   selection: 'name',
 *   name: 'exponential-menu',
 *   transform: (nodes) => nodes.map((n) => ({ label: n.name, to: `/${n.urlAlias ?? n.id}` })),
 * };
 * ```
 */
export interface ExponentialPluginOptions<T = Record<string, unknown>, R = ExponentialNode<T>[]> extends ExponentialWalkOptions {
  /** The plugin's name (two instances need two names, and Docusaurus's `id` option). Default: exponential. */
  name?: string;
  /** Turns the nodes into the global data (default: the nodes). The result must be JSON. */
  transform?: (nodes: ExponentialNode<T>[]) => R | Promise<R>;
}

/**
 * The part of a Docusaurus plugin this package returns: its `name`, `loadContent()` (the walk, then `transform`) and
 * `contentLoaded()` (calls `actions.setGlobalData(content)`). Docusaurus's own types are not imported, so the package
 * never installs `@docusaurus/*`.
 *
 * @example
 * ```ts
 * import { exponentialDocusaurusPlugin, type DocusaurusPluginLike, type ExponentialNode } from '@exponentialcms/docusaurus';
 *
 * const plugin: DocusaurusPluginLike<ExponentialNode[]> = exponentialDocusaurusPlugin({}, { client, parentId: 89, selection: 'name' });
 * const content = await plugin.loadContent();
 * await plugin.contentLoaded({ content, actions: { setGlobalData: (data) => console.log(data) } });
 * ```
 */
export interface DocusaurusPluginLike<R> {
  name: string;
  loadContent(): Promise<R>;
  contentLoaded(args: { content: R; actions: { setGlobalData(data: unknown): void } }): Promise<void>;
}

/**
 * A Docusaurus 3 plugin that reads every content below a node in `loadContent` (an incomplete or failed walk fails
 * the build) and makes it global data in `contentLoaded`, for `usePluginData(name)` in components. The plugin's name
 * is `exponential-docusaurus-plugin` unless `name` says otherwise; a second instance needs another `name` and
 * Docusaurus's `id` option.
 *
 * @param _context - The Docusaurus load context (not used).
 * @param options - See {@link ExponentialPluginOptions}.
 * @throws TypeError at once when the options hold an `apiKey`.
 *
 * @example
 * ```ts
 * // docusaurus.config.ts
 * import { exponentialDocusaurusPlugin } from '@exponentialcms/docusaurus';
 *
 * export default {
 *   plugins: [[exponentialDocusaurusPlugin, { url: 'https://www.example.com', siteaccess: 'site', parentId: 89, selection: 'name urlAlias' }]],
 * };
 * ```
 */
export function exponentialDocusaurusPlugin<T = Record<string, unknown>, R = ExponentialNode<T>[]>(
  _context: unknown,
  options: ExponentialPluginOptions<T, R>,
): DocusaurusPluginLike<R> {
  // refuse at once: Docusaurus has already put the options into the configuration that ships to browsers
  if ((options as { apiKey?: unknown }).apiKey !== undefined) {
    throw new TypeError('exponential: there is no apiKey option (plugin options ship to the browser); use apiKeyEnv or a client');
  }
  return {
    name: options.name ?? 'exponential-docusaurus-plugin',
    async loadContent() {
      const nodes = await walk<T>(options);
      return options.transform ? await options.transform(nodes) : (nodes as unknown as R);
    },
    async contentLoaded({ content, actions }) {
      actions.setGlobalData(content);
    },
  };
}

/**
 * The file operations of the exporter. `node:fs/promises` fits and is used when you pass nothing; pass your own for
 * tests, a dry run or another storage.
 *
 * @example
 * ```ts
 * import { writeFile } from 'node:fs/promises';
 * import * as fs from 'node:fs/promises';
 * import type { FsLike } from '@exponentialcms/docusaurus';
 *
 * // log every write, do the rest with node:fs
 * const logged: FsLike = {
 *   ...fs,
 *   async writeFile(path, data, options) {
 *     console.log('write', path);
 *     await writeFile(path, data, options);
 *   },
 * };
 * ```
 */
export interface FsLike {
  readFile(path: string, encoding: 'utf8'): Promise<string>;
  /** Called with flag 'wx' for the temporary files of the manifest. */
  writeFile(path: string, data: string, options: { encoding: 'utf8'; flag?: 'wx' }): Promise<void>;
  mkdir(path: string, options: { recursive: true }): Promise<unknown>;
  unlink(path: string): Promise<void>;
  rename(from: string, to: string): Promise<void>;
  lstat(path: string): Promise<{ isSymbolicLink(): boolean }>;
  /**
   * Removes an empty folder (Node's `rmdir`): used to remove folders that removing files left empty. Optional: without
   * it, folders stay.
   */
  rmdir?(path: string): Promise<void>;
}

/**
 * The path functions of the exporter. `node:path` fits and is used when you pass nothing; `node:path`'s `posix`
 * gives the same paths on every system.
 *
 * @example
 * ```ts
 * import * as path from 'node:path';
 * import type { PathLike } from '@exponentialcms/docusaurus';
 *
 * const posix: PathLike = path.posix;
 * ```
 */
export interface PathLike {
  resolve(...paths: string[]): string;
  relative(from: string, to: string): string;
  dirname(path: string): string;
  isAbsolute(path: string): boolean;
  sep: string;
}

/**
 * The options of {@link writeMarkdownDocs}: the walk options, the output folder, how each content becomes a file
 * (title, body, frontmatter, slug, extension), the rich text rendering, the manifest name, and the file system.
 *
 * @example
 * ```ts
 * import type { WriteMarkdownDocsOptions } from '@exponentialcms/docusaurus';
 *
 * type Page = { name: string; priority: number; body: { xml: string } | null };
 * const options: WriteMarkdownDocsOptions<Page> = {
 *   client,
 *   parentId: 120,
 *   depth: 5,
 *   outDir: 'docs/handbook',
 *   stripPrefix: 'handbook',
 *   selection: 'name priority ... on documentation_page { body { xml } }',
 *   richText: (node) => node.body,
 *   frontmatter: (node) => ({ sidebar_position: node.priority }),
 *   headingOffset: 1,
 * };
 * ```
 */
export interface WriteMarkdownDocsOptions<T = Record<string, unknown>> extends ExponentialWalkOptions {
  /** The folder the files go into (e.g. docs/handbook); nothing is written or removed outside it. */
  outDir: string;
  /** .md (the default) or .mdx. The text is MDX-safe either way. */
  extension?: 'md' | 'mdx';
  /** The title in the frontmatter. Default: the node's name field, or "Content <id>". */
  title?: (node: ExponentialNode<T>) => string;
  /** The rich text that becomes the body (e.g. node => node.body). */
  richText?: (node: ExponentialNode<T>) => RichTextInput;
  /** More frontmatter (sidebar_position, tags as a string ...): identifier keys, scalar values. */
  frontmatter?: (node: ExponentialNode<T>) => Record<string, string | number | boolean | null>;
  /** The file path below outDir, without extension. Default: the safe URL alias (minus stripPrefix), or the location id. */
  slug?: (node: ExponentialNode<T>) => string | null | undefined;
  /** Cut this prefix of the alias ("handbook/" for content below /handbook). */
  stripPrefix?: string;
  resolveLink?: RenderOptions['resolveLink'];
  headingOffset?: number;
  /** The manifest of the files written, in outDir. Default: .exponential-manifest.json. */
  manifest?: string;
  fs?: FsLike;
  path?: PathLike;
}

/**
 * What an export did: the files written and the files of the last export that were removed, both relative to
 * `outDir`.
 *
 * @example
 * ```ts
 * import { writeMarkdownDocs, type WriteMarkdownDocsResult } from '@exponentialcms/docusaurus';
 *
 * const result: WriteMarkdownDocsResult = await writeMarkdownDocs({ client, parentId: 120, outDir: 'docs/handbook', selection: 'name' });
 * console.log(`${result.written.length} written, ${result.removed.length} removed`);
 * ```
 */
export interface WriteMarkdownDocsResult {
  /** The files written, relative to outDir. */
  written: string[];
  /** The files of the last export that are gone now and were removed, relative to outDir. */
  removed: string[];
  /** The folders that removing those files left empty, removed too, relative to outDir (deepest first). */
  removedFolders: string[];
}

interface Manifest {
  v: 1;
  files: string[];
}

const SLUG = /^[a-z0-9_-][a-z0-9._-]*(\/[a-z0-9_-][a-z0-9._-]*)*$/;
const FILE = /\.(md|mdx)$/;

async function loadNodeModules(options: { fs?: FsLike | undefined; path?: PathLike | undefined }): Promise<{ fs: FsLike; path: PathLike }> {
  // the specifiers are variables, so the build needs no Node types and the browser bundle of a site never sees them
  const fsName = 'node:fs/promises';
  const pathName = 'node:path';
  const fs = options.fs ?? ((await import(fsName)) as FsLike);
  const path = options.path ?? ((await import(pathName)) as PathLike);
  return { fs, path };
}

function errorCode(error: unknown): unknown {
  return (error as { code?: unknown } | null)?.code;
}

/**
 * Exports the content below a node as Markdown docs with frontmatter, for a `prebuild` step. The walk must reach the
 * end before anything is written. Files of the last export (its manifest, `.exponential-manifest.json` in `outDir`) that
 * are gone now are removed; nothing else is ever removed, nothing is written outside `outDir` or through a symbolic
 * link, and a file the exporter did not write is never overwritten (the export stops instead).
 *
 * @param options - See {@link WriteMarkdownDocsOptions}.
 * @returns The files written and removed.
 * @throws TypeError for an invalid `extension`, `manifest` or credentials option; Error for an incomplete walk, a file
 * in the way, two contents mapping to one file, an unsafe slug or a symbolic link.
 *
 * @example
 * ```ts
 * // scripts/export-docs.mts, run by "prebuild"
 * import { createClient } from '@exponentialcms/client';
 * import { writeMarkdownDocs } from '@exponentialcms/docusaurus';
 *
 * const handbook = createClient({ url: 'https://www.example.com', siteaccess: 'site' });
 * const { written, removed } = await writeMarkdownDocs<{ body: { xml: string } | null }>({
 *   client: handbook,
 *   parentId: 120,
 *   depth: 5,
 *   outDir: 'docs/handbook',
 *   stripPrefix: 'handbook',
 *   selection: 'name ... on documentation_page { body { xml } }',
 *   richText: (node) => node.body,
 * });
 * console.log(`${written.length} docs written, ${removed.length} removed`);
 * ```
 */
export async function writeMarkdownDocs<T = Record<string, unknown>>(options: WriteMarkdownDocsOptions<T>): Promise<WriteMarkdownDocsResult> {
  const { fs, path } = await loadNodeModules(options);
  const extension = options.extension ?? 'md';
  if (extension !== 'md' && extension !== 'mdx') throw new TypeError('extension is md or mdx');
  const root = path.resolve(options.outDir);
  const manifestName = options.manifest ?? '.exponential-manifest.json';
  if (!/^[A-Za-z0-9._-]+$/.test(manifestName) || manifestName === '.' || manifestName === '..') {
    throw new TypeError('manifest is a file name in outDir');
  }
  const inside = (relativePath: string): string | null => {
    const target = path.resolve(root, relativePath);
    const rel = path.relative(root, target);
    if (rel === '' || rel.startsWith('..') || path.isAbsolute(rel)) return null;
    return target;
  };
  const render: RenderOptions = {};
  if (options.resolveLink) render.resolveLink = options.resolveLink;
  if (options.headingOffset !== undefined) render.headingOffset = options.headingOffset;
  const prefix = options.stripPrefix ? safeSlug(options.stripPrefix) : null;

  // 1. the whole walk first: an incomplete walk throws here, before any file is touched
  const nodes = await walk<T>(options);

  // 2. every file in memory, checked
  const files = new Map<string, string>();
  const owners = new Map<string, number>();
  for (const node of nodes) {
    let slug: string | null | undefined;
    if (options.slug) {
      slug = options.slug(node);
      if (slug === null || slug === undefined) continue;
      if (!SLUG.test(slug)) throw new Error(`exponential: "${slug}" is not a safe path (content ${node.id})`);
    } else {
      slug = safeSlug(node.urlAlias);
      if (slug !== null && prefix !== null) slug = slug === prefix ? 'index' : slug.startsWith(`${prefix}/`) ? slug.slice(prefix.length + 1) : slug;
      slug ??= String(node.location?.id ?? node.id);
    }
    const file = `${slug}.${extension}`;
    if (!inside(file)) throw new Error(`exponential: ${file} would be outside ${root}`);
    const other = owners.get(file);
    if (other !== undefined) throw new Error(`exponential: content ${other} and ${node.id} would both be written to ${file}`);
    owners.set(file, node.id);
    const name = (node as { name?: unknown }).name;
    const title = options.title ? options.title(node) : typeof name === 'string' && name !== '' ? name : `Content ${node.id}`;
    const head = frontmatter({
      title,
      ...(options.frontmatter?.(node) ?? {}),
      exponential_content_id: node.id,
      exponential_location_id: node.location?.id ?? null,
      exponential_modified: node.modified,
    });
    const body = options.richText ? mdxSafeMarkdown(toMarkdown(documentOf(options.richText(node)), render)) : '';
    files.set(file, `${head}\n${body}\n`);
  }

  // 3. the manifest of the last export: only its files may be overwritten or removed
  const manifestPath = path.resolve(root, manifestName);
  let previous: string[] = [];
  try {
    const parsed = JSON.parse(await fs.readFile(manifestPath, 'utf8')) as Manifest;
    if (parsed?.v !== 1 || !Array.isArray(parsed.files)) throw new Error('exponential: the manifest cannot be read');
    previous = parsed.files.filter((f): f is string => typeof f === 'string' && FILE.test(f) && inside(f) !== null);
  } catch (error) {
    if (errorCode(error) !== 'ENOENT') throw error;
  }
  const owned = new Set(previous);
  for (const file of files.keys()) {
    if (owned.has(file)) continue;
    try {
      await fs.readFile(path.resolve(root, file), 'utf8');
    } catch (error) {
      if (errorCode(error) === 'ENOENT') continue;
      throw error;
    }
    throw new Error(`exponential: ${file} exists and was not written by this exporter; it is left alone (move it, or choose another outDir)`);
  }

  // no symbolic link below outDir on the way to anything written or removed: a link would lead outside it
  const assertNoLinks = async (relativePath: string): Promise<void> => {
    let current = root;
    for (const part of relativePath.split('/')) {
      current = path.resolve(current, part);
      let link: boolean;
      try {
        link = (await fs.lstat(current)).isSymbolicLink();
      } catch (error) {
        if (errorCode(error) === 'ENOENT') return;
        throw error;
      }
      if (link) throw new Error(`exponential: ${path.relative(root, current)} is a symbolic link; the exporter never writes or removes through links`);
    }
  };
  for (const file of new Set([...files.keys(), ...previous, manifestName])) await assertNoLinks(file);

  // a manifest is replaced in one step: a new temporary file ('wx': never an existing file or a link), then rename
  const writeManifest = async (list: string[]): Promise<void> => {
    const random = new Uint8Array(8);
    globalThis.crypto.getRandomValues(random);
    const temporary = `${manifestPath}.${[...random].map((b) => b.toString(16).padStart(2, '0')).join('')}.tmp`;
    const manifest: Manifest = { v: 1, files: list };
    await fs.writeFile(temporary, `${JSON.stringify(manifest, null, 2)}\n`, { encoding: 'utf8', flag: 'wx' });
    try {
      await fs.rename(temporary, manifestPath);
    } catch (error) {
      await fs.unlink(temporary).catch(() => undefined);
      throw error;
    }
  };

  // 4. first a manifest of everything this run may leave behind (the last files and the new ones), so an export that
  //    stops halfway still owns what it wrote; then write, remove what is gone, and the final manifest
  // the last moment to cancel: from here on the export is written whole, never in part
  options.signal?.throwIfAborted();
  const written = [...files.keys()];
  await fs.mkdir(root, { recursive: true });
  await writeManifest([...new Set([...previous, ...written])]);
  for (const [file, text] of files) {
    const target = path.resolve(root, file);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, text, { encoding: 'utf8' });
  }
  const removed: string[] = [];
  for (const file of previous) {
    if (files.has(file)) continue;
    const target = inside(file);
    if (!target) continue;
    try {
      await fs.unlink(target);
      removed.push(file);
    } catch (error) {
      if (errorCode(error) !== 'ENOENT') throw error;
    }
  }
  // folders that removing files left empty: only below outDir (never outDir itself), never one with anything in it
  // (rmdir refuses those), and never through a link (checked above for every removed file)
  const removedFolders: string[] = [];
  if (fs.rmdir) {
    const candidates = new Set<string>();
    for (const file of removed) {
      const parts = file.split('/');
      for (let n = parts.length - 1; n > 0; n--) candidates.add(parts.slice(0, n).join('/'));
    }
    const deepestFirst = [...candidates].sort((a, b) => b.split('/').length - a.split('/').length || b.localeCompare(a));
    for (const folder of deepestFirst) {
      const target = inside(folder);
      if (!target) continue;
      try {
        await fs.rmdir(target);
        removedFolders.push(folder);
      } catch (error) {
        const code = errorCode(error);
        if (code !== 'ENOTEMPTY' && code !== 'EEXIST' && code !== 'ENOENT') throw error;
      }
    }
  }
  await writeManifest(written);
  return { written, removed, removedFolders };
}
