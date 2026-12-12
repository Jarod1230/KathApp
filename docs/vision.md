# Vision — KathApp

## Zielbild

KathApp ist eine **öffentliche, moderne Web-App, in der sich jeder über die
Wunder der katholischen Kirche informieren kann**: wo sie geschehen sind, was
die Kirche über sie entschieden hat und wie der Stand heute ist — anerkannt, in
Prüfung, mit Vorbehalt oder nicht anerkannt.

Daneben steht ein **Heiligenverzeichnis**, verknüpft mit den Wundern: Welche
Heiligen sind mit einem Wunder verbunden, und welche Wunder gehören zu einem
Heiligen?

Die **Karte ist das Herzstück.** Die Startseite ist keine Erklärseite, sondern
die Weltkarte selbst, mit Suche und Filtern darüber.

### Was dazugehört

- Karte, Wunderliste und Heiligenverzeichnis, durchsuchbar und filterbar nach
  kirchlichem Stand, Stufe der Anerkennung und Land
- Kirchlicher Stand mit Verlauf: jede Entscheidung mit Instanz, Datum, Wortlaut
  und Beleg
- Quellenseiten, die zeigen, was sie belegen, mit Link zum Original
- Fotos aus freien Quellen mit vollständigem Bildnachweis
- Oberfläche auf Deutsch und Englisch; die Sprache der Oberfläche ist
  unabhängig von der Sprache der Inhalte
- Ein Vorschlagsweg mit Prüfung (Suggestions), über den später auch andere
  Inhalte einreichen können
- Eine versionierte, erweiterbare API (`/v1/`), damit neue Funktionen andocken
  können, ohne Bestehendes umzubauen

### Langfristig

Das Datenmodell ist ein Wissensgraph aus Heiligen, Wundern, Quellen, Belegen und
Verknüpfungen. Er trägt mehr als Wunder: lateinische Texte, Quellen aus
Archiven, Gedenktage. Diese Richtung bleibt offen, aber sie kommt nach den
Wundern, nicht statt ihrer (siehe [`roadmap.md`](roadmap.md)).

## Grundsätze

1. **Belegt oder gar nicht.** Jede Aussage hat eine Quelle. Was sich nicht
   belegen lässt, fehlt; ein fehlender Stand heißt „unbekannt“, nie „nicht
   geprüft“.
2. **Aus Sicht des Vatikans.** Der angezeigte Stand stützt sich auf eine Quelle
   des Heiligen Stuhls. Entscheidungen von Bischöfen bleiben als Verlauf
   sichtbar und als Stufe erkennbar.
3. **Die App urteilt nicht.** Sie gibt kirchliche Entscheidungen im Wortlaut
   wieder und ordnet sie nur grob in Gruppen ein. Die Oberfläche benutzt keine
   Symbole, die eine kirchliche Billigung der App selbst nahelegen.
4. **Nichts von Dritten.** Alles, was ein Besucher lädt, kommt vom eigenen
   Server. Kein Tracking, kein Schrift-CDN, keine eingebetteten Dienste.
5. **Für alle lesbar.** Deutsch und Englisch, hell und dunkel, per Tastatur
   bedienbar, Kontraste nach WCAG AA.

## Nicht-Ziele

Bewusst **nicht** im Zuschnitt:

- Eine eigene Bewertung, ob ein Wunder „echt“ ist
- Inhalte, die eine KI selbst schreibt oder ergänzt, ohne dass sie in einer
  Quelle stehen
- Automatische Massenimporte aus Archiven oder Wikipedia — der kuratierte Import
  ([ADR 0008](decisions/0008-curated-import.md)) ist von Hand geprüft und
  eingecheckt, kein Abzug
- Analyse- und Werbedienste, Social-Media-Einbettungen, Kommentare, Likes,
  Feeds
- Nutzerkonten für Besucher zum Start; Mitwirken bleibt ausgeblendet, bis es
  echte Anmeldungen gibt ([ADR 0010](decisions/0010-production-deployment.md))
- Ein freier Editor für den ganzen Graphen
- Eigene Suchinfrastruktur jenseits der Datenbank
- Native Apps und Offline-Synchronisation

Manche davon können später kommen — nicht ohne ADR und Entscheidung des
Maintainers.
