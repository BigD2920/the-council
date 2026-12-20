// Foutmeldingen omzetten naar actiegerichte teksten in het Nederlands.
// Elke melding zegt niet alleen wat er mis is, maar ook wat de eigenaar eraan kan doen.
export function userError(raw) {
  const msg = String(raw || "").toLowerCase();

  if (/claude|gemini cli|ollama|lokaal programma|niet geïnstalleerd|not installed/.test(msg)) {
    return "Het lokaal programma is niet bereikbaar. Installeer het en meld je aan bij Instellingen → AI-verbindingen.";
  }
  if (/niet bereikbaar|connection|network|time.?out|verbinding/.test(msg)) {
    return "De AI-aanbieder is niet bereikbaar. Controleer je internetverbinding en probeer het opnieuw.";
  }
  if (/401|403|ongeldige sleutel|verlopen|authenticat/.test(msg)) {
    return "Je API-sleutel is ongeldig of verlopen. Plak een nieuwe sleutel bij Instellingen → AI-verbindingen.";
  }
  if (/404|niet beschikbaar|model niet/.test(msg)) {
    return "Dit model is niet beschikbaar met jouw sleutel. Kies een ander model bij AI-verbindingen.";
  }
  if (/429|limiet|quota|rate.?limit/.test(msg)) {
    return "De gratis limiet van deze aanbieder is bereikt. Probeer later opnieuw of kies een andere aanbieder.";
  }
  if (/500|storing|interne fout|server error/.test(msg)) {
    return "De AI-aanbieder heeft een storing. Probeer het over enkele minuten opnieuw.";
  }
  if (/sleutel|api key|token/.test(msg)) {
    return "Er is een probleem met je API-sleutel. Controleer de sleutel bij Instellingen → AI-verbindingen.";
  }
  return "Er is een fout opgetreden bij de AI-aanbieder. Probeer het opnieuw of kies een ander model.";
}

export function userErrorWithLabel(label, raw) {
  return `${label}: ${userError(raw)}`;
}
