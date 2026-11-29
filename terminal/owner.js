const ownerCommands = ["analytics","integrations","export","session","logout"];
const ownerGuide = [
  ["analytics","Top five projects","Пять крупнейших проектов"],
  ["analytics all","Choose a project for details","Выбрать проект для подробного отчёта"],
  ["integrations issues","Sources requiring attention","Источники, требующие внимания"],
  ["integrations","All analytics sources","Все источники аналитики"],
  ["export json","Download the analytics report","Скачать отчёт по проектам"],
  ["session","Session expiry time","Срок действия прав"],
  ["logout","Return to guest","Вернуться в гостевой режим"]
];
function ownerHelp(parent) {
  const box=line(parent,"","private-output");
  for (const [command,en,ru] of ownerGuide) example(box,command,t(en,ru));
}
function sourceStatus(source) {
  if (source.status==="ok") return "OK";
  return source.status==="not connected" ? t("Not connected","Нет подключения") : t("Unavailable","Недоступно");
}
function sourceDetails(source) {
  const fields = {
    downloads:downloadLabels[language],subscribers:t("Subscribers","Подписчики"),
    accounts:t("Accounts","Аккаунты"),authors:t("Authors in 30 days","Авторы за 30 дней"),
    builds:t("Public builds","Публичные билды"),activeUsers30d:metricNames.active[language]
  };
  const parts = [source.name,sourceStatus(source)];
  if (source.snapshot) parts.push(snapshotLabels[language]+" "+source.snapshot);
  const data = typeof source.data==="number" ? {downloads:source.data} : source.data;
  for (const [key,value] of Object.entries(data || {})) parts.push((fields[key] || key)+" "+value.toLocaleString(language));
  return parts.join(" · ");
}
function renderOwnerReport(box,report,cmd,arg) {
  const catalogState = report.catalogStatus==="snapshot" ? snapshotLabels[language]+" "+report.catalogSnapshot : sourceStatus({status:report.catalogStatus});
  line(box,new Date(report.asOf).toLocaleString(language)+" · GitHub · "+catalogState,"note");
  if (report.integrationStatus!=="ok") line(box,report.integrationStatus,"note");
  const projects = report.projects;
  if (cmd==="integrations") {
    let listed = 0;
    for (const row of projects) {
      const sources = [row.mod,row.releases,row.integration].filter(s=>s && (!arg || s.status!=="ok"));
      if (!sources.length) continue;
      line(box,row.project,"section-title");
      for (const source of sources) line(box,sourceDetails(source));
      listed++;
    }
    if (!listed && report.catalogStatus==="ok" && report.integrationStatus==="ok") line(box,t("No source issues.","Все источники доступны."));
    return;
  }
  if (arg && arg!=="all") {
    const row = projects.find(r=>r.project.toLowerCase()===arg || localDetails.get(r.project)?.name?.toLowerCase()===arg);
    if (!row) { example(box,"analytics all",t("Choose a project","Выбрать проект")); return; }
    line(box,row.project,"section-title");
    if (row.stars!=null) line(box,"GitHub · ★ "+row.stars+" · "+metricNames.forks[language]+" "+row.forks);
    for (const source of [row.mod,row.releases,row.integration].filter(Boolean)) line(box,sourceDetails(source));
    return;
  }
  for (const row of arg==="all"?projects:projects.slice(0,5)) {
    const item=line(box,"","owner-project");
    const btn=control(localDetails.get(row.project)?.name || row.project,()=>execute("analytics "+row.project));
    item.append(btn);
    const source=[row.mod,row.releases].filter(s=>s?.data!=null).sort((a,b)=>(b.data.downloads??b.data)-(a.data.downloads??a.data))[0];
    const metric=source ? source.name+" · "+downloadLabels[language]+" "+(source.data.downloads??source.data).toLocaleString(language) :
      row.stars!=null?"GitHub · ★ "+row.stars:sourceStatus({status:"unavailable"});
    line(item,metric,"detail");
  }
  if (!arg && projects.length>5) example(box,"analytics all",t("All projects","Все проекты"));
}
async function ownerCommand(parent,cmd,arg) {
  if (!owner) { line(parent,t("Sign in with admin.","Войдите командой admin.")); return; }
  const generation = ownerGeneration;
  const box=line(parent,"","private-output");
  if ((cmd==="export" && arg!=="json") || (cmd==="integrations" && arg && arg!=="issues") ||
      (["session","logout"].includes(cmd) && arg)) { ownerHelp(box); return; }
  if (cmd==="session") {
    line(box,"admin@rodi.sh · "+t("Access until","Доступ до")+" "+new Date(ownerExpiry).toLocaleTimeString(language));
    return;
  }
  try {
    if (cmd==="logout") {
      const response=await fetchApi("/api/logout",{method:"POST"});
      if (!response.ok) throw Error();
      ++sessionCheck;
      setOwner(0);
      line(parent,"guest@rodi.sh");
      return;
    }
    box.textContent=t("Loading…","Загрузка…");
    const response=await fetchApi("/api/admin",{cache:"no-store"});
    if (generation !== ownerGeneration) return;
    if (response.status===401) { setOwner(0); line(parent,t("Sign in with admin.","Войдите командой admin.")); return; }
    if (!response.ok) throw Error();
    const report=await response.json();
    if (!owner || generation !== ownerGeneration || !parent.isConnected) return;
    box.replaceChildren();
    if (cmd==="export") {
      const link=document.createElement("a");
      const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"}));
      link.href=url;
      link.download="rodi-analytics-"+report.asOf.slice(0,10)+".json";
      link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      line(box,link.download);
    } else renderOwnerReport(box,report,cmd,arg);
  } catch { box.textContent=t("Request failed. Try again.","Не удалось выполнить запрос. Попробуйте снова."); }
}
