// Monatlicher SLA-Report (EPK 4, Kapitel 2): drei KPIs plus Begleitkennzahlen.
import { db } from "./db.ts";
import { berechneSla } from "./tickets.ts";
import { jetzt, plusServiceMinuten } from "./zeit.ts";
import { KPI_ZIELE, LEVEL_ZIELE, WIEDEREROEFFNUNG_AT, ARBEITSTAG_MIN } from "../shared/config.ts";

type Row = Record<string, unknown>;

export interface KpiWert {
  wert: number | null; // Prozent
  zaehler: number;
  nenner: number;
  ziel: number;
  erfuellt: boolean | null;
}

export interface MonatsReport {
  monat: string; // 2026-11
  label: string;
  laufend: boolean;
  tickets: number;
  reaktion: KpiWert;
  loesung: KpiWert;
  loesungP1: KpiWert;
  fcr: KpiWert;
  wiedereroeffnung: { wert: number | null; zaehler: number; nenner: number };
  level: { level: 1 | 2 | 3; anteil: number | null; anzahl: number; ziel: number }[];
  ki: { vorschlaege: number; unveraendert: number | null; auto: number; stichprobenFehler: number | null };
  verfehlt: string[];
  folgeGreift: string[]; // zweimal in Folge verfehlt → SLA-Folge (z. B. Gutschrift)
  massnahmenplan: string | null;
}

const quote = (zaehler: number, nenner: number, ziel: number): KpiWert => {
  const wert = nenner ? (zaehler / nenner) * 100 : null;
  return { wert, zaehler, nenner, ziel, erfuellt: wert == null ? null : wert >= ziel };
};

const monatsKey = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

function monatsGrenzen(key: string): [number, number] {
  const [j, m] = key.split("-").map(Number);
  return [new Date(j, m - 1, 1).getTime(), new Date(j, m, 1).getTime()];
}

export function monatsReport(key: string, t = jetzt()): Omit<MonatsReport, "folgeGreift"> {
  const [von, bis] = monatsGrenzen(key);
  const alle = db.prepare("SELECT * FROM tickets").all() as Row[];
  const im = (feld: string) => alle.filter((r) => r[feld] != null && Number(r[feld]) >= von && Number(r[feld]) < bis);

  // KPI 1: Einhaltung der Reaktionszeit – Tickets mit fristgerechter Erstreaktion ÷ alle Tickets
  const erstellt = im("created_at");
  const reaktionRelevant = erstellt.filter((r) => r.first_response_at != null || berechneSla(r, t).reaktion.zustand === "verletzt");
  const reaktionOk = reaktionRelevant.filter((r) => berechneSla(r, t).reaktion.zustand === "erfuellt").length;

  // KPI 2: Einhaltung der Lösungszeit – fristgerecht gelöste ÷ alle gelösten Tickets
  const geloest = im("resolved_at");
  const imZiel = (r: Row) => berechneSla(r, t).loesung.zustand === "erfuellt";
  const p1 = geloest.filter((r) => r.prioritaet === "P1");

  // KPI 3: Erstlösungsquote – ohne Rückfrage, Weiterleitung und Wiedereröffnung (5 Arbeitstage)
  const geschlossen = im("closed_at");
  const fcrOk = geschlossen.filter((r) => !Number(r.rueckfrage_count) && !Number(r.eskaliert) && !Number(r.reopen_count)).length;
  const wieder = geschlossen.filter((r) => Number(r.reopen_count) > 0).length;

  const level = ([1, 2, 3] as const).map((l) => {
    const anzahl = geschlossen.filter((r) => Number(r.geloest_von_level) === l).length;
    return { level: l, anzahl, anteil: geschlossen.length ? (anzahl / geschlossen.length) * 100 : null, ziel: LEVEL_ZIELE[l] };
  });

  const runs = db.prepare("SELECT entscheidung, uebernahme, bewertung FROM ki_runs WHERE art = 'ticket' AND at >= ? AND at < ?").all(von, bis) as Row[];
  const uebernommen = runs.filter((r) => r.uebernahme != null);
  const auto = runs.filter((r) => r.entscheidung === "auto");
  const bewertet = auto.filter((r) => r.bewertung != null);

  const reaktion = quote(reaktionOk, reaktionRelevant.length, KPI_ZIELE.reaktion);
  const loesung = quote(geloest.filter(imZiel).length, geloest.length, KPI_ZIELE.loesung);
  const loesungP1 = quote(p1.filter(imZiel).length, p1.length, KPI_ZIELE.loesungP1);
  const fcr = quote(fcrOk, geschlossen.length, KPI_ZIELE.fcr);

  const verfehlt = [
    reaktion.erfuellt === false && "Reaktionszeit",
    loesung.erfuellt === false && "Lösungszeit",
    loesungP1.erfuellt === false && "Lösungszeit P1",
    fcr.erfuellt === false && "Erstlösungsquote",
  ].filter(Boolean) as string[];

  const plan = db.prepare("SELECT text FROM massnahmen WHERE monat = ?").get(key) as Row | undefined;
  const d = new Date(von);
  return {
    monat: key,
    label: d.toLocaleDateString("de-DE", { month: "long", year: "numeric" }),
    laufend: t < bis,
    tickets: erstellt.length,
    reaktion,
    loesung,
    loesungP1,
    fcr,
    wiedereroeffnung: { wert: geschlossen.length ? (wieder / geschlossen.length) * 100 : null, zaehler: wieder, nenner: geschlossen.length },
    level,
    ki: {
      vorschlaege: runs.length,
      unveraendert: uebernommen.length ? (uebernommen.filter((r) => r.uebernahme === "unveraendert").length / uebernommen.length) * 100 : null,
      auto: auto.length,
      stichprobenFehler: bewertet.length ? (bewertet.filter((r) => r.bewertung === "falsch").length / bewertet.length) * 100 : null,
    },
    verfehlt,
    massnahmenplan: plan ? String(plan.text) : null,
  };
}

/** Report der letzten Monate (ältester zuerst) inkl. Folge bei zwei verfehlten Monaten in Folge. */
export function kpiReports(anzahl = 3): MonatsReport[] {
  const t = jetzt();
  const keys: string[] = [];
  const d = new Date(t);
  d.setDate(1);
  for (let i = anzahl - 1; i >= 0; i--) {
    const x = new Date(d);
    x.setMonth(d.getMonth() - i);
    keys.push(monatsKey(x.getTime()));
  }
  const reports = keys.map((k) => monatsReport(k, t));
  return reports.map((r, i) => {
    const vorher = reports[i - 1];
    const folgeGreift = vorher && !r.laufend ? r.verfehlt.filter((v) => vorher.verfehlt.includes(v)) : [];
    return { ...r, folgeGreift };
  });
}

/** Darf die anfragende Person ein geschlossenes Ticket noch wieder öffnen? */
export function wiedereroeffnenMoeglich(closedAt: number | null, t = jetzt()) {
  return closedAt != null && t <= plusServiceMinuten(closedAt, WIEDEREROEFFNUNG_AT * ARBEITSTAG_MIN);
}
