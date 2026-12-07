// Prozesslogik der EPKs: welche Rolle in welchem Status welche Funktion ausführen darf.
import { db, mapChange, protokoll } from "./db.ts";
import { aktualisiere, ladeTicketRow, naechsteNummer, pauseBeenden, slaUeberwachen } from "./tickets.ts";
import { jetzt } from "./zeit.ts";
import { diagnose, ticketAnalysieren, uebergabeErstellen, wissensartikelVorschlagen } from "./ki.ts";
import { wiedereroeffnenMoeglich } from "./kpi.ts";
import { KATEGORIEN, PRIORITAETEN, ROLLEN, groessereAenderungKriterien, type Prioritaet, type Rolle, type TicketStatus } from "../shared/config.ts";
import type { Change, KiAusgabe } from "../shared/types.ts";

export class Fehler extends Error {
  status: 400 | 403 | 404 | 409;
  constructor(message: string, status: 400 | 403 | 404 | 409 = 400) {
    super(message);
    this.status = status;
  }
}

export interface Akteur {
  rolle: Rolle;
  person: string;
}

const KURZ: Record<Rolle, string> = {
  anwender: "Anwender:in",
  first: "1st Level",
  second: "2nd Level",
  third: "3rd Level",
  teamleitung: "Teamleitung",
  service_management: "Service Management",
  controlling: "Controlling & Fachbereich",
  architektur: "Architektur, Sicherheit & Datenschutz",
  cab: "Change Advisory Board",
};
export const akteurName = (a: Akteur) => (a.rolle === "anwender" && a.person ? a.person : KURZ[a.rolle]);

function darf(a: Akteur, rollen: Rolle[], was: string) {
  if (!rollen.includes(a.rolle)) {
    throw new Fehler(`„${was}“ ist der Rolle ${rollen.map((r) => ROLLEN[r].label).join(" / ")} vorbehalten.`, 403);
  }
}

function imStatus(status: string, erlaubt: TicketStatus[] | Change["status"][], was: string) {
  if (!(erlaubt as string[]).includes(status)) throw new Fehler(`„${was}“ ist im aktuellen Status nicht möglich.`, 409);
}

const text = (b: Record<string, unknown>, feld = "text", pflicht = true) => {
  const v = typeof b[feld] === "string" ? (b[feld] as string).trim() : "";
  if (pflicht && !v) throw new Fehler("Bitte einen Text eingeben.");
  return v.slice(0, 5000);
};

// ---------------------------------------------------------------------------
// Ticket anlegen (EPK 1: Serviceanfrage ist eingegangen → Ticket erfassen und Eingang bestätigen)
// ---------------------------------------------------------------------------
export function ticketAnlegen(b: Record<string, unknown>, a: Akteur) {
  const titel = text(b, "titel");
  const beschreibung = text(b, "beschreibung");
  const anfragende = (typeof b.anfragende === "string" && b.anfragende) || a.person || "Unbekannt";
  const t = jetzt();
  const res = db
    .prepare("INSERT INTO tickets (nummer, titel, beschreibung, anfragende, abteilung, created_at, ki_status) VALUES (?, ?, ?, ?, ?, ?, 'ausstehend')")
    .run(naechsteNummer("SR", "tickets", 1001), titel.slice(0, 200), beschreibung, anfragende, String(b.abteilung ?? ""), t);
  const id = Number(res.lastInsertRowid);
  protokoll({ ticketId: id, at: t, rolle: "Ticketsystem", typ: "erstellt", intern: false, text: "Ihre Anfrage ist eingegangen. (automatische Eingangsbestätigung – zählt nicht als Reaktion)" });
  // Trigger → Webhook an die KI-Middleware
  ticketAnalysieren(id);
  return id;
}

