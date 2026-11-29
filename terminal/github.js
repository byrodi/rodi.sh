const catalogKey = "rodi.github.public.v1";
const ttl = 60 * 60 * 1000;
const localDetails = new Map(projects.map(p => [p.id, p]));
let catalog = bundledCatalog;
let source = "bundle";
let updating;
function readSetting(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function saveSetting(key, value) {
  try { localStorage.setItem(key, value); } catch { /* Private sessions can run in memory. */ }
}
function validCatalog(data) {
  return data && Number.isFinite(data.saved) && Array.isArray(data.repos)
    && data.repos.every(r => typeof r?.name === "string" && /^[\w.-]+$/.test(r.name));
}
try {
  const cache = JSON.parse(readSetting(catalogKey));
  if (validCatalog(cache)) { catalog = cache; source = "cache"; }
} catch { /* Use the bundled snapshot. */ }
async function updateCatalog(force = false) {
  if (updating) return updating;
  if (!force && source !== "bundle" && Date.now() - catalog.saved < ttl) return;
  updating = (async () => {
    const repos = [];
    for (let page = 1; ; page++) {
      const response = await fetch("https://api.github.com/users/byrodi/repos?per_page=100&page=" + page, {signal: AbortSignal.timeout(8000)});
      if (!response.ok) throw Error(String(response.status));
      const batch = await response.json();
      if (!Array.isArray(batch)) throw Error("Invalid response");
      for (const r of batch) {
        const {name, description, homepage, topics, archived, fork, pushed_at, stargazers_count, forks_count} = r;
        repos.push({name, description, homepage, topics, archived, fork, pushed_at, stargazers_count, forks_count});
      }
      if (batch.length < 100) break;
    }
    const next = {repos, saved:Date.now()};
    if (!validCatalog(next)) throw Error("Invalid catalog");
    catalog = next;
    source = "live";
    saveSetting(catalogKey, JSON.stringify(next));
  })().catch(() => {source = "offline";}).finally(() => {updating = undefined;});
  return updating;
}
function category(r) {
  if (r.archived) return "archive";
  const words = [r.name,r.description,...(r.topics || [])].join(" ").toLowerCase();
  if (/wynncraft|deep rock galactic|browser game|programming game|game mod|minecraft|gamedev/.test(words)) return "games";
  if (/agent skill|for codex|design system|code style|command.line tool|developer tool|library|linter|plugin marketplace/.test(words)) return "tools";
  return localDetails.get(r.name)?.group || "apps";
}
function score(r) {
  const age = Math.max(0,(Date.now()-Date.parse(r.pushed_at))/86400000);
  return (safeUrl(r.homepage)?8:0) + (r.description?2:0)
    + Math.min(8, Math.log2(1+(r.stargazers_count || 0))*2)
    + Math.min(3,Math.log2(1+(r.forks_count || 0)))
    + (Number.isFinite(age)?4/(1+age/90):0);
}
function safeUrl(value) {
  try { const u=new URL(value); return ["https:","http:"].includes(u.protocol) ? u.href : null; } catch {return null;}
}
function ranked() {
  return catalog.repos.filter(r=>!r.fork && r.name!=="byrodi").sort((a,b)=>
    Number(a.archived)-Number(b.archived) || score(b)-score(a) || a.name.localeCompare(b.name));
}
