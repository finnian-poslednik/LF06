# Service Desk mit KI – Support, SLA, EPK und Gemini

Lauffähiger Prototyp zum Konzept **„Serviceanfragen: Support, SLA, EPK und KI“** (LF06).
Das System bildet das Konzept nach:

- drei Support-Level mit funktionaler und hierarchischer Eskalation
- SLA mit Prioritätsmatrix und KPIs
- die Prozessketten EPK 1–5
- KI-Unterstützung mit **Google Gemini**

Eine **interaktive Demo-Tour** führt Schritt für Schritt durch die Präsentation.

## Voraussetzungen

| Was | Version / Hinweis |
| --- | --- |
| [Node.js](https://nodejs.org) | **24 oder neuer** (nutzt das eingebaute `node:sqlite` und führt TypeScript direkt aus) |
| Gemini-API-Key | kostenlos unter <https://aistudio.google.com/apikey> |

Prüfen: `node -v` muss `v24…` oder höher anzeigen.

## Einrichten

```bash
git clone https://github.com/finnian-poslednik/LF06.git
cd LF06
npm install
cp .env.example .env
```

Danach in der Datei **`.env`** den eigenen Schlüssel eintragen:

```env
GEMINI_API_KEY=dein-gemini-api-key
```

Die `.env` wird nicht ins Repository hochgeladen.
Ohne Key läuft das System auch, nur die KI-Funktionen sind dann aus.

## Starten

**Für die Präsentation:**

```bash
npm start
```

→ <http://localhost:3000> öffnen.

**Zum Entwickeln (mit Hot Reload):**

```bash
npm run dev
```

→ <http://localhost:5173> öffnen.

Bei **jedem Start** werden frische Demo-Daten erzeugt, und die Demo-Tour beginnt von vorne.
Liegt der Start außerhalb der Servicezeit (Mo–Fr 8–17 Uhr), springt die Demo-Uhr automatisch auf den nächsten Werktag 9:30. So laufen die SLA-Uhren beim Vorführen.
Wer den Stand über Neustarts behalten will, setzt in der `.env` `DEMO_BEHALTEN=1`.

> **Port belegt?** Läuft noch ein alter Server, beenden mit `kill $(lsof -t -i:3000)`.

## Demo-Tour

Unten rechts öffnet sich automatisch die **Demo-Tour**. Sie leitet in 10 Kapiteln durch das ganze Konzept:

1. Self-Service-Assistent fragen und ein Ticket erstellen
2. Im 1st Level den KI-Vorschlag prüfen und die Lösung senden
3. Als Anwenderin die Lösung bestätigen
4. Als Teamleitung die Zeit vorspulen: Warnung bei 75 % → Maßnahme einleiten (EPK 4)
5. Im 2nd Level eine P1-Störung lösen (EPK 2)
6. Als Architektur und CAB die größere Änderung CHG-2001 prüfen und entscheiden (EPK 3)
7. Den SLA-Report mit verfehlten KPIs und Maßnahmenplan zeigen
8. Den Pilotmodus beenden: Die KI beantwortet ein Ticket selbst (EPK 5)

Die Tour erkennt selbst, was erledigt ist, und **markiert blau**, was als Nächstes geklickt werden soll.
Zu jedem Schritt gibt es einen Sprechtext („Was du dabei sagen kannst“).
**Hinbringen** stellt Rolle und Seite automatisch ein.
Geschlossen? Oben über **Tour** wieder öffnen.

## Bedienung

- **Rolle wechseln:** unten links bei *Angemeldet als*. Das ist eine Demo-Anmeldung ohne Passwort.
- **Demo-Uhr** (oben rechts): Zeit vorspulen, zurück auf Echtzeit, Demo-Daten zurücksetzen.
- Die Rollen sehen unterschiedliche Bereiche:

| Rolle | Bereiche |
| --- | --- |
| Anwender:in | Self-Service, Anfragen stellen, Lösungen bestätigen |
| 1st / 2nd / 3rd Level | Tickets bearbeiten, Wissensdatenbank, Änderungsanträge |
| Teamleitung | SLA-Monitor, Maßnahmen bei Warnungen |
| Service Management | SLA-Report & KPIs, KI-Qualität, Regelwerk |
| Controlling, Architektur, CAB | Prüfung und Entscheidung über Änderungen |

## Was steckt drin?

| Konzept | Umsetzung |
| --- | --- |
| Support-Level 70 / 22 / 8 % | Eskalation an 2nd/3rd Level, 30-Minuten-Regel, Level-Verteilung im Report |
| SLA & Prioritätsmatrix P1–P4 | Reaktions- und Lösungszeit in Servicezeit; Pause bei Rückfrage |
| Hierarchische Eskalation | Warnung an die Teamleitung bei 75 % der Lösungszeit |
| KPIs | Reaktionszeit ≥ 95 %, Lösungszeit ≥ 90 % (P1 ≥ 95 %), Erstlösungsquote ≥ 65 % |
| Folgen bei verfehlten KPIs | Maßnahmenplan; Gutschrift bei zwei verfehlten Monaten in Folge |
| Größere Änderung (EPK 3) | Kriterien > 5.000 €, > 5 PT, zentrale Infrastruktur oder abteilungsübergreifend; Rechner für TCO, ROI und Amortisation; parallele Prüfung (UND); CAB (XOR) |
| KI (Kapitel 5) | Gemini über Middleware: Datenminimierung, RAG aus der Wissensdatenbank, JSON-Prüfung, Regelwerk, Pilotmodus |
| KI-Qualität | Evaluation mit Testfällen, Stichproben, Protokoll aller Aufrufe |
| KI-Transparenz | Hinweis nach Art. 50 KI-Verordnung |
| EPK 1–5 | Prozessketten mit Live-Zahlen unter *Prozesse (EPK)* |

Alle Personen und Tickets sind **fiktive Demo-Daten**.

## Technik

- **Frontend:** React 19, Vite, Tailwind CSS v4, shadcn/ui, TanStack Query, Recharts
- **Backend:** Hono auf Node.js; TypeScript läuft direkt ohne Build-Schritt; SQLite über `node:sqlite`
- **KI:** Vercel AI SDK mit `@ai-sdk/google` (Gemini), strukturierte JSON-Ausgabe

```
server/   API, Prozesslogik (EPKs), SLA-Berechnung, KI-Middleware, Demo-Daten
shared/   Fachliche Regeln und Typen (Prioritäten, KPI-Ziele, Kriterien …)
src/      Oberfläche (Seiten, Komponenten, Demo-Tour)
data/     SQLite-Datenbank (wird automatisch angelegt, nicht im Repo)
```

| Befehl | Zweck |
| --- | --- |
| `npm start` | Oberfläche bauen und alles auf Port 3000 starten |
| `npm run dev` | Entwicklung: API (3000) und Vite (5173) mit Hot Reload |
| `npm run check` | TypeScript-Prüfung |
