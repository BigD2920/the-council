// Review van een zelfwerk-plan door de vrije raadsleden vóór een agent (Claude Code/Gemini CLI) het uitvoert.
// `reviewSelfworkPlan` is async en roept de council-round-pipeline aan met alleen vrije (niet-Claude) leden.
// Alle HTML-hulpers zijn puur en met node:test testbaar. `esc` wordt van buitenaf meegegeven (XSS-veilig).

import { runCouncilRound, roundMembers, memberLabel } from "./council-round.js";
import { makeAsk } from "./council-chat.js";

/** Bouwt de review-vraag die elke vrije raadslid krijgt. */
export function buildSelfworkReviewPrompt(task, plan) {
  return `Je bent lid van The Council en geeft een kritische review van een plan dat The Council aan een agent (Claude Code of Gemini CLI) wil laten uitvoeren in de repository van de gebruiker. Voer niets uit; beoordeel alleen het plan.

Opdracht van de eigenaar:
${String(task || "")}

Plan (nog NIET uitgevoerd):
${String(plan || "")}

Review het plan op uitvoerbaarheid en veiligheid. Geef maximaal 8 korte punten in het Nederlands: (1) ontbrekende of onduidelijke stappen, (2) risico's of fouten, (3) een betere aanpak als die duidelijk is. Als het plan goed en compleet is, zeg dat kort. Vermijd algemene wensen; verwijs naar de genoemde bestanden.`;
}

/** Voert een review uit door vrije raadsleden. Geeft {final, chair, answers, notes, error, at} of {error} bij falen. */
export async function reviewSelfworkPlan({ data, invoke, providers, task, plan }) {
  const at = new Date().toLocaleString("nl-BE");
  try {
    const keys = Object.fromEntries((providers || []).map(p => [p.id, !!p.has_key]));
    const hasKey = Object.values(keys).some(Boolean);
    if (!hasKey) return { at, error: "Geen vrije raadsleden met actieve API-sleutel beschikbaar voor review." };

    // Werk op een kloon van de voorkeuren zodat de echte data niet gemuteerd wordt en Claude niet als reviewer meedoet.
    const reviewData = { preferences: { ...(data && data.preferences ? data.preferences : {}) } };
    const { members } = roundMembers(reviewData, { keys, claudeAvailable: false, limit: 3 });
    if (!members.length) return { at, error: "Geen vrije raadsleden beschikbaar voor review." };

    const ask = makeAsk(invoke);
    const question = buildSelfworkReviewPrompt(task, plan);
    const result = await runCouncilRound({
      question,
      members,
      ask,
      parallel: 3,
      onProgress: () => {},
      onActivity: () => {},
    });
    return {
      at,
      final: result.final,
      chair: result.chair ? memberLabel(result.chair) : "",
      answers: (result.answers || []).map(a => ({
        label: memberLabel(a.member),
        ok: Boolean(a.ok),
        text: a.text || "",
        error: a.error || "",
        ms: a.ms || 0,
      })),
      notes: result.notes || [],
      error: "",
    };
  } catch (e) {
    return { at, error: String(e?.message ?? e) };
  }
}

/** Geeft true als er een (succesvolle of foutmeldingende) review op een taak staat. */
export function hasSelfworkReview(review) {
  return Boolean(review) && (Boolean(review.final) || Boolean(review.error));
}

/** HTML-blok met de review, geëscap en XSS-veilig. Lege string zonder review. */
export function selfworkReviewHtml(review, esc) {
  if (!hasSelfworkReview(review)) return "";
  const at = review.at ? ` · ${esc(review.at)}` : "";
  const chair = review.chair ? ` door ${esc(review.chair)}` : "";
  if (!review.final && review.error) {
    return `<div class="sw-review"><div class="paneltitle"><h4>🔍 Review door de vrije raad</h4><small>niet beschikbaar${at}</small><p>${esc(review.error)}</p></div></div>`;
  }
  const answers = Array.isArray(review.answers)
    ? review.answers
      .map(a => `<div class="council-answer"><small>${esc(a.label)}${a.ms ? " · " + (a.ms / 1000).toFixed(1) + " s" : ""}</small><p>${esc(a.ok ? a.text : "Geen antwoord: " + (a.error || ""))}</p></div>`)
      .join("")
    : "";
  const okCount = Array.isArray(review.answers) ? review.answers.filter(a => a.ok).length : 0;
  const total = Array.isArray(review.answers) ? review.answers.length : 0;
  const answersBlock = answers
    ? `<details><summary>Alle beoordelingen (${okCount}/${total})</summary>${answers}</details>`
    : "";
  return `<div class="sw-review"><div class="paneltitle"><h4>🔍 Review door de vrije raad</h4><small>Door${chair}${at}</small>${review.final ? `<div class="sw-review-final">${esc(review.final)}</div>` : ""}${answersBlock}</div></div>`;
}