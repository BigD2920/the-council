// All-20 Council Improvement Board & Zelf-verbetercyclus (Phase 8):
// Gebruikt UITSLUITEND geanonimiseerde lokale statistieken (nooit profiel, geheimen of ruwe privéchats).
// Leden doen onafhankelijk verbetervoorstellen, een criticus beoordeelt en bewaart minderheidsstandpunten,
// en alle voorstellen komen op het Improvement Board ter beslissing van de eigenaar (Goedkeuren/Afwijzen/Uitstellen).
import { ensureCouncilPrefs, roundMembers, memberLabel, clip } from "./council-round.js";
import { ensureBenchmarks } from "./benchmarks.js";
import { analyzeConcentration } from "./roster-policy.js";

export function buildAnonymizedTelemetry(data) {
  const prefs = ensureCouncilPrefs(data);
  const benchmarks = ensureBenchmarks(data);
  const conc = analyzeConcentration(data.seats || [], data.candidates || []);
  const metrics = Array.isArray(data.metrics) ? data.metrics : [];
  const totalCalls = metrics.length;
  const failedCalls = metrics.filter(m => !m.ok).length;
  const avgMs = totalCalls ? Math.round(metrics.reduce((s, m) => s + (Number(m.ms) || 0), 0) / totalCalls) : 0;
  const resting = Object.entries(prefs.health || {})
    .filter(([, h]) => (h?.until || 0) > Date.now())
    .map(([k, h]) => `${k} (fouten: ${h.fails || 1})`);

  return {
    councilSeatsAssigned: conc.totalAssigned,
    seatsByBloc: conc.byBloc,
    usSeats: conc.usCount,
    israelSeats: conc.israelCount,
    russiaSeats: conc.russiaCount,
    activeFreeMembers: prefs.councilMembers.length,
    benchSize: prefs.bench.length,
    measuredBenchmarksCount: Object.keys(benchmarks).length,
    totalRecordedCalls: totalCalls,
    failedRecordedCalls: failedCalls,
    avgLatencyMs: avgMs,
    restingModels: resting,
    openProposalsCount: (data.proposals || []).filter(p => p.status === "Nieuw").length,
    deferredProposalsCount: (data.proposals || []).filter(p => p.status === "Uitgesteld").length,
  };
}

