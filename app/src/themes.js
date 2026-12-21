// Thema's en stijlen voor The Council.
// - Kleurthema's: alleen kleuren, via de CSS-variabelen in style.css (:root[data-theme="..."]).
// - Stijlthema's: sfeer (lettertype, hoeken, accent, patroon) via :root[data-style="..."].
// Deze lijst is de enige bron voor de kiezers in Instellingen en voor het valideren van de voorkeur.

export const THEMES = [
  { id: "orchestrate", label: "Orchestrate", swatch: ["#0d1017", "#151a25", "#292f40", "#9286ec", "#eef0f7"] },
  { id: "tokyo-night", label: "Tokyo Night", swatch: ["#1a1b26", "#1f2335", "#3b4261", "#7aa2f7", "#c0caf5"] },
  { id: "dracula", label: "Dracula", swatch: ["#282a36", "#21222c", "#44475a", "#bd93f9", "#f8f8f2"] },
  { id: "nord", label: "Nord", swatch: ["#2e3440", "#3b4252", "#4c566a", "#88c0d0", "#eceff4"] },
  { id: "gruvbox", label: "Gruvbox", swatch: ["#282828", "#3c3836", "#504945", "#d79921", "#ebdbb2"] },
  { id: "rose-pine", label: "Rosé Pine", swatch: ["#191724", "#1f1d2e", "#26233a", "#c4a7e7", "#e0def4"] },
  { id: "one-dark", label: "One Dark", swatch: ["#282c34", "#21252b", "#3e4451", "#61afef", "#abb2bf"] },
  { id: "github-dark", label: "GitHub Dark", swatch: ["#0d1117", "#161b22", "#30363d", "#58a6ff", "#e6edf3"] },
  { id: "catppuccin", label: "Catppuccin", swatch: ["#1e1e2e", "#181825", "#313244", "#cba6f7", "#cdd6f4"] },
  { id: "vercel", label: "Vercel", swatch: ["#000000", "#0a0a0a", "#333333", "#0070f3", "#ededed"] },
  { id: "solarized", label: "Solarized", swatch: ["#002b36", "#073642", "#1c5666", "#b58900", "#93a1a1"] },
  { id: "kanagawa", label: "Kanagawa", swatch: ["#1f1f28", "#2a2a37", "#3c3c4e", "#7e9cd8", "#dcd7ba"] },
  { id: "vscode", label: "VS Code", swatch: ["#1e1e1e", "#252526", "#3c3c3c", "#007acc", "#d4d4d4"] },
  { id: "monokai", label: "Monokai", swatch: ["#272822", "#2f3029", "#49483e", "#a6e22e", "#f8f8f2"] },
  { id: "material", label: "Material", swatch: ["#263238", "#2e3d44", "#455a64", "#82aaff", "#eeffff"] },
  { id: "ayu", label: "Ayu", swatch: ["#0b0e14", "#11151c", "#242a35", "#e6b450", "#bfbdb6"] },
  { id: "night-owl", label: "Night Owl", swatch: ["#011627", "#0b2942", "#1d3b53", "#82aaff", "#d6deeb"] },
  { id: "everforest", label: "Everforest", swatch: ["#2d353b", "#343f44", "#475258", "#a7c080", "#d3c6aa"] },
  { id: "vitesse", label: "Vitesse", swatch: ["#121212", "#1a1a1a", "#2c2c2c", "#4d9375", "#dbd7ca"] },
  { id: "flexoki", label: "Flexoki", swatch: ["#100f0f", "#1c1b1a", "#343331", "#d0a215", "#cecdc3"] },
  { id: "palenight", label: "Palenight", swatch: ["#292d3e", "#303449", "#444267", "#c792ea", "#a6accd"] },
  { id: "cobalt", label: "Cobalt", swatch: ["#193549", "#1f4662", "#2b5b78", "#ffc600", "#e1efff"] },
  { id: "oceanic", label: "Oceanic", swatch: ["#1b2b34", "#243b45", "#3a5966", "#6699cc", "#c0c5ce"] },
  { id: "horizon", label: "Horizon", swatch: ["#1c1e26", "#232530", "#3b3e4e", "#e95678", "#cbcecf"] },
  { id: "synthwave", label: "Synthwave", swatch: ["#241b2f", "#2a2139", "#46345f", "#f92aad", "#f0e6ff"] },
  { id: "moonlight", label: "Moonlight", swatch: ["#1e2030", "#222436", "#3b4261", "#82aaff", "#c8d3f5"] },
  { id: "poimandres", label: "Poimandres", swatch: ["#1b1e28", "#252b37", "#3a4356", "#5de4c7", "#a6accd"] },
  { id: "andromeda", label: "Andromeda", swatch: ["#23262e", "#2b2f38", "#434a58", "#c74ded", "#d5ced9"] },
  { id: "midnight", label: "Midnight", swatch: ["#0f1117", "#161a23", "#2b3040", "#6f8cff", "#d7dcea"] },
  { id: "licht", label: "Licht", swatch: ["#f7f7f4", "#ffffff", "#d6d6ce", "#4f5bd5", "#24262b"] },
];

