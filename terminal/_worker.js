const owner = "byrodi";
const proxy = "proxyrun-releases";
const dwarf = "dwarf-builds-web";
const easy = "easyappoint.online";
const privateHeaders = {"Cache-Control":"private, no-store", "X-Content-Type-Options":"nosniff"};
const json = (value, status = 200) => Response.json(value, {status, headers:privateHeaders});

async function github(path, env) {
  const headers = {"User-Agent":"rodi-portfolio", Accept:"application/vnd.github+json"};
  if (env.GITHUB_TOKEN) headers.Authorization = "Bearer " + env.GITHUB_TOKEN;
  const items = [];
  for (let page = 1; ; page++) {
    const response = await fetch("https://api.github.com/" + path + "?per_page=100&page=" + page,
      {headers, signal:AbortSignal.timeout(6000)});
    if (!response.ok) throw Error("GitHub unavailable");
    const batch = await response.json();
    items.push(...batch);
    if (batch.length < 100) return items;
  }
}

function count(value) {
  if (!Number.isSafeInteger(value) || value < 0) throw Error("Invalid count");
  return value;
}

async function readSource(name, connected, read) {
  if (!connected) return {name, status:"not connected"};
  try { return {name, status:"ok", data:await read()}; }
  catch { return {name, status:"unavailable"}; }
}

async function projectSources(env, admin) {
  let configs;
  try {
    configs = JSON.parse(env.PROJECT_ANALYTICS || "[]");
    if (!Array.isArray(configs)) throw Error();
    for (const config of configs) {
      if (typeof config?.project !== "string" || !/^[a-z0-9_.-]+$/i.test(config.project) || [proxy,dwarf].includes(config.project)) throw Error();
    }
    if (new Set(configs.map(c => c.project)).size !== configs.length) throw Error();
  } catch { return {status:"invalid PROJECT_ANALYTICS", rows:[]}; }
  if (!configs.some(c => c.project === easy)) configs.push({project:easy});
  const visible = admin ? configs : configs.filter(c=>c.publicActiveUsers === true);
  const rows = await Promise.all(visible.map(async config => {
    const source = await readSource("Project API", config.url, async () => {
      const url = new URL(config.url);
      if (url.protocol !== "https:") throw Error("HTTPS required");
      const headers = env[config.tokenBinding] ? {Authorization:"Bearer " + env[config.tokenBinding]} : {};
      const response = await fetch(url,{headers,redirect:"manual",signal:AbortSignal.timeout(6000)});
      if (!response.ok) throw Error("Source unavailable");
      const data = await response.json();
      return {activeUsers30d:count(data.activeUsers30d)};
    });
    return {project:config.project,source};
  }));
  return {status:"ok",rows};
}

// Owner-provided mod.io export, received 2026-11-29. Used only when live reads are unavailable.
const modSnapshot = {
  "dwarf-builds-drg":["dwarf-builds",688,248],
  "umbra-shadows-drg":["umbra-shadows",604,225],
  "smart-laser-pointer-drg":["smart-laser-pointer",429,282]
};

function catalogRows(repos) {
  return repos.filter(r=>!r.fork && !r.private && r.name !== owner)
    .map(r=>({project:r.name, homepage:r.homepage, stars:count(r.stargazers_count), forks:count(r.forks_count)}));
}

async function loadCatalog(env, origin) {
  const live = await readSource("GitHub",true,async () =>
    catalogRows(await github("users/"+owner+"/repos",env)));
  if (live.status === "ok") return live;
  try {
    const response = await env.ASSETS.fetch(new URL("/catalog.js",origin));
    if (!response.ok) return live;
    // The terminal ships the public JSON snapshot as one classic-script declaration.
    const match = /^\s*const bundledCatalog\s*=\s*(\{[\s\S]*\});\s*$/.exec(await response.text());
    if (!match) return live;
    const saved = JSON.parse(match[1]);
    const snapshot = new Date(count(saved.saved)).toISOString().slice(0,10);
    return {name:"GitHub",status:"snapshot",snapshot,data:catalogRows(saved.repos)};
  } catch { return live; }
}