// ---------------------------------------------------------------------------
// Ticket-Aktionen (EPK 1, 2 und 4)
// ---------------------------------------------------------------------------
export async function ticketAktion(id: number, aktion: string, b: Record<string, unknown>, a: Akteur) {
  const r = ladeTicketRow(id);
  if (!r) throw new Fehler("Ticket nicht gefunden", 404);
  const t = jetzt();
  const status = String(r.status) as TicketStatus;
  const wer = akteurName(a);
  const log = (typ: string, txt: string, intern = true, meta?: unknown) => protokoll({ ticketId: id, at: t, rolle: wer, typ, text: txt, intern, meta });
  const startFirstLevel = () => (r.first_level_start == null ? { first_level_start: t } : {});

  switch (aktion) {
    case "klassifizieren": {
      darf(a, ["first"], "Kategorisieren und priorisieren");
      imStatus(status, ["neu", "offen"], "Kategorisieren");
      const kategorie = String(b.kategorie);
      const prioritaet = String(b.prioritaet) as Prioritaet;
      if (!(KATEGORIEN as readonly string[]).includes(kategorie) || !(prioritaet in PRIORITAETEN)) throw new Fehler("Kategorie oder Priorität ungültig");
      aktualisiere(id, { kategorie, prioritaet, klassifiziert: 1, status: status === "neu" ? "offen" : status, ...startFirstLevel() });
      log("klassifiziert", `Kategorie „${kategorie}“, Priorität ${PRIORITAETEN[prioritaet].label}.`);
      break;
    }
    case "rueckfrage": {
      darf(a, ["first"], "Fehlende Angaben nachfragen");
      imStatus(status, ["neu", "offen"], "Rückfrage");
      aktualisiere(id, { status: "rueckfrage", paused_since: t, rueckfrage_count: Number(r.rueckfrage_count) + 1, first_response_at: r.first_response_at ?? t, ...startFirstLevel() });
      log("rueckfrage", text(b), false);
      break;
    }
    case "angaben_ergaenzen": {
      darf(a, ["anwender"], "Angaben ergänzen");
      imStatus(status, ["rueckfrage"], "Angaben ergänzen");
      pauseBeenden(id);
      aktualisiere(id, { status: "offen" });
      log("angaben", text(b), false);
      break;
    }
    case "loesung_senden": {
      darf(a, ["first"], "Lösung bereitstellen");
      imStatus(status, ["neu", "offen", "loesung_2nd"], "Lösung senden");
      const antwort = text(b);
      const kiRunId = Number(b.kiRunId) || null;
      if (kiRunId) {
        const run = db.prepare("SELECT ausgabe FROM ki_runs WHERE id = ?").get(kiRunId) as { ausgabe: string } | undefined;
        const entwurf = run ? (JSON.parse(run.ausgabe) as KiAusgabe).antwort.trim() : "";
        db.prepare("UPDATE ki_runs SET uebernahme = ? WHERE id = ?").run(antwort === entwurf ? "unveraendert" : "korrigiert", kiRunId);
      }
      pauseBeenden(id);
      aktualisiere(id, {
        status: "loesung_bereit",
        level: 1,
        resolved_at: t,
        first_response_at: r.first_response_at ?? t,
        geloest_von_level: status === "loesung_2nd" ? r.geloest_von_level ?? 2 : 1,
        klassifiziert: 1,
        ...startFirstLevel(),
      });
      log("loesung", antwort, false, kiRunId ? { kiRunId, geprueft: true } : undefined);
      break;
    }
    case "nachricht": {
      if (a.rolle === "anwender") throw new Fehler("Bitte über „Angaben ergänzen“ antworten.", 403);
      log("nachricht", text(b), b.intern !== false);
      break;
    }
    case "eskalieren": {
      darf(a, ["first"], "Funktionale Eskalation");
      imStatus(status, ["neu", "offen"], "Eskalieren");
      const grund = text(b, "grund");
      aktualisiere(id, { status: "eskaliert", level: 2, eskaliert: 1, klassifiziert: 1, first_response_at: r.first_response_at ?? t, ...startFirstLevel() });
      log("eskaliert", `Funktional an 2nd Level eskaliert: ${grund}`);
      log("nachricht", "Ihr Anliegen wurde an ein Fachteam weitergegeben. Der Service Desk bleibt Ihr Ansprechpartner.", false);
      uebergabeErstellen(id);
      break;
    }
    case "an_3rd": {
      darf(a, ["second"], "Ursache im 3rd Level analysieren");
      imStatus(status, ["eskaliert"], "An 3rd Level");
      if (Number(r.level) !== 2) throw new Fehler("Ticket liegt nicht im 2nd Level", 409);
      aktualisiere(id, { level: 3 });
      log("eskaliert", `Spezialwissen erforderlich → 3rd Level: ${text(b, "grund")}`);
      break;
    }
    case "loesung_zurueck": {
      darf(a, ["second", "third"], "Ergebnis dokumentieren und an 1st Level zurückgeben");
      imStatus(status, ["eskaliert"], "Ergebnis zurückgeben");
      const ergebnis = text(b);
      aktualisiere(id, { status: "loesung_2nd", geloest_von_level: r.level });
      log("loesung_2nd", `Lösung vom ${r.level}. Level liegt vor: ${ergebnis}`);
      if (b.wissensartikel) wissensartikelVorschlagen(id);
      break;
    }
    case "bestaetigen": {
      darf(a, ["anwender"], "Lösung bestätigen");
      imStatus(status, ["loesung_bereit"], "Bestätigen");
      aktualisiere(id, { status: "geschlossen", closed_at: t });
      log("geschlossen", "Lösung ist bestätigt. Ticket geschlossen.", false);
      // Lernen: neues Wissen aus dem 2nd/3rd Level als Artikelentwurf vorschlagen
      if (Number(r.eskaliert)) wissensartikelVorschlagen(id);
      break;
    }
    case "ablehnen": {
      darf(a, ["anwender"], "Lösung ablehnen");
      imStatus(status, ["loesung_bereit"], "Ablehnen");
      aktualisiere(id, { status: "offen", level: 1, resolved_at: null, geloest_von_level: null, reopen_count: Number(r.reopen_count) + 1 });
      log("abgelehnt", `Lösung ist nicht ausreichend: ${text(b, "grund")}`, false);
      break;
    }
    case "wiedereroeffnen": {
      darf(a, ["anwender"], "Wieder öffnen");
      imStatus(status, ["geschlossen"], "Wieder öffnen");
      if (!wiedereroeffnenMoeglich(r.closed_at as number)) throw new Fehler("Wiedereröffnung ist nur innerhalb von 5 Arbeitstagen möglich.", 409);
      aktualisiere(id, { status: "offen", level: 1, resolved_at: null, closed_at: null, geloest_von_level: null, reopen_count: Number(r.reopen_count) + 1 });
      log("wiedereroeffnet", `Ticket wieder geöffnet: ${text(b, "grund")}`, false);
      break;
    }
    case "massnahme": {
      darf(a, ["teamleitung"], "Priorität und Ressourcen anpassen");
      if (status === "geschlossen") throw new Fehler("Ticket ist geschlossen", 409);
      const felder: Record<string, unknown> = { massnahme: text(b, "notiz") };
      const teile: string[] = [];
      if (b.prioritaet && b.prioritaet !== r.prioritaet) {
        felder.prioritaet = b.prioritaet;
        teile.push(`Priorität ${r.prioritaet ?? "–"} → ${b.prioritaet}`);
      }
      if (b.level && Number(b.level) !== Number(r.level) && status === "eskaliert") {
        felder.level = Number(b.level);
        teile.push(`an ${b.level}. Level verschoben`);
      }
      aktualisiere(id, felder);
      log("massnahme", `Maßnahmen eingeleitet${teile.length ? ` (${teile.join(", ")})` : ""}: ${felder.massnahme}`);
      break;
    }
    case "ki_neu": {
      darf(a, ["first", "second", "third"], "KI-Analyse wiederholen");
      ticketAnalysieren(id);
      log("ki", "KI-Analyse erneut angestoßen.");
      break;
    }
    case "ki_verwerfen": {
      darf(a, ["first"], "KI-Entwurf verwerfen");
      db.prepare("UPDATE ki_runs SET uebernahme = 'verworfen' WHERE id = ? AND ticket_id = ?").run(Number(b.kiRunId), id);
      log("ki", "KI-Entwurf verworfen – Bearbeitung manuell.");
      break;
    }
    case "wissensartikel": {
      darf(a, ["first", "second", "third"], "Wissensartikel vorschlagen");
      wissensartikelVorschlagen(id);
      break;
    }
    case "diagnose": {
      darf(a, ["second", "third"], "Diagnoseschritte vorschlagen");
      await diagnose(id);
      break;
    }
    default:
      throw new Fehler(`Unbekannte Aktion „${aktion}“`, 404);
  }
  slaUeberwachen();
}

