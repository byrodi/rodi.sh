# Portfolio terminal

## Prepare the Cloudflare Pages release

Run these commands from the directory containing this file. The worker tests use Node 24. The packager uses Python 3.11 or later.

```sh
node test-analytics.mjs
python package-pages.py
python package-pages.py --verify
```

The resulting `rodi-terminal-pages.zip` contains the terminal entry page, its scripts and stylesheet, and the Pages worker at the archive root. The verification command compares every archive entry with its source. Packaging writes a local archive.

Upload the ZIP to a Cloudflare Pages Direct Upload project, or extract it into a folder and pass that folder to Wrangler. Use a preview deployment first to check the terminal with its preview bindings. [Cloudflare Pages upload methods](https://developers.cloudflare.com/pages/get-started/direct-upload/)

## Owner session

Set the encrypted Pages secret `ADMIN_PASSWORD` to a long random ASCII password. Configure preview and production separately and redeploy after changing bindings. In the terminal, enter `admin` or `sudo` and type the password at the hidden prompt. Escape or Ctrl+C cancels. Successful sign-in changes the prompt to `admin@rodi.sh`. The session expires after 15 minutes. Refreshing the page retains the active session. `logout` returns to the guest prompt.

| Command | Output |
| --- | --- |
| `analytics` | Five leading projects with their metrics |
| `analytics all` | Metrics across the project catalog |
| `analytics <repo>` | Metrics for one repository, for example `analytics dwarf-builds-drg` |
| `integrations` | Project analytics sources and their states |
| `integrations issues` | Sources requiring attention |
| `export json` | Download an owner analytics report |
| `session` | Current session details |

## Analytics sources

- **GitHub.** Stars and forks come from public non-fork repositories. Published release assets, including prerelease assets, supply download counts. One person can download several files. For higher API limits, set a server-only read-only `GITHUB_TOKEN`.
- **mod.io.** Set the encrypted Pages secret `MODIO_API_KEY` for live download and subscriber counts. The worker discovers DRG mods from repository homepages matching `https://mod.io/g/drg/m/<slug>`. Three existing mods have dated owner-provided snapshots for periods when live stats are unavailable.
- **Dwarf Builds Web.** Add a D1 binding named `DWARF_DB` for the existing `dwarfbuilds-db` in the same Cloudflare account. The worker reads aggregates from the current tables. Owner reports include non-banned accounts, visible builds, and distinct authors of currently visible builds published in the last 30 days.
- **Easyappoint and other project APIs.** Each project calculates its own distinct active users over the previous 30 days. Provide an HTTPS endpoint returning `{"activeUsers30d":42}`. Register it in the Pages variable `PROJECT_ANALYTICS`, using the GitHub repository name as its project key. Example configuration follows. Replace the example URL and set its corresponding bearer token as an encrypted Pages secret.

```json
[{
  "project": "easyappoint.online",
  "url": "https://example.org/internal/metrics",
  "tokenBinding": "APPOINT_METRICS_TOKEN"
}]
```

Set `publicActiveUsers` to `true` on an entry to include its positive 30-day active-user count in guest badge selection. The public response contains the aggregate count. Endpoint URLs and bearer tokens stay server-side.

The guest terminal features up to six active projects with positive metrics, including at most three games or mods. Click a badge to open its project. Data sources and available snapshot dates appear on hover. Different projects may share users, so the site reports values per project. The public impact response is cached for up to five minutes. GitHub release totals are cached for one hour.

## Local preview

```sh
wrangler pages dev terminal --ip 127.0.0.1 --binding ADMIN_PASSWORD=local-preview
```

The example password is for the loopback preview. Production uses the encrypted secret configured on Pages.
