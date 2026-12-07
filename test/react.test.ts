import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ExpImage, RichText, safeImageUrl, type ImageValue } from '../src/react.js';

test('RichText of /react renders elements, never markup from the content, and drops unsafe links', () => {
  const xml =
    '<section><header>Title</header><paragraph>Hello {props.x} &lt;script&gt;alert(1)&lt;/script&gt; <link href="javascript:alert(1)">bad</link> ' +
    '<link node_id="60">about</link> <link href="https://exponential.earth/" target="_blank">ext</link></paragraph></section>';
  const html = renderToStaticMarkup(createElement(RichText, { xml, headingOffset: 1, resolveLink: (l) => (l.nodeId ? `/docs/node-${l.nodeId}` : undefined) }));
  assert.equal(
    html,
    '<h2>Title</h2><p>Hello {props.x} &lt;script&gt;alert(1)&lt;/script&gt; bad <a href="/docs/node-60">about</a> <a href="https://exponential.earth/" target="_blank" rel="noopener noreferrer">ext</a></p>',
  );
});

test('ExpImage of /react renders an alias with size, srcset, sizes and lazy loading; unsafe addresses render nothing', () => {
  const image: ImageValue = {
    alt: 'Harbour',
    variations: [
      { alias: 'i480', url: '/h-480.jpg', width: 480, height: 320 },
      { alias: 'i1200', url: '/h-1200.jpg', width: 1200, height: 800 },
      { alias: 'bad', url: 'javascript:alert(1)', width: 10, height: 10 },
    ],
  };
  assert.equal(
    renderToStaticMarkup(createElement(ExpImage, { image, alias: 'i1200', srcSetAliases: ['i480', 'i1200', 'bad'], sizes: '100vw' })),
    '<img src="/h-1200.jpg" width="1200" height="800" alt="Harbour" srcSet="/h-480.jpg 480w, /h-1200.jpg 1200w" sizes="100vw" loading="lazy" decoding="async"/>',
  );
  assert.equal(renderToStaticMarkup(createElement(ExpImage, { image, alias: 'bad' })), '');
  assert.equal(safeImageUrl('data:image/png;base64,AAAA'), null);
});