// ---------------------------------------------------------------------------
// EPK 3: Größere Änderung mit Wirtschaftlichkeitsprüfung
// ---------------------------------------------------------------------------
const CHANGE_FELDER = {
  investition: "investition",
  betriebJahr: "betrieb_jahr",
  personentage: "personentage",
  zentraleInfra: "zentrale_infra",
  abteilungsuebergreifend: "abteilungsuebergreifend",
  ticketsMonat: "tickets_monat",
  minutenProTicket: "minuten_pro_ticket",
  stundensatz: "stundensatz",
  jahre: "jahre",
  titel: "titel",
  beschreibung: "beschreibung",
} as const;

function changeWerte(b: Record<string, unknown>) {
  const w: Record<string, unknown> = {};
  for (const [k, spalte] of Object.entries(CHANGE_FELDER)) {
    if (b[k] === undefined) continue;
    if (k === "titel" || k === "beschreibung") w[spalte] = String(b[k]).slice(0, k === "titel" ? 200 : 5000);
    else if (k === "zentraleInfra" || k === "abteilungsuebergreifend") w[spalte] = b[k] ? 1 : 0;
    else w[spalte] = Math.max(0, Number(b[k]) || 0);
  }
  return w;
}

export function ladeChange(id: number) {
  const r = db.prepare("SELECT * FROM changes WHERE id = ?").get(id) as Record<string, unknown> | undefined;
  if (!r) throw new Fehler("Änderung nicht gefunden", 404);
  return mapChange(r);
}

