import assert from "node:assert/strict";
import test from "node:test";
import { credentials, origin, request } from "./worker.mjs";

const env = { ADMIN_PASSWORD: "test-password" };

test("admin analytics verifies credentials before reading sources", async t => {
  const fetch = t.mock.method(globalThis, "fetch");
  assert.equal((await request("/api/admin", env)).status, 401);
  assert.equal((await request("/api/admin", {}, { headers: credentials })).status, 503);
  assert.equal(fetch.mock.callCount(), 0);
});

test("same-origin login establishes a private session and logout clears its cookie", async () => {
  const post = { method: "POST", headers: { ...credentials, Origin: origin } };
  assert.equal((await request("/api/login", env, { method: "POST", headers: credentials })).status, 403);
  assert.equal((await request("/api/login", env, { method: "POST", headers: { Origin: origin } })).status, 401);

  const login = await request("/api/login", env, post);
  assert.equal(login.status, 204);
  const cookie = login.headers.get("Set-Cookie");
  for (const flag of ["HttpOnly", "Secure", "SameSite=Strict"]) assert.ok(cookie.includes(flag));
  const headers = { Cookie: cookie.split(";")[0] };
  const session = await request("/api/session", env, { headers });
  assert.match(session.headers.get("Cache-Control"), /no-store/);
  assert.ok((await session.json()).expires > Date.now());

  const logout = await request("/api/logout", env, { method: "POST", headers: { ...headers, Origin: origin } });
  assert.equal(logout.status, 204);
  assert.match(logout.headers.get("Set-Cookie"), /rodi_admin=;.*Max-Age=0/);
  assert.equal((await (await request("/api/session", env)).json()).expires, 0);
});

test("the portfolio can establish an API session across subdomains", async () => {
  const api = "https://api.rodi.sh/api";
  const headers = { Origin: "https://rodi.sh", ...credentials };
  const preflight = await request(api + "/login", env, { method: "OPTIONS", headers });
  assert.equal(preflight.status, 204);
  assert.match(preflight.headers.get("Access-Control-Allow-Headers"), /Authorization/i);
  const login = await request(api + "/login", env, { method: "POST", headers });
  assert.equal(login.status, 204);
  assert.equal(login.headers.get("Access-Control-Allow-Origin"), headers.Origin);
  assert.equal(login.headers.get("Access-Control-Allow-Credentials"), "true");
  const cookie = login.headers.get("Set-Cookie").split(";")[0];
  const session = await request(api + "/session", env, { headers: { Origin: headers.Origin, Cookie: cookie } });
  assert.ok((await session.json()).expires > Date.now());
  const foreign = await request(api + "/logout", env, {
    method: "POST", headers: { Origin: "https://example.com", Cookie: cookie }
  });
  assert.equal(foreign.status, 403);
  assert.equal(foreign.headers.get("Access-Control-Allow-Origin"), null);
});
