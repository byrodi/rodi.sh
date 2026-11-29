const input = document.querySelector("#input");
const output = document.querySelector("#output");
const preferredLanguage = readSetting("rodi.lang");
let language = Object.hasOwn(languages, preferredLanguage) ? preferredLanguage : "en";
const t = (en, ru) => language === "ru" ? ru : translations[en]?.[localeIndex[language]] ?? en;
const starter = [
  ["projects","Browse projects","Посмотреть проекты"],
  ["find","Find projects by name or topic","Найти проекты по названию или теме"],
  ["contact","Show contacts","Показать контакты"],
  ["help","All commands","Все команды"]
];
const sessionKey = "rodi.terminal.session.v1";
let session = {language, history:[], events:[]};
let restoring = false;
function saveSession() {
  if (restoring) return;
  try {
    sessionStorage.setItem(sessionKey, JSON.stringify({...session, input:input.value}));
  } catch { /* The terminal also works with storage disabled. */ }
}
let finishOutput;
function printResponse(parent) {
  if (restoring) return;
  parent = parent.querySelector(":scope > .listing") || parent;
  const rows = [...parent.children].filter(row => !row.classList.contains("command"));
  if (!rows.length || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const form = input.form;
  rows.forEach(row => row.remove());
  form.classList.add("printing");
  let printed = 0;
  let timer;
  function finish() {
    clearTimeout(timer);
    parent.append(...rows.slice(printed));
    form.classList.remove("printing");
    finishOutput = undefined;
  }
  function printBatch() {
    const follow = form.getBoundingClientRect().top <= window.innerHeight + 2;
    const count = rows.length > 8 ? 3 : 2;
    parent.append(...rows.slice(printed, printed + count));
    printed += count;
    if (printed >= rows.length) finish();
    else timer = setTimeout(printBatch, 48);
    if (follow) form.scrollIntoView({block:"nearest"});
  }
  finishOutput = finish;
  timer = setTimeout(printBatch, 95);
}
function example(parent, command, label) {
  const row = line(parent, "", "example");
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = command === "find" ? "find <project>" : command;
  button.addEventListener("click", () => {
    if (command === "find") {
      finishOutput?.();
      input.value = "find ";
      historyIndex = historyLines.length;
      draft = input.value;
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
      input.scrollIntoView({block:"nearest"});
      return;
    }
    execute(command);
    if (matchMedia("(pointer:fine)").matches) input.focus({preventScroll:true});
  });
  row.append(button);
  line(row, label, "detail");
}
const categories = { games:["Games & mods","Игры и моды"], apps:["Apps","Приложения"], tools:["Tools","Инструменты"], archive:["Archive","Архив"] };
const aliases = { "sudo":"admin", "home":"menu","проекты":"projects","контакты":"contact","контакт":"contact","contacts":"contact","помощь":"help","меню":"menu","назад":"back","далее":"next","ещё":"next","найти":"find","поиск":"find","search":"find","открыть":"open","язык":"lang","обновить":"refresh","очистить":"clear","история":"history","ls":"projects" };
const historyLines = [];
let historyIndex = 0, draft = "", view = {kind:"menu"}, choices = [], links = {};
const trail = [];
function line(parent, text, style = "") {
  const node = document.createElement("div");
  node.className = style;
  node.textContent = text;
  parent.append(node);
  return node;
}
function control(label, action) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", action);
  return button;
}
function choice(parent, label, command, detail, number, url) {
  const row = document.createElement(url ? "a" : "button");
  row.className = "option actionable";
  if (url) row.href = url;
  else {
    row.type = "button";
    row.addEventListener("click", () => execute(command));
  }
  for (const [text,style] of [[String(number).padStart(2,"0"),"index"],[label,"option-name"],[detail,"detail"]]) {
    const span = document.createElement("span");
    span.className = style;
    span.textContent = text;
    row.append(span);
  }
  parent.append(row);
}
function renderList(box, state) {
  const size = 6;
  const total = Math.ceil(state.items.length / size);
  const offset = state.page * size;
  const items = state.items.slice(offset, offset + size);
  box.replaceChildren();
  const heading = state.query ? t("Search","Поиск")+" · "+state.query : state.group ? t(...categories[state.group]) : t("Projects","Проекты");
  line(box,heading+"  /  "+state.items.length,"section-title");
  const commands = items.map(r => "open "+r.name);
  if (view === state) choices = state.items.map(r => "open "+r.name);
  items.forEach((r,i) => choice(box,title(r),commands[i],t(...categories[category(r)]),offset+i+1));
  if (!items.length) line(box,t("No matches. Try find with another word, or type projects.","Совпадений нет. Введите find с другим словом или команду projects."));
  if (total > 1) {
    const pager = line(box,"","pager");
    function step(label, delta) {
      const nextPage = state.page + delta;
      const btn = control(label, () => {
        finishOutput?.();
        if (!restoring) {
          session.events.push({list:[...document.querySelectorAll(".listing")].indexOf(box),delta});
          saveSession();
        }
        const next = {...state,page:nextPage};
        if (view === state) view = next;
        renderList(box,next);
        const buttons = box.querySelectorAll(".pager button");
        const same = buttons[delta < 0 ? 0 : 1];
        (same.disabled ? box.querySelector(".pager button:enabled") : same).focus({preventScroll:true});
      });
      btn.disabled = nextPage < 0 || nextPage >= total;
      pager.append(btn);
    }
    step("← "+t("Previous page","Предыдущая страница"),-1);
    const indicator = line(pager,(state.page+1)+"/"+total,"page-number");
    indicator.setAttribute("aria-live","polite");
    step(t("Next page","Следующая страница")+" →",1);
  }
  box.append(control(t("Home","В начало"),()=>execute("home")));
}
function title(r) { return localDetails.get(r.name)?.name || r.name; }
function description(r) {
  const original = bundledCatalog.repos.find(item => item.name === r.name);
  const translated = language === "ru" && original?.description === r.description && localDetails.get(r.name)?.description;
  return translated || r.description || t("See the repository for details.","Подробности в репозитории.");
}
function intro() {
  renderImpact();
  document.documentElement.lang = language;
  document.title = "rodi.sh — " + t("Rodion Masalov","Родион Масалов");
  document.querySelector("#name").textContent = t("Rodion Masalov","Родион Масалов");
  document.querySelector("#bio").textContent = t("I build apps, game mods and developer tools.","Делаю приложения, игровые моды и инструменты для разработки.");
  input.placeholder = t("type command","введите команду");
  input.setAttribute("aria-label", t("Command","Команда"));
}
function render(parent) {
  choices = []; links = {};
  document.querySelector("#path").textContent = view.kind==="list" && view.group ? "~/"+view.group : "~/";
  input.placeholder = view.kind === "search" ? t("Search term","Что ищем?") : t("type command","введите команду");
  if (view.kind==="menu") {
    for (const [cmd,en,ru] of starter) example(parent,cmd,t(en,ru));
    line(parent,t("Click a command or type it and press Enter.","Нажмите на команду или введите её и нажмите Enter."),"note");
  } else if(view.kind==="search") {
    line(parent,t("Enter a project name or a word describing what it does, then press Enter.","Введите название проекта или слово, описывающее его задачу, и нажмите Enter."));
  } else if(view.kind==="list") {
    renderList(line(parent,"","listing"),view);
  } else if(view.kind==="project" || view.kind==="contact") {
    if(view.kind==="project") {
      const r=view.repo;
      line(parent,title(r),"section-title");
      line(parent,description(r));
      const metric = projectMetric(r);
      if (metric) line(parent,[metric.source,metricNames[metric.kind][language]+" "+metric.value.toLocaleString(language)].join(" · "),"detail");
      showReadmePreview(line(parent,"","readme-preview"),r);
      const site=safeUrl(r.homepage);
      if(site) links.site=site;
      links.repo="https://github.com/byrodi/"+encodeURIComponent(r.name);
    } else {
      line(parent,t("Contact Rodion","Связаться с Родионом"),"section-title");
      links.telegram="https://t.me/rodionmasalov"; links.github="https://github.com/byrodi"; links.discord="https://discord.com/users/276638793895772170";
    }
    for(const [key,url] of Object.entries(links)) {
      choices.push("go "+key);
      choice(parent,({telegram:"Telegram",discord:"Discord",github:"GitHub",repo:"GitHub",site:t("Project website","Сайт проекта")})[key],"go "+key,url,choices.length,url);
    }
    parent.append(control("← "+t("Go back","Назад"),()=>execute("back")));
  }
}
function move(next,parent) {
  if(view.kind!==next.kind || view.kind!=="menu") trail.push(view);
  view=next; render(parent);
}
function showList(parent,group,query) {
  let items=ranked();
  if(group) items=items.filter(r=>category(r)===group);
  if(query) items=items.filter(r=>[r.name,r.description,title(r),localDetails.get(r.name)?.description,...(r.topics||[]),...categories[category(r)],t(...categories[category(r)])].join(" ").toLowerCase().includes(query));
  move({kind:"list",items,group,query,page:0},parent);
}
function resetScreen() {
  output.replaceChildren();
  document.querySelector("#welcome").hidden=false;
  document.querySelector("#guide").replaceChildren();
}
function execute(raw) {
  if (!sudo.hidden) { secret.focus(); return; }
  finishOutput?.();
  const typed=raw.trim();
  if(!typed) return;
  historyLines.push(typed); historyIndex=historyLines.length; draft=""; input.value="";
  if (!restoring) {
    session.events.push({command:typed});
    saveSession();
  }
  const parent=document.createElement("article");
  parent.className="entry"; output.append(parent);
  line(parent,"❯ "+typed,"command");
  const command=typed==="0"?"menu":/^\d+$/.test(typed)?choices[Number(typed)-1]:typed;
  const [word,...parts]=(command||"").toLowerCase().split(/\s+/);
  const cmd=aliases[word]||word, arg=parts.join(" ");
  if(cmd==="menu") {trail.length=0;view={kind:"menu"};render(parent);}
  else if(cmd==="admin") {
    if (!restoring) owner ? ownerHelp(parent) : askPassword();
  } else if (ownerCommands.includes(cmd)) {
    if (!restoring) ownerCommand(parent,cmd,arg);
  }
  else if(cmd==="back") {view=trail.pop()||{kind:"menu"};render(parent);}
  else if(cmd==="projects" || cmd==="cd") {
    if(!arg || ["all","~","/",".."].includes(arg)) showList(parent);
    else if(Object.hasOwn(categories,arg)) showList(parent,arg);
    else line(parent,t("Choose a group: ","Выберите группу: ")+Object.keys(categories).join(", "));
  } else if(cmd==="find") {
    if(arg) showList(parent,null,arg);
    else move({kind:"search"},parent);
  } else if(cmd==="open") {
    const r=ranked().find(r=>r.name.toLowerCase()===arg || title(r).toLowerCase()===arg) || (view.kind==="list" && /^\d+$/.test(arg) && view.items[Number(arg)-1]);
    if(r) move({kind:"project",repo:r},parent);
    else line(parent,t("Try open tidebot, or type projects to choose by number.","Попробуйте открыть tidebot или введите проекты для выбора по номеру."));
  } else if(cmd==="contact") move({kind:"contact"},parent);
  else if(cmd==="go" && Object.hasOwn(links,arg)) { if (!restoring) location.assign(links[arg]); }
  else if(cmd==="next" || cmd==="prev") {
    if(view.kind==="list" && view.page+(cmd==="next"?1:-1)>=0 && (view.page+(cmd==="next"?1:-1))*6<view.items.length) {
      view={...view,page:view.page+(cmd==="next"?1:-1)};render(parent);
    } else line(parent,t("No page in that direction.","В этом направлении страниц больше нет."));
  } else if(cmd==="lang" && Object.hasOwn(languages,arg)) {
    language=arg; if (!restoring) saveSetting("rodi.lang",arg); intro(); resetScreen(); render(output);
  } else if(cmd==="lang") { for(const [code,name] of Object.entries(languages)) example(parent,"lang "+code,name); }
  else if(cmd==="clear") {
    resetScreen();
    view={kind:"menu"}; trail.length=0;
    render(document.querySelector("#guide"));
    session={language, history:historyLines.slice(), events:[]};
    saveSession();
  } else if(cmd==="history") line(parent,historyLines.slice(0,-1).join("\n")||t("No previous commands.","История пока пуста."),"multiline");
  else if(cmd==="help") {
    if (owner) ownerHelp(parent);
    for(const [cmd,en,ru] of [
      ...starter.filter(([cmd])=>cmd!=="help"),
      ["open tidebot","Read about one project","Открыть описание проекта"],
      ["projects games","Filter by games, apps, tools or archive","Группы: games, apps, tools, archive"],
      ["menu","Home","В начало"],["back","Go back","Назад"],
      ["next","Next page","Следующая страница"],["prev","Previous page","Предыдущая страница"],
      ["lang","Change language","Выбрать язык"],
      ["refresh","Fetch the catalog from GitHub","Обновить каталог из GitHub"],
      ["status","Catalog source and ranking","Источник и порядок каталога"],
      ["admin","Owner analytics","Аналитика владельца"],
      ["history","Command history","История команд"],["clear","Clear screen","Очистить экран"]
    ]) example(parent,cmd,t(en,ru));
    line(parent,t("Visit an address shown by contact","Перейти по адресу из contact")+" — go telegram","note");
    line(parent,t("Tab completes a unique match. ↑ and ↓ recall commands.","Tab дополняет команду. ↑ и ↓ листают историю."),"note");
  } else if(cmd==="status" || cmd==="refresh") {
    const status=line(parent,t("Reading catalog…","Читаю каталог…"));
    const show=()=>{status.textContent=[
      t("Public projects","Публичные проекты")+" · "+ranked().length,
      t("Catalog","Каталог")+" · "+t(...({live:["GitHub","GitHub"],cache:["Browser cache","Кэш браузера"],bundle:["Bundled snapshot","Встроенный снимок"],offline:["Saved snapshot · GitHub unavailable","Сохранённый снимок · GitHub недоступен"]})[source])+" · "+new Date(catalog.saved).toLocaleString(language),
      t("Priority uses a project website, description, stars, forks and recent activity. Archived projects come last.","Приоритет учитывает сайт, описание, звёзды, форки и свежесть изменений. Архивные проекты идут в конце.")
    ].join("\n");status.className="multiline";};
    if(cmd==="refresh" && !restoring) {
      const previousView=view;
      updateCatalog(true).then(()=>{renderImpact();show();if(view===previousView && view.kind==="list" && output.lastElementChild===parent) showList(parent,view.group,view.query);});
    } else show();
  } else if(view.kind==="search") showList(parent,null,typed.toLowerCase());
  else line(parent,t("Unknown choice. Type 0 for the menu or help for commands.","Неизвестная команда или номер. Введите 0 для меню или помощь для справки."));
  printResponse(parent.isConnected ? parent : output);
  if (!restoring) input.scrollIntoView({block:"nearest"});
}
const sudo = document.querySelector("#sudo");
const secret = document.querySelector("#secret");
let owner = false;
let ownerExpiry = 0;
let ownerGeneration = 0;
let expiryTimer;
let sessionCheck = 0;
function setOwner(expires) {
  clearTimeout(expiryTimer);
  if (owner && expires !== ownerExpiry) ownerGeneration++;
  ownerExpiry = expires;
  owner = expires > Date.now();
  document.querySelector("#identity").textContent = (owner ? "admin" : "guest")+"@rodi.sh";
  if (owner) expiryTimer = setTimeout(()=>setOwner(0),expires-Date.now());
  else {
    finishOutput?.();
    document.querySelectorAll(".private-output").forEach(node=>node.remove());
  }
}
async function syncOwner() {
  const check = ++sessionCheck;
  try {
    const response = await fetch("/api/session",{cache:"no-store"});
    const session = await response.json();
    if (check === sessionCheck) setOwner(session.expires);
  } catch { if (check === sessionCheck) setOwner(0); }
}
let verification;
function askPassword() {
  input.form.hidden = true;
  sudo.hidden = false;
  sudo.querySelector("label").textContent = "[sudo] "+({en:"password for admin",ru:"пароль для admin",fr:"mot de passe pour admin",de:"Passwort für admin",es:"contraseña para admin"}[language])+":";
  secret.focus();
  sudo.scrollIntoView({block:"nearest"});
}
function cancelPassword() {
  verification?.abort();
  verification = undefined;
  secret.value = "";
  secret.readOnly = false;
  sudo.hidden = true;
  input.form.hidden = false;
  input.focus();
}
sudo.addEventListener("submit",async event=>{
  event.preventDefault();
  if (verification) return;
  const request = new AbortController();
  verification = request;
  const bytes = new TextEncoder().encode("admin:"+secret.value);
  secret.value = "";
  secret.readOnly = true;
  try {
    const response = await fetch("/api/login",{method:"POST",signal:request.signal,
      headers:{Authorization:"Basic "+btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(""))}});
    if (request.signal.aborted) return;
    if (response.ok) {
      cancelPassword();
      await syncOwner();
      if (owner) ownerHelp(output);
      else line(output,t("Sign-in unavailable. Try again.","Вход недоступен. Попробуйте ещё раз."));
      input.scrollIntoView({block:"nearest"});
      return;
    }
    if (response.status !== 401) throw Error();
    line(output,t("Sorry, try again.","Неверный пароль. Попробуйте ещё раз."),"note");
  } catch {
    if (!request.signal.aborted) line(output,t("Sign-in unavailable. Try again.","Вход недоступен. Попробуйте ещё раз."),"note");
  } finally {
    if (verification === request) { verification = undefined; secret.readOnly=false; }
  }
});
document.addEventListener("keydown",event=>{
  if (sudo.hidden) return;
  if (event.key==="Escape" || (event.ctrlKey && event.key.toLowerCase()==="c")) {
    event.preventDefault();
    cancelPassword();
  } else if (event.key.length===1 && !event.ctrlKey && !event.metaKey) secret.focus();
},true);
document.querySelector("form").addEventListener("submit",e=>{e.preventDefault();execute(input.value);});
document.addEventListener("keydown", event => {
  if (!sudo.hidden) return;
  const target = event.target;
  if (target === input || event.defaultPrevented || event.isComposing ||
      (target instanceof Element && (target.closest("input,textarea,select") || target.isContentEditable))) return;
  const altGraph = event.getModifierState("AltGraph");
  if (event.metaKey || (!altGraph && (event.ctrlKey || event.altKey))) return;
  if (event.key === " " && target instanceof Element && target.closest("button,a[href]")) return;
  if ([...event.key].length !== 1 && event.key !== "Dead" && event.key !== "Process") return;
  finishOutput?.();
  input.focus({preventScroll:true});
  input.setSelectionRange(input.value.length, input.value.length);
  input.scrollIntoView({block:"nearest"});
  // The browser inserts this keystroke into the newly focused input.
});
input.addEventListener("beforeinput", () => finishOutput?.());
input.addEventListener("keydown",e=>{
  if(["ArrowDown","ArrowUp"].includes(e.key) && historyLines.length){
    e.preventDefault();if(historyIndex===historyLines.length) draft=input.value;
    historyIndex=Math.max(0,Math.min(historyLines.length,historyIndex+(e.key==="ArrowUp"?-1:1)));
    input.value=historyLines[historyIndex]??draft;
  } else if(e.key==="Tab" && !e.shiftKey && input.value.trim()){
    const prefix=input.value.toLowerCase();
    const options=[...(owner?[...ownerCommands,"analytics all","integrations issues","export json",...ranked().map(r=>"analytics "+r.name)]:[]),"admin","projects","contact","menu","back","help","open","find",...Object.keys(languages).map(code=>"lang "+code),"refresh","status","next","prev","clear","history",...Object.keys(aliases),...Object.keys(categories).map(k=>"projects "+k),...ranked().map(r=>"open "+r.name),...Object.keys(links).map(k=>"go "+k)];
    const matched=[...new Set(options)].filter(x=>x.startsWith(prefix));
    if(matched.length===1 && matched[0]!==prefix){e.preventDefault();input.value=matched[0];}
  }
});
function restoreSession() {
  let saved;
  try { saved = JSON.parse(sessionStorage.getItem(sessionKey)); } catch { /* Start fresh. */ }
  const valid = saved && Object.hasOwn(languages,saved.language) && Array.isArray(saved.events)
    && Array.isArray(saved.history) && saved.history.every(item=>typeof item==="string");
  if (valid) language=saved.language;
  intro(); render(document.querySelector("#guide"));
  if (!valid) return;
  session=saved;
  restoring=true;
  try {
    for(const command of saved.history) historyLines.push(command);
    historyIndex=historyLines.length;
    for(const event of saved.events) {
      if(typeof event?.command==="string") execute(event.command);
      else if(Number.isInteger(event?.list) && [1,-1].includes(event.delta)) {
        const box=document.querySelectorAll(".listing")[event.list];
        box?.querySelectorAll(".pager button")[event.delta===1?1:0]?.click();
      }
    }
    input.value=typeof saved.input==="string"?saved.input:"";
  } finally {restoring=false;}
}
restoreSession();
syncOwner().then(()=>{
  if (new URLSearchParams(location.search).has("admin")) { history.replaceState(null,"","/"); execute("admin"); }
});
window.addEventListener("focus",syncOwner);
window.addEventListener("pagehide",saveSession);
loadImpact();
updateCatalog().then(renderImpact);
window.addEventListener("focus",()=>updateCatalog().then(renderImpact));
if(sudo.hidden && matchMedia("(pointer:fine)").matches) input.focus({preventScroll:true});


