function istGroesser(c: Change) {
  return groessereAenderungKriterien(c).some((k) => k.erfuellt);
}

export function changeAnlegen(b: Record<string, unknown>, a: Akteur) {
  darf(a, ["second", "third"], "Änderungsantrag erstellen");
  const w = changeWerte(b);
  if (!w.titel) throw new Fehler("Bitte einen Titel angeben.");
  const ticketId = Number(b.ticketId) || null;
  const t = jetzt();
  const spalten = Object.keys(w);
  const res = db
    .prepare(`INSERT INTO changes (nummer, ticket_id, status, created_at, updated_at, ${spalten.join(", ")}) VALUES (?, ?, 'entwurf', ?, ?, ${spalten.map(() => "?").join(", ")})`)
    .run(naechsteNummer("CHG", "changes", 2001), ticketId, t, t, ...spalten.map((s) => w[s] as never));
  const id = Number(res.lastInsertRowid);
  protokoll({ changeId: id, at: t, rolle: akteurName(a), typ: "erstellt", text: "Änderungsantrag erstellt." });
  if (ticketId) {
    const tr = ladeTicketRow(ticketId);
    if (!tr || tr.status !== "eskaliert") throw new Fehler("Das Ticket muss im 2nd/3rd Level liegen.", 409);
    aktualisiere(ticketId, { status: "change", change_id: id });
    const nummer = ladeChange(id).nummer;
    protokoll({ ticketId, at: t, rolle: akteurName(a), typ: "change", text: `Größere Änderung ist nötig → Änderungsantrag ${nummer} (EPK 3).` });
  }
  return id;
}

export function changeBearbeiten(id: number, b: Record<string, unknown>, a: Akteur) {
  darf(a, ["second", "third"], "Änderungsantrag überarbeiten");
  const c = ladeChange(id);
  imStatus(c.status, ["entwurf", "nachbesserung"], "Bearbeiten");
  const w = { ...changeWerte(b), updated_at: jetzt() };
  db.prepare(`UPDATE changes SET ${Object.keys(w).map((k) => `${k} = ?`).join(", ")} WHERE id = ?`).run(...Object.values(w).map((v) => v as never), id);
}

function linkedTicket(c: Change, typ: string, txt: string, t: number) {
  if (!c.ticketId) return;
  const tr = ladeTicketRow(c.ticketId);
  if (tr?.status === "change") aktualisiere(c.ticketId, { status: "eskaliert" });
  protokoll({ ticketId: c.ticketId, at: t, rolle: "Change Management", typ, text: txt });
}

