// Tabbalk voor het hoofdvenster: meerdere pagina's tegelijk open, zoals in een browser.
// Puur model (geen DOM), zodat het gedrag los getest kan worden.

export const MAX_TABS = 12;
export const DEFAULT_PAGE = "Overzicht";

export function nextTabId(tabs = []) {
  const max = tabs.reduce((n, t) => Math.max(n, Number(String(t?.id ?? "").replace(/\D/g, "")) || 0), 0);
  return "t" + (max + 1);
}

export function activePage(state) {
  const tab = state?.tabs?.find(t => t.id === state.activeId) || state?.tabs?.[0];
  return tab?.page || DEFAULT_PAGE;
}

/** Herstelt bewaarde tabs veilig: onbekende pagina's en dubbele/rare id's worden opgeruimd. */
export function normalizeTabs(value, allowed = null, fallback = DEFAULT_PAGE) {
  const list = Array.isArray(value?.tabs) ? value.tabs : [];
  const tabs = [];
  for (const item of list) {
    if (tabs.length >= MAX_TABS) break;
    const page = typeof item?.page === "string" && (!allowed || allowed.includes(item.page)) ? item.page : null;
    if (!page) continue;
    const id = typeof item?.id === "string" && /^t\d+$/.test(item.id) && !tabs.some(t => t.id === item.id) ? item.id : nextTabId(tabs);
    tabs.push({ id, page });
  }
  if (!tabs.length) tabs.push({ id: "t1", page: fallback });
  const activeId = tabs.some(t => t.id === value?.activeId) ? value.activeId : tabs[0].id;
  return { tabs, activeId };
}

/** Gaat naar een pagina in de actieve tab (zoals een link in de huidige browsertab). */
export function tabsAfterNavigate(state, page) {
  const current = state.tabs.find(t => t.id === state.activeId) || state.tabs[0];
  if (!current) return { tabs: [{ id: "t1", page }], activeId: "t1" };
  return { tabs: state.tabs.map(t => (t.id === current.id ? { ...t, page } : t)), activeId: current.id };
}

/** Opent een nieuwe tab en maakt die actief; bij het maximum gebeurt er niets. */
export function tabsAfterNew(state, page = DEFAULT_PAGE) {
  if (state.tabs.length >= MAX_TABS) return state;
  const tab = { id: nextTabId(state.tabs), page };
  return { tabs: [...state.tabs, tab], activeId: tab.id };
}

/** Sluit een tab; de buurman wordt actief. De laatste tab sluiten geeft een verse standaardtab. */
export function tabsAfterClose(state, closeId) {
  const index = state.tabs.findIndex(t => t.id === closeId);
  if (index < 0) return state;
  const tabs = state.tabs.filter(t => t.id !== closeId);
  if (!tabs.length) return { tabs: [{ id: "t1", page: DEFAULT_PAGE }], activeId: "t1" };
  const activeId = state.activeId === closeId ? (tabs[Math.min(index, tabs.length - 1)] || tabs[0]).id : state.activeId;
  return { tabs, activeId };
}
