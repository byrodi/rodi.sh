# rodi.sh

An interactive terminal for exploring Rodion Masalov’s projects, contacts and project analytics.

<img src="media/terminal.png" width="720" alt="The rodi.sh terminal with its pink ASCII logo, four project download counters and clickable commands.">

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

## Build and test

Use Node.js 24 and Python 3.11 or later.

```sh
node test-analytics.mjs
python package-pages.py
python package-pages.py --verify
```

This produces `rodi-terminal-pages.zip` for Cloudflare Pages. The [setup guide](ANALYTICS.md) covers local preview, deployment and analytics integrations.
