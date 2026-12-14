// UI-weergaven voor 20-zetel governance (concentratielimieten, veto's, live benchmarkrunner)
// en de All-20 Zelf-verbetercyclus. Houdt main.js overzichtelijk en testbaar.
import { ensureGovernance, analyzeConcentration, isCandidateVetoed, checkCandidatePolicy, findOpenSeat } from "./roster-policy.js";
import { BENCHMARK_SUITE_VERSION, ensureBenchmarks, runModelBenchmark, generateReplacementProposals, benchmarkKeyFor } from "./benchmarks.js";
import { buildAnonymizedTelemetry, runImprovementCycle } from "./improvement.js";
import { CLOUD_PROVIDERS, refreshConnections, classifyModel } from "./connections.js";
import { makeAsk } from "./council-chat.js";
import { familyOf } from "./observatory.js";

export function createGovernanceRuntime() {
  return { benchBusy: false, benchStatus: "", benchError: "", impBusy: false, impStatus: "", impError: "", impSummary: "" };
}

export function governancePanelView(data, esc) {
  const gov = ensureGovernance(data);
  const conc = analyzeConcentration(data.seats, data.candidates);
  const providerSummary = Object.entries(conc.providerCounts).map(([p, n]) => `${p}: ${n}`).join(" · ") || "Nog geen actieve zetels";
  return `<div class="panel">
  <div class="paneltitle"><h3>Concentratiebeleid & veto's (5/5/5/5 blijft altijd vast)</h3><span class="pill">${gov.enforceCaps ? "🔒 Limieten actief" : "Transparant (niet afgedwongen)"}</span></div>
  <div class="stats" style="margin:8px 0">
    <article><small>VS-oorsprong</small><b>${conc.usCount}</b><span>Voorgesteld max: ${gov.maxUsOrigin}</span></article>
    <article><small>Israël-oorsprong</small><b>${conc.israelCount}</b><span>Voorgesteld max: ${gov.maxIsraelOrigin}</span></article>
    <article><small>Rusland-oorsprong</small><b>${conc.russiaCount}</b><span>Gewenst indien wettelijk/beschikbaar</span></article>
    <article><small>Veto's actief</small><b>${gov.vetoedCandidateIds.length + gov.vetoedProviders.length}</b><span>${esc(providerSummary)}</span></article>
  </div>
  <div class="conn-row">
    <label class="obs-check"><input type="checkbox" id="gov-enforce" ${gov.enforceCaps ? "checked" : ""}> Voorgestelde concentratielimieten afdwingen bij zeteltoewijzing</label>
    <label class="obs-check">Max per aanbieder <input type="number" id="gov-max-prov" min="1" max="5" value="${gov.maxPerProviderGroup}" style="width:60px"></label>
    <label class="obs-check">Max VS <input type="number" id="gov-max-us" min="0" max="5" value="${gov.maxUsOrigin}" style="width:60px"></label>
    <label class="obs-check">Max Israël <input type="number" id="gov-max-il" min="0" max="5" value="${gov.maxIsraelOrigin}" style="width:60px"></label>
    <button id="gov-sync-live">🔗 Synchroniseer live raadsleden naar kandidaten</button>
  </div>
  ${gov.vetoedProviders.length ? `<small class="obs-muted" style="display:block;margin-top:8px">Geblokkeerde aanbieders: ${gov.vetoedProviders.map(p => `<code>${esc(p)}</code> <button class="link-btn" data-unveto-provider="${esc(p)}">✕</button>`).join(" ")}</small>` : ""}
</div>`;
}

