# [rodi.sh](https://rodi.sh/)

Rodion Masalov's portfolio. Every planet is a public GitHub project. Drag to rotate the system and zoom into a planet to read its description, open the repository or see release history.

The renderer lives in [byrodi/universe](https://github.com/byrodi/universe). For your own portfolio, start with the [Universe template](https://github.com/new?template_owner=byrodi&template_name=universe).

## Local preview

With Git and Node.js 22 or newer, run the following commands.

```sh
git clone --recurse-submodules https://github.com/byrodi/rodi.sh.git
cd rodi.sh
node engine/build.mjs --config portfolio.mjs --serve
```

Open [the preview](http://127.0.0.1:4173/) and press Ctrl+C to stop the server. No npm dependencies are required. If the public GitHub API quota is low, set a read-only `GITHUB_TOKEN` in the build environment.

## How the portfolio updates

- [portfolio.mjs](portfolio.mjs) sets the GitHub account, profile, contact links, wordmark and filters. New public, non-archived repositories appear automatically. Forks and the profile README are excluded.
- [annotations.json](annotations.json) preserves the chosen surfaces, categories and dated download observations. A repository does not need an entry.
- [metrics.mjs](metrics.mjs) adds public mod.io counts from [the impact endpoint](https://api.rodi.sh/api/impact). It ignores any duplicate GitHub totals from that endpoint. Each build carries over daily observations from the last published feed. Offline snapshots keep their original dates. If the previous site is unavailable, the build uses the checked-in observations.
- The [Pages workflow](.github/workflows/pages.yml) runs after pushes to main, manually and on an hourly schedule. It publishes only `dist/`. The browser polls the resulting [universe.json](https://rodi.sh/universe.json) once a minute. A failed GitHub build leaves the last deployment live.

The public API runs separately. The Pages workflow does not modify Cloudflare, use the owner's mod.io credentials or publish build-time secrets.

## Maintenance

```sh
git submodule update --init
node --test engine/*.test.mjs *.test.mjs
node engine/build.mjs --config portfolio.mjs
node verify.mjs
```

To update the pinned renderer, check out a reviewed commit in `engine`, run the checks above and commit the updated submodule pointer. The site source and brand belong to Rodion Masalov. The engine is MIT-licensed.
