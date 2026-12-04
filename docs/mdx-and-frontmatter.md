# MDX safety and frontmatter

**What this is.** Why CMS text can break or even run code in a Docusaurus 3 site, and exactly how
`mdxSafeMarkdown()`, `frontmatter()` and `yamlScalar()` prevent it. **When to use it.** Writing docs from content
yourself, or wondering why an exported file shows `\{` or `&#105;mport`.

Quick example:

```ts
import { frontmatter, mdxSafeMarkdown } from '@exponentialcms/docusaurus';

const doc = frontmatter({ title: 'Templates {and} <components>' }) + '\n' + mdxSafeMarkdown('Write {props} and <Tag>.');
// ---
// title: "Templates {and} <components>"
// ---
//
// Write \{props\} and \<Tag>.
```

## The problem

Docusaurus 3 parses `.md` **and** `.mdx` files with MDX. In MDX:

| Text | MDX reads it as | Effect of CMS text that contains it |
|---|---|---|
| `{ ... }` | a JavaScript expression | a build error, or code that runs in every visitor's browser |
| `<Name ...>` | a JSX element | a build error, or a component rendered with attributes an editor chose |
| `import ...` / `export ...` at line start | an ES module statement | a build error, or code that runs at build time |
| `:::note` at line start | an admonition | layout an editor did not mean |

Editors write prose, and prose contains braces and angle brackets. Without escaping, one paragraph can stop the build;
with an editor who means harm, it can run JavaScript in the site. The exporter escapes every body.

## mdxSafeMarkdown

Outside fenced code blocks (```` ``` ```` and `~~~`, any length of at least three):

| Input | Output | Renders as |
|---|---|---|
| `{` / `}` | `\{` / `\}` | `{` / `}` |
| `<` | `\<` | `<` |
| `\{`, `\<`, `\\` (an escape pair) | unchanged | as before |
| `:` at line start (after spaces) | `\:` | `:` |
| `import` at line start | `&#105;mport` | `import` |
| `export` at line start | `&#101;xport` | `export` |

Inside fenced blocks nothing changes: code keeps its braces. A fence closes with a line of at least as many of the same
character.

Inline code spans keep their text too: `` `{x}` `` stays `` `{x}` ``, since MDX shows code literally. A span opens with
a run of backticks and closes at the next run of the same length on the line (`` ``a ` b`` `` is one span); a run that
never closes is plain text, and a backslash before a backtick makes it plain text.

Worth knowing:

- **Indented code blocks** (four spaces) are not recognized as code and are escaped; MDX does not support them anyway.
- `>` is not escaped: on its own it is harmless in MDX.

## frontmatter and yamlScalar

Frontmatter is YAML, read before MDX, so it needs YAML quoting instead of MDX escaping:

| Value | Written as |
|---|---|
| a string | a double-quoted scalar with JSON escapes (`\"`, `\\`, `\n`, `\u0000`...), plus `\u` escapes for DEL, the C1 controls (U+0080 to U+009F), U+2028, U+2029, U+FEFF, U+FFFE and U+FFFF |
| a finite number | as is (`2`, `1.5`, `-3`) |
| `NaN`, `Infinity` | `TypeError` |
| `true` / `false` / `null` | as is |

So `: `, `#`, `---`, a newline or an invisible separator in a title can never end the block, start a new key, or hide
text. Keys must be identifiers (`[A-Za-z_][A-Za-z0-9_]*`); `sidebar-label` is refused, which also rules out YAML
tricks in keys.

Not supported: arrays and objects. Docusaurus's `tags` and `keywords` lists cannot be written by the exporter; write a
string and post-process, or set tags in a sidebar file.

## Writing docs yourself

The helpers are exported so a script of your own writes docs as safely as the exporter:

```ts
import { writeFile } from 'node:fs/promises';
import { parseRichText, toMarkdown } from '@exponentialcms/richtext';
import { frontmatter, mdxSafeMarkdown, safeSlug } from '@exponentialcms/docusaurus';

const page = { name: 'Release 6.0.15', urlAlias: 'releases/6.0.15', body: { xml: '<section><paragraph>Notes</paragraph></section>' } };
const slug = safeSlug(page.urlAlias) ?? 'release';
const text = frontmatter({ title: page.name, sidebar_label: page.name }) + '\n' + mdxSafeMarkdown(toMarkdown(parseRichText(page.body.xml))) + '\n';
await writeFile(`docs/${slug.replace(/\//g, '-')}.md`, text);
```

Run the body through `mdxSafeMarkdown` **after** rendering, never before: the renderer escapes Markdown, and
`mdxSafeMarkdown` keeps escape pairs, so the two compose.
