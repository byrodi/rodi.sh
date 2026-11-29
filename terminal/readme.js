const readmeRequests = new Map();
const previewLifetime = 3600000;

async function readmeResponse(endpoint, accept) {
  const response = await fetch(endpoint, {
    headers: {Accept: accept},
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error(String(response.status));
  return response;
}

function previewUrl(source, base) {
  try {
    const url = new URL(source, base);
    if (url.protocol !== "https:") return null;
    if (url.hostname === "github.com" && /^\/[^/]+\/[^/]+\/(blob|raw)\//.test(url.pathname)) {
      url.hostname = "raw.githubusercontent.com";
      url.pathname = url.pathname.replace(/^(\/[^/]+\/[^/]+)\/(blob|raw)\//, "$1/");
    }
    return url.href;
  } catch { return null; }
}

async function readmeCandidates(repo) {
  const key = "rodi.preview.v2." + repo.name;
  try {
    const cached = JSON.parse(readSetting(key));
    if (cached?.revision === repo.pushed_at && Date.now()-cached.saved < previewLifetime && Array.isArray(cached.images)) return cached.images;
  } catch { /* Fetch a fresh README. */ }
  const endpoint = "https://api.github.com/repos/byrodi/" + encodeURIComponent(repo.name) + "/readme";
  const response = await readmeResponse(endpoint+"?format=html", "application/vnd.github.html+json");
  // Template contents stay inert. Only image URLs and alternative text are used.
  const template = document.createElement("template");
  template.innerHTML = await response.text();
  const candidates = [];
  for (const img of template.content.querySelectorAll("img")) {
    const src = img.getAttribute("src");
    if (!src) continue;
    const identity = [src,img.getAttribute("data-canonical-src"),img.alt].join(" ");
    if (/shields\.io|badgen\.net|\/badges?[\/.?_-]|\bbadge\b|codecov\.io|coveralls\.io|img\.shields|\b(?:logo|avatar|icon)\b/i.test(identity)) continue;
    candidates.push({src,alt:img.alt});
  }
  let base;
  if (candidates.some(item => !/^https?:\/\//i.test(item.src))) {
    const metadata = await (await readmeResponse(endpoint+"?format=meta", "application/vnd.github+json")).json();
    base = metadata.download_url;
  }
  const images = candidates.map(item => ({url:previewUrl(item.src,base),alt:item.alt})).filter(item => item.url);
  saveSetting(key,JSON.stringify({images,saved:Date.now(),revision:repo.pushed_at}));
  return images;
}

async function showReadmePreview(slot, repo) {
  const loading = document.createElement("span");
  loading.className = "preview-loading";
  loading.setAttribute("role","status");
  const trail = document.createElement("span");
  trail.className = "square-trail";
  trail.setAttribute("aria-hidden","true");
  // Clockwise positions on the perimeter of a four-by-four grid.
  for (const [index,cell] of [1,2,3,4,8,12,16,15,14,13,9,5].entries()) {
    const dot = document.createElement("i");
    dot.style.gridArea = Math.ceil(cell / 4) + " / " + ((cell - 1) % 4 + 1);
    dot.style.animationDelay = (index - 12) * 80 + "ms";
    trail.append(dot);
  }
  loading.append(trail,t("Loading…","Загрузка…"));
  slot.append(loading);
  const key = repo.name + ":" + repo.pushed_at;
  try {
    if (!readmeRequests.has(key)) {
      readmeRequests.set(key, readmeCandidates(repo).finally(() => readmeRequests.delete(key)));
    }
    for (const candidate of await readmeRequests.get(key)) {
      const url = previewUrl(candidate.url);
      if (!url) continue;
      const image = new Image();
      image.alt = candidate.alt || title(repo);
      image.referrerPolicy = "no-referrer";
      image.src = url;
      try { await image.decode(); } catch { continue; }
      if (image.naturalWidth < 120 || image.naturalHeight < 60 || image.naturalWidth / image.naturalHeight > 7) continue;
      slot.replaceChildren(image);
      return;
    }
  } catch (error) { console.debug("README preview unavailable", repo.name, error.message); } finally { loading.remove(); }
}


