// Lokale modellen adviseren - ES-module, geen imports

const LOCAL_MODELS = Object.freeze([
  {
    tag: "qwen3.5:4b",
    maker: "Alibaba",
    taak: "Snelle, eenvoudige taken",
    downloadGB: 3.3,
    geheugenGB: 4.5,
    bron: "https://ollama.com/library/qwen3.5",
    gecontroleerd: "2026-12-25"
  },
  {
    tag: "qwen3.5:9b",
    maker: "Alibaba",
    taak: "Agenttaken en code",
    downloadGB: 6.6,
    geheugenGB: 8,
    bron: "https://ollama.com/library/qwen3.5",
    gecontroleerd: "2026-12-25"
  },
  {
    tag: "gemma4:12b",
    maker: "Google",
    taak: "Controleren en tekst",
    downloadGB: 7.7,
    geheugenGB: 10,
    bron: "https://ollama.com/library/gemma4",
    gecontroleerd: "2026-12-25"
  }
]);

const isKnown = (value) => Number.isFinite(value) && value >= 0;

// Deelt een model in voor deze pc. Onbekend geheugen geeft "onbekend", geen gok.
function classifyModel(model, pc) {
  const { ramGB, vramGB, freeDiskGB } = pc;
  const { downloadGB, geheugenGB } = model;

  if (isKnown(freeDiskGB) && freeDiskGB < downloadGB) return "past niet";
  if (isKnown(vramGB) && vramGB >= geheugenGB) return "past goed";
  if (!isKnown(ramGB)) return "onbekend";
  // 4 GB extra voor Windows en andere programma's.
  if (ramGB >= geheugenGB + 4) return "kan traag zijn";
  if (!isKnown(vramGB)) return "onbekend";
  return "past niet";
}
function adviseModels(pc) {
  const result = [];
  for (const model of LOCAL_MODELS) {
    const status = classifyModel(model, pc);
    result.push({ ...model, status });
  }
  return result;
}

// Werker en Controleur komen altijd van verschillende makers.
function suggestDuo(pc) {
  const passend = adviseModels(pc)
    .filter((model) => model.status === "past goed")
    .sort((a, b) => b.geheugenGB - a.geheugenGB);
  const werker = passend.find((model) => model.maker === "Alibaba");
  const controleur = passend.find((model) => model.maker !== "Alibaba");
  return werker && controleur ? { werker: werker.tag, controleur: controleur.tag } : null;
}

export { LOCAL_MODELS, classifyModel, adviseModels, suggestDuo };
