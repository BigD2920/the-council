// Tooltips voor NL-jargon (P1-4): bank, rotatie, veto, selfwork.
const JARGON = {
  bank: "Reservebank — AI-modellen die klaarstaan om in te vallen als een raadslid zijn limiet bereikt of uitvalt.",
  rotatie: "Rotatie — raadsleden worden om de beurt aan de beurt gezet, zodat alle 20 zetels eerlijk aan bod komen.",
  veto: "Veto — blokkeer een kandidaat of aanbieder zodat die nooit een zetel in de raad krijgt.",
  selfwork: "Zelfwerk — The Council werkt aan zichzelf: een plan wordt door vrije raadsleden beoordeeld, dan door de eigenaar goedgekeurd en pas daarna als PR uitgevoerd.",
};

export function jargonHtml(text) {
  if (!text) return text;
  const safe = escHtml(String(text));
  return safe.replace(/\b(bank|rotatie|veto|selfwork)\b/gi, (m, key) => {
    const tip = JARGON[key.toLowerCase()] || "";
    return `<span class="jargon" data-tip="${escAttr(tip)}">${m}</span>`;
  });
}

function escAttr(s) {
  return String(s || "").replace(/"/g, "&quot;").replace(/&/g, "&amp;");
}
function escHtml(s) {
  return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
