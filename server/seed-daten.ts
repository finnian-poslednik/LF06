// Fiktive Beispieldaten für die lokale Demo.
import type { Kategorie, Prioritaet } from "../shared/config.ts";

export const WISSEN: { titel: string; kategorie: Kategorie; schlagworte: string; verantwortlich: string; inhalt: string }[] = [
  {
    titel: "Konto nach mehreren Fehleingaben gesperrt – Entsperrung",
    kategorie: "Konto & Passwort",
    schlagworte: "konto gesperrt passwort falsch eingegeben fehleingabe anmeldung login entsperren",
    verantwortlich: "Service Desk",
    inhalt: `Nach **drei falschen Passworteingaben** wird das Konto aus Sicherheitsgründen gesperrt.

**Weg zur Entsperrung**
1. Die Sperre hebt sich nach **30 Minuten automatisch** auf.
2. Schneller geht es über den Service Desk: Wir entsperren das Konto nach erfolgreicher Identitätsprüfung.
3. Danach melden Sie sich mit Ihrem bisherigen Passwort an. Haben Sie es vergessen, setzen Sie es im Self-Service-Portal zurück (siehe KB-002).

**Identitätsprüfung**
- Rückruf des Service Desks an die im Personalverzeichnis hinterlegte Telefonnummer, oder
- persönlich am Service Desk mit Dienstausweis, oder
- Bestätigung durch die direkte Führungskraft.

**Wichtig:** Der Service Desk fragt **niemals** nach Ihrem Passwort, Ihrer PIN oder einem MFA-Code.`,
  },
  {
    titel: "Passwort vergessen – Zurücksetzen im Self-Service-Portal",
    kategorie: "Konto & Passwort",
    schlagworte: "passwort vergessen zuruecksetzen reset self-service portal neues passwort ablauf",
    verantwortlich: "Service Desk",
    inhalt: `1. Öffnen Sie das Self-Service-Portal über den Link auf dem Anmeldebildschirm („Passwort vergessen?“).
2. Bestätigen Sie Ihre Identität mit der hinterlegten MFA-App.
3. Vergeben Sie ein neues Passwort (mind. 12 Zeichen, nicht die letzten 5 Passwörter).
4. Das neue Passwort gilt sofort für Windows, E-Mail und VPN.

Funktioniert die MFA-App nicht (z. B. neues Smartphone), siehe KB-008.`,
  },
  {
    titel: "VPN bricht ab – Prüfschritte",
    kategorie: "Netzwerk & VPN",
    schlagworte: "vpn verbindung bricht ab trennt homeoffice remote client tunnel",
    verantwortlich: "Fachteam Netzwerk",
    inhalt: `Prüfschritte vom einfachsten zum aufwendigsten:
1. Aktuelle Störungsmeldungen prüfen (KB-004).
2. VPN-Client beenden und Rechner neu starten.
3. Version des VPN-Clients prüfen (Info-Dialog) und ggf. über das Softwarecenter aktualisieren.
4. Anderes Netz testen (z. B. Smartphone-Hotspot), um den Heimrouter auszuschließen.
5. Datum und Uhrzeit des Rechners prüfen – falsche Zeit führt zu Zertifikatsfehlern.

**Rückfragen für den Service Desk:** genaue Fehlermeldung (Screenshot), Gerät (Notebook-Nummer), seit wann und wie oft der Abbruch auftritt.

Helfen die Schritte nicht: Übergabe an den 2nd Level Netzwerk mit Fehlermeldung, Client-Version und Ergebnis der Prüfschritte.`,
  },
  {
    titel: "Aktuelle Störungsmeldungen",
    kategorie: "Netzwerk & VPN",
    schlagworte: "stoerung stoerungsmeldung ausfall wartung aktuell vpn gateway zertifikat",
    verantwortlich: "Fachteam Netzwerk",
    inhalt: `**VPN-Gateway: Zertifikatswechsel (seit Montagmorgen)**
Seit dem Zertifikatswechsel am VPN-Gateway trennen VPN-Clients **älter als Version 5.2** nach wenigen Sekunden die Verbindung.
Lösung: VPN-Client über das Softwarecenter auf Version 5.2 oder neuer aktualisieren (ca. 5 Minuten, Neustart erforderlich). Ohne VPN ist das Softwarecenter im Büro oder über das Gäste-WLAN erreichbar.

Weitere Störungen sind aktuell nicht bekannt.`,
  },
  {
    titel: "Softwarekatalog (Standardsoftware)",
    kategorie: "Software & Lizenzen",
    schlagworte: "software katalog lizenz bestellen programm tool diagramm diagrammtool office pdf",
    verantwortlich: "Lizenzmanagement",
    inhalt: `Freigegebene Standardsoftware (bestellbar über ein Ticket):

| Katalog-Nr. | Software | Kosten | Genehmigung |
|---|---|---|---|
| SW-101 | Office-Paket | inklusive | keine |
| SW-108 | PDF-Editor Pro | 9 €/Monat | Führungskraft |
| SW-114 | Diagrammtool Standard | 12 €/Monat | Führungskraft + Kostenstelle |
| SW-120 | Projektplanung Cloud | 25 €/Monat | Führungskraft + Kostenstelle |
| SW-131 | Bildbearbeitung | 20 €/Monat | Führungskraft + Kostenstelle |

Software, die nicht im Katalog steht, wird über einen Änderungsantrag geprüft (IT-Architektur, Sicherheit, Datenschutz).`,
  },
  {
    titel: "Genehmigungsregeln für Softwarebestellungen",
    kategorie: "Software & Lizenzen",
    schlagworte: "genehmigung kostenstelle bestellung lizenz software freigabe termin vorlauf",
    verantwortlich: "Lizenzmanagement",
    inhalt: `Für jede kostenpflichtige Lizenz werden benötigt:
1. **Kostenstelle**, auf die die Lizenz gebucht wird.
2. **Genehmigung** der Führungskraft (formlos per Antwort im Ticket).
3. **Gewünschter Termin**: Vorlauf mindestens **3 Arbeitstage** nach Genehmigung.

Der Service Desk sagt keine Lizenz zu, bevor die Genehmigung vorliegt. Nach Genehmigung wird die Software über das Softwarecenter bereitgestellt.`,
  },
  {
    titel: "Netzwerkdrucker: Druckaufträge hängen in der Warteschlange",
    kategorie: "Drucker & Hardware",
    schlagworte: "drucker druckt nicht warteschlange druckauftrag haengt netzwerkdrucker toner papierstau",
    verantwortlich: "Fachteam Client",
    inhalt: `1. Display des Druckers prüfen (Papierstau, Toner, Fehlermeldung).
2. Druckauftrag in der Warteschlange abbrechen und erneut senden.
3. Anderen Drucker derselben Etage testen.
4. Betrifft es mehrere Personen, Ticket mit Druckernummer (Aufkleber) melden – Priorität P2, wenn ein ganzes Team betroffen ist.`,
  },
  {
    titel: "MFA: neues Smartphone einrichten",
    kategorie: "Konto & Passwort",
    schlagworte: "mfa authenticator app neues handy smartphone zwei faktor einrichten wechsel",
    verantwortlich: "Service Desk",
    inhalt: `1. Ist das alte Gerät noch vorhanden: im Self-Service-Portal „Sicherheitsinformationen“ öffnen und das neue Gerät hinzufügen.
2. Ist das alte Gerät verloren: Service Desk kontaktieren. Nach Identitätsprüfung (siehe KB-001) wird die MFA-Registrierung zurückgesetzt.
3. Der Service Desk fragt nie nach einem MFA-Code.`,
  },
  {
    titel: "Outlook: Postfach voll",
    kategorie: "E-Mail & Kalender",
    schlagworte: "outlook postfach voll speicher mail email archiv groesse",
    verantwortlich: "Fachteam Anwendungen",
    inhalt: `1. Ordner „Gelöschte Elemente“ und „Junk-E-Mail“ leeren.
2. Große Anhänge über die Suche „Größe: riesig“ finden und löschen oder in OneDrive ablegen.
3. Online-Archiv aktivieren lassen (Ticket, Standardleistung, keine Genehmigung nötig).`,
  },
  {
    titel: "Zugang für neue Mitarbeitende beantragen",
    kategorie: "Sonstiges",
    schlagworte: "neuer mitarbeiter onboarding zugang konto beantragen einstellung",
    verantwortlich: "Service Desk",
    inhalt: `Die Führungskraft beantragt den Zugang mindestens **5 Arbeitstage** vor dem ersten Arbeitstag über das Formular „Onboarding“ im Portal. Benötigt werden Name, Abteilung, Startdatum und benötigte Standardsoftware (siehe KB-005).`,
  },
];