async function distribution(repos, env) {
  const rows = [];
  const known = new Map(repos.map(r => [r.project,r]));
  for (const project of [proxy,...Object.keys(modSnapshot)]) {
    if (!known.has(project)) known.set(project,{project});
  }
  const pending = [...known.values()];
  async function readProjects() {
    while (pending.length) {
      const {project,homepage} = pending.shift();
      const releases = await readSource("GitHub Releases",true,async () => {
        const key = "https://api.github.com/repos/"+owner+"/"+project+"/releases?portfolio-count=v1";
        const cache = globalThis.caches?.default;
        const hit = await cache?.match(key);
        if (hit) return count(await hit.json());
        const list = await github("repos/"+owner+"/"+project+"/releases",env);
        const total = list.filter(r=>!r.draft).reduce((sum,r)=>sum+r.assets.reduce((n,a)=>n+count(a.download_count),0),0);
        if (cache) await cache.put(key,Response.json(total,{headers:{"Cache-Control":"public, max-age=3600"}}));
        return total;
      });
      if (project === proxy && releases.status !== "ok") {
        releases.data = 71;
        releases.snapshot = "2026-11-29";
      }
      const saved = modSnapshot[project];
      const slug = /^https:\/\/mod\.io\/g\/drg\/m\/([\w-]+)\/?$/.exec(homepage || "")?.[1] || saved?.[0];
      let mod;
      if (slug) {
        mod = await readSource("mod.io", env.MODIO_API_KEY || env.MODIO_TOKEN, async () => {
          const url = new URL("https://g-2475.modapi.io/v1/games/2475/mods");
          url.searchParams.set("name_id", slug);
          const headers = {Accept: "application/json"};
          if (env.MODIO_API_KEY) url.searchParams.set("api_key", env.MODIO_API_KEY);
          else headers.Authorization = "Bearer " + env.MODIO_TOKEN;
          const res = await fetch(url, {headers, redirect: "manual", signal: AbortSignal.timeout(6000)});
          if (!res.ok) throw Error();
          const match = (await res.json()).data.find(m=>m.name_id===slug);
          return {downloads:count(match.stats.downloads_total), subscribers:count(match.stats.subscribers_total)};
        });
        if (mod.status !== "ok" && saved) {
          mod.snapshot = "2026-11-29";
          mod.data = {downloads:saved[1],subscribers:saved[2]};
        }
        mod.url = "https://mod.io/g/drg/m/"+slug;
      }
      rows.push({project,releases,mod});
    }
  }
  await Promise.all(Array.from({length:4},readProjects));
  return rows;
}

async function collect(env, admin, origin) {
  const [builds, repos, custom] = await Promise.all([
    readSource("Cloudflare D1", admin && env.DWARF_DB, async () => {
      const row = await env.DWARF_DB.prepare(`SELECT COUNT(*) AS builds,
        COUNT(DISTINCT CASE WHEN b.created_at >= ? THEN b.user_id END) AS authors FROM builds b JOIN users u ON u.steam_id=b.user_id
        WHERE b.hidden=0 AND u.banned=0`).bind(Date.now() - 30*86400000).first();
      const data = {builds:count(row.builds), authors:count(row.authors)};
      data.accounts = count((await env.DWARF_DB.prepare("SELECT COUNT(*) AS n FROM users WHERE banned=0").first()).n);
      return data;
    }),
    loadCatalog(env,origin),
    projectSources(env, admin)
  ]);
  const asOf = new Date().toISOString();
  const sources = await distribution(repos.data || [],env);
  const metrics = [];
  for (const {project,releases,mod} of sources) {
    const gh = releases.data || 0;
    if (mod?.data?.downloads && mod.data.downloads >= gh) {
      metrics.push({project,value:mod.data.downloads,source:"mod.io",url:mod.url,snapshot:mod.snapshot});
    } else if (gh) {
      metrics.push({project,value:gh,snapshot:releases.snapshot,source:"GitHub Releases",url:"https://github.com/"+owner+"/"+project+"/releases"});
    }
  }
  metrics.sort((a,b)=>b.value-a.value || a.project.localeCompare(b.project));
  if (!admin) {
    for (const {project,source} of custom.rows) {
      if (source.data?.activeUsers30d > 0) {
        const previous = metrics.findIndex(m=>m.project===project);
        if (previous >= 0) metrics.splice(previous,1);
        metrics.push({project,kind:"active",source:"Project API",value:source.data.activeUsers30d});
      }
    }
    return {asOf,metrics};
  }
  const rows = new Map((repos.data || []).map(r => [r.project,r]));
  function attach(id, source) {
    const row = rows.get(id) || {project:id};
    row.integration = source;
    rows.set(id,row);
  }
  for (const item of sources) {
    const row = rows.get(item.project) || {project:item.project};
    row.releases = item.releases;
    row.mod = item.mod;
    row.downloads = Math.max(item.releases.data || 0,item.mod?.data?.downloads || 0);
    rows.set(item.project,row);
  }
  attach(dwarf,builds); 
  for (const row of custom.rows) attach(row.project,row.source);
  return {asOf, catalogStatus:repos.status, catalogSnapshot:repos.snapshot, integrationStatus:custom.status, projects:[...rows.values()].sort((a,b)=>(b.downloads||0) - (a.downloads||0) || (b.stars||0) - (a.stars||0) || a.project.localeCompare(b.project))};
}

