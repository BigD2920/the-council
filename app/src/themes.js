// Thema's voor The Council. De kleuren zelf staan in style.css bij :root[data-theme="..."].
// Deze lijst is de enige bron voor de kiezer in Instellingen en voor het valideren van de voorkeur.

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
];

export const DEFAULT_THEME = "orchestrate";

/** Onbekende of ontbrekende waarden vallen veilig terug op het standaardthema. */
export function normalizeTheme(value) {
  const id = typeof value === "string" ? value.trim() : "";
  return THEMES.some(t => t.id === id) ? id : DEFAULT_THEME;
}

/** Zet het thema op het root-element; zonder DOM (tests) alleen de genormaliseerde id teruggeven. */
export function applyTheme(theme, root = typeof document !== "undefined" ? document.documentElement : null) {
  const id = normalizeTheme(theme);
  if (root && root.dataset) root.dataset.theme = id;
  return id;
}
