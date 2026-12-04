/**
 * Markdown and frontmatter that Docusaurus 3 reads safely. Docusaurus parses .md and .mdx files with MDX, where { starts
 * a JavaScript expression, < a JSX element, and a line starting with import or export an ES module statement.
 */

import { parseRichText, type RichTextDocument } from '@exponentialcms/richtext';

/**
 * A rich text value as `richText` of the exporter may return it: the stored XML of an `ezxmltext` field, a
 * `RichText` field as the API answers it (`{ xml }`), a document parsed with `parseRichText()`, or nothing (an empty
 * body).
 *
 * @example
 * ```ts
 * import type { RichTextInput } from '@exponentialcms/docusaurus';
 *
 * const fromXml: RichTextInput = '<section><paragraph>Hello</paragraph></section>';
 * const fromField: RichTextInput = { xml: '<section><paragraph>Hello</paragraph></section>' };
 * const empty: RichTextInput = null;
 * ```
 */
export type RichTextInput = string | { xml?: string | null } | RichTextDocument | null | undefined;

export function documentOf(value: RichTextInput): RichTextDocument {
  if (value && typeof value === 'object' && 'type' in value && value.type === 'document') return value;
  if (value && typeof value === 'object' && 'xml' in value) return parseRichText(value.xml ?? '');
  return parseRichText(typeof value === 'string' ? value : '');
}

/** An escape pair (a backslash and the next character) stays as it is; a bare brace or `<` gets a backslash. */
function escapeText(text: string): string {
  return text.replace(/\\[\s\S]|[{}<]/g, (match) => (match.length === 2 ? match : `\\${match}`));
}

/**
 * Escapes a line of text but not its inline code spans (CommonMark: a run of n backticks opens a span that the next run
 * of exactly n backticks closes; a backslash before a backtick makes it plain text).
 */
function escapeOutsideCode(line: string): string {
  let out = '';
  let text = '';
  let i = 0;
  while (i < line.length) {
    const char = line[i] as string;
    if (char === '\\' && i + 1 < line.length) {
      text += line.slice(i, i + 2);
      i += 2;
      continue;
    }
    if (char !== '`') {
      text += char;
      i++;
      continue;
    }
    let run = 1;
    while (line[i + run] === '`') run++;
    // the closing run: exactly as long, not part of a longer run
    let close = -1;
    for (let j = i + run; j < line.length; ) {
      if (line[j] !== '`') {
        j++;
        continue;
      }
      let other = 1;
      while (line[j + other] === '`') other++;
      if (other === run) {
        close = j;
        break;
      }
      j += other;
    }
    if (close < 0) {
      text += line.slice(i, i + run);
      i += run;
      continue;
    }
    out += escapeText(text) + line.slice(i, close + run);
    text = '';
    i = close + run;
  }
  return out + escapeText(text);
}

/**
 * Markdown made safe for MDX, which Docusaurus 3 uses for `.md` and `.mdx` files. Outside fenced code blocks, `{`,
 * `}` and `<` get a backslash (an escape pair that is already there stays as it is), a colon at the start of a line is
 * escaped (no `:::` admonition), and a line starting with `import` or `export` starts with a character reference
 * (`&#105;mport`). Fenced code blocks and inline code spans keep their text: MDX shows code literally, so a backslash
 * there would be shown as well. Indented (four-space) code is escaped like text, because MDX does not read indented
 * lines as code. A backtick run that never closes on its line is plain text and is escaped.
 *
 * @param markdown - Markdown text.
 * @returns The same text, safe to put into a doc.
 *
 * @example
 * ```ts
 * import { mdxSafeMarkdown } from '@exponentialcms/docusaurus';
 *
 * mdxSafeMarkdown('Use {props} and <Tag>');  // 'Use \\{props\\} and \\<Tag>'
 * mdxSafeMarkdown('import x from "y"');      // '&#105;mport x from "y"'
 * ```
 */
export function mdxSafeMarkdown(markdown: string): string {
  let fence: string | null = null;
  return markdown
    .split('\n')
    .map((line) => {
      const opener = /^\s*(`{3,}|~{3,})/.exec(line);
      if (fence === null && opener?.[1]) {
        fence = opener[1];
        return line;
      }
      if (fence !== null) {
        const trimmed = line.trim();
        if (trimmed.length >= fence.length && [...trimmed].every((char) => char === fence?.[0])) fence = null;
        return line;
      }
      return escapeOutsideCode(line)
        // a line starting with colons would open an admonition (:::note)
        .replace(/^(\s*):/, '$1\\:')
        .replace(/^(\s*)(import|export)\b/, (_m, space: string, word: string) => `${space}&#${word.charCodeAt(0)};${word.slice(1)}`);
    })
    .join('\n');
}

const KEY = /^[A-Za-z_][A-Za-z0-9_]*$/;

/**
 * A YAML scalar for a frontmatter value: a string as a double-quoted scalar (JSON escapes, plus `\\u` escapes for
 * DEL, the C1 controls, U+2028, U+2029, U+FEFF, U+FFFE and U+FFFF), a finite number, `true`/`false`, or `null`.
 *
 * @param value - The value.
 * @throws TypeError for a number that is not finite.
 *
 * @example
 * ```ts
 * import { yamlScalar } from '@exponentialcms/docusaurus';
 *
 * yamlScalar('a: b # c');  // '"a: b # c"'
 * yamlScalar(2);           // '2'
 * yamlScalar(null);        // 'null'
 * ```
 */
export function yamlScalar(value: string | number | boolean | null): string {
  if (value === null) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new TypeError('A frontmatter number must be finite');
    return String(value);
  }
  return JSON.stringify(value).replace(/[\u007f-\u009f\u2028\u2029\ufeff\ufffe\uffff]/g, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`);
}

/**
 * A frontmatter block (`---` lines) from keys and scalar values, each value written by {@link yamlScalar}. Keys must be
 * identifiers (`sidebar_position`, not `sidebar-position`); arrays and objects are not allowed.
 *
 * @param values - The keys and values, in order.
 * @throws TypeError for a key that is not an identifier, or a number that is not finite.
 *
 * @example
 * ```ts
 * import { frontmatter } from '@exponentialcms/docusaurus';
 *
 * frontmatter({ title: 'A "quoted" title', sidebar_position: 2 });
 * // '---\ntitle: "A \\"quoted\\" title"\nsidebar_position: 2\n---\n'
 * ```
 */
export function frontmatter(values: Record<string, string | number | boolean | null>): string {
  const lines = ['---'];
  for (const [key, value] of Object.entries(values)) {
    if (!KEY.test(key)) throw new TypeError(`${key} is not a frontmatter key`);
    lines.push(`${key}: ${yamlScalar(value)}`);
  }
  lines.push('---', '');
  return lines.join('\n');
}
