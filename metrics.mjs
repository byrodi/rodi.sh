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
      // The service may respond today with a dated fallback for one mod.
      const observed = row.snapshot ?? date;
      if (
        typeof observed !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(observed) ||
        !Number.isFinite(Date.parse(observed)) ||
        observed > date
      )
        continue;
      result.set(row.project, { date: observed, downloads: row.value, url: row.url });
    }
  } catch {
    warn('mod.io data unavailable. Using the last dated observations in annotations.json.');
  }
  return result;
}

function annotate(project, latest, prior) {
  const { category, surface, modUrl, observations = {} } = notes.get(project.id) ?? {};
  const result = { ...project };
  if (category) result.category = category;
  if (surface != null) result.surface = surface;
  const cached = prior?.historySource === 'mod.io' && prior.url === project.url ? prior : null;
  const sourceUrl = latest?.url ?? modUrl ?? cached?.sources?.find((s) => s.label === 'mod.io')?.url;
  if (!sourceUrl || !/^https:\/\/mod\.io\/g\/[a-z0-9_-]+\/m\/[a-z0-9_-]+\/?$/i.test(sourceUrl)) return result;

  // Keep the highest cumulative count per UTC day for the same project.
  const series = new Map(Object.entries(observations));
  function record({ date, downloads }) {
    series.set(date, Math.max(series.get(date) ?? 0, downloads));
  }
  for (const entry of cached?.history ?? []) record(entry);
  if (project.historySource === 'mod.io') for (const entry of project.history ?? []) record(entry);
  if (latest) record(latest);
  if (!series.size) return result;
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
    { label: 'mod.io', count, url: sourceUrl },
    ...sources.filter((s) => s.label !== 'mod.io'),
  ];
  return result;
}

export async function withMetrics(feed, { fetch = globalThis.fetch, warn = console.warn, previous } = {}) {
  const latest = await observations(fetch, warn);
  const published = new Map((previous?.projects ?? []).map((project) => [project.id, project]));
  return {
    ...feed,
    projects: feed.projects.map((project) =>
      annotate(project, latest.get(project.id), published.get(project.id)),
    ),
  };
}
