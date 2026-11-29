# rodi.sh

An interactive terminal for exploring Rodion Masalov’s projects, contacts and project analytics.

<img src=".github/images/terminal.png" width="720" alt="The rodi.sh terminal with its pink ASCII logo, four project download counters and clickable commands.">

## Explore the terminal

Click a project badge to open its details, or type a command and press Enter. Dotted underlines run a command inside the terminal. Solid underlines open external links.

| Command | What you can do |
| --- | --- |
| `projects` | Browse the catalog and open a project. |
| `find <project>` | Search by name or topic. Clicking the command lets you fill in the query. |
| `contact` | Find Rodion on Telegram, Discord and GitHub. |
| `lang` | Choose English, Russian, Spanish, French or German. |
| `help` | See all available commands. |

The catalog follows the public GitHub repositories and picks up screenshots from their READMEs. Project badges show metrics such as release downloads from GitHub or mod.io. The owner can enter `sudo` to inspect data sources and export a report in the same terminal.

## Test and deploy

Run the worker tests from the repository root with Node.js 24.

```sh
node --test "terminal/tests/*.test.mjs"
```

GitHub Actions tests pushes to `main` and publishes the terminal to [rodi.sh](https://rodi.sh) on GitHub Pages. The Cloudflare Pages Worker serves sessions and analytics at `api.rodi.sh`. The production upload excludes the test suite. Configure repository secrets `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` (Cloudflare Pages Edit) and `ADMIN_PASSWORD`. To publish a release, run the workflow on `main` with a version such as `0.1.0`. After the production check passes, the workflow tags that commit and attaches its Pages archive to the release.

## Analytics integrations

| Source | Configuration |
| --- | --- |
| GitHub | Public catalog, stars, forks and release asset downloads. Set the optional Actions secret `ANALYTICS_GITHUB_TOKEN` for a higher API rate limit. |
| mod.io | Set `MODIO_API_KEY` for live mod downloads and subscribers. A mod.io access token can also be supplied as `MODIO_TOKEN`. Known mods have dated fallback counts. |
| Dwarf Builds Web | Bind the existing Cloudflare D1 database as `DWARF_DB` for aggregate counts. |
| Easyappoint | Set `PROJECT_ANALYTICS` to a JSON array of endpoint definitions. Each HTTPS endpoint returns a count such as `{"activeUsers30d":42}`. |

An Easyappoint entry uses the repository name as its key:

```json
[{"project":"easyappoint.online","url":"https://example.org/internal/metrics","tokenBinding":"APPOINT_METRICS_TOKEN","publicActiveUsers":true}]
```

Store the endpoint's bearer token in the Actions secret named `APPOINT_METRICS_TOKEN`. Set `publicActiveUsers` to enable the project's guest badge when its count is positive. In the terminal, sign in with `sudo` and run `integrations issues` to see which sources need attention.