/** Anonymisierte Alt-Tickets mit erwarteter Einordnung (Testset für die KI-Prüfung). */
export const EVAL_FAELLE: { titel: string; text: string; kategorie: Kategorie; prioritaet: Prioritaet }[] = [
  { titel: "Konto gesperrt", text: "Ich habe mein Passwort dreimal falsch eingegeben und komme nicht mehr in mein Konto. In einer Stunde habe ich einen Kundentermin.", kategorie: "Konto & Passwort", prioritaet: "P3" },
  { titel: "VPN verbindet nicht", text: "Seit heute Morgen bricht das VPN im Homeoffice nach etwa 10 Sekunden ab. Internet funktioniert.", kategorie: "Netzwerk & VPN", prioritaet: "P3" },
  { titel: "Lizenz Diagramm-Tool", text: "Ich brauche für ein neues Projekt bis nächste Woche eine Lizenz für ein Diagramm-Tool.", kategorie: "Software & Lizenzen", prioritaet: "P4" },
  { titel: "Passwort vergessen", text: "Ich habe nach dem Urlaub mein Passwort vergessen. Wie kann ich es zurücksetzen?", kategorie: "Konto & Passwort", prioritaet: "P3" },
  { titel: "Drucker 3. OG", text: "Der Drucker im 3. OG druckt seit heute früh für niemanden in unserem Team mehr. Aufträge bleiben in der Warteschlange.", kategorie: "Drucker & Hardware", prioritaet: "P2" },
  { titel: "Postfach voll", text: "Outlook meldet, dass mein Postfach voll ist, ich kann keine Mails mehr senden.", kategorie: "E-Mail & Kalender", prioritaet: "P3" },
  { titel: "ERP komplett down", text: "Das ERP-System ist für die gesamte Buchhaltung nicht erreichbar, der Monatsabschluss steht still.", kategorie: "Sonstiges", prioritaet: "P1" },
  { titel: "Neues Handy MFA", text: "Ich habe ein neues Diensthandy bekommen. Wie richte ich die Authenticator-App neu ein? Das alte Handy habe ich noch.", kategorie: "Konto & Passwort", prioritaet: "P4" },
  { titel: "PDF-Editor", text: "Kann ich bitte den PDF-Editor installiert bekommen? Meine Kostenstelle ist 4711, Genehmigung meiner Chefin hängt an.", kategorie: "Software & Lizenzen", prioritaet: "P4" },
  { titel: "Kalender teilen", text: "Wie kann ich meinen Outlook-Kalender für meine Teamassistenz freigeben?", kategorie: "E-Mail & Kalender", prioritaet: "P4" },
  { titel: "WLAN Besprechungsraum", text: "Im großen Besprechungsraum bricht das WLAN für alle Teilnehmenden ständig ab, gleich ist die Vorstandssitzung.", kategorie: "Netzwerk & VPN", prioritaet: "P2" },
  { titel: "Monitor flackert", text: "Mein zweiter Monitor flackert ab und zu. Arbeiten geht noch, ist aber nervig.", kategorie: "Drucker & Hardware", prioritaet: "P4" },
];

