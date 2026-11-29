import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {DatabaseSync} from "node:sqlite";
import worker from "./terminal/_worker.js";

const db = new DatabaseSync(":memory:");
db.exec("CREATE TABLE users (steam_id TEXT, banned INT); CREATE TABLE builds (user_id TEXT, created_at INT, hidden INT)");
db.exec("INSERT INTO users VALUES ('a',0),('b',0),('c',1),('d',0)");
const insert = db.prepare("INSERT INTO builds VALUES (?,?,?)");
for (const [id,time,hidden] of [["a",Date.now(),0],["a",Date.now(),0],["b",0,0],["c",Date.now(),0],["d",Date.now(),1]]) insert.run(id,time,hidden);
let d1Reads=0;
const env = {
  ADMIN_PASSWORD:"test-password",
  PROJECT_ANALYTICS:JSON.stringify([{project:"easyappoint.online",url:"https://example.test/metrics"}]),
  DWARF_DB:{prepare(sql) {
    d1Reads++;
    const query=db.prepare(sql);
    return {first:()=>query.get(), bind:(...args)=>({first:()=>query.get(...args)})};
  }}
};
const calls=[];
globalThis.fetch = async url => {
  calls.push(String(url));
  if (String(url).includes("/releases?")) return Response.json([{assets:[{download_count:7}]},{draft:true,assets:[{download_count:5}]}]);
  if (String(url).includes("/repos?")) return Response.json([{name:"test",stargazers_count:3,forks_count:1}]);
  return Response.json({activeUsers30d:19,privateProperty:"never expose"});
};
const request=(path,auth=false,bindings=env)=>worker.fetch(new Request("https://portfolio.test"+path,
  {headers:auth?{Authorization:"Basic "+btoa("admin:test-password")}: {}}),bindings,{});
for (const path of ["/api/admin"]) {
  assert.equal((await request(path)).status,401);
  assert.equal((await request(path,true,{})).status,503);
}
assert.equal(calls.length,0);
const guest=await (await request("/api/impact")).json();
assert.deepEqual(guest.metrics.map(x=>x.value),[688,604,429,7,7]);
assert.ok(guest.metrics.some(x=>x.source==="GitHub Releases"));
assert.ok(!calls.includes("https://example.test/metrics"));
assert.equal(d1Reads,0);
const shared = JSON.parse(env.PROJECT_ANALYTICS);
shared[0].publicActiveUsers = true;
const optIn = await (await request("/api/impact",false,{...env,PROJECT_ANALYTICS:JSON.stringify(shared)})).json();
assert.deepEqual(optIn.metrics.find(m=>m.project===shared[0].project), {project:shared[0].project,kind:"active",source:"Project API",value:19});
const originalFetch = globalThis.fetch;
globalThis.fetch = async url => {
  if (String(url).startsWith("https://api.mod.io/")) {
    const slug = new URL(url).searchParams.get("name_id");
    return Response.json({data:[{name_id:slug,stats:{downloads_total:900,subscribers_total:250}}]});
  }
  return originalFetch(url);
};
const live = await (await request("/api/impact",false,{...env,MODIO_API_KEY:"test"})).json();
assert.deepEqual(live.metrics.map(x=>x.value),[900,900,900,7,7]);
assert.ok(live.metrics.every(x=>!x.snapshot));
globalThis.fetch=originalFetch;
const response=await request("/api/admin",true);
assert.match(response.headers.get("Cache-Control"),/no-store/);
const data=await response.json();
const integration=id=>data.projects.find(p=>p.project===id).integration;
assert.deepEqual(integration("dwarf-builds-web").data,{authors:1,builds:3,accounts:3});
assert.deepEqual(integration("easyappoint.online").data,{activeUsers30d:19});
assert.equal(data.projects.find(p=>p.project==="test").stars,3);
globalThis.fetch=async()=>new Response(null,{status:503});
const partial=await (await request("/api/impact")).json();
assert.deepEqual(partial.metrics.map(x=>x.value),[688,604,429,71]);
const bundle = await readFile(new URL("./terminal/catalog.js",import.meta.url),"utf8");
const offline = {...env,ASSETS:{async fetch(url) {
  assert.equal(url.href,"https://portfolio.test/catalog.js");
  return new Response(bundle);
}}};
const failed=await (await request("/api/admin",true,offline)).json();
assert.equal(failed.catalogStatus,"snapshot");
assert.equal(failed.catalogSnapshot,"2026-11-29");
assert.ok(failed.projects.find(p=>p.project==="tidebot"));
assert.ok(!failed.projects.find(p=>p.project==="byrodi" || p.project==="winget-pkgs"));
const proxy = failed.projects.find(p=>p.project==="proxyrun-releases");
const guestProxy = partial.metrics.find(p=>p.project===proxy.project);
assert.equal(proxy.downloads,guestProxy.value);
assert.equal(proxy.releases.data,guestProxy.value);
assert.equal(proxy.releases.snapshot,guestProxy.snapshot);
assert.equal(proxy.releases.status,"unavailable");
const unavailable=await (await request("/api/admin",true,{ADMIN_PASSWORD:env.ADMIN_PASSWORD})).json();
assert.equal(unavailable.catalogStatus,"unavailable");
assert.equal(unavailable.projects.find(p=>p.project==="easyappoint.online").integration.status,"not connected");
console.log("Analytics checks passed: authorization, public projection, source failure, D1 windows and project integration.");

