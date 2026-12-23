/*
 * Studio-onderdeel: tandwiel-menu (gear menu) · v1.0.0
 * Patroon: één ⚙-knop. Tik erop -> een rij optie-icoontjes. Tik op een icoontje -> de opties van dat icoontje.
 * Er staat altijd hoogstens één optiepaneel open. Geen afhankelijkheden, werkt in elke moderne browser.
 *
 * Gebruik:
 *   const menu = StudioGearMenu.create({
 *     label: 'Instellingen',                       // schermlezertekst van het tandwiel
 *     items: [
 *       { id: 'timer', icon: '⏱', label: 'Timer', build: () => mijnTimerPaneel() },
 *       { id: 'sound', icon: '🎵', label: 'Achtergrondgeluid', build: () => mijnGeluidPaneel() },
 *     ],
 *   });
 *   container.appendChild(menu.el);
 *   // menu.close() sluit alles; menu.open('sound') opent meteen een paneel.
 *
 * build() geeft een DOM-element terug en wordt pas opgeroepen bij de eerste keer openen.
 */
(function (root) {
  'use strict';
  function mkBtn(icon, label, cls) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = cls; b.textContent = icon;
    b.setAttribute('aria-label', label); b.title = label; b.setAttribute('aria-expanded', 'false');
    return b;
  }
  function create(opts) {
    const o = opts || {}; const items = o.items || [];
    const wrap = document.createElement('div'); wrap.className = 'sgm' + (o.className ? ' ' + o.className : '');
    const gear = mkBtn(o.icon || '⚙', o.label || 'Instellingen', 'sgm-btn sgm-gear');
    const bar = document.createElement('div'); bar.className = 'sgm-bar'; bar.hidden = true; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', o.label || 'Instellingen');
    const panels = document.createElement('div'); panels.className = 'sgm-panels';
    const state = items.map((it) => {
      const b = mkBtn(it.icon, it.label, 'sgm-btn sgm-item');
      const p = document.createElement('div'); p.className = 'sgm-panel'; p.hidden = true; p.dataset.id = it.id;
      b.addEventListener('click', (e) => { e.stopPropagation(); open(p.hidden ? it.id : null); });
      bar.appendChild(b); panels.appendChild(p);
      return { it, b, p, built: false };
    });
    function open(id) {
      if (id) { bar.hidden = false; gear.setAttribute('aria-expanded', 'true'); }
      state.forEach((s) => {
        const on = s.it.id === id;
        if (on && !s.built) { s.p.appendChild(s.it.build()); s.built = true; }
        s.p.hidden = !on; s.b.setAttribute('aria-expanded', String(on)); s.b.classList.toggle('on', on);
      });
    }
    function close() { bar.hidden = true; gear.setAttribute('aria-expanded', 'false'); open(null); }
    gear.addEventListener('click', (e) => { e.stopPropagation(); if (bar.hidden) { bar.hidden = false; gear.setAttribute('aria-expanded', 'true'); } else close(); });
    wrap.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !bar.hidden) { e.stopPropagation(); close(); gear.focus(); } });
    wrap.append(gear, bar, panels);
    return { el: wrap, open, close };
  }
  root.StudioGearMenu = { create, version: '1.0.0' };
})(typeof window !== 'undefined' ? window : globalThis);
