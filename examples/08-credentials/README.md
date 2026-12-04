# 08: Credentials

**Shows:** `ExponentialWalkOptions` (`client`, `url`, `siteaccess`, `apiKeyEnv`), and the refusals: an `apiKey`
option, an unset or malformed variable name, neither `client` nor `url`.

```bash
npm run build && npm run examples -- 08
```

| You give | The package | When it fails |
|---|---|---|
| `client` | uses it as it is (any `url`, `siteaccess`, `apiKeyEnv` are ignored) | never because of credentials |
| `url` (+ `siteaccess`) | makes an anonymous client | |
| `url` + `apiKeyEnv: 'EXPONENTIAL_API_KEY'` | reads that variable when content loads, signs in with it | loading: variable not set, or not a valid name |
| `apiKey: '...'` | refuses | at once (`exponentialDocusaurusPlugin`) or when called (`writeMarkdownDocs`) |
| none of `client`/`url` | refuses | loading |

Why no `apiKey`: Docusaurus serializes the site configuration, plugin options included, into the bundle every visitor
downloads (`useDocusaurusContext().siteConfig`). A key there would be public.
