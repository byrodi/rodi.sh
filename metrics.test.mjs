import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withMetrics } from './metrics.mjs';
import portfolio from './portfolio.mjs';

const project = {
  id: 'dwarf-builds-drg',
  description: 'Unmodified description from GitHub.',
  downloads: 111,
  sources: [{ label: 'GitHub Releases', count: 111 }],
};
const feed = {
  version: 1,
  profile: portfolio.profile,
  projects: [project, { id: 'new-project', downloads: 7 }],
};
const metric = {
  project: project.id,
  source: 'mod.io',
  value: 4300,
  url: 'https://mod.io/g/drg/m/dwarf-builds',
};
function response(metrics, asOf = '2026-12-24T08:00:00Z') {
  return async () => ({ ok: true, json: async () => ({ metrics, asOf }) });
}

test('mod.io counts once, and unrelated projects retain their GitHub data', async () => {
  const mock = response([
    metric,
    metric,
    { ...metric, source: 'GitHub Releases', value: 111 },
    { ...metric, project: 'unknown-project' },
  ]);
  let request;
  const result = await withMetrics(feed, {
    fetch: (...args) => {
      request = args;
      return mock();
    },
  });
  assert.equal(request[0], 'https://api.rodi.sh/api/impact');
  assert.equal(request[1].credentials, 'omit');
  assert.equal(request[1].redirect, 'error');
  assert.equal(request[1].headers, undefined);
  assert.equal(result.projects.length, 2);
  assert.deepEqual(result.projects[1], feed.projects[1]);
  const mod = result.projects[0];
  assert.equal(mod.category, 'Mods');
  assert.equal(mod.surface, 0);
  assert.equal(mod.description, project.description);
  assert.equal(mod.downloads, 4411);
  assert.deepEqual(
    mod.sources.map((s) => s.count),
    [4300, 111],
  );
  assert.equal(mod.historySource, 'mod.io');
  assert.deepEqual(mod.history.at(-1), { date: '2026-12-24', downloads: 4300 });
  assert.deepEqual(await withMetrics(result, { fetch: mock }), result);
  assert.equal(project.downloads, 111);
  assert.equal(project.sources.length, 1);
});

test('same-day updates replace a sample and new mods require no local mapping', async () => {
  const result = await withMetrics(feed, {
    fetch: response(
      [
        { ...metric, value: 4312 },
        { ...metric, project: 'new-project', value: 11 },
      ],
      '2026-12-23T12:00:00Z',
    ),
  });
  const [mod, newcomer] = result.projects;
  assert.equal(mod.history.filter((s) => s.date === '2026-12-23').length, 1);
  assert.equal(mod.history.at(-1).downloads, 4312);
  assert.equal(newcomer.downloads, 18);
  assert.equal(newcomer.sources[0].url, metric.url);
});

test('failed or incomplete responses keep dated observations and never expose error bodies', async () => {
  const offline = await withMetrics(feed, { fetch: response([]) });
  const mod = offline.projects[0];
  assert.equal(mod.downloads, mod.history.at(-1).downloads + 111);
  assert.equal(mod.sources[0].url, metric.url);
  for (const fetch of [
    async () => {
      throw new Error('test failure');
    },
    async () => ({ ok: false }),
    response(null),
    response([metric], 'invalid'),
  ]) {
    const warnings = [];
    assert.deepEqual(await withMetrics(feed, { fetch, warn: (msg) => warnings.push(msg) }), offline);
    assert.equal(warnings.length, 1);
    assert.doesNotMatch(warnings[0], /test failure/);
  }
  assert.deepEqual(
    await withMetrics(feed, {
      fetch: response([
        { ...metric, value: -1 },
        { ...metric, value: 2.5 },
        { ...metric, url: 'https://mod.io.example.org/g/game/m/mod' },
        { ...metric, url: 'https://mod.io/g/game/m/mod?key=ignored' },
      ]),
    }),
    offline,
  );
});

test('an older impact snapshot cannot overwrite a newer recorded count', async () => {
  const name = 'umbra-shadows-drg';
  const fallback = {
    ...metric,
    project: name,
    url: 'https://mod.io/g/drg/m/umbra-shadows',
    value: 604,
    snapshot: '2026-11-29',
  };
  const data = { projects: [{ id: name, downloads: 40 }] };
  const {
    projects: [mod],
  } = await withMetrics(data, { fetch: response([fallback]) });
  assert.equal(mod.downloads, 1408);
  assert.deepEqual(mod.history.at(-1), { date: '2026-12-23', downloads: 1368 });
  assert.equal(mod.history.filter((s) => s.date === '2026-11-29').length, 1);
});

test('previous builds fill gaps without reviving deleted repositories or duplicate downloads', async () => {
  const previous = await withMetrics(feed, { fetch: response([metric]) });
  const output = await withMetrics({ projects: [project] }, { fetch: response([]), previous });
  assert.equal(output.projects.length, 1);
  assert.equal(output.projects[0].downloads, 4411);
  assert.deepEqual(output.projects[0].history.at(-1), { date: '2026-12-24', downloads: 4300 });
});
