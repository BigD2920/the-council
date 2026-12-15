# main beschermen (eenmalig, door de eigenaar)

Doel: niemand (ook geen AI) kan nog rechtstreeks naar `main` pushen of een PR met rode checks mergen.

1. Open https://github.com/BigD2920/the-council/settings/rules
2. Klik **New ruleset** → **New branch ruleset**.
3. Naam: `main beschermen`. Enforcement status: **Active**.
4. Target branches: **Add target** → **Include default branch**.
5. Vink aan:
   - **Restrict deletions**
   - **Require a pull request before merging** (Required approvals mag 0 blijven: jij bent de enige reviewer)
   - **Require status checks to pass** → **Add checks**: alleen `guard` (Samenwerkingsbewaker). Zet `build` hier niet bij: die draait alleen als `app/` wijzigt, dus PR's met enkel documenten zouden dan nooit mergebaar worden. Controleer bij app-PR's zelf dat *Windows desktop build* groen is. Vink ook **Require branches to be up to date before merging** aan.
   - **Block force pushes**
6. Klik **Create**.

Let op: GitHub biedt rulesets en branch protection voor **privé**-repo's alleen met een betaald abonnement (GitHub Pro of hoger). Met een gratis account en een privé-repo verschijnt de knop niet of werkt de regel niet. Dan blijven de checks wel zichtbaar op elke PR (rood kruis of groen vinkje): merge dan nooit een PR met een rood kruis.
