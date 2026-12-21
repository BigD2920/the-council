// Activiteit-pagina: het volledige logboek van gesprekken en de projectactiviteit.

export function activiteitView(data, esc) {
  return `<div class="intro"><div><h2>Volledig logboek</h2><p>Doorzoek gebruikersberichten, AI-antwoorden en fouten. Alles is gekoppeld aan het project waarin het gesprek plaatsvond.</p></div><div class="log-actions"><b class="pill">${data.logs.length} logregels</b><button class="primary" id="logs-export">Exporteer logboek</button></div></div><input id="log-search" class="log-search" placeholder="Zoek in alle gesprekken en antwoorden…"><div class="activity-list" id="log-results">${data.logs.map(l => `<article><small>${esc(new Date(l.at).toLocaleString("nl-BE"))} · ${esc(data.projects.find(p => p.id === l.projectId)?.name || "Algemeen")} · ${esc(l.role)}</small><b>${esc(l.text)}</b></article>`).join("") || "<p>Nog geen gesprekslogs.</p>"}</div><h3 class="conn-section">Projectactiviteit (${data.activity.length})</h3><div class="activity-list">${data.activity.map(item => { const entry = typeof item === "string" ? { at: "", text: item } : item; return `<article><small>${esc(entry.at ? new Date(entry.at).toLocaleString("nl-BE") : "Beginstaat")}</small><b>${esc(entry.text)}</b></article>`; }).join("") || "<p>Nog geen activiteit.</p>"}</div>`;
}

export function bindActiviteit({ getData, addLog, esc }) {
  const logSearch = document.querySelector("#log-search");
  if (logSearch) logSearch.oninput = () => {
    const data = getData();
    const q = logSearch.value.trim().toLocaleLowerCase();
    const results = data.logs.filter(l => !q || [l.text, l.role, data.projects.find(p => p.id === l.projectId)?.name].some(v => String(v || "").toLocaleLowerCase().includes(q)));
    document.querySelector("#log-results").innerHTML = results.map(l => `<article><small>${esc(new Date(l.at).toLocaleString("nl-BE"))} · ${esc(data.projects.find(p => p.id === l.projectId)?.name || "Algemeen")} · ${esc(l.role)}</small><b>${esc(l.text)}</b></article>`).join("") || "<p>Geen resultaten gevonden.</p>";
  };
  const logsExport = document.querySelector("#logs-export");
  if (logsExport) logsExport.onclick = () => {
    const payload = { app: "The Council", type: "conversation-log", exportedAt: new Date().toISOString(), logs: getData().logs };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url; a.download = "the-council-conversation-log.json"; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    addLog("Gesprekslogboek geëxporteerd");
  };
}
