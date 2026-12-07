// Fachliche Regeln aus dem Konzept "Serviceanfragen: Support, SLA, EPK und KI".
// Server und Oberfläche nutzen dieselben Werte. Alle Zeiten/Schwellen sind Beispielwerte.

export type Prioritaet = "P1" | "P2" | "P3" | "P4";

/** Servicezeit: Montag bis Freitag, 8 bis 17 Uhr (9 Stunden pro Arbeitstag). */
export const SERVICEZEIT = { tage: [1, 2, 3, 4, 5], startStunde: 8, endStunde: 17 } as const;
export const ARBEITSTAG_MIN = (SERVICEZEIT.endStunde - SERVICEZEIT.startStunde) * 60;

/** Prioritätsmatrix (Kapitel 2): Ziel-Reaktions- und Lösungszeit in Service-Minuten. */
export const PRIORITAETEN: Record<
  Prioritaet,
  { label: string; bedeutung: string; reaktionMin: number; loesungMin: number; reaktionText: string; loesungText: string }
> = {
  P1: { label: "P1 kritisch", bedeutung: "viele Personen oder Kernprozess blockiert", reaktionMin: 15, loesungMin: 4 * 60, reaktionText: "15 Minuten", loesungText: "4 Stunden" },
  P2: { label: "P2 hoch", bedeutung: "Team oder wichtige Funktion eingeschränkt", reaktionMin: 60, loesungMin: 8 * 60, reaktionText: "1 Stunde", loesungText: "8 Stunden" },
  P3: { label: "P3 normal", bedeutung: "einzelne Person eingeschränkt, Umweg möglich", reaktionMin: 4 * 60, loesungMin: 3 * ARBEITSTAG_MIN, reaktionText: "4 Stunden", loesungText: "3 Arbeitstage" },
  P4: { label: "P4 niedrig", bedeutung: "Standardbestellung, Information", reaktionMin: 8 * 60, loesungMin: 5 * ARBEITSTAG_MIN, reaktionText: "8 Stunden", loesungText: "5 Arbeitstage" },
};

/** Ab diesem Anteil verbrauchter Lösungszeit wird die Teamleitung informiert (hierarchische Eskalation). */
export const WARNSCHWELLE = 0.75;
/** 1st Level gibt weiter, wenn mehr als 30 Minuten Aufwand nötig sind. */
export const FIRST_LEVEL_MAX_MIN = 30;
/** Wiedereröffnung innerhalb von 5 Arbeitstagen zählt gegen die Erstlösungsquote. */
export const WIEDEREROEFFNUNG_AT = 5;

/** KPI-Ziele im SLA (Kapitel 2). */
export const KPI_ZIELE = { reaktion: 95, loesung: 90, loesungP1: 95, fcr: 65 } as const;
/** Zielanteil gelöster Tickets je Level (Kapitel 1). */
export const LEVEL_ZIELE = { 1: 70, 2: 22, 3: 8 } as const;

/** Eine Änderung gilt als größer, sobald eines dieser Kriterien zutrifft (Kapitel 1). */
export const AENDERUNG_SCHWELLEN = { kosten: 5000, personentage: 5 } as const;

/** Prüfziele für die KI (Kapitel 5.6). */
export const KI_ZIELE = { kategorie: 90, fachlichRichtig: 95, fehlerAuto: 2 } as const;

export const KATEGORIEN = [
  "Konto & Passwort",
  "Netzwerk & VPN",
  "Drucker & Hardware",
  "Software & Lizenzen",
  "E-Mail & Kalender",
  "Sonstiges",
] as const;
export type Kategorie = (typeof KATEGORIEN)[number];

export const ROLLEN = {
  anwender: { label: "Anwender:in", gruppe: "Portal" },
  first: { label: "1st Level · Service Desk", gruppe: "Support" },
  second: { label: "2nd Level · Fachteams", gruppe: "Support" },
  third: { label: "3rd Level · Entwicklung/Hersteller", gruppe: "Support" },
  teamleitung: { label: "Teamleitung", gruppe: "Steuerung" },
  service_management: { label: "Service Management", gruppe: "Steuerung" },
  controlling: { label: "Controlling & Fachbereich", gruppe: "Änderungen" },
  architektur: { label: "Architektur, Sicherheit & Datenschutz", gruppe: "Änderungen" },
  cab: { label: "Change Advisory Board", gruppe: "Änderungen" },
} as const;
export type Rolle = keyof typeof ROLLEN;

export type TicketStatus =
  | "neu"
  | "offen"
  | "rueckfrage"
  | "eskaliert"
  | "change"
  | "loesung_2nd"
  | "loesung_bereit"
  | "geschlossen";

export const STATUS_LABEL: Record<TicketStatus, string> = {
  neu: "Eingegangen",
  offen: "In Bearbeitung (1st)",
  rueckfrage: "Wartet auf Angaben",
  eskaliert: "Eskaliert",
  change: "Wartet auf Änderung",
  loesung_2nd: "Lösung vom Fachteam liegt vor",
  loesung_bereit: "Lösung bereitgestellt",
  geschlossen: "Abgeschlossen",
};

export type ChangeStatus =
  | "entwurf"
  | "pruefung"
  | "nachbesserung"
  | "genehmigt"
  | "test_fehlgeschlagen"
  | "getestet"
  | "umgesetzt"
  | "abgelehnt";

export const CHANGE_STATUS_LABEL: Record<ChangeStatus, string> = {
  entwurf: "Antrag in Arbeit",
  pruefung: "In Prüfung",
  nachbesserung: "Nachbesserung erforderlich",
  genehmigt: "Genehmigt",
  test_fehlgeschlagen: "Test fehlgeschlagen",
  getestet: "Test erfolgreich",
  umgesetzt: "Umgesetzt",
  abgelehnt: "Abgelehnt",
};

