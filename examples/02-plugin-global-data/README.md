# 02: The plugin and global data

**Shows:** `exponentialDocusaurusPlugin()`, `ExponentialPluginOptions` (`name`, `transform`), `DocusaurusPluginLike`
(`loadContent`, `contentLoaded`), and that a failed walk fails the build.

```bash
npm run build && npm run examples -- 02
```

In `docusaurus.config.js`:

```js
import { exponentialDocusaurusPlugin } from '@exponentialcms/docusaurus';

export default {
  plugins: [
    [exponentialDocusaurusPlugin, { url: 'https://www.example.com', siteaccess: 'site', parentId: 120, selection: 'name' }],
    [exponentialDocusaurusPlugin, { id: 'menu', name: 'exponential-menu', url: 'https://www.example.com', parentId: 120, depth: 3, selection: 'name' }],
  ],
};
```

In a component:

```jsx
import { usePluginData } from '@docusaurus/useGlobalData';

export default function Chapters() {
  const nodes = usePluginData('exponential-docusaurus-plugin');
  return <ul>{nodes.map((n) => <li key={n.id}>{n.name}</li>)}</ul>;
}
```

Global data is written into the built site and shipped to every browser: keep it to what pages show.
