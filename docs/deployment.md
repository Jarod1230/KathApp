# Livebetrieb

Wie KathApp ins Internet kommt. Begründung der Bauweise:
[ADR 0010](decisions/0010-production-deployment.md).

## Aufbau

Ein Container enthält API und Weboberfläche. Dazu kommen Postgres und, auf
einem eigenen Server, Caddy für HTTPS. Beim Start des Containers laufen
nacheinander:

1. Datenbank-Migrationen (`prisma migrate deploy`),
2. kuratierter Import und Bildimport (ADR 0007, 0008),
3. die API, die auch die Weboberfläche ausliefert.

```bash
docker build -t kathapp .
```

## Einstellungen

**Laufzeit** (Umgebungsvariablen des Containers):

| Variable | Pflicht | Bedeutung |
| --- | --- | --- |
| `DATABASE_URL` | ja | Postgres-Verbindung |
| `JWT_SECRET` | ja | Langer Zufallswert (`openssl rand -hex 32`). Ohne ihn startet die API nicht |
| `PORT` | nein | Standard `3000` |
| `TRUST_PROXY` | hinter Proxy | Anzahl Proxys davor, meist `1`. Ohne Wert gilt 0: dann zählt das Rate-Limit alle Besucher als einen |
| `CORS_ORIGINS` | nein | `none` im Ein-Container-Betrieb. Kommagetrennte Origins, wenn die Weboberfläche woanders liegt |
| `RATE_LIMIT_PER_MINUTE` | nein | Anfragen je IP und Minute, Standard `120` |
| `CSP_IMG_SRC` | nein | Zusätzliche Bild-Hosts (`https://…`), nur für Kartenkacheln |
| `CURATED_IMPORT` | nein | `off` überspringt den Import beim Start |
| `WEB_DIST_DIR` | – | Im Image gesetzt (`/app/web`) |
| `AUTH_DEV_LOGIN` | – | **Nie setzen.** Vergibt Tokens für beliebige Adressen (ADR 0003) |

**Build** (Argumente für `docker build`, landen im Web-Bundle):

| Argument | Bedeutung |
| --- | --- |
| `VITE_CONTRIBUTIONS` | `on` blendet Mitwirken/Anmelden ein. Erst sinnvoll mit echten Konten |
| `VITE_MAP_TILE_URL`, `VITE_MAP_TILE_ATTRIBUTION` | Kartenkacheln eines Anbieters. Leer = eingebaute Karte ohne Anfragen an Dritte |

## Auf einem eigenen Server (VPS)

Voraussetzungen: ein Linux-Server mit Docker, eine Domain, deren A-Eintrag
(und ggf. AAAA) auf den Server zeigt.

```bash
git clone https://github.com/Jarod1230/KathApp.git
cd KathApp/deploy
cp .env.example .env        # DOMAIN, POSTGRES_PASSWORD, JWT_SECRET eintragen
docker compose up -d --build
```

Caddy holt das Zertifikat beim ersten Aufruf selbst. Aktualisieren:

```bash
cd KathApp && git pull && cd deploy && docker compose up -d --build
```

Sicherungen landen täglich in `deploy/backups/` (14 Tage). Sie liegen auf
demselben Server — eine zweite Kopie woanders (z. B. die Sicherungsfunktion
des Anbieters) ist trotzdem nötig. Zurückspielen:

```bash
gunzip -c backups/kathapp-JJJJ-MM-TT.sql.gz | docker compose exec -T postgres psql -U kathapp kathapp
```

Server-Pflege: automatische Sicherheitsupdates des Betriebssystems
einschalten (Debian/Ubuntu: `unattended-upgrades`), SSH nur mit Schlüssel.

## Auf einer Plattform (PaaS)

Jede Plattform, die ein Dockerfile baut und Postgres anbietet, reicht:
Dienst aus diesem Repository mit dem `Dockerfile` im Wurzelverzeichnis
anlegen, Postgres in derselben Region anlegen, `DATABASE_URL`, `JWT_SECRET`,
`TRUST_PROXY=1` und `CORS_ORIGINS=none` setzen, Health-Check auf `/health`.

## Festgelegt

