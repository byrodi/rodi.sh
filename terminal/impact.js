function fetchApi(path, options) {
  const origin = location.hostname === "rodi.sh" ? "https://api.rodi.sh" : location.origin;
  return fetch(new URL(path, origin), {...options, credentials:"include"});
}
let publicImpact;
const downloadLabels = {en:"downloads", ru:"скачивания", es:"descargas", fr:"téléchargements", de:"Downloads"};
const snapshotLabels = {en:"snapshot", ru:"снимок", es:"captura", fr:"relevé", de:"Stand"};
const metricNames = {
  downloads:downloadLabels,
  stars:{en:"stars",ru:"звёзды",es:"estrellas",fr:"étoiles",de:"Sterne"},
  forks:{en:"forks",ru:"форки",es:"forks",fr:"forks",de:"Forks"},
  active:{en:"active users · 30d",ru:"активные пользователи · 30 дн.",es:"usuarios activos · 30 d",fr:"utilisateurs actifs · 30 j",de:"aktive Nutzer · 30 T."}
};
function projectMetric(repo) {
  const measured = publicImpact?.metrics.find(m=>m.project===repo.name && Number.isSafeInteger(m.value) && m.value>0);
  if (measured) return {kind:"downloads",...measured};
  for (const [field,kind] of [["stargazers_count","stars"],["forks_count","forks"]]) {
    const value = repo[field];
    if (Number.isSafeInteger(value) && value>0) return {source:"GitHub",kind,value};
  }
}
function renderImpact() {
  const box = document.querySelector("#impact");
  box.replaceChildren();
  const metrics = new Map((publicImpact?.metrics || []).map(m=>[m.project,m]));
  const repos = ranked().filter(r=>!r.archived && projectMetric(r));
  // Download totals order measured projects; catalog rank orders the others.
  const order = new Map([...metrics.keys()].map((id,index)=>[id,index]));
  repos.sort((a,b)=>(order.get(a.name) ?? Infinity) - (order.get(b.name) ?? Infinity));
  const chosen = new Set();
  for (const group of ["games","apps","tools"]) {
    const leader = repos.find(r=>category(r)===group);
    if (leader) chosen.add(leader);
  }
  for (const repo of repos) {
    if (chosen.size >= 6) break;
    if (category(repo)!=="games" || [...chosen].filter(r=>category(r)==="games").length<3) chosen.add(repo);
  }
  for (const repo of chosen) {
    const metric = projectMetric(repo);
    const badge = control("", () => execute("open " + repo.name));
    badge.className = "impact-badge";
    const name = title(repo);
    const detail = [name,metric.source,metricNames[metric.kind][language]+" "+metric.value];
    if (metric.snapshot) detail.push(snapshotLabels[language]+" "+metric.snapshot);
    badge.title = detail.join(" · ");
    badge.setAttribute("aria-label",badge.title);
    const label = document.createElement("span");
    label.textContent = name;
    const value = document.createElement("b");
    value.className = metric.kind;
    const prefix = {stars:"★ ",forks:metricNames.forks[language]+" ",active:metricNames.active[language]+" ",downloads:""};
    value.textContent = prefix[metric.kind]+metric.value.toLocaleString(language);
    badge.append(label,value);
    box.append(badge);
  }

}
async function loadImpact() {
  try {
    const response = await fetchApi("/api/impact",{signal:AbortSignal.timeout(25000)});
    if (response.ok) publicImpact = await response.json();
  } catch { /* The rest of the terminal works offline. */ }
  renderImpact();
}
