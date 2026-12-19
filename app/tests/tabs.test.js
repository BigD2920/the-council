import test from "node:test";
import assert from "node:assert/strict";
import { normalizeTabs, tabsAfterNavigate, tabsAfterNew, tabsAfterClose, activePage, nextTabId, MAX_TABS } from "../src/tabs.js";

const base = () => ({ tabs: [{ id: "t1", page: "Overzicht" }], activeId: "t1" });

test("navigeren verandert de actieve tab, niet het aantal tabs", () => {
  const next = tabsAfterNavigate(base(), "Chat");
  assert.equal(next.tabs.length, 1);
  assert.equal(next.tabs[0].page, "Chat");
  assert.equal(next.activeId, "t1");
  assert.equal(activePage(next), "Chat");
});

test("nieuwe tab wordt actief en ids blijven uniek", () => {
  let state = base();
  state = tabsAfterNew(state, "Chat");
  state = tabsAfterNew(state, "Apps");
  assert.deepEqual(state.tabs.map(t => t.id), ["t1", "t2", "t3"]);
  assert.equal(state.activeId, "t3");
  assert.equal(activePage(state), "Apps");
});

test("het maximum aantal tabs wordt nooit overschreden", () => {
  let state = base();
  for (let i = 0; i < MAX_TABS + 5; i++) state = tabsAfterNew(state);
  assert.equal(state.tabs.length, MAX_TABS);
});

test("een tab sluiten kiest de buurman en de laatste geeft een standaardtab", () => {
  let state = tabsAfterNew(tabsAfterNew(base(), "Chat"), "Apps");
  state = tabsAfterClose(state, "t3");
  assert.deepEqual(state.tabs.map(t => t.page), ["Overzicht", "Chat"]);
  assert.equal(state.activeId, "t2", "de actieve tab was de gesloten tab: de buurman wordt actief");
  state = tabsAfterClose(state, "t2");
  state = tabsAfterClose(state, "t1");
  assert.deepEqual(state.tabs, [{ id: "t1", page: "Overzicht" }]);
  assert.equal(state.activeId, "t1");
});

test("normalizeTabs filtert onbekende pagina's, dubbele id's en herstelt de actieve tab", () => {
  const allowed = ["Overzicht", "Chat", "Apps"];
  const state = normalizeTabs({ tabs: [{ id: "t1", page: "Chat" }, { id: "t1", page: "Apps" }, { id: "x", page: "Bestaat-niet" }, { id: "t5", page: "Overzicht" }], activeId: "t5" }, allowed);
  assert.deepEqual(state.tabs.map(t => [t.id, t.page]), [["t1", "Chat"], ["t2", "Apps"], ["t5", "Overzicht"]]);
  assert.equal(state.activeId, "t5");
  assert.equal(normalizeTabs({ tabs: [], activeId: "t9" }).activeId, "t1");
  assert.equal(normalizeTabs(null).tabs[0].page, "Overzicht");
  assert.equal(nextTabId([{ id: "t7" }]), "t8");
});
