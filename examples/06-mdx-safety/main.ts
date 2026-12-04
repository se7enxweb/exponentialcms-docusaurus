// Rich text becomes Markdown that MDX cannot run: mdxSafeMarkdown, and the three forms of RichTextInput.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@exponentialcms/client';
import { parseRichText } from '@exponentialcms/richtext';
import { mdxSafeMarkdown, writeMarkdownDocs, type RichTextInput } from '@exponentialcms/docusaurus';
import { handbookSite } from '../_mock/handbook.js';
import { outDir } from '../_mock/out.js';
import { show } from '../_mock/site.js';

// mdxSafeMarkdown on its own
const unsafe = 'Use {props} and <Tag> here\n:::note\nimport x from "y"\nexport const z = 1\n```js\nconst a = {b};\n```';
const safe = mdxSafeMarkdown(unsafe);
show(safe);
assert.equal(
  safe,
  'Use \\{props\\} and \\<Tag> here\n\\:::note\n&#105;mport x from "y"\n&#101;xport const z = 1\n```js\nconst a = {b};\n```',
);
// escapes already there stay single
assert.equal(mdxSafeMarkdown('\\{kept\\}'), '\\{kept\\}');
// inline code keeps its text (MDX shows code literally); the text around it is escaped
assert.equal(mdxSafeMarkdown('`{x}` and {y}'), '`{x}` and \\{y\\}');

// the exporter does it for every body: braces, < and a leading "import" from the editors' text are harmless
const dir = outDir('06');
await writeMarkdownDocs<{ body: { xml: string } | null }>({
  client: createClient({ url: 'https://www.example.com', fetch: handbookSite().fetch }),
  parentId: 120,
  outDir: dir,
  stripPrefix: 'handbook',
  selection: 'name ... on documentation_page { body { xml } }',
  richText: (node) => node.body,
});
const doc = readFileSync(join(dir, 'templates-and-components.md'), 'utf8');
show(doc);
assert.match(doc, /title: "Templates \{and\} <components>"/); // frontmatter is YAML, not MDX: no escaping needed there
assert.match(doc, /Write \\\{props\\\} and \\<Tag\\>/); // toMarkdown escapes < and > itself; mdxSafeMarkdown keeps escape pairs
assert.match(doc, /&#105;mport nothing from here/);
assert.match(doc, /```\nconst a = \{b\};\n```/); // code keeps its text

// RichTextInput: the XML string, a RichText field ({ xml }), or a parsed document all work
const xml = '<section><paragraph>Hello {you}</paragraph></section>';
const forms: RichTextInput[] = [xml, { xml }, parseRichText(xml), null, undefined, { xml: null }];
const bodies = await Promise.all(
  forms.map(async (form, i) => {
    const d = outDir(`06-form-${i}`);
    await writeMarkdownDocs({ client: createClient({ url: 'https://www.example.com', fetch: handbookSite().fetch }), parentId: 120, outDir: d, stripPrefix: 'handbook', selection: 'name', richText: () => form });
    return readFileSync(join(d, 'getting-started.md'), 'utf8').split('---\n')[2]?.trim();
  }),
);
assert.deepEqual(bodies, ['Hello \\{you\\}', 'Hello \\{you\\}', 'Hello \\{you\\}', '', '', '']);
