/**
 * A handbook in a mock Exponential site: content below node 120 (`handbook`), answered to the walk query of
 * @exponentialcms/query (operation ExponentialWalkChildren) with real cursors, as a site would answer it. Part of the
 * examples, not of the package.
 */
import { mockSite, type MockSite } from './site.js';

/** One content of the mock tree. */
export interface HandbookPage {
  id: number;
  nodeId: number;
  parentNodeId: number;
  name: string;
  urlAlias: string | null;
  classIdentifier: string;
  modified: string;
  /** The stored rich text of the body (ezxmltext). */
  bodyXml?: string;
  priority?: number;
}

/** The demo handbook: a start page, two chapters and a page with tricky text. */
export function demoHandbook(): HandbookPage[] {
  const xml = (inner: string): string => `<?xml version="1.0" encoding="utf-8"?><section xmlns:custom="http://ez.no/namespaces/ezpublish3/custom/">${inner}</section>`;
  return [
    { id: 501, nodeId: 120, parentNodeId: 2, name: 'Handbook', urlAlias: 'handbook', classIdentifier: 'folder', modified: '2026-11-30T10:00:00+00:00', priority: 0 },
    {
      id: 502, nodeId: 121, parentNodeId: 120, name: 'Getting started', urlAlias: 'handbook/getting-started', classIdentifier: 'documentation_page',
      modified: '2026-12-01T09:00:00+00:00', priority: 1,
      bodyXml: xml('<section><header>Install</header><paragraph>Run the installer, then open <link href="https://www.example.com/admin">the administration</link>.</paragraph></section>'),
    },
    {
      id: 503, nodeId: 122, parentNodeId: 120, name: 'Templates {and} <components>', urlAlias: 'handbook/templates-and-components', classIdentifier: 'documentation_page',
      modified: '2026-12-02T09:00:00+00:00', priority: 2,
      bodyXml: xml('<paragraph>Write {props} and &lt;Tag&gt; freely.</paragraph><paragraph>import nothing from here</paragraph><literal>const a = {b};</literal>'),
    },
    {
      id: 504, nodeId: 123, parentNodeId: 122, name: 'Über Caching', urlAlias: 'handbook/templates-and-components/Über Caching', classIdentifier: 'documentation_page',
      modified: '2026-12-03T09:00:00+00:00', priority: 3,
      bodyXml: xml('<paragraph>Pages are cached for <strong>ten</strong> minutes.</paragraph>'),
    },
  ];
}

const encode = (n: number): string => Buffer.from(`exp:${n}`).toString('base64');
const decode = (cursor: string): number => Number(Buffer.from(cursor, 'base64').toString().slice(4));

/** Options of the mock beyond the pages. */
export interface HandbookSiteOptions {
  /** Answer a cursor that is the same as the last one on this page number (a broken server): the walk must throw. */
  repeatCursorOnPage?: number;
  /** Answer 503 to every request from this one on (counting retries): the client gives up, the walk throws. */
  failFromRequest?: number;
}

/**
 * A mock site that answers the walk below any node from the pages, depth-first in path order (the walk's default
 * sort), honouring parentId, depth, classes, first and after.
 */
export function handbookSite(pages: HandbookPage[] = demoHandbook(), options: HandbookSiteOptions = {}): MockSite {
  let page = 0;
  return mockSite({
    operations: {
      ExponentialWalkChildren: (request) => {
        page++;
        if (options.failFromRequest !== undefined && page >= options.failFromRequest) return { status: 503, text: 'Service Unavailable' };
        const v = request.variables ?? {};
        const parentId = Number(v['parentId']);
        const depth = Number(v['depth'] ?? 1);
        const classes = v['classes'] as string[] | undefined;
        const below = (nodeId: number, level: number): HandbookPage[] =>
          level > depth ? [] : pages.filter((p) => p.parentNodeId === nodeId).flatMap((p) => [p, ...below(p.nodeId, level + 1)]);
        if (!pages.some((p) => p.nodeId === parentId) && parentId !== 2) return { data: { children: null } };
        const all = below(parentId, 1).filter((p) => !classes || classes.includes(p.classIdentifier));
        const first = Number(v['first'] ?? 25);
        const start = typeof v['after'] === 'string' ? decode(v['after']) + 1 : 0;
        const slice = all.slice(start, start + first);
        const end = start + slice.length - 1;
        const hasNextPage = start + first < all.length;
        const endCursor = options.repeatCursorOnPage === page && typeof v['after'] === 'string' ? v['after'] : encode(end);
        return {
          data: {
            children: {
              pageInfo: { hasNextPage, endCursor: slice.length > 0 ? endCursor : null },
              nodes: slice.map((p) => ({
                id: p.id,
                remoteId: `remote-${p.id}`,
                modified: p.modified,
                location: { id: p.nodeId },
                name: p.name,
                urlAlias: p.urlAlias,
                classIdentifier: p.classIdentifier,
                priority: p.priority ?? 0,
                body: p.bodyXml === undefined ? null : { xml: p.bodyXml },
              })),
            },
          },
          cacheTags: ['ez-all', `pl${parentId}`],
        };
      },
    },
  });
}
