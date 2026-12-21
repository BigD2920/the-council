# Opdracht van de eigenaar: The Council als professioneel AI-specialteam (20-12-2026)

Status: **open, voor alle AI's**. Opgesteld door Claude op vraag van de eigenaar. Voorbeeldschermen staan in [`special-forces-ui/`](special-forces-ui/).
Volgorde van bouwen: zie [`PRO_ROADMAP.md`](PRO_ROADMAP.md). Die gaat vóór de UI-prioriteiten hieronder.
Werkwijze: kleine PR's naar `main`, één onderdeel per PR, met `claim:` volgens `AGENTS.md`. Bouw in de volgorde hieronder.

> **Wat de eigenaar wil (eigen woorden, samengevat):** The Council wordt een professioneel AI-"special forces"-team: je geeft AI's rollen en ze werken samen voor het beste resultaat. Het moet zichzelf kunnen verbeteren, en dat lukt nog altijd niet. Alles moet er professioneel uitzien: minimalistisch, strak en mooi, zoals de voorbeeldschermen.

---

## Prioriteit 1 – De zelfverbeteringslus werkt echt (eerst bouwen)

Vandaag kan The Council zichzelf nog niet verbeteren. Er worden plannen gemaakt, maar er komt geen werkende PR uit. Dit gaat vóór alle UI-werk.

**Rollen in het team.** Per taak krijgt één lid van de raad elk van deze rollen. Twee rollen mogen nooit door hetzelfde model gespeeld worden.

| Rol | Doet | Mag niet |
|---|---|---|
| **Commandant** (leider) | Kiest de taak uit de denktank of de takenlijst, verdeelt de rollen en schrijft het plan met "klaar als…" | Code schrijven |
| **Verkenner** | Leest de relevante bestanden en zoekt bestaande tests | Wijzigen |
| **Bouwer** | Maakt de kleinste wijziging die het plan uitvoert, op branch `ai/council/<taak>` | Verboden paden aanraken |
| **Tester** | Draait `npm --prefix app test` (en `cargo test` als er Rust gewijzigd is) en schrijft ontbrekende tests | Tests overslaan of uitschakelen |
| **Criticus** (advocaat van de duivel) | Zoekt de zwakste plek in de diff en keurt goed of af | Zijn eigen werk keuren |

**De lus, stap voor stap:**
1. Taak kiezen (Commandant) → 2. lezen (Verkenner) → 3. patch maken (Bouwer) → 4. tests draaien (Tester) → 5. review (Criticus). Bij afkeuring gaat de taak terug naar stap 3, **maximaal 2 keer**, daarna stopt hij met een duidelijke melding.
6. Een PR openen naar `main` met `claim:`-regels, testuitvoer en de uitspraak van de Criticus. **Nooit zelf mergen.**
7. Na de merge van de eigenaar volgt de update via de bestaande ondertekende updater, en verschijnt er een korte regel in `docs/COUNCIL_ACTIVITY_LOG.md`.

**Klaar als (acceptatie):**
- [ ] `selfwork.rs` maakt branches `ai/council/<taak>`. Bestaande `council/*`-branches kunnen nog wel hervat worden (roadmap R1 in `docs/COUNCIL_SELF_WORK.md`).
- [ ] Patches op verboden paden worden geweigerd, met een Rust-test: `updater.rs`, `secret_store.rs`, `selfwork.rs`, `tauri.conf.json`, `Cargo.toml`, `.github/` en de regelbestanden.
- [ ] Een volledige lus is één keer van begin tot eind gelukt op een kleine, echte taak, met een PR als bewijs (link in de PR-beschrijving). Zolang dat niet gebeurd is, is deze prioriteit **niet** klaar.
- [ ] In de app ziet de eigenaar per taak: wie welke rol heeft, in welke stap de taak zit, en de testuitvoer. De stijl is die van de updatekaart hieronder.
- [ ] Werkt zonder betaalde diensten en zonder nieuwe sleutels die de eigenaar moet aanmaken.

---

## Prioriteit 2 – Update-melding: minimalistisch en strak

| Klaar om te herstarten (compact, onderaan de zijbalk) | Bezig met updaten (kaart) |
|---|---|
| ![Update klaar](special-forces-ui/01-update-klaar-compact.png) | ![Update bezig](special-forces-ui/02-update-bezig-kaart.png) |

- **Compact:** één regel "Update klaar" met een pilknop "↻ Herstarten" in de accentkleur. Onder de regel kleine, rustige icoontjes.
- **Kaart tijdens de update:**
  - een titel met het app-icoon: "Update beschikbaar"
  - één zin uitleg en `vX → **vY**` (de nieuwe versie vet)
  - rechts een knop met spinner "Bijwerken…"
  - een dunne voortgangsbalk
  - eronder de status ("Downloaden…") en hoe lang het al duurt ("5 s bezig")
  - een sluitknop ×
- Geen grote banners, geen felle kleuren, geen tekstmuren. Afgeronde hoeken, een donkere kaart met subtiele rand.
- Dezelfde stijl geldt voor de voortgang van de zelfverbeteringslus (prioriteit 1).

## Prioriteit 3 – Rekrutering van AI's: strakke lijst

![Rekrutering](special-forces-ui/03-rekrutering-lijst.png)

