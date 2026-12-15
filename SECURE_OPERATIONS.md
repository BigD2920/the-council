# Veilige updater en zelfontwikkeling

## Waarom de bootstrap eerst handmatig moet

De oude release `v0.2.1` was alleen voorzien van een SHA-256-bestand dat naast de installer stond. Dat bewijst niet wie de checksum heeft gemaakt. De nieuwe updater accepteert uitsluitend een Ed25519-ondertekend manifest en weigert ontbrekende of ongeldige handtekeningen.

De eerste nieuwe versie moet daarom handmatig worden geïnstalleerd. De releaseworkflow zet de oude unsigned release uit het stabiele updatekanaal en publiceert de eerste signed build standaard als prerelease. Zo kan een oude app niet stilletjes de eerste bootstrap installeren zonder de nieuwe verificatiecode.

## Eenmalige sleutelconfiguratie

Voer vanaf de hoofdmap van de repository uit:

```powershell
node app/scripts/generate-update-key.mjs
```

Het script maakt `app/.secrets/update-signing-private.pem` en toont de base64-publieke sleutel. Het private bestand wordt genegeerd door Git. Commit of deel het nooit. Bewaar een versleutelde offline back-up.

Ga in GitHub naar **Settings → Secrets and variables → Actions** en voeg toe:

- Repository variable `UPDATE_SIGNING_PUBLIC_KEY`: de base64-publieke sleutel die het script toont.
- Repository secret `UPDATE_SIGNING_PRIVATE_KEY`: de volledige inhoud van `app/.secrets/update-signing-private.pem`.

De workflow controleert dat beide bestaan. Zonder beide waarden wordt geen release gepubliceerd. De publieke sleutel wordt in de Windows-app ingebouwd; de private sleutel wordt alleen door de GitHub Actions runner gebruikt om het manifest te ondertekenen.

## Eerste veilige installatie

1. Merge de beveiligings-PR pas nadat de Windows CI groen is.
2. De releaseworkflow maakt een signed **prerelease** en retireert `v0.2.1` als stabiele update.
3. Download uit die prerelease `SHA256SUMS.txt`, `SHA256SUMS.txt.sig` en de juiste installer (MSI of NSIS).
4. Controleer vóór installatie:

```powershell
node app/scripts/verify-update-manifest.mjs .\SHA256SUMS.txt .\SHA256SUMS.txt.sig PUBLIC_KEY_BASE64 .\The.Council_..._x64-setup.exe
```

Vervang `PUBLIC_KEY_BASE64` door de publieke sleutel uit GitHub en geef de exacte bestandsnaam van de gedownloade installer op. Het script moet melden: `OK: Ed25519-handtekening geldig en installer-SHA-256 komt overeen.`

5. Installeer deze bootstrap handmatig op elke Windows-pc. Doe dit vóór je het stabiele updatekanaal activeert.
6. Voeg daarna de repository variable `UPDATE_BOOTSTRAP_APPROVED=true` toe. Start de workflow **Release (automatic updates)** één keer via **Actions → Release → Run workflow**. Die run publiceert de eerste stabiele signed release. Vanaf dan kan de nieuwe updater automatisch bijwerken.

## Wat de updater controleert

- Alleen de vaste repository `BigD2920/the-council` en een geldig semantisch versienummer.
- Precies één installer passend bij MSI- of NSIS-installatielocatie.
- Ed25519-handtekening over de exacte bytes van `SHA256SUMS.txt`.
- SHA-256 van de gedownloade installer tegen die ondertekende manifestregel.
- Bestandsgrootte en veilige assetbestandsnamen.
- Databaseback-up vóór installatie.
- De installer moet eindigen met exitcode 0 (of 3010: succesvol, herstart vereist) voordat de app opnieuw wordt gestart. Fouten worden naar `update.log` geschreven.

De synchronisatiesleutel staat hier los van: die is alleen nodig voor de private datarepository `the-council-data`. Geef die sleutel uitsluitend toegang tot die ene repository, met Contents Read and write. De updater gebruikt geen PAT.

## Zelfontwikkeling

De app controleert GitHub CLI-aanmelding én schrijfrechten op exact `BigD2920/the-council`. Voor uitvoeren moet `gh auth login` voltooid zijn. De app maakt zelf een verse `council/*`-branch vanaf `origin/main`. Claude mag alleen bestanden aanpassen; het mag geen scripts/builds/tests uitvoeren, geen bestanden stagen/committen, niet pushen en geen PR maken. De app scant gevoelige paden, staget en commit met een geïsoleerde Git-configuratie zonder hooks of globale/systemconfig, controleert de remote/branch/werkboom en voert daarna pas de push en PR-aanmaak uit. Claude Code krijgt geen toestemming om zelf te pushen, PR's te maken of lokale build/test-scripts uit te voeren. Tests draaien op de geïsoleerde GitHub Actions-runner. De app weigert publicatie als Claude de gecontroleerde branch verlaat of niet-gecommitte wijzigingen achterlaat. Er wordt nooit automatisch gemerged.

De lokale Claude-permissies blokkeren ook toegang tot .git, lokale signing keys, SSH/AWS-configuratie en Git-credentials. Git-hooks worden uitgeschakeld en .git/config wordt tijdens zelfwerk alleen-lezen gemaakt. Een PR blijft altijd ter beoordeling van de eigenaar.

## Nog steeds handmatig te valideren

CI bewijst dat de code compileert en tests slagen; het bewijst niet dat de installer op elke echte Windows-machine probleemloos installeert, herstart of terugvalt. Test de eerste bootstrap op één pc, controleer versie en data, en installeer daarna op de tweede pc. Bewaar de databaseback-up totdat beide apparaten goed werken.

## Bescherm de hoofdbranch

Schakel in GitHub bij **Settings → Branches** voor `main` een branch protection rule in: wijzigingen alleen via pull requests, vereiste statuscheck van **Windows desktop build** (job `build`), geen force-pushes en geen branchverwijdering. Schakel bypass voor beheerders uit als GitHub dat in deze repository-instelling aanbiedt. Dit moet in GitHub zelf worden ingesteld; het maakt geen deel uit van een code-commit.
