<a href="https://rodi.sh/"><img src=".github/images/orbit.jpg" width="100%" alt="rodi.sh — pink and violet planets orbit the wordmark"></a>

<p align="center">
  <strong><a href="https://rodi.sh/">Explore the solar system ↗</a></strong> &nbsp; · &nbsp;
  <a href="https://github.com/byrodi/universe">Universe engine</a> &nbsp; · &nbsp;
  <a href="https://github.com/new?template_owner=byrodi&amp;template_name=universe">Build your own</a>
</p>

I'm Rodion Masalov. I make games, mods and developer tools. I built this solar system so you can fly between them. Each planet is one of my GitHub projects.

<a href="https://rodi.sh/"><picture><source media="(prefers-reduced-motion: reduce)" srcset=".github/images/system.webp"><img src=".github/images/flight.webp" width="100%" alt="Flying from the full portfolio to Dwarf Builds, viewing its downloads and releases, then returning to the system"></picture></a>

Drag to rotate. Scroll or pinch over a planet to read about the project. Zoom out to return, or open **Project history** to see how the system grew.

## Pick a planet

<p align="center">
  <a href="https://rodi.sh/#project=dwarf-builds-drg"><img width="32%" src=".github/images/dwarf-builds-drg.jpg" alt="Dwarf Builds — share your team's Deep Rock Galactic loadouts"></a>
  <a href="https://rodi.sh/#project=swarm-it"><img width="32%" src=".github/images/swarm-it.jpg" alt="Swarm It! — track parallel coding sessions on a pixel-art map"></a>
  <a href="https://rodi.sh/#project=umbra-shadows-drg"><img width="32%" src=".github/images/umbra-shadows-drg.jpg" alt="Umbra Shadows — give flares and headlamps soft shadows in Deep Rock Galactic"></a>
</p>

Look closely at Dwarf Builds. Its rings trace the project's releases, and the small moon beside it represents a fork. The same rules apply across the system.

| What you see | What it measures |
| --- | --- |
| Planet size | Downloads, pull requests, stars, forks and releases. A logarithmic scale keeps small projects visible. |
| Rings | One per release, up to 12 visible rings. |
| Moons | One per fork, up to 5 visible moons. |

## How the map stays current

Every hour, [GitHub Actions](.github/workflows/pages.yml) collects my public repositories and publishes [universe.json](https://rodi.sh/universe.json). A new project gets a planet automatically. Forks, archived repositories and my profile README stay off the map.

The [download adapter](metrics.mjs) adds mod.io downloads from [my public API](https://api.rodi.sh/api/impact) to GitHub release downloads. It preserves the date of each observation so a stale reading can't replace a newer one. The browser checks the published feed once a minute.

<details>
<summary><strong>Run this portfolio locally</strong></summary>

Use Git and Node.js 22 or newer. The renderer is pinned as a Git submodule.

```sh
git clone --recurse-submodules https://github.com/byrodi/rodi.sh.git
cd rodi.sh
node engine/build.mjs --config portfolio.mjs --serve
```

Open [the local preview](http://127.0.0.1:4173/). Press Ctrl+C to stop the server. No npm install is needed. If GitHub limits public requests, set a read-only `GITHUB_TOKEN` in the build environment.

[portfolio.mjs](portfolio.mjs) sets the profile, wordmark and filters. [annotations.json](annotations.json) stores custom surfaces, categories and dated observations. New repositories work without an entry.

</details>

<details>
<summary><strong>Test and update the renderer</strong></summary>

```sh
git submodule update --init
node --test engine/*.test.mjs *.test.mjs
node engine/build.mjs --config portfolio.mjs
node verify.mjs
```

To upgrade, check out a reviewed commit in `engine`, rerun the tests and build, then commit the updated submodule pointer. Pages publishes only `dist/`. The public API runs separately.

</details>

---

The [Universe engine](https://github.com/byrodi/universe) is available under MIT. This site's [source and branding](LICENSE) belong to Rodion Masalov.

<p align="right">
  <a href="https://github.com/byrodi"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/images/mark-dark.svg"><img src=".github/images/mark-light.svg" alt="by rodi." height="28"></picture></a>
</p>