async function authorized(request, env) {
  const header = request.headers.get("Authorization") || "";
  if (!header.startsWith("Basic ")) return false;
  let credentials;
  try { credentials = atob(header.slice(6)); } catch { return false; }
  const hash = str => crypto.subtle.digest("SHA-256",new TextEncoder().encode(str));
  const [actual, expected] = await Promise.all([hash(credentials), hash("admin:" + env.ADMIN_PASSWORD)]);
  const a = new Uint8Array(actual), b = new Uint8Array(expected);
  let difference = 0;
  for (let i=0;i<a.length;i++) difference |= a[i]^b[i];
  return difference === 0;
}

async function sessionSignature(secret, expiry) {
  const bytes = new TextEncoder();
  const key = await crypto.subtle.importKey("raw",bytes.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const signature = await crypto.subtle.sign("HMAC",key,bytes.encode("portfolio-admin:"+expiry));
  return btoa(String.fromCharCode(...new Uint8Array(signature)));
}

async function hasSession(request, secret) {
  const cookie = /(?:^|; *)rodi_admin=(\d+)\.([^;]+)/.exec(request.headers.get("Cookie") || "");
  if (!cookie || Number(cookie[1]) <= Date.now()) return 0;
  return cookie[2] === await sessionSignature(secret,cookie[1]) ? Number(cookie[1]) : 0;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const portfolio = url.origin === "https://api.rodi.sh" &&
      request.headers.get("Origin") === "https://rodi.sh";
    if (!portfolio || !url.pathname.startsWith("/api/")) return handleRequest(request, env, ctx);
    const response = request.method === "OPTIONS"
      ? new Response(null, {status:204})
      : await handleRequest(request, env, ctx, true);
    const result = new Response(response.body, response);
    result.headers.set("Access-Control-Allow-Origin","https://rodi.sh");
    result.headers.set("Access-Control-Allow-Credentials","true");
    result.headers.set("Access-Control-Allow-Methods","GET, POST, OPTIONS");
    result.headers.set("Access-Control-Allow-Headers","Authorization, Content-Type");
    result.headers.append("Vary","Origin");
    return result;
  }
};

async function handleRequest(request, env, ctx, portfolio = false) {
    const url = new URL(request.url);
    if (url.pathname === "/api/login") {
      if (request.method !== "POST" || (!portfolio && request.headers.get("Origin") !== url.origin)) return json({},403);
      if (!env.ADMIN_PASSWORD) return json({},503);
      if (!await authorized(request,env)) return json({},401);
      const expiry = String(Date.now()+15*60000);
      const signature = await sessionSignature(env.ADMIN_PASSWORD,expiry);
      return new Response(null,{status:204,headers:{...privateHeaders,
        "Set-Cookie":"rodi_admin="+expiry+"."+signature+"; HttpOnly; SameSite=Strict; Path=/"+(url.protocol==="https:"?"; Secure":"")}});
    }
    if (["/admin","/admin/","/dashboard.html"].includes(url.pathname)) return Response.redirect(url.origin+"/?admin",302);
    if (url.pathname === "/api/session") return json({expires:env.ADMIN_PASSWORD ? await hasSession(request,env.ADMIN_PASSWORD) : 0});
    if (url.pathname === "/api/logout") {
      if (request.method !== "POST" || (!portfolio && request.headers.get("Origin") !== url.origin)) return json({},403);
      return new Response(null,{status:204,headers:{...privateHeaders,"Set-Cookie":"rodi_admin=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0"}});
    }
    const admin = url.pathname === "/api/admin";
    if (!admin && url.pathname !== "/api/impact") return env.ASSETS.fetch(request);
    if (request.method !== "GET") return json({error:"Method not allowed"},405);
    if (admin) {
      if (!env.ADMIN_PASSWORD) return json({error:"Owner access requires the ADMIN_PASSWORD secret."},503);
      const access = await hasSession(request,env.ADMIN_PASSWORD) || await authorized(request,env);
      if (!access) return json({},401);
      return json(await collect(env,true,url.origin));
    }
    const key = new Request(url.origin + "/api/impact?v=7");
    const cache = globalThis.caches?.default;
    const hit = await cache?.match(key);
    if (hit) return hit;
    const data = await collect(env,false,url.origin);
    const response = Response.json(data,{headers:{"Cache-Control":data.metrics.length ? "public, max-age=300" : "no-store"}});
    if (cache && data.metrics.length) ctx.waitUntil(cache.put(key,response.clone()));
    return response;
}