/** Demo-Personen für das Anwenderportal (fiktiv). */
export const DEMO_ANWENDER = [
  { name: "Lena Hoffmann", abteilung: "Vertrieb" },
  { name: "Murat Yilmaz", abteilung: "Einkauf" },
  { name: "Sophie Wagner", abteilung: "Marketing" },
  { name: "Jonas Becker", abteilung: "Projektmanagement" },
] as const;

// ---------------------------------------------------------------------------
// Wirtschaftlichkeitsprüfung (TCO, ROI, Amortisation) – Rechenweg wie im Konzept
// ---------------------------------------------------------------------------
export interface WirtschaftEingabe {
  investition: number;
  betriebJahr: number;
  ticketsMonat: number;
  minutenProTicket: number;
  stundensatz: number;
  jahre: number;
}

export function berechneWirtschaftlichkeit(e: WirtschaftEingabe) {
  const jahresErsparnis = e.ticketsMonat * (e.minutenProTicket / 60) * e.stundensatz * 12;
  const tco = e.investition + e.jahre * e.betriebJahr;
  const nutzen = jahresErsparnis * e.jahre;
  const roi = tco > 0 ? (nutzen - tco) / tco : 0;
  const nettoJahr = jahresErsparnis - e.betriebJahr;
  const amortisationMonate = nettoJahr > 0 ? (e.investition / nettoJahr) * 12 : Infinity;
  return { jahresErsparnis, tco, nutzen, roi, amortisationMonate, wirtschaftlich: roi > 0 && nettoJahr > 0 };
}

export function groessereAenderungKriterien(c: {
  investition: number;
  personentage: number;
  zentraleInfra: boolean;
  abteilungsuebergreifend: boolean;
}) {
  return [
    { label: `Kosten über ${AENDERUNG_SCHWELLEN.kosten.toLocaleString("de-DE")} €`, erfuellt: c.investition > AENDERUNG_SCHWELLEN.kosten },
    { label: `Aufwand über ${AENDERUNG_SCHWELLEN.personentage} Personentage`, erfuellt: c.personentage > AENDERUNG_SCHWELLEN.personentage },
    { label: "Eingriff in zentrale Infrastruktur", erfuellt: c.zentraleInfra },
    { label: "Änderung eines abteilungsübergreifenden Prozesses", erfuellt: c.abteilungsuebergreifend },
  ];
}

// ---------------------------------------------------------------------------
// Glossar (Kapitel 4)
// ---------------------------------------------------------------------------
export const GLOSSAR: { gruppe: string; begriffe: [string, string][] }[] = [
  {
    gruppe: "EPK",
    begriffe: [
      ["EPK (ereignisgesteuerte Prozesskette)", "Grafische Modellierungssprache für Abläufe, in der sich Ereignisse und Funktionen abwechseln"],
      ["Ereignis", "Eingetretener Zustand, der etwas auslöst oder ein Ergebnis beschreibt; jede EPK beginnt und endet damit"],
      ["Funktion", "Tätigkeit, die einen Zustand verändert"],
      ["Konnektor", "Verzweigt den Kontrollfluss oder führt ihn zusammen"],
      ["XOR", "Genau ein Pfad wird durchlaufen"],
      ["UND (AND)", "Alle Pfade werden durchlaufen"],
      ["ODER (OR)", "Ein Pfad oder mehrere Pfade werden durchlaufen"],
      ["Entscheidungsregel", "Nach einem einzelnen Ereignis folgt keine XOR- oder ODER-Verzweigung, weil Ereignisse nicht entscheiden"],
      ["Kontrollfluss", "Pfeile, die die zeitlich-logische Reihenfolge zeigen"],
      ["Organisationseinheit", "Wer eine Funktion ausführt"],
      ["Informationsobjekt", "Daten oder Systeme, die eine Funktion nutzt oder erzeugt"],
      ["eEPK", "Erweiterte EPK mit Organisationseinheiten und Informationsobjekten"],
      ["Prozesswegweiser", "Verweis auf einen anderen oder untergeordneten Prozess"],
    ],
  },
  {
    gruppe: "KPIs und Service Management",
    begriffe: [
      ["KPI (Key Performance Indicator)", "Messbare Kennzahl, die den Erfüllungsgrad eines wichtigen Ziels zeigt"],
      ["SMART", "Anforderung an Ziele: spezifisch, messbar, attraktiv, realistisch, terminiert"],
      ["SLA (Service Level Agreement)", "Vereinbarung zwischen Dienstleister und Kunde über Leistung, Qualität und Folgen bei Verfehlung"],
      ["OLA (Operational Level Agreement)", "Interne Vereinbarung zwischen Teams, die das SLA absichert"],
      ["UC (Underpinning Contract)", "Vertrag mit externen Lieferanten, der das SLA absichert"],
      ["Serviceanfrage (Service Request)", "Anfrage nach einer vorgesehenen Leistung, etwa Zugang, Information oder Software"],
      ["Incident", "Ungeplante Unterbrechung oder Qualitätsminderung eines Services"],
      ["Change", "Änderung, die Services beeinflussen kann"],
      ["Reaktionszeit", "Zeit bis zur ersten qualifizierten Rückmeldung"],
      ["Lösungszeit", "Zeit bis zur Lösung der Anfrage"],
      ["Erstlösungsquote", "Anteil der beim ersten Kontakt gelösten Tickets"],
      ["TCO", "Gesamtkosten über den Nutzungszeitraum"],
      ["ROI", "Gewinn im Verhältnis zum eingesetzten Kapital"],
      ["RAG (Retrieval-Augmented Generation)", "Die Anwendung sucht passende eigene Dokumente und gibt sie dem Modell mit der Frage"],
    ],
  },
];