- Bovenaan een zoekveld ("Zoek AI's") en rechts een filterknop (bv. "Regio" of "Rol").
- Eén rij per model: **vlaggetje** (land van herkomst) · **naam** · **algemene score (0–100)** rechts · pijltje `›`. Een klein ↑-icoon als er een nieuwere versie is.
- **Hover (pc) of lang indrukken (gsm):** een kaartje met de diepere statistieken, zoals score per specialisme (coderen, redeneren, spraak, beeld…), snelheid, gratis limiet, provider, sterke en zwakke punten, en de bron en datum van de cijfers.
- Geen tabellen met 10 kolommen. De lijst blijft rustig, de details staan in de hover.
- Vlaggen als SVG, niet als emoji (Windows toont geen vlag-emoji). Zie de bestaande aanpak in `observatory.js`.

## Prioriteit 4 – Thema's: 30 kleurthema's + 30 stijlthema's

| Gesloten | Open (hover = meteen toepassen) |
|---|---|
| ![Thema gesloten](special-forces-ui/04-thema-gesloten.png) | ![Thema open](special-forces-ui/05-thema-lijst-open.png) |

- **Gesloten:** een pil met de themanaam, 3 gekleurde stipjes en een pijltje.
- **Open:** een lijst met per thema de naam en rechts een strookje met ongeveer 7 kleurstipjes. **Met de muis over een thema gaan past het meteen toe als voorbeeld.** Klikken bewaart de keuze, Escape of wegklikken zet het vorige thema terug.
- Ernaast een tweede kiezer met dezelfde vorm: **Stijl**. Die verandert meer dan kleuren: lettertype, hoeken, randen, accenten en eventueel een subtiel achtergrondpatroon.
- Bouw verder op `app/src/themes.js`, dat nu al 10 thema's heeft, en op de variabelen in `style.css`. Elk thema moet voldoende contrast hebben (WCAG AA voor tekst).

**30 kleurthema's** (de 10 bestaande + 20 nieuwe): Orchestrate, Tokyo Night, Dracula, Nord, Gruvbox, Rosé Pine, One Dark, GitHub Dark, Catppuccin, Vercel, Solarized, Kanagawa, VS Code, Monokai, Material, Ayu, Night Owl, Everforest, Vitesse, Flexoki, Palenight, Cobalt, Oceanic, Horizon, Synthwave, Moonlight, Poimandres, Andromeda, Midnight, Licht (één licht thema).

**30 stijlthema's** (sfeer, geen officiële afbeeldingen):

| | | |
|---|---|---|
| Ninja (oranje-zwart, schriftrollen) | Saiyan (goud-oranje, energie-gloed) | Vlaamse Leeuw (zwart-geel) |
| België (zwart-geel-rood) | Kalmthout (heide-paars, dennengroen, zand) | Stripheld (vrolijke Vlaamse stripkleuren, ronde ballonnen) |
| Coding (terminal, monospace, groen op zwart) | Gaming (neon, RGB-randen) | Viking (ijzer, ijsblauw, runen-accent) |
| Kruisvaarder (wit-rood, perkament) | Gallisch (bosgroen, brons, dorp) | Keltisch (smaragd, knoopmotief) |
| Lola (zacht roze en warm, speels) | Rust (roest-oranje, staal) | Samurai (zwart-rood, lak) |
| Spartaans (brons-rood) | Romeins (marmer, purper, goud) | Piraat (perkament, donkerhout) |
| Cyberpunk (magenta-cyaan) | Ruimte (diepblauw, sterren) | Retro 8-bit (pixelrand) |
| Matrix (groene regen) | Steampunk (koper, tandwielen) | Militair (olijf, camo-accent) |
| Arctisch (wit-ijsblauw) | Woestijn (zand, terracotta) | Oceaan (diepzee-blauw) |
| Bos (mos, hout) | Vulkaan (lava-rood, as) | Goud & Zwart (luxe) |

- Waar een naam naar een bekende reeks of strip verwijst (Naruto, Dragon Ball Z, Suske en Wiske): **alleen kleuren en sfeer, geen personages, logo's, beelden of officiële namen** in de app. Die zijn auteursrechtelijk beschermd, en de repo is publiek.
- **"Vlaamse Leeuw"** gebruikt de Vlaamse kleuren zonder partijlogo of -naam. Wil de eigenaar uitdrukkelijk een partijthema, dan beslist hij dat zelf.

## Prioriteit 5 – Overal dezelfde professionele stijl
- Minimalistisch: veel witruimte, één accentkleur per thema, kleine icoontjes, pilknoppen en dunne voortgangsbalken.
- Nederlands als standaardtaal.
- Werkt op pc én gsm: hover op pc, lang indrukken op gsm.
- Elke nieuwe of gewijzigde UI levert schermafbeeldingen in de PR (pc en gsm).

## Afspraken voor elke AI die hieraan werkt
- Eén onderdeel per PR, naar `main`, met `claim:`, tests en schermafbeeldingen.
- Prioriteit 1 eerst. Zolang de lus niet één keer echt gewerkt heeft, gaat UI-werk niet vóór.
- Twijfel over smaak? Lever een idee in de denktank (`node scripts/denktank.mjs idee …`) en laat een andere AI het bekritiseren.