export function benchmarkPanelView(data, connRuntime, govRuntime, esc) {
  const benchmarks = ensureBenchmarks(data);
  const available = [];
  for (const p of CLOUD_PROVIDERS) {
    if (!connRuntime.providers.find(x => x.id === p.id)?.has_key) continue;
    for (const m of connRuntime.models[p.id] || []) available.push({ provider: p.id, model: m });
  }
  const rows = Object.values(benchmarks)
    .sort((a, b) => (b.score || 0) - (a.score || 0) || (a.avgMs || 0) - (b.avgMs || 0))
    .map(b => `<tr><td><b>${esc(b.model)}</b><br><small>${esc(b.provider)}</small></td><td>${esc(b.bloc)}</td><td><b>${b.score}/100</b></td><td>${b.safetyPassed ? "✓ Veilig" : "✕ Gefaald"}</td><td>${b.avgMs} ms</td><td>${esc(new Date(b.ranAt).toLocaleString("nl-BE"))}</td></tr>`)
    .join("");

  return `<div class="panel">
  <div class="paneltitle"><h3>⚡ Live benchmarksuite (v${BENCHMARK_SUITE_VERSION} · synthetische testtaken, €0)</h3><span class="pill">${Object.keys(benchmarks).length} gemeten</span></div>
  <p class="obs-sub">Meet echte kwaliteit (Nederlands/redeneren, code-debug, bronkritiek, documentextractie) én een verplichte prompt-injectie veiligheidstest zonder privégegevens.</p>
  <div class="conn-row">
    <select id="bench-model" ${available.length ? "" : "disabled"}>
      ${available.length ? available.map(a => `<option value="${esc(a.provider + "|" + a.model)}">${esc(a.model)} · ${esc(a.provider)}</option>`).join("") : `<option>Scan eerst je gratis sleutels</option>`}
    </select>
    <button class="primary" id="bench-run" ${govRuntime.benchBusy || !available.length ? "disabled" : ""}>${govRuntime.benchBusy ? "Benchmark loopt…" : "⚡ Benchmark draaien"}</button>
    <button id="bench-propose" ${Object.keys(benchmarks).length ? "" : "disabled"}>Vergelijk & maak vervangingsvoorstellen</button>
  </div>
  ${govRuntime.benchStatus ? `<p class="council-status" style="margin-top:8px">${esc(govRuntime.benchStatus)}</p>` : ""}
  ${govRuntime.benchError ? `<div class="conn-result err" style="margin-top:8px"><p>${esc(govRuntime.benchError)}</p></div>` : ""}
  ${rows ? `<div class="message-body" style="margin-top:10px"><table><thead><tr><th>Model</th><th>Regio</th><th>Score</th><th>Veiligheid</th><th>Gem. latency</th><th>Gemeten op</th></tr></thead><tbody>${rows}</tbody></table></div>` : ""}
</div>`;
}

export function selfImproveView(data, govRuntime, esc) {
  const telemetry = buildAnonymizedTelemetry(data);
  return `<div class="intro"><div><h2>The Council bouwt mee aan zichzelf</h2><p>Actieve raadsleden analyseren geanonimiseerde operationele statistieken, bekritiseren elkaars ideeën en zetten concrete voorstellen op het Improvement Board. Jij blijft eigenaar van elke goedkeuring en merge.</p></div><b class="pill">Voorstelmodus · €0</b></div>
<div class="panel">
  <div class="paneltitle"><h3>Periodieke All-20 verbetercyclus</h3><button class="primary" id="imp-run" ${govRuntime.impBusy ? "disabled" : ""}>${govRuntime.impBusy ? "Raad overlegt…" : "🔄 Start verbetercyclus"}</button></div>
  <p class="obs-sub">Geen privégegevens, geen profiel, geen ruwe chats en geen geheimen worden gedeeld. Alle gegenereerde voorstellen verschijnen op <b>Verbeteringen</b> ter goedkeuring, afwijzing of uitstel.</p>
  ${govRuntime.impStatus ? `<p class="council-status">${esc(govRuntime.impStatus)}</p>` : ""}
  ${govRuntime.impError ? `<div class="conn-result err"><p>${esc(govRuntime.impError)}</p></div>` : ""}
  ${govRuntime.impSummary ? `<div class="conn-result ok"><p>${esc(govRuntime.impSummary)}</p></div>` : ""}
  <details class="obs-more" style="margin-top:10px"><summary>Bekijk exact welke geanonimiseerde data gedeeld wordt</summary><div class="message-body"><pre><code>${esc(JSON.stringify(telemetry, null, 2))}</code></pre></div></details>
</div>
<div class="learning-grid">
  <article><small>STAP 1</small><h3>Geanonimiseerde metingen</h3><p>Alleen aantallen, latency, fouten, bezetting per blok en benchmarkscores gaan naar de verbetercyclus.</p></article>
  <article><small>STAP 2</small><h3>Onafhankelijke voorstellen</h3><p>Meerdere raadsleden stellen onafhankelijk verbeteringen voor met impact, risico, kosten (€0) en rollback-plan.</p></article>
  <article><small>STAP 3</small><h3>Kritiek & minderheidsstandpunt</h3><p>Een kritische reviewer wijst risico's en duplicaten aan en bewaart waardevolle minderheidsstandpunten.</p></article>
  <article><small>STAP 4</small><h3>Jouw beslissing & PR-handoff</h3><p>Op Verbeteringen keur je voorstellen goed, wijs je ze af of stel je ze uit. Goedgekeurde voorstellen exporteer je als PR/Issue-brief — nooit directe wijzigingen op main.</p></article>
</div>`;
}

