# 06: MDX safety

**Shows:** `mdxSafeMarkdown()`, the body of exported docs, and every form of `RichTextInput` (`richText` may return the
XML, a `{ xml }` field, a parsed document, or nothing).

```bash
npm run build && npm run examples -- 06
```

Docusaurus 3 parses `.md` and `.mdx` with MDX, where `{` starts a JavaScript expression, `<` a JSX element, a line
starting with `import`/`export` an ES module statement, and `:::` an admonition. Outside fenced code:

| Input | Output | Renders as |
|---|---|---|
| `{props}` | `\{props\}` | `{props}` |
| `<Tag>` | `\<Tag>` | `<Tag>` |
| `import x` at line start | `&#105;mport x` | `import x` |
| `export x` at line start | `&#101;xport x` | `export x` |
| `:::note` at line start | `\:::note` | `:::note` |
| `\{` (already escaped) | `\{` | `{` |
| inside a fenced block | unchanged | unchanged |

Inline code spans (`` `{x}` ``) keep their text, as fenced blocks do: MDX shows code literally, so a backslash there
would show. The text around them is escaped as usual.
