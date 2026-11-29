import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { credentials, origin, request } from "./worker.mjs";

const project = "easyappoint.online";
const projectUrl = "https://example.test/metrics";
const env = {
  ADMIN_PASSWORD: "test-password",
  PROJECT_ANALYTICS: JSON.stringify([{ project, url: projectUrl }]),
};

function mockProviders(t) {
  return t.mock.method(globalThis, "fetch", async input => {
    const url = new URL(input);
    if (url.href === projectUrl) {
      return Response.json({ activeUsers30d: 19, privateProperty: "internal data" });
    }
    if (url.origin === "https://g-2475.modapi.io" && url.pathname === "/v1/games/2475/mods") {
      const mod = { name_id: url.searchParams.get("name_id"), stats: { downloads_total: 900, subscribers_total: 250 } };
      return Response.json({ data: [mod] });
    }
    if (url.hostname === "api.github.com" && url.pathname.endsWith("/releases")) {
      return Response.json([{ assets: [{ download_count: 7 }] }, { draft: true, assets: [{ download_count: 5 }] }]);
    }
    if (url.href.startsWith("https://api.github.com/users/byrodi/repos?")) {
      return Response.json([{ name: "test", stargazers_count: 3, forks_count: 1 }]);
    }
    throw new Error("Unexpected provider in fixture");
  });
}

function dwarfDatabase(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec("CREATE TABLE users (steam_id TEXT, banned INT); CREATE TABLE builds (user_id TEXT, created_at INT, hidden INT)");
  db.exec("INSERT INTO users VALUES ('a',0),('b',0),('c',1),('d',0)");
  const now = Date.now();
  const insert = db.prepare("INSERT INTO builds VALUES (?,?,?)");
  for (const build of [["a", now, 0], ["a", now, 0], ["b", 0, 0], ["c", now, 0], ["d", now, 1]]) {
    insert.run(...build);
  }
  return {
    prepare(sql) {
      const query = db.prepare(sql);
      return { first: () => query.get(), bind: (...args) => ({ first: () => query.get(...args) }) };
    },
  };
}

async function impact(bindings = env) {
  const response = await request("/api/impact", bindings);
  assert.equal(response.status, 200);
  return (await response.json()).metrics;
}

async function analytics(bindings) {
  const response = await request("/api/admin", bindings, { headers: credentials });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("Cache-Control"), /no-store/);
  return response.json();
}

test("guest metrics include published downloads and skip private providers", async t => {
  const fetch = mockProviders(t);
  const prepare = t.mock.fn();
  const metrics = await impact({ ...env, DWARF_DB: { prepare } });
  assert.deepEqual(metrics.map(metric => metric.value), [688, 604, 429, 7, 7]);
  assert.ok(metrics.some(metric => metric.source === "GitHub Releases"));
  assert.ok(fetch.mock.calls.every(call => String(call.arguments[0]) !== projectUrl));
  assert.equal(prepare.mock.callCount(), 0);
});

test("explicitly public project API exposes the active-user count", async t => {
  mockProviders(t);
  const config = [{ project, url: projectUrl, publicActiveUsers: true }];
  const metrics = await impact({ ...env, PROJECT_ANALYTICS: JSON.stringify(config) });
  assert.deepEqual(metrics.find(metric => metric.project === project),
    { project, kind: "active", source: "Project API", value: 19 });
});

for (const [mode, bindings] of [
  ["API key", { MODIO_API_KEY: "fixture-api-key" }],
  ["bearer token", { MODIO_TOKEN: "fixture-token" }],
  ["API key when both exist", { MODIO_API_KEY: "fixture-api-key", MODIO_TOKEN: "fixture-token" }],
]) {
  test("live mod.io statistics via " + mode, async t => {
    const fetch = mockProviders(t);
    const metrics = await impact({ ...env, ...bindings });
    assert.deepEqual(metrics.map(metric => metric.value), [900, 900, 900, 7, 7]);
    assert.ok(metrics.every(metric => !metric.snapshot));

    for (const { arguments: [input, options] } of fetch.mock.calls) {
      const url = new URL(input);
      assert.ok(!url.href.includes("fixture-token"));
      if (url.hostname === "g-2475.modapi.io") {
        assert.equal(options.redirect, "manual");
        assert.equal(url.searchParams.get("api_key"), bindings.MODIO_API_KEY ?? null);
        assert.equal(new Headers(options.headers).get("Authorization"),
          bindings.MODIO_API_KEY ? null : "Bearer fixture-token");
      } else {
        assert.ok(!url.href.includes("fixture-api-key"));
        assert.equal(new Headers(options.headers).get("Authorization"), null);
      }
    }
  });
}

test("admin analytics projects D1 aggregates and selected integration fields", async t => {
  mockProviders(t);
  const { projects } = await analytics({ ...env, DWARF_DB: dwarfDatabase(t) });
  const byId = id => projects.find(row => row.project === id);
  assert.deepEqual(byId("dwarf-builds-web").integration.data, { authors: 1, builds: 3, accounts: 3 });
  assert.deepEqual(byId(project).integration.data, { activeUsers30d: 19 });
  assert.equal(byId("test").stars, 3);
});

test("provider outage falls back to public catalog and consistent release snapshots", async t => {
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 503 }));
  const metrics = await impact();
  assert.deepEqual(metrics.map(metric => metric.value), [688, 604, 429, 71]);

  const bundle = await readFile(new URL("../catalog.js", import.meta.url), "utf8");
  const data = await analytics({ ...env, ASSETS: { async fetch(url) {
    assert.equal(url.href, origin + "/catalog.js");
    return new Response(bundle);
  } } });
  assert.equal(data.catalogStatus, "snapshot");
  assert.match(data.catalogSnapshot, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(data.projects.some(row => row.project === "tidebot"));
  assert.ok(data.projects.every(row => !["byrodi", "winget-pkgs"].includes(row.project)));
  const proxy = data.projects.find(row => row.project === "proxyrun-releases");
  const badge = metrics.find(metric => metric.project === proxy.project);
  assert.equal(proxy.downloads, badge.value);
  assert.equal(proxy.releases.data, badge.value);
  assert.equal(proxy.releases.snapshot, badge.snapshot);
  assert.equal(proxy.releases.status, "unavailable");
});

test("missing integrations report their status even without a catalog", async t => {
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 503 }));
  const data = await analytics({ ADMIN_PASSWORD: env.ADMIN_PASSWORD });
  assert.equal(data.catalogStatus, "unavailable");
  assert.equal(data.projects.find(row => row.project === project).integration.status, "not connected");
});
