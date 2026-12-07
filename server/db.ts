// SQLite-Datenbank (in Node eingebaut) mit Schema und Zuordnung Zeile → Objekt.
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Change, Einstellungen, KiRun, TicketEvent, WissensArtikel } from "../shared/types.ts";
import type { Kategorie } from "../shared/config.ts";

const DATA_DIR = join(import.meta.dirname, "..", "data");
mkdirSync(DATA_DIR, { recursive: true });
export const DB_PATH = join(DATA_DIR, "servicedesk.db");

export const db = new DatabaseSync(DB_PATH);
db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");

db.exec(`
CREATE TABLE IF NOT EXISTS tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nummer TEXT NOT NULL UNIQUE,
  titel TEXT NOT NULL,
  beschreibung TEXT NOT NULL,
  anfragende TEXT NOT NULL,
  abteilung TEXT NOT NULL DEFAULT '',
  kategorie TEXT,
  prioritaet TEXT,
  klassifiziert INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'neu',
  level INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  first_response_at INTEGER,
  resolved_at INTEGER,
  closed_at INTEGER,
  pause_ms INTEGER NOT NULL DEFAULT 0,
  paused_since INTEGER,
  first_level_start INTEGER,
  rueckfrage_count INTEGER NOT NULL DEFAULT 0,
  eskaliert INTEGER NOT NULL DEFAULT 0,
  reopen_count INTEGER NOT NULL DEFAULT 0,
  warned_at INTEGER,
  response_breach_at INTEGER,
  resolution_breach_at INTEGER,
  change_id INTEGER,
  ki_status TEXT NOT NULL DEFAULT 'ausstehend',
  ki_entscheidung TEXT,
  geloest_von_level INTEGER,
  ki_geloest INTEGER NOT NULL DEFAULT 0,
  massnahme TEXT
);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id INTEGER REFERENCES tickets(id),
  change_id INTEGER,
  at INTEGER NOT NULL,
  rolle TEXT NOT NULL,
  typ TEXT NOT NULL,
  text TEXT NOT NULL DEFAULT '',
  intern INTEGER NOT NULL DEFAULT 1,
  meta TEXT
);
CREATE INDEX IF NOT EXISTS events_ticket ON events(ticket_id);
CREATE INDEX IF NOT EXISTS events_change ON events(change_id);
CREATE TABLE IF NOT EXISTS wissen (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  schluessel TEXT NOT NULL UNIQUE,
  titel TEXT NOT NULL,
  inhalt TEXT NOT NULL,
  kategorie TEXT NOT NULL,
  schlagworte TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'entwurf',
  verantwortlich TEXT NOT NULL DEFAULT '',
  quelle_ticket_id INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS changes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nummer TEXT NOT NULL UNIQUE,
  titel TEXT NOT NULL,
  beschreibung TEXT NOT NULL DEFAULT '',
  ticket_id INTEGER,
  investition REAL NOT NULL DEFAULT 0,
  betrieb_jahr REAL NOT NULL DEFAULT 0,
  personentage REAL NOT NULL DEFAULT 0,
  zentrale_infra INTEGER NOT NULL DEFAULT 0,
  abteilungsuebergreifend INTEGER NOT NULL DEFAULT 0,
  tickets_monat REAL NOT NULL DEFAULT 0,
  minuten_pro_ticket REAL NOT NULL DEFAULT 0,
  stundensatz REAL NOT NULL DEFAULT 45,
  jahre INTEGER NOT NULL DEFAULT 3,
  status TEXT NOT NULL DEFAULT 'entwurf',
  wirtschaft_bewertet INTEGER NOT NULL DEFAULT 0,
  wirtschaft_notiz TEXT,
  risiko_bewertet INTEGER NOT NULL DEFAULT 0,
  risiko_stufe TEXT,
  risiko_notiz TEXT,
  cab_entscheidung TEXT,
  cab_begruendung TEXT,
  test_versuche INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS ki_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id INTEGER,
  at INTEGER NOT NULL,
  art TEXT NOT NULL,
  modell TEXT NOT NULL,
  eingabe TEXT NOT NULL DEFAULT '',
  entfernt TEXT NOT NULL DEFAULT '[]',
  quellen_gefunden TEXT NOT NULL DEFAULT '[]',
  ausgabe TEXT,
  gueltig INTEGER NOT NULL DEFAULT 0,
  fehler TEXT NOT NULL DEFAULT '[]',
  entscheidung TEXT,
  gruende TEXT NOT NULL DEFAULT '[]',
  latenz_ms INTEGER NOT NULL DEFAULT 0,
  bewertung TEXT,
  uebernahme TEXT,
  batch TEXT,
  meta TEXT
);
CREATE TABLE IF NOT EXISTS einstellungen (schluessel TEXT PRIMARY KEY, wert TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS massnahmen (monat TEXT PRIMARY KEY, text TEXT NOT NULL, at INTEGER NOT NULL);
`);

type Row = Record<string, unknown>;
const json = <T>(v: unknown, fallback: T): T => {
  if (typeof v !== "string") return fallback;
  try {
    return JSON.parse(v) as T;
  } catch {
    return fallback;
  }
};
const num = (v: unknown) => (v == null ? null : Number(v));

