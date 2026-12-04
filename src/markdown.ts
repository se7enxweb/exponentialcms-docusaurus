/**
 * Markdown and frontmatter that Docusaurus 3 reads safely. Docusaurus parses .md and .mdx files with MDX, where { starts
 * a JavaScript expression, < a JSX element, and a line starting with import or export an ES module statement.
 */

import { parseRichText, type RichTextDocument } from '@exponentialcms/richtext';

/** A rich text value: the XML, a RichText field ({ xml }), or a parsed document. */
export type RichTextInput = string | { xml?: string | null } | RichTextDocument | null | undefined;

export function documentOf(value: RichTextInput): RichTextDocument {
  if (value && typeof value === 'object' && 'type' in value && value.type === 'document') return value;
  if (value && typeof value === 'object' && 'xml' in value) return parseRichText(value.xml ?? '');
  return parseRichText(typeof value === 'string' ? value : '');
}

/**
 * Markdown made safe for MDX: outside fenced code, { } and < are escaped, a leading colon is escaped (no admonition),
 * and a line that starts with import or export starts with a character reference instead. Code blocks keep their text.
 *
 *   mdxSafeMarkdown('Use {props} and <Tag>'); // 'Use \\{props\\} and \\<Tag>'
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
      return line
        // an escape pair (\\, \<) stays as it is; a bare brace or < gets a backslash
        .replace(/\\[\s\S]|[{}<]/g, (match) => (match.length === 2 ? match : `\\${match}`))
        // a line starting with colons would open an admonition (:::note)
        .replace(/^(\s*):/, '$1\\:')
        .replace(/^(\s*)(import|export)\b/, (_m, space: string, word: string) => `${space}&#${word.charCodeAt(0)};${word.slice(1)}`);
    })
    .join('\n');
}

const KEY = /^[A-Za-z_][A-Za-z0-9_]*$/;

/** A YAML scalar: a double-quoted string (JSON escapes, plus \u escapes for DEL, the C1 controls, the line separators,
 * the byte order mark and the two noncharacters), a finite number, a boolean or null. */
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
 * A frontmatter block: keys must be identifiers, values scalars (quoted and escaped).
 *
 *   frontmatter({ title: 'A "quoted" title', sidebar_position: 2 }); // '---\ntitle: "A \\"quoted\\" title"\nsidebar_position: 2\n---\n'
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