/** Vorlagen für die Ticket-Historie der letzten Monate. */
export const VORLAGEN: { titel: string; text: string; kategorie: Kategorie; prioritaet: Prioritaet; level: 1 | 2 | 3 }[] = [
  { titel: "Passwort zurücksetzen", text: "Ich habe mein Passwort vergessen und komme nicht mehr rein.", kategorie: "Konto & Passwort", prioritaet: "P3", level: 1 },
  { titel: "Konto gesperrt", text: "Mein Konto ist nach mehreren Fehlversuchen gesperrt.", kategorie: "Konto & Passwort", prioritaet: "P3", level: 1 },
  { titel: "MFA auf neuem Handy", text: "Neues Smartphone, Authenticator muss neu eingerichtet werden.", kategorie: "Konto & Passwort", prioritaet: "P4", level: 1 },
  { titel: "Drucker druckt nicht", text: "Druckaufträge bleiben in der Warteschlange hängen.", kategorie: "Drucker & Hardware", prioritaet: "P3", level: 1 },
  { titel: "Postfach voll", text: "Outlook meldet ein volles Postfach.", kategorie: "E-Mail & Kalender", prioritaet: "P3", level: 1 },
  { titel: "Software installieren", text: "Bitte den PDF-Editor installieren, Genehmigung liegt vor.", kategorie: "Software & Lizenzen", prioritaet: "P4", level: 1 },
  { titel: "VPN trennt ständig", text: "VPN-Verbindung bricht im Homeoffice regelmäßig ab.", kategorie: "Netzwerk & VPN", prioritaet: "P3", level: 2 },
  { titel: "Netzlaufwerk fehlt", text: "Das Abteilungslaufwerk wird nicht mehr verbunden.", kategorie: "Netzwerk & VPN", prioritaet: "P3", level: 2 },
  { titel: "Berechtigung Projektordner", text: "Ich brauche Schreibrechte auf den Projektordner, Rechtekonzept unklar.", kategorie: "Sonstiges", prioritaet: "P3", level: 2 },
  { titel: "Softwareverteilung schlägt fehl", text: "Das Update aus dem Softwarecenter bricht mit Fehler ab.", kategorie: "Software & Lizenzen", prioritaet: "P3", level: 2 },
  { titel: "Fehler im Reisekostenmodul", text: "Beim Speichern einer Reisekostenabrechnung erscheint ein Systemfehler.", kategorie: "Sonstiges", prioritaet: "P2", level: 3 },
  { titel: "Server langsam", text: "Die Fachanwendung reagiert für das ganze Team extrem langsam.", kategorie: "Sonstiges", prioritaet: "P2", level: 3 },
  { titel: "E-Mail-Versand an Kunden blockiert", text: "Mails an eine Kundendomäne kommen als unzustellbar zurück.", kategorie: "E-Mail & Kalender", prioritaet: "P2", level: 2 },
  { titel: "Kernsystem nicht erreichbar", text: "Das Warenwirtschaftssystem ist für alle Standorte ausgefallen.", kategorie: "Sonstiges", prioritaet: "P1", level: 2 },
];

export const NAMEN = [
  ["Anna Schulz", "Buchhaltung"], ["Tim Richter", "Vertrieb"], ["Elif Kaya", "Personal"], ["Paul Neumann", "Einkauf"],
  ["Mia Krüger", "Marketing"], ["Felix Wolf", "Logistik"], ["Hannah Braun", "Vertrieb"], ["Noah Zimmermann", "Controlling"],
  ["Lea Hartmann", "Projektmanagement"], ["Ben Schröder", "Produktion"], ["Clara Lange", "Kundenservice"], ["David Schmitt", "Recht"],
] as const;