export function changeAktion(id: number, aktion: string, b: Record<string, unknown>, a: Akteur) {
  const c = ladeChange(id);
  const t = jetzt();
  const wer = akteurName(a);
  const setze = (felder: Record<string, unknown>) =>
    db.prepare(`UPDATE changes SET ${[...Object.keys(felder), "updated_at"].map((k) => `${k} = ?`).join(", ")} WHERE id = ?`).run(...Object.values(felder).map((v) => v as never), t, id);
  const log = (typ: string, txt: string) => protokoll({ changeId: id, at: t, rolle: wer, typ, text: txt });

  switch (aktion) {
    case "einreichen": {
      darf(a, ["second", "third"], "Änderungsantrag einreichen");
      imStatus(c.status, ["entwurf", "nachbesserung"], "Einreichen");
      if (!istGroesser(c)) throw new Fehler("Keine größere Änderung: Kein Kriterium trifft zu. Die Lösung wird direkt im 2nd Level umgesetzt und getestet.", 409);
      setze({ status: "pruefung", wirtschaft_bewertet: 0, risiko_bewertet: 0, cab_entscheidung: null });
      log("eingereicht", "Änderungsantrag liegt vor → parallele Prüfung von Wirtschaftlichkeit sowie Technik, Sicherheit und Datenschutz.");
      break;
    }
    case "wirtschaft": {
      darf(a, ["controlling"], "Wirtschaftlichkeit prüfen");
      imStatus(c.status, ["pruefung"], "Wirtschaftlichkeit prüfen");
      setze({ wirtschaft_bewertet: 1, wirtschaft_notiz: text(b, "notiz") });
      log("wirtschaft", `Wirtschaftlichkeit ist bewertet: ${text(b, "notiz")}`);
      break;
    }
    case "risiko": {
      darf(a, ["architektur"], "Technik, Sicherheit und Datenschutz prüfen");
      imStatus(c.status, ["pruefung"], "Risiken prüfen");
      const stufe = String(b.stufe);
      if (!["gering", "mittel", "hoch"].includes(stufe)) throw new Fehler("Risikostufe ungültig");
      setze({ risiko_bewertet: 1, risiko_stufe: stufe, risiko_notiz: text(b, "notiz") });
      log("risiko", `Risiken sind bewertet (${stufe}): ${text(b, "notiz")}`);
      break;
    }
    case "entscheiden": {
      darf(a, ["cab"], "Über die Änderung entscheiden");
      imStatus(c.status, ["pruefung"], "Entscheiden");
      if (!c.wirtschaftBewertet || !c.risikoBewertet) throw new Fehler("Das CAB entscheidet erst, wenn Wirtschaftlichkeit und Risiken bewertet sind (UND-Konnektor).", 409);
      const e = String(b.entscheidung);
      const begruendung = text(b, "begruendung");
      if (e === "genehmigen") {
        setze({ status: "genehmigt", cab_entscheidung: e, cab_begruendung: begruendung });
        log("entscheidung", `Änderung ist genehmigt: ${begruendung}`);
      } else if (e === "nachbessern") {
        setze({ status: "nachbesserung", cab_entscheidung: e, cab_begruendung: begruendung });
        log("entscheidung", `Nachbesserung ist erforderlich: ${begruendung}`);
      } else if (e === "ablehnen") {
        setze({ status: "abgelehnt", cab_entscheidung: e, cab_begruendung: begruendung });
        log("entscheidung", `Änderung ist abgelehnt: ${begruendung}`);
        linkedTicket(c, "change", `Änderung ${c.nummer} ist abgelehnt. → Workaround oder begründete Absage erarbeiten.`, t);
      } else throw new Fehler("Entscheidung ungültig");
      break;
    }
    case "test": {
      darf(a, ["second", "third"], "Änderung planen und testen");
      imStatus(c.status, ["genehmigt", "test_fehlgeschlagen"], "Testen");
      const ok = !!b.erfolg;
      setze({ status: ok ? "getestet" : "test_fehlgeschlagen", test_versuche: c.testVersuche + 1 });
      log("test", `${ok ? "Test ist erfolgreich" : "Test ist fehlgeschlagen"}: ${text(b, "notiz")}`);
      break;
    }
    case "ausrollen": {
      darf(a, ["second", "third"], "Änderung ausrollen und dokumentieren");
      imStatus(c.status, ["getestet"], "Ausrollen");
      setze({ status: "umgesetzt" });
      log("umgesetzt", `Änderung ist umgesetzt: ${text(b, "notiz")}`);
      linkedTicket(c, "change", `Änderung ${c.nummer} ist umgesetzt. → Ergebnis dokumentieren und an 1st Level zurückgeben.`, t);
      break;
    }
    default:
      throw new Fehler(`Unbekannte Aktion „${aktion}“`, 404);
  }
}