- Domain: `kath.club` (Maintainer, 12.12.2026).
- Hoster: Hetzner Online GmbH, mit Auftragsverarbeitungsvertrag
  (Maintainer, 12.12.2026). Die Datenschutzerklärung sagt „Rechenzentrum in
  Deutschland“ — beim Anlegen des Servers also **Nürnberg oder Falkenstein**
  wählen, nicht Helsinki.

## Alles kommt vom eigenen Server

Skripte, Stylesheets, Schriften, Bilder und die Kartengrundlage werden mit der
App ausgeliefert; kein Aufruf der Seite lädt etwas von einem anderen Host.
Drei Stellen sichern das ab:

- Die Content-Security-Policy erlaubt für Skripte, Styles, Schriften und
  Verbindungen nur die eigene Adresse; der Browser blockiert alles andere
  (Test: `apps/api/test/integration/web-app.http.spec.ts`).
- Der Smoke-Test der CI prüft `index.html` und die CSS-Dateien des fertigen
  Images auf fremde Hosts (`scripts/smoke-test.sh`).
- Eine neue Abhängigkeit, die etwas nachlädt (Schrift-CDN, Analyse,
  eingebettete Karte), scheitert damit sichtbar — und muss dann auch in die
  Datenschutzerklärung.

Ausnahme nur auf ausdrücklichen Wunsch: Kartenkacheln über
`VITE_MAP_TILE_URL` und `CSP_IMG_SRC`.

## Checkliste vor dem Livegang

- [ ] Platzhalter in `apps/web/src/legal/operator.ts` ersetzt (Name,
      ladungsfähige Anschrift, E-Mail). Solange Werte in eckigen Klammern
      stehen, zeigen Impressum und Datenschutz „Angaben fehlen noch“.
- [ ] Datenschutzerklärung von jemandem mit Rechtskenntnis gelesen. Sie
      beschreibt, was die Anwendung technisch tut; sie ist keine
      Rechtsberatung.
- [ ] Mit dem Hosting-Anbieter einen Auftragsverarbeitungsvertrag
      (Art. 28 DSGVO) abgeschlossen — bei den gängigen Anbietern ein Klick im
      Kundenkonto.
- [ ] Prüfen, dass das Hosting keine Zugriffsprotokolle länger speichert, als
      die Datenschutzerklärung sagt (die Vorlage in `deploy/` schreibt keine).
- [ ] `JWT_SECRET` und `POSTGRES_PASSWORD` sind neue Zufallswerte;
      `AUTH_DEV_LOGIN` ist nicht gesetzt.
- [ ] Nach dem Start: `https://<domain>/health/ready` antwortet `ready`, die
      Karte zeigt Einträge, Impressum und Datenschutz sind erreichbar.

## Anbieter

Stand der Recherche: 11.12.2026. Preise ändern sich — vor der Bestellung auf
der Seite des Anbieters prüfen.

| Anbieter | Was | Preis | Standort | Aufwand |
| --- | --- | --- | --- | --- |
| [netcup](https://www.netcup.com/server/vps) VPS 500 G12.5 | Eigener Server, 2 Kerne, 4 GB, 64 GB | 9,50 €/Monat inkl. MwSt. bei 12 Monaten Laufzeit | Nürnberg wählbar | Einmal einrichten (ca. 30–60 min mit `deploy/`), danach Updates selbst |
| [Hetzner Cloud](https://www.hetzner.com/de/cloud/cost-optimized/) CX23 | Eigener Server, 2 vCPU, 4 GB, 40 GB | 7,13 €/Monat inkl. MwSt. — laut Hetzner-Seite **derzeit nicht bestellbar**; nach zwei Preiserhöhungen 2026 kostet der bestellbare CPX22 in Deutschland 23,79 € | Nürnberg, Falkenstein | wie netcup |
| [Render](https://render.com/pricing) | Plattform, baut aus GitHub | Dienst 7 $ + Postgres 6 $ ≈ 13 $/Monat (kleinste Stufen) | [Frankfurt](https://render.com/docs/regions) | Kein Server zu pflegen; US-Unternehmen mit EU-Rechenzentrum |

Hintergrund zu Hetzner:
[Preisanpassung und Verfügbarkeit 2026](https://www.bitdoze.com/de/hetzner-cloud-guenstige-tarife/).