// Stijlthema's: sfeer, geen officiële namen of afbeeldingen van bestaande reeksen.
export const STYLES = [
  { id: "standaard", label: "Standaard", swatch: ["#9286ec", "#151a25", "#eef0f7"] },
  { id: "ninja", label: "Ninja", swatch: ["#ff7a1a", "#16120f", "#f5efe6"] },
  { id: "saiyan", label: "Saiyan", swatch: ["#ffb000", "#1d1306", "#ffe9a8"] },
  { id: "vlaamse-leeuw", label: "Vlaamse Leeuw", swatch: ["#f2c500", "#11100c", "#f5f1e6"] },
  { id: "belgie", label: "België", swatch: ["#f2c500", "#111111", "#f2f2f2"] },
  { id: "kalmthout", label: "Kalmthout", swatch: ["#b59ae0", "#1f2a1c", "#eadfc8"] },
  { id: "stripheld", label: "Stripheld", swatch: ["#e8453c", "#fff6c9", "#1f2a44"] },
  { id: "viking", label: "Viking", swatch: ["#c98b3a", "#18212a", "#e8eef2"] },
  { id: "gallisch", label: "Gallisch", swatch: ["#c9a227", "#1d2619", "#eef3e6"] },
  { id: "keltisch", label: "Keltisch", swatch: ["#3fbf7f", "#122019", "#e9f2ec"] },
  { id: "coding", label: "Coding", swatch: ["#39d353", "#0a0f0a", "#c9f7c9"] },
  { id: "gaming", label: "Gaming", swatch: ["#ff2bd6", "#0d0b1a", "#e9e4ff"] },
  { id: "kruisvaarder", label: "Kruisvaarder", swatch: ["#b3121f", "#f3ead7", "#2a2018"] },
  { id: "lola", label: "Lola", swatch: ["#f29cb7", "#2b1f24", "#fde8ef"] },
  { id: "rust", label: "Rust", swatch: ["#e2583e", "#1f2326", "#e6e1dc"] },
  { id: "samurai", label: "Samurai", swatch: ["#ff3b3b", "#0d0d0d", "#f2e9e1"] },
  { id: "spartaans", label: "Spartaans", swatch: ["#d4683f", "#231a14", "#ecd9b8"] },
  { id: "romeins", label: "Romeins", swatch: ["#6a2a7a", "#eeeae2", "#2a2230"] },
  { id: "piraat", label: "Piraat", swatch: ["#c9a35b", "#2a1f14", "#f1e4c7"] },
  { id: "cyberpunk", label: "Cyberpunk", swatch: ["#00f0ff", "#12001f", "#f6e8ff"] },
  { id: "ruimte", label: "Ruimte", swatch: ["#7aa2ff", "#060b1f", "#dfe6ff"] },
  { id: "retro-8bit", label: "Retro 8-bit", swatch: ["#ffcc00", "#1a1c2c", "#f4f4f4"] },
  { id: "matrix", label: "Matrix", swatch: ["#00ff41", "#000000", "#a6ffb8"] },
  { id: "steampunk", label: "Steampunk", swatch: ["#c98a3a", "#241a12", "#ecd8b5"] },
  { id: "militair", label: "Militair", swatch: ["#9fb06a", "#1e2117", "#e3e6d6"] },
  { id: "arctisch", label: "Arctisch", swatch: ["#1677a8", "#eef6fa", "#1c2b33"] },
  { id: "woestijn", label: "Woestijn", swatch: ["#a4471f", "#efe0c4", "#3a2a1c"] },
  { id: "oceaan", label: "Oceaan", swatch: ["#1fb6c9", "#04202e", "#d6f2f7"] },
  { id: "bos", label: "Bos", swatch: ["#8bb34a", "#1b2416", "#e4e8d8"] },
  { id: "vulkaan", label: "Vulkaan", swatch: ["#ff4b1f", "#1a1414", "#f3d9cf"] },
  { id: "goud-zwart", label: "Goud & Zwart", swatch: ["#d4af37", "#0b0b0b", "#f5eccf"] },
  { id: "dbz", label: "DBZ", swatch: ["#ff9800", "#1a1a1a", "#fffde7"] },
  { id: "naruto", label: "Naruto", swatch: ["#ff6f00", "#151515", "#e3f2fd"] },
  { id: "minecraft", label: "Minecraft", swatch: ["#4caf50", "#3e2723", "#fff9c4"] },
  { id: "halo", label: "Halo", swatch: ["#00bfa5", "#263238", "#eceff1"] },
  { id: "valorant", label: "Valorant", swatch: ["#ff0040", "#0a0a0a", "#f5f5f5"] },
  { id: "hacker", label: "Hacker", swatch: ["#00ff00", "#0d0d0d", "#ccffcc"] },
  { id: "terminal", label: "Terminal", swatch: ["#00ccff", "#1a1a2e", "#e0e0e0"] },
  { id: "league", label: "League", swatch: ["#1a1a1a", "#c59d5f", "#f4f4f4"] },
];

export const DEFAULT_THEME = "orchestrate";
export const DEFAULT_STYLE = "standaard";

/** Onbekende of ontbrekende waarden vallen veilig terug op het standaardthema. */
export function normalizeTheme(value) {
  const id = typeof value === "string" ? value.trim() : "";
  return THEMES.some(t => t.id === id) ? id : DEFAULT_THEME;
}

export function normalizeStyle(value) {
  const id = typeof value === "string" ? value.trim() : "";
  return STYLES.some(s => s.id === id) ? id : DEFAULT_STYLE;
}

/** Zet het thema op het root-element; zonder DOM (tests) alleen de genormaliseerde id teruggeven. */
export function applyTheme(theme, root = typeof document !== "undefined" ? document.documentElement : null) {
  const id = normalizeTheme(theme);
  if (root && root.dataset) root.dataset.theme = id;
  return id;
}

/** Zet de stijl op het root-element; zonder DOM alleen de genormaliseerde id teruggeven. */
export function applyStyle(style, root = typeof document !== "undefined" ? document.documentElement : null) {
  const id = normalizeStyle(style);
  if (root && root.dataset) root.dataset.style = id;
  return id;
}