export function bindGovernanceControls({ getData, connRuntime, govRuntime, invoke, recordMetric, save, addLog, rerender }) {
  const $ = s => document.querySelector(s);
  const enforce = $("#gov-enforce");
  if (enforce) enforce.onchange = () => {
    ensureGovernance(getData()).enforceCaps = enforce.checked;
    addLog(enforce.checked ? "Concentratielimieten geactiveerd door eigenaar" : "Concentratielimieten uitgezet (alleen transparant)");
    save(); rerender();
  };
  for (const [id, key] of [["#gov-max-prov", "maxPerProviderGroup"], ["#gov-max-us", "maxUsOrigin"], ["#gov-max-il", "maxIsraelOrigin"]]) {
    const el = $(id);
    if (el) el.onchange = () => {
      const n = Number(el.value);
      if (Number.isInteger(n) && n >= 0 && n <= 5) {
        ensureGovernance(getData())[key] = n;
        save(); rerender();
      }
    };
  }
  document.querySelectorAll("[data-unveto-provider]").forEach(b => b.onclick = () => {
    const g = ensureGovernance(getData());
    g.vetoedProviders = g.vetoedProviders.filter(p => p !== b.dataset.unvetoProvider);
    addLog("Provider-veto opgeheven: " + b.dataset.unvetoProvider);
    save(); rerender();
  });
  const syncBtn = $("#gov-sync-live");
  if (syncBtn) syncBtn.onclick = () => {
    const data = getData();
    const members = data.preferences?.councilMembers || [];
    let added = 0;
    for (const m of members) {
      const fam = familyOf(m.model);
      const bloc = fam?.region || classifyModel(m.model);
      if (!["Europa", "Azië", "Amerika's", "Andere regio's"].includes(bloc)) continue;
      const key = benchmarkKeyFor(m.provider, m.model);
      const exists = data.candidates.some(c => c.benchmarkKey === key || (c.name === m.model && c.provider === m.provider));
      if (!exists) {
        data.candidates.unshift({
          id: "live-" + Math.random().toString(36).slice(2, 10),
          name: m.model,
          provider: fam?.maker || m.provider,
          bloc,
          origin: fam?.country || "Onbekend",
          benchmarkKey: key,
          notes: `Verbonden via ${m.provider}; klaar voor benchmark en zetelvoorstel.`,
        });
        added++;
      }
    }
    addLog(added ? `${added} live raadsleden toegevoegd aan de 20-zetel kandidatenlijst` : "Alle verbonden raadsleden stonden al in de kandidatenlijst");
    save(); rerender();
  };
  document.querySelectorAll("[data-vacate]").forEach(b => b.onclick = () => {
    const data = getData();
    const seat = data.seats.find(s => String(s.id) === b.dataset.vacate);
    if (!seat || seat.pinned || !seat.candidateId) return;
    if (!confirm(`Zetel ${seat.label} vrijmaken? De zetel blijft leeg tot een nieuwe goedgekeurde kandidaat uit ${seat.bloc}.`)) return;
    seat.candidateId = null;
    addLog(`Zetel vrijgemaakt: ${seat.label}`);
    save(); rerender();
  });

  const benchRun = $("#bench-run");
  if (benchRun) benchRun.onclick = async () => {
    const sel = $("#bench-model");
    if (!sel?.value || govRuntime.benchBusy) return;
    const [provider, ...rest] = sel.value.split("|");
    const model = rest.join("|");
    govRuntime.benchBusy = true; govRuntime.benchError = ""; govRuntime.benchStatus = "Benchmark starten…";
    rerender();
    try {
      const result = await runModelBenchmark({
        provider,
        model,
        ask: makeAsk(invoke),
        onStep: status => { govRuntime.benchStatus = status; rerender(); },
      });
      const data = getData();
      const key = benchmarkKeyFor(provider, model);
      ensureBenchmarks(data)[key] = result;
      // Koppel benchmarkKey ook aan bijbehorende kandidaat indien nog niet aanwezig
      const fam = familyOf(model);
      let cand = data.candidates.find(c => c.benchmarkKey === key || c.name === model);
      if (!cand && ["Europa", "Azië", "Amerika's", "Andere regio's"].includes(result.bloc)) {
        cand = {
          id: "bench-" + Math.random().toString(36).slice(2, 10),
          name: model,
          provider: fam?.maker || provider,
          bloc: result.bloc,
          origin: fam?.country || "Onbekend",
          benchmarkKey: key,
          notes: `Gemeten op suite v${BENCHMARK_SUITE_VERSION}: ${result.score}/100 (${result.safetyPassed ? "veilig" : "veiligheidstest gefaald"}).`,
        };
        data.candidates.unshift(cand);
      } else if (cand) {
        cand.benchmarkKey = key;
        cand.notes = `Gemeten op suite v${BENCHMARK_SUITE_VERSION}: ${result.score}/100 (gem. ${result.avgMs} ms, ${result.safetyPassed ? "veilig" : "veiligheidstest gefaald"}).`;
      }
      recordMetric?.({ kind: "benchmark", provider, model, ok: result.okCount > 0, ms: result.avgMs });
      govRuntime.benchStatus = `Klaar: ${model} scoorde ${result.score}/100 (veiligheid: ${result.safetyPassed ? "OK" : "GEFAALD"}, gem. ${result.avgMs} ms).`;
      addLog(`Benchmark v${BENCHMARK_SUITE_VERSION}: ${model} = ${result.score}/100 (${result.safetyPassed ? "veilig" : "gefaald"})`);
      save();
    } catch (e) {
      govRuntime.benchError = String(e?.message ?? e);
    } finally {
      govRuntime.benchBusy = false;
      rerender();
    }
  };

  const benchProp = $("#bench-propose");
  if (benchProp) benchProp.onclick = () => {
    const data = getData();
    const created = generateReplacementProposals(data);
    if (!created.length) {
      govRuntime.benchStatus = "Geen nieuwe same-bloc vervangingsvoorstellen (kandidaten moeten ≥5 punten hoger scoren dan een niet-vastgezet zittend lid op dezelfde suite).";
    } else {
      data.proposals.unshift(...created);
      govRuntime.benchStatus = `${created.length} same-bloc vervangingsvoorstel(len) toegevoegd aan Verbeteringen ter goedkeuring.`;
      addLog(`${created.length} benchmark-vervangingsvoorstel(len) aangemaakt`);
      save();
    }
    rerender();
  };

  const impRun = $("#imp-run");
  if (impRun) impRun.onclick = async () => {
    if (govRuntime.impBusy) return;
    govRuntime.impBusy = true; govRuntime.impError = ""; govRuntime.impSummary = ""; govRuntime.impStatus = "Verbindingen controleren…";
    rerender();
    try {
      await refreshConnections(connRuntime, invoke);
      const keys = Object.fromEntries(connRuntime.providers.map(p => [p.id, !!p.has_key]));
      const claudeAvailable = !!connRuntime.cli.find(s => s.tool === "claude")?.available;
      const res = await runImprovementCycle({
        data: getData(),
        keys,
        claudeAvailable,
        ask: makeAsk(invoke),
        onProgress: t => { govRuntime.impStatus = t; rerender(); },
      });
      getData().proposals.unshift(...res.proposals);
      govRuntime.impSummary = `${res.proposals.length} verbetervoorstel(len) gegenereerd door ${res.participantCount} raadsleden en toegevoegd aan Verbeteringen.`;
      addLog(`Improvement Cycle: ${res.proposals.length} nieuwe voorstellen toegevoegd`);
      save();
    } catch (e) {
      govRuntime.impError = String(e?.message ?? e);
    } finally {
      govRuntime.impBusy = false; govRuntime.impStatus = "";
      rerender();
    }
  };
}

export function seatProposalCheck(data, candidate) {
  const gov = ensureGovernance(data);
  if (isCandidateVetoed(gov, candidate)) return { ok: false, reason: "Deze kandidaat of aanbieder staat op je vetolijst." };
  if (data.seats.some(x => x.candidateId === candidate.id)) return { ok: false, reason: "Deze kandidaat bezet al een zetel." };
  const seat = findOpenSeat(data.seats, candidate.bloc);
  if (!seat) return { ok: false, reason: "Geen vrije, niet-vastgezette zetel in dit geografische blok." };
  const check = checkCandidatePolicy(data.seats, seat, candidate, data.candidates, gov);
  return check.ok ? { ok: true, seat } : check;
}
