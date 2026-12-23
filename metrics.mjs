import { readFile } from 'node:fs/promises';

const notes = new Map(
  Object.entries(JSON.parse(await readFile(new URL('./annotations.json', import.meta.url), 'utf8'))),
);
const endpoint = 'https://api.rodi.sh/api/impact';

// Only mod.io contributes additional downloads. GitHub counts come from the engine.
async function observations(fetch, warn) {
  const result = new Map();
  try {
    const response = await fetch(endpoint, {
      credentials: 'omit',
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error('Impact request failed');
    const data = await response.json();
    if (!Array.isArray(data.metrics) || typeof data.asOf !== 'string') throw new Error('Invalid impact data');
    const date = new Date(data.asOf).toISOString().slice(0, 10);
    for (const row of data.metrics) {
      if (row?.source !== 'mod.io' || !Number.isSafeInteger(row.value) || row.value < 0) continue;
      if (typeof row.project !== 'string' || result.has(row.project)) continue;
      if (!/^https:\/\/mod\.io\/g\/[a-z0-9_-]+\/m\/[a-z0-9_-]+\/?$/i.test(row.url)) continue;
      result.set(row.project, { date, downloads: row.value, url: row.url });
    }
  } catch {
    warn('mod.io data unavailable. Using the last dated observations in annotations.json.');
  }
  return result;
}

function annotate(project, latest) {
  const { category, surface, modUrl, observations = {} } = notes.get(project.id) ?? {};
  const result = { ...project };
  if (category) result.category = category;
  if (surface != null) result.surface = surface;
  if (!modUrl && !latest) return result;

  // A second build on the same UTC day replaces that day's sample.
  const series = new Map(Object.entries(observations));
  if (project.historySource === 'mod.io') {
    for (const entry of project.history ?? []) series.set(entry.date, entry.downloads);
  }
  if (latest) series.set(latest.date, latest.downloads);
  result.historySource = 'mod.io';
  result.history = [...series]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, downloads]) => ({ date, downloads }));

  const sources = project.sources ?? [];
  const previous = sources.filter((s) => s.label === 'mod.io').reduce((n, s) => n + s.count, 0);
  const count = result.history.at(-1).downloads;
  const total = project.downloads ?? sources.reduce((n, s) => n + s.count, 0);
  result.downloads = total - previous + count;
  result.sources = [
    { label: 'mod.io', count, url: latest?.url ?? modUrl },
    ...sources.filter((s) => s.label !== 'mod.io'),
  ];
  return result;
}

export async function withMetrics(feed, { fetch = globalThis.fetch, warn = console.warn } = {}) {
  const latest = await observations(fetch, warn);
  return {
    ...feed,
    projects: feed.projects.map((project) => annotate(project, latest.get(project.id))),
  };
}
