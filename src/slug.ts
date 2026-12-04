/**
 * Safe path segments from URL aliases: every segment is lower case ASCII letters, digits, "-", "_" and ".", never
 * "." or "..", never empty, so a slug can go into a permalink or a file name without leaving its directory.
 */

const MAX_SEGMENT = 100;

function safeSegment(segment: string): string {
  let text = segment;
  try {
    text = decodeURIComponent(segment);
  } catch {
    // a broken escape: use the text as it is
  }
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, MAX_SEGMENT)
    .replace(/[-.]+$/g, '');
}

/**
 * The safe slug of a URL alias, or `null` when nothing safe is left. Every segment becomes lower-case ASCII letters,
 * digits, `-`, `_` and `.` (accents dropped, other characters turned into `-`, percent escapes decoded, at most 100
 * characters), never `.` or `..`, never empty; `/` and `\\` both separate segments. So a slug can go into a file name or a
 * permalink without leaving its folder. The root's empty alias, `..` and `%2e%2e` give `null`.
 *
 * @param urlAlias - The URL alias of a location (`urlAlias` of a content).
 * @returns The slug (`showcase/article-test`), or `null`.
 *
 * @example
 * ```ts
 * import { safeSlug } from '@exponentialcms/docusaurus';
 *
 * safeSlug('Showcase/Article Test');  // 'showcase/article-test'
 * safeSlug('Über/Café Crème');        // 'uber/cafe-creme'
 * safeSlug('../../etc/passwd');       // 'etc/passwd'
 * safeSlug('');                       // null: the root
 * ```
 */
export function safeSlug(urlAlias: string | null | undefined): string | null {
  if (typeof urlAlias !== 'string') return null;
  const segments = urlAlias
    .split(/[/\\]+/)
    .map(safeSegment)
    .filter((segment) => segment !== '');
  return segments.length > 0 ? segments.join('/') : null;
}
