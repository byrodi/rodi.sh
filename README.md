# rodi.sh

An interactive terminal for exploring Rodion Masalov’s projects, contacts and project analytics.

Type `projects` to browse the catalog, `find` to search, or `contact` to get in touch. Each underlined command also works by click or tap. Use `lang` to change the terminal language. The owner can sign in with `sudo` to inspect analytics and export a report.

## Build and test

Use Node.js 24 and Python 3.11 or later.

```sh
node test-analytics.mjs
python package-pages.py
python package-pages.py --verify
```

The build produces `rodi-terminal-pages.zip` for Cloudflare Pages. The worker reads public GitHub data and any configured analytics sources. See the [setup guide](ANALYTICS.md) for local preview, owner authentication and deployment.
