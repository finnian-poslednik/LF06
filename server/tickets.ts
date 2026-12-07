// Tickets: Zuordnung, SLA-Berechnung (Kapitel 2) und SLA-Überwachung (EPK 4).
import { db, protokoll } from "./db.ts";
import { jetzt, serviceMinZwischen, serviceMsZwischen, plusServiceMinuten } from "./zeit.ts";
import { PRIORITAETEN, WARNSCHWELLE, type Prioritaet } from "../shared/config.ts";
import type { SlaInfo, SlaUhr, Ticket } from "../shared/types.ts";

type Row = Record<string, unknown>;
const num = (v: unknown) => (v == null ? null : Number(v));

/** Pausierte Service-Zeit bis jetzt (laufende Pause eingerechnet). */
function pauseMs(r: Row, bis: number): number {
  const laufend = r.paused_since != null ? serviceMsZwischen(Number(r.paused_since), bis) : 0;
  return Number(r.pause_ms) + laufend;
}

export function berechneSla(r: Row, t = jetzt()): SlaInfo {
  const prio = ((r.prioritaet as Prioritaet) ?? "P3") as Prioritaet;
  const ziel = PRIORITAETEN[prio];
  const created = Number(r.created_at);
  const pausiert = r.paused_since != null;

  // Reaktionszeit: bis zur ersten qualifizierten Rückmeldung (Eingangsbestätigung zählt nicht).
  const reaktionEnde = num(r.first_response_at);
  const reaktionMin = serviceMinZwischen(created, reaktionEnde ?? t);
  const reaktion: SlaUhr = {
    zielMin: ziel.reaktionMin,
    verbrauchtMin: reaktionMin,
    anteil: reaktionMin / ziel.reaktionMin,
    zustand: reaktionEnde
      ? reaktionMin <= ziel.reaktionMin ? "erfuellt" : "verletzt"
      : reaktionMin > ziel.reaktionMin ? "verletzt" : reaktionMin >= ziel.reaktionMin * WARNSCHWELLE ? "warnung" : "ok",
    frist: reaktionEnde ? null : plusServiceMinuten(created, ziel.reaktionMin),
  };

  // Lösungszeit: bis zur Lösung, die Uhr pausiert während auf Angaben gewartet wird.
  const loesungEnde = num(r.resolved_at);
  const ende = loesungEnde ?? t;
  const loesungMin = (serviceMsZwischen(created, ende) - pauseMs(r, ende)) / 60_000;
  const rest = ziel.loesungMin - loesungMin;
  const anteil = loesungMin / ziel.loesungMin;
  const loesung: SlaUhr = {
    zielMin: ziel.loesungMin,
    verbrauchtMin: loesungMin,
    anteil,
    zustand: loesungEnde
      ? loesungMin <= ziel.loesungMin ? "erfuellt" : "verletzt"
      : anteil > 1 ? "verletzt" : pausiert ? "pausiert" : anteil >= WARNSCHWELLE ? "warnung" : "ok",
    frist: loesungEnde || pausiert ? null : rest > 0 ? plusServiceMinuten(t, rest) : t + rest * 60_000,
  };

  const start = num(r.first_level_start);
  const firstLevelMin = start && Number(r.level) === 1 && !loesungEnde ? serviceMinZwischen(start, t) : null;

  return { prioritaet: prio, vorlaeufig: !r.klassifiziert, reaktion, loesung, firstLevelMin };
}

export function mapTicket(r: Row, t = jetzt()): Ticket {
  return {
    id: Number(r.id),
    nummer: String(r.nummer),
    titel: String(r.titel),
    beschreibung: String(r.beschreibung),
    anfragende: String(r.anfragende),
    abteilung: String(r.abteilung),
    kategorie: (r.kategorie as Ticket["kategorie"]) ?? null,
    prioritaet: (r.prioritaet as Prioritaet) ?? null,
    klassifiziert: !!r.klassifiziert,
    status: r.status as Ticket["status"],
    level: Number(r.level) as Ticket["level"],
    createdAt: Number(r.created_at),
    firstResponseAt: num(r.first_response_at),
    resolvedAt: num(r.resolved_at),
    closedAt: num(r.closed_at),
    rueckfrageCount: Number(r.rueckfrage_count),
    eskaliert: !!r.eskaliert,
    reopenCount: Number(r.reopen_count),
    warnedAt: num(r.warned_at),
    responseBreachAt: num(r.response_breach_at),
    resolutionBreachAt: num(r.resolution_breach_at),
    changeId: num(r.change_id),
    kiStatus: r.ki_status as Ticket["kiStatus"],
    kiEntscheidung: (r.ki_entscheidung as Ticket["kiEntscheidung"]) ?? null,
    geloestVonLevel: num(r.geloest_von_level),
    kiGeloest: !!r.ki_geloest,
    massnahme: (r.massnahme as string) ?? null,
    sla: berechneSla(r, t),
  };
}