export function mapEvent(r: Row): TicketEvent {
  return {
    id: Number(r.id),
    ticketId: num(r.ticket_id),
    changeId: num(r.change_id),
    at: Number(r.at),
    rolle: String(r.rolle),
    typ: String(r.typ),
    text: String(r.text),
    intern: !!r.intern,
    meta: json(r.meta, null),
  };
}

export function mapWissen(r: Row): WissensArtikel {
  return {
    id: Number(r.id),
    schluessel: String(r.schluessel),
    titel: String(r.titel),
    inhalt: String(r.inhalt),
    kategorie: r.kategorie as Kategorie,
    schlagworte: String(r.schlagworte),
    status: r.status as WissensArtikel["status"],
    verantwortlich: String(r.verantwortlich),
    quelleTicketId: num(r.quelle_ticket_id),
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  };
}

export function mapChange(r: Row): Change {
  return {
    id: Number(r.id),
    nummer: String(r.nummer),
    titel: String(r.titel),
    beschreibung: String(r.beschreibung),
    ticketId: num(r.ticket_id),
    investition: Number(r.investition),
    betriebJahr: Number(r.betrieb_jahr),
    personentage: Number(r.personentage),
    zentraleInfra: !!r.zentrale_infra,
    abteilungsuebergreifend: !!r.abteilungsuebergreifend,
    ticketsMonat: Number(r.tickets_monat),
    minutenProTicket: Number(r.minuten_pro_ticket),
    stundensatz: Number(r.stundensatz),
    jahre: Number(r.jahre),
    status: r.status as Change["status"],
    wirtschaftBewertet: !!r.wirtschaft_bewertet,
    wirtschaftNotiz: (r.wirtschaft_notiz as string) ?? null,
    risikoBewertet: !!r.risiko_bewertet,
    risikoStufe: (r.risiko_stufe as Change["risikoStufe"]) ?? null,
    risikoNotiz: (r.risiko_notiz as string) ?? null,
    cabEntscheidung: (r.cab_entscheidung as Change["cabEntscheidung"]) ?? null,
    cabBegruendung: (r.cab_begruendung as string) ?? null,
    testVersuche: Number(r.test_versuche),
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  };
}

export function mapKiRun(r: Row): KiRun {
  return {
    id: Number(r.id),
    ticketId: num(r.ticket_id),
    at: Number(r.at),
    art: r.art as KiRun["art"],
    modell: String(r.modell),
    eingabe: String(r.eingabe),
    entfernt: json(r.entfernt, []),
    quellenGefunden: json(r.quellen_gefunden, []),
    ausgabe: json(r.ausgabe, null),
    gueltig: !!r.gueltig,
    fehler: json(r.fehler, []),
    entscheidung: (r.entscheidung as KiRun["entscheidung"]) ?? null,
    gruende: json(r.gruende, []),
    latenzMs: Number(r.latenz_ms),
    bewertung: (r.bewertung as KiRun["bewertung"]) ?? null,
    uebernahme: (r.uebernahme as KiRun["uebernahme"]) ?? null,
    batch: (r.batch as string) ?? null,
    meta: json(r.meta, null),
  };
}

// ---------------------------------------------------------------------------
// Einstellungen (Regelwerk der Middleware)
// ---------------------------------------------------------------------------
const STANDARD_EINSTELLUNGEN: Einstellungen = {
  pilotmodus: true,
  autoKategorien: ["Konto & Passwort", "Software & Lizenzen"],
  konfidenzSchwelle: 0.8,
};

export function getEinstellungen(): Einstellungen {
  const rows = db.prepare("SELECT schluessel, wert FROM einstellungen").all() as Row[];
  const e = { ...STANDARD_EINSTELLUNGEN } as Record<string, unknown>;
  for (const r of rows) e[String(r.schluessel)] = json(r.wert, null);
  return e as unknown as Einstellungen;
}

export function setEinstellungen(teil: Partial<Einstellungen>) {
  const stmt = db.prepare("INSERT INTO einstellungen (schluessel, wert) VALUES (?, ?) ON CONFLICT(schluessel) DO UPDATE SET wert = excluded.wert");
  for (const [k, v] of Object.entries(teil)) if (v !== undefined) stmt.run(k, JSON.stringify(v));
}

/** Ereignis protokollieren (Ticketverlauf, Änderungsverlauf, Audit). */
export function protokoll(e: {
  ticketId?: number | null;
  changeId?: number | null;
  at: number;
  rolle: string;
  typ: string;
  text?: string;
  intern?: boolean;
  meta?: unknown;
}) {
  db.prepare("INSERT INTO events (ticket_id, change_id, at, rolle, typ, text, intern, meta) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(
    e.ticketId ?? null,
    e.changeId ?? null,
    e.at,
    e.rolle,
    e.typ,
    e.text ?? "",
    e.intern === false ? 0 : 1,
    e.meta === undefined ? null : JSON.stringify(e.meta)
  );
}