export function parseImprovementProposal(rawText, authorLabel) {
  const text = String(rawText || "").trim();
  if (!text) return null;
  const grab = key => {
    const m = text.match(new RegExp(`(?:^|\\n)\\s*(?:\\*\\*)?${key}(?:\\*\\*)?\\s*[:\\-]\\s*(.+)`, "i"));
    return m ? m[1].trim() : "";
  };
  const title = grab("Titel") || clip(text.split("\n")[0].replace(/^[#*\-\s]+/, ""), 90) || "Verbetervoorstel van de raad";
  const category = grab("Categorie") || "Algemeen";
  const impact = grab("Impact") || grab("Oplossing") || clip(text, 280);
  const risk = grab("Risico") || "Laag (alleen na review en tests)";
  const rollback = grab("Rollback") || "Wijziging terugdraaien via git revert of vorige instelling herstellen.";
  return {
    id: "imp-" + Math.random().toString(36).slice(2, 10),
    type: "improvement",
    title: clip(title, 110),
    category: clip(category, 40),
    detail: clip(`${impact}\nRisico: ${risk} · Kosten: €0 · Rollback: ${rollback}`, 900),
    risk: clip(risk, 200),
    cost: "€0",
    rollback: clip(rollback, 240),
    source: `Improvement Cycle · ${authorLabel}`,
    status: "Nieuw",
    createdAt: new Date().toISOString(),
  };
}

export async function runImprovementCycle({ data, keys = {}, claudeAvailable = false, ask, onProgress = () => {} }) {
  const telemetry = buildAnonymizedTelemetry(data);
  const { members, claudeChair } = roundMembers(data, { keys, claudeAvailable });
  const participants = members.length ? members.slice(0, 6) : (claudeChair ? [claudeChair] : []);
  if (!participants.length) {
    throw new Error("Geen verbonden raadsleden beschikbaar voor een verbetercyclus. Koppel eerst minstens één gratis AI of Claude Code.");
  }

  const telemetryText = JSON.stringify(telemetry, null, 2);
  const prompt =
    "Je neemt deel aan de periodieke zelf-verbetercyclus van The Council. " +
    "Je krijgt uitsluitend geanonimiseerde operationele statistieken (geen privégegevens). " +
    "Stel EÉN concrete, haalbare verbetering voor (budget €0, behoud 5/5/5/5-regioverdeling en expliciete gebruikersgoedkeuring). " +
    "Gebruik exact dit formaat:\nTitel: ...\nCategorie: (Routing / Benchmarks / UX / Privacy / Betrouwbaarheid)\nImpact: ...\nRisico: ...\nRollback: ...\n\nStatistieken:\n" +
    telemetryText;

  onProgress(`Verbetercyclus: ${participants.length} raadsleden stellen onafhankelijk verbeteringen voor…`);
  const proposals = [];
  const rawOutputs = [];

  for (const m of participants) {
    try {
      const out = await ask(m, [
        { role: "system", content: "Je bent lid van de Council Improvement Board. Geef één concreet, toetsbaar verbetervoorstel in het Nederlands." },
        { role: "user", content: prompt },
      ]);
      const parsed = parseImprovementProposal(out, memberLabel(m));
      if (parsed) {
        proposals.push(parsed);
        rawOutputs.push(`[${memberLabel(m)}]\n${clip(out, 900)}`);
      }
    } catch { /* individuele fout blokkeert cyclus niet */ }
  }

  if (!proposals.length) {
    throw new Error("Geen enkel raadslid kon een verbetervoorstel genereren.");
  }

  // Kritiekronde door onafhankelijk lid (bewaart minderheidsstandpunten)
  let critique = "";
  const critic = participants.find(p => p.kind === "cloud") || participants[0];
  if (proposals.length >= 2 && critic) {
    onProgress("Onafhankelijke kritiek op verbetervoorstellen…");
    try {
      critique = String(await ask(critic, [
        { role: "system", content: "Je bent de kritische reviewer van de Improvement Board. Wijs risico's, duplicaten en waardevolle minderheidsstandpunten aan in max. 6 korte punten." },
        { role: "user", content: rawOutputs.join("\n\n") },
      ]) || "").trim();
    } catch { /* kritiek is optioneel bij rate-limit */ }
  }

  if (critique) {
    for (const p of proposals) p.critique = clip(critique, 600);
  }
  return { proposals, critique, telemetry, participantCount: participants.length };
}

export function formatProposalHandoffBrief(proposal) {
  return [
    `## Voorstel: ${proposal.title}`,
    `- Bron: ${proposal.source || "The Council"}`,
    `- Status: ${proposal.status}`,
    `- Kostenimpact: ${proposal.cost || "€0"}`,
    `- Details:\n${proposal.detail || ""}`,
    proposal.critique ? `- Kritiek & minderheidsstandpunt:\n${proposal.critique}` : "",
    `- Rollback: ${proposal.rollback || "Revert commit/PR"}`,
    `- Veiligheidsregel: Werk op een aparte branch, open een PR met testbewijs; merge en release blijven bij de eigenaar.`,
  ].filter(Boolean).join("\n");
}

/**
 * Groepeert voorstellen met gelijkaardige titels (gedeelde trefwoorden) zodat
 * de voorzitter duplicaten kan samenvoegen en minderheidsstandpunten kan
 * bewaren (03_AI_COUNCIL_AND_BENCHMARKS.md: "consolideert duplicaten").
 */
export function consolidateProposals(proposals) {
  if (!Array.isArray(proposals) || !proposals.length) return [];
  const items = proposals.map((p, idx) => ({ ...p, _origIndex: idx }));
  const used = new Set();
  const groups = [];
  for (let i = 0; i < items.length; i++) {
    if (used.has(i)) continue;
    const group = { primary: items[i], duplicates: [] };
    used.add(i);
    const keys = titleKeywords(items[i].title);
    for (let j = i + 1; j < items.length; j++) {
      if (used.has(j)) continue;
      if (sharedKeywordCount(keys, titleKeywords(items[j].title)) >= 1) {
        group.duplicates.push(items[j]);
        used.add(j);
      }
    }
    groups.push(group);
  }
  return groups.map(g => ({
    ...g.primary,
    duplicateCount: g.duplicates.length,
    duplicates: g.duplicates.map(d => ({ id: d.id, title: d.title })),
  }));
}

function titleKeywords(title) {
  const stop = new Set(["met","een","de","het","en","of","voor","naar","op","in","aan","bij","over","door","uit","van","is","zijn","waar","hoe","wat","welke","die","dat"]);
  return String(title || "").toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(w => w.length > 3 && !stop.has(w));
}

function sharedKeywordCount(a, b) {
  const setB = new Set(b);
  return a.filter(w => setB.has(w)).length;
}