export function ladeTicketRow(id: number): Row | undefined {
  return db.prepare("SELECT * FROM tickets WHERE id = ?").get(id) as Row | undefined;
}

export function ladeTicket(id: number): Ticket | null {
  const r = ladeTicketRow(id);
  return r ? mapTicket(r) : null;
}

export function aktualisiere(id: number, felder: Record<string, unknown>) {
  const keys = Object.keys(felder);
  if (!keys.length) return;
  const sql = `UPDATE tickets SET ${keys.map((k) => `${k} = ?`).join(", ")} WHERE id = ?`;
  db.prepare(sql).run(...keys.map((k) => felder[k] as never), id);
}

export function naechsteNummer(prefix: "SR" | "CHG", tabelle: "tickets" | "changes", start: number): string {
  const r = db.prepare(`SELECT MAX(CAST(SUBSTR(nummer, ${prefix.length + 2}) AS INTEGER)) AS n FROM ${tabelle}`).get() as Row;
  return `${prefix}-${Math.max(Number(r.n ?? 0), start - 1) + 1}`;
}

/** Laufende Pause beenden (Angaben sind ergänzt). */
export function pauseBeenden(id: number) {
  const r = ladeTicketRow(id);
  if (!r || r.paused_since == null) return;
  aktualisiere(id, { pause_ms: Number(r.pause_ms) + serviceMsZwischen(Number(r.paused_since), jetzt()), paused_since: null });
}

// ---------------------------------------------------------------------------
// EPK 4: SLA überwachen – Warnschwelle, Fristverletzung, Kunden informieren
// ---------------------------------------------------------------------------
export function slaUeberwachen() {
  const t = jetzt();
  const offen = db.prepare("SELECT * FROM tickets WHERE status NOT IN ('geschlossen') AND resolved_at IS NULL").all() as Row[];
  for (const r of offen) {
    const id = Number(r.id);
    const sla = berechneSla(r, t);

    if (sla.loesung.anteil >= WARNSCHWELLE && r.warned_at == null) {
      aktualisiere(id, { warned_at: t });
      protokoll({
        ticketId: id,
        at: t,
        rolle: "Ticketsystem",
        typ: "sla_warnung",
        text: `75 % der Lösungszeit (${PRIORITAETEN[sla.prioritaet].loesungText}) sind verbraucht. Teamleitung ist informiert (hierarchische Eskalation).`,
      });
    }

    if (sla.reaktion.zustand === "verletzt" && r.first_response_at == null && r.response_breach_at == null) {
      aktualisiere(id, { response_breach_at: t });
      protokoll({ ticketId: id, at: t, rolle: "Ticketsystem", typ: "sla_verletzt", text: "Reaktionszeit überschritten – Verletzung dokumentiert." });
    }

    if (sla.loesung.anteil > 1 && r.resolution_breach_at == null) {
      aktualisiere(id, { resolution_breach_at: t });
      protokoll({ ticketId: id, at: t, rolle: "Service Management", typ: "sla_verletzt", text: "Lösungszeit überschritten – Verletzung dokumentiert, anfragende Person informiert." });
      protokoll({
        ticketId: id,
        at: t,
        rolle: "Service Desk",
        typ: "nachricht",
        intern: false,
        text: "Leider können wir die zugesagte Lösungszeit für Ihre Anfrage nicht einhalten. Wir arbeiten mit Priorität weiter daran und melden uns, sobald es Neuigkeiten gibt.",
      });
    }
  }
}
