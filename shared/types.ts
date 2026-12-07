// API-Datentypen, die Server und Oberfläche teilen.
import type { ChangeStatus, Kategorie, Prioritaet, Rolle, TicketStatus } from "./config.ts";

export type SlaZustand = "ok" | "warnung" | "verletzt" | "erfuellt" | "pausiert";

export interface SlaUhr {
  zielMin: number;
  verbrauchtMin: number;
  anteil: number; // 0..n (1 = Frist erreicht)
  zustand: SlaZustand;
  frist: number | null; // Zeitpunkt (ms), null wenn erledigt oder pausiert
}

export interface SlaInfo {
  prioritaet: Prioritaet;
  vorlaeufig: boolean; // Priorität noch nicht durch 1st Level bestätigt
  reaktion: SlaUhr;
  loesung: SlaUhr;
  firstLevelMin: number | null; // Bearbeitungszeit im 1st Level (30-Minuten-Regel)
}

export interface Ticket {
  id: number;
  nummer: string;
  titel: string;
  beschreibung: string;
  anfragende: string;
  abteilung: string;
  kategorie: Kategorie | null;
  prioritaet: Prioritaet | null;
  klassifiziert: boolean;
  status: TicketStatus;
  level: 1 | 2 | 3;
  createdAt: number;
  firstResponseAt: number | null;
  resolvedAt: number | null;
  closedAt: number | null;
  rueckfrageCount: number;
  eskaliert: boolean;
  reopenCount: number;
  warnedAt: number | null;
  responseBreachAt: number | null;
  resolutionBreachAt: number | null;
  changeId: number | null;
  kiStatus: "ausstehend" | "laeuft" | "fertig" | "fehler" | "aus";
  kiEntscheidung: "auto" | "pruefung" | null;
  geloestVonLevel: number | null;
  kiGeloest: boolean;
  massnahme: string | null;
  sla: SlaInfo;
}

export interface TicketEvent {
  id: number;
  ticketId: number | null;
  changeId: number | null;
  at: number;
  rolle: string;
  typ: string;
  text: string;
  intern: boolean;
  meta: Record<string, unknown> | null;
}

export interface KiAusgabe {
  kategorie: Kategorie;
  prioritaet: Prioritaet;
  antwort: string;
  quellen: string[];
  rueckfragen: string[];
  konfidenz: number;
  eskalieren: boolean;
  begruendung: string;
  uebergabenotiz?: string;
}

export interface KiRun {
  id: number;
  ticketId: number | null;
  at: number;
  art: "ticket" | "eval" | "selfservice" | "uebergabe" | "wissensartikel" | "diagnose";
  modell: string;
  eingabe: string;
  entfernt: string[];
  quellenGefunden: { id: string; titel: string; score: number }[];
  ausgabe: KiAusgabe | Record<string, unknown> | null;
  gueltig: boolean;
  fehler: string[];
  entscheidung: "auto" | "pruefung" | null;
  gruende: string[];
  latenzMs: number;
  bewertung: "richtig" | "falsch" | null;
  uebernahme: "unveraendert" | "korrigiert" | "verworfen" | null;
  batch: string | null;
  meta: Record<string, unknown> | null;
}

export interface WissensArtikel {
  id: number;
  schluessel: string; // KB-001
  titel: string;
  inhalt: string;
  kategorie: Kategorie;
  schlagworte: string;
  status: "freigegeben" | "entwurf";
  verantwortlich: string;
  quelleTicketId: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface Change {
  id: number;
  nummer: string;
  titel: string;
  beschreibung: string;
  ticketId: number | null;
  investition: number;
  betriebJahr: number;
  personentage: number;
  zentraleInfra: boolean;
  abteilungsuebergreifend: boolean;
  ticketsMonat: number;
  minutenProTicket: number;
  stundensatz: number;
  jahre: number;
  status: ChangeStatus;
  wirtschaftBewertet: boolean;
  wirtschaftNotiz: string | null;
  risikoBewertet: boolean;
  risikoStufe: "gering" | "mittel" | "hoch" | null;
  risikoNotiz: string | null;
  cabEntscheidung: "genehmigen" | "nachbessern" | "ablehnen" | null;
  cabBegruendung: string | null;
  testVersuche: number;
  createdAt: number;
  updatedAt: number;
}

export interface Einstellungen {
  pilotmodus: boolean;
  autoKategorien: Kategorie[];
  konfidenzSchwelle: number;
}

export interface Meta {
  startId: string;
  jetzt: number;
  offsetMs: number;
  inServicezeit: boolean;
  modell: string;
  kiAktiv: boolean;
  einstellungen: Einstellungen;
}

export type { Rolle };
