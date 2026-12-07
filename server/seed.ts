// Befüllt die Datenbank mit fiktiven Demo-Daten: Wissensdatenbank, Ticket-Historie für die KPIs,
// offene Tickets in jedem Prozessschritt und Änderungsanträge.
import { db, protokoll } from "./db.ts";
import { jetzt, minusServiceMinuten, plusServiceMinuten } from "./zeit.ts";
import { NAMEN, VORLAGEN, WISSEN } from "./seed-daten.ts";
import { ARBEITSTAG_MIN, PRIORITAETEN, SERVICEZEIT, type Prioritaet } from "../shared/config.ts";

function zufall(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function datenbankLeeren() {
  db.exec("DELETE FROM events; DELETE FROM ki_runs; DELETE FROM tickets; DELETE FROM changes; DELETE FROM wissen; DELETE FROM massnahmen; DELETE FROM sqlite_sequence;");
}

const insertTicket = db.prepare(`INSERT INTO tickets
  (nummer, titel, beschreibung, anfragende, abteilung, kategorie, prioritaet, klassifiziert, status, level, created_at,
   first_response_at, resolved_at, closed_at, pause_ms, paused_since, first_level_start, rueckfrage_count, eskaliert, reopen_count,
   warned_at, change_id, ki_status, ki_entscheidung, geloest_von_level, ki_geloest)
  VALUES (@nummer, @titel, @beschreibung, @anfragende, @abteilung, @kategorie, @prioritaet, @klassifiziert, @status, @level, @created_at,
   @first_response_at, @resolved_at, @closed_at, @pause_ms, @paused_since, @first_level_start, @rueckfrage_count, @eskaliert, @reopen_count,
   @warned_at, @change_id, @ki_status, @ki_entscheidung, @geloest_von_level, @ki_geloest)`);

type TicketSeed = Partial<Record<string, string | number | null>> & { titel: string; beschreibung: string; anfragende: string; created_at: number };

let laufnummer = 1000;
function ticket(t: TicketSeed): number {
  const res = insertTicket.run({
    nummer: `SR-${++laufnummer}`,
    abteilung: "",
    kategorie: null,
    prioritaet: null,
    klassifiziert: 0,
    status: "neu",
    level: 1,
    first_response_at: null,
    resolved_at: null,
    closed_at: null,
    pause_ms: 0,
    paused_since: null,
    first_level_start: null,
    rueckfrage_count: 0,
    eskaliert: 0,
    reopen_count: 0,
    warned_at: null,
    change_id: null,
    ki_status: "aus",
    ki_entscheidung: null,
    geloest_von_level: null,
    ki_geloest: 0,
    ...t,
  });
  return Number(res.lastInsertRowid);
}

const EINGANG = "Ihre Anfrage ist eingegangen. (automatische Eingangsbestätigung)";

export function seed(): number[] {
  laufnummer = 1000;
  const t0 = jetzt();
  const rnd = zufall(20261207);

  // --- Wissensdatenbank -----------------------------------------------------
  const kbStmt = db.prepare("INSERT INTO wissen (schluessel, titel, inhalt, kategorie, schlagworte, status, verantwortlich, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'freigegeben', ?, ?, ?)");
  WISSEN.forEach((w, i) => kbStmt.run(`KB-${String(i + 1).padStart(3, "0")}`, w.titel, w.inhalt, w.kategorie, w.schlagworte, w.verantwortlich, t0 - 90 * 864e5, t0 - 30 * 864e5));

  // --- Ticket-Historie ab dem 1. des Vormonats-Vormonats ------------------------
  const start = new Date(t0);
  start.setMonth(start.getMonth() - 2, 1);
  start.setHours(0, 0, 0, 0);
  const pilotStart = new Date(start);
  pilotStart.setMonth(pilotStart.getMonth() + 1, 16); // KI-Pilot startet Mitte des Vormonats

  // Qualität je Monat (Index 0 = vor zwei Monaten): Lösungszeit zwei Monate in Folge verfehlt.
  const qualitaet = [
    { reaktionMiss: 0.03, loesungMiss: 0.19, rueckfrage: 0.05 },
    { reaktionMiss: 0.06, loesungMiss: 0.14, rueckfrage: 0.09 },
    { reaktionMiss: 0.02, loesungMiss: 0.05, rueckfrage: 0.04 },
  ];
  const vorlagen = (l: number) => VORLAGEN.filter((v) => v.level === l);
  const insertRun = db.prepare("INSERT INTO ki_runs (ticket_id, at, art, modell, eingabe, gueltig, entscheidung, uebernahme, latenz_ms) VALUES (?, ?, 'ticket', 'gemini (Pilot)', ?, 1, 'pruefung', ?, ?)");

  for (let tag = new Date(start); tag.getTime() < t0 - 864e5; tag.setDate(tag.getDate() + 1)) {
    if (!(SERVICEZEIT.tage as readonly number[]).includes(tag.getDay())) continue;
    const monatIdx = Math.min(2, (tag.getFullYear() - start.getFullYear()) * 12 + tag.getMonth() - start.getMonth());
    const q = qualitaet[monatIdx];
    const anzahl = 3 + Math.floor(rnd() * 3);
    for (let i = 0; i < anzahl; i++) {
      const created = new Date(tag).setHours(SERVICEZEIT.startStunde, 0, 0, 0) + Math.floor(rnd() * 8.5 * 3600e3);
      const x = rnd();
      const level = (x < 0.7 ? 1 : x < 0.92 ? 2 : 3) as 1 | 2 | 3;
      const pool = vorlagen(level);
      const v = pool[Math.floor(rnd() * pool.length)];
      const prio = v.prioritaet as Prioritaet;
      const ziel = PRIORITAETEN[prio];
      const [name, abteilung] = NAMEN[Math.floor(rnd() * NAMEN.length)];

      const reaktionMin = ziel.reaktionMin * (rnd() < q.reaktionMiss ? 1.2 + rnd() * 2 : 0.05 + rnd() * 0.8);
      const loesungFaktor = rnd() < q.loesungMiss ? 1.05 + rnd() * 0.8 : level === 1 ? 0.02 + rnd() * 0.3 : 0.2 + rnd() * 0.75;
      const loesungMin = Math.max(reaktionMin + 5, ziel.loesungMin * loesungFaktor);
      const rueckfrage = level === 1 && rnd() < q.rueckfrage ? 1 : 0;
      const pauseMin = rueckfrage ? 30 + rnd() * ARBEITSTAG_MIN : 0;
      const resolved = plusServiceMinuten(created, loesungMin + pauseMin);
      const closed = plusServiceMinuten(resolved, 20 + rnd() * 240);
      if (closed > t0) continue;
      const reopen = rnd() < 0.03 ? 1 : 0;
      const kiPilot = created >= pilotStart.getTime();

      const id = ticket({
        titel: v.titel,
        beschreibung: v.text,
        anfragende: name,
        abteilung,
        kategorie: v.kategorie,
        prioritaet: prio,
        klassifiziert: 1,
        status: "geschlossen",
        level: 1,
        created_at: created,
        first_response_at: plusServiceMinuten(created, reaktionMin),
        resolved_at: resolved,
        closed_at: closed,
        pause_ms: Math.round(pauseMin * 60_000),
        first_level_start: plusServiceMinuten(created, Math.min(reaktionMin, 10)),
        rueckfrage_count: rueckfrage,
        eskaliert: level > 1 ? 1 : 0,
        reopen_count: reopen,
        ki_status: kiPilot ? "fertig" : "aus",
        ki_entscheidung: kiPilot ? "pruefung" : null,
        geloest_von_level: level,
      });
      protokoll({ ticketId: id, at: created, rolle: "Ticketsystem", typ: "erstellt", text: EINGANG, intern: false });
      if (level > 1) protokoll({ ticketId: id, at: plusServiceMinuten(created, reaktionMin), rolle: "1st Level", typ: "eskaliert", text: `Funktional an ${level}. Level eskaliert.` });
      protokoll({ ticketId: id, at: resolved, rolle: level === 1 ? "1st Level" : `${level}. Level`, typ: "loesung", text: "Lösung bereitgestellt.", intern: false });
      protokoll({ ticketId: id, at: closed, rolle: name, typ: "geschlossen", text: "Lösung bestätigt, Ticket geschlossen." });
      if (kiPilot) {
        const u = rnd();
        insertRun.run(id, created + 60_000, v.text, u < 0.62 ? "unveraendert" : u < 0.93 ? "korrigiert" : "verworfen", 1500 + Math.floor(rnd() * 3000));
      }
    }
  }

  // --- Offene Tickets in jedem Prozessschritt --------------------------------
  const vor = (min: number) => minusServiceMinuten(t0, min);
  const neue: number[] = [];

  // EPK 1/5: frisch eingegangen – die KI analysiert sie beim Start (Beispiele aus Kapitel 5.4)
  for (const [titel, text, name, abt, min] of [
    ["Konto gesperrt – Kundentermin in einer Stunde", "Ich habe mein Passwort dreimal falsch eingegeben und komme nicht mehr in mein Konto. In einer Stunde habe ich einen Kundentermin.", "Lena Hoffmann", "Vertrieb", 4],
    ["VPN bricht nach 10 Sekunden ab", "Seit heute Morgen bricht das VPN im Homeoffice nach etwa 10 Sekunden ab. Internet funktioniert.", "Murat Yilmaz", "Einkauf", 9],
    ["Lizenz für Diagramm-Tool", "Ich brauche für ein neues Projekt bis nächste Woche eine Lizenz für ein Diagramm-Tool.", "Sophie Wagner", "Marketing", 15],
  ] as const) {
    const id = ticket({ titel, beschreibung: text, anfragende: name, abteilung: abt, created_at: vor(min), ki_status: "ausstehend" });
    protokoll({ ticketId: id, at: vor(min), rolle: "Ticketsystem", typ: "erstellt", text: EINGANG, intern: false });
    neue.push(id);
  }

  // 1st Level, P2, 69 % der Lösungszeit verbraucht → nach etwas Vorspulen greift die 75-%-Warnung
  {
    const c = vor(330);
    const id = ticket({ titel: "Drucker 3. OG druckt für das ganze Team nicht", beschreibung: "Seit heute früh bleiben alle Druckaufträge unseres Teams in der Warteschlange hängen. Druckernummer DR-3-07.", anfragende: "Jonas Becker", abteilung: "Projektmanagement", kategorie: "Drucker & Hardware", prioritaet: "P2", klassifiziert: 1, status: "offen", created_at: c, first_response_at: plusServiceMinuten(c, 18), first_level_start: plusServiceMinuten(c, 10) });
    protokoll({ ticketId: id, at: c, rolle: "Ticketsystem", typ: "erstellt", text: EINGANG, intern: false });
    protokoll({ ticketId: id, at: plusServiceMinuten(c, 10), rolle: "1st Level", typ: "klassifiziert", text: "Kategorie „Drucker & Hardware“, Priorität P2 (Team eingeschränkt)." });
    protokoll({ ticketId: id, at: plusServiceMinuten(c, 18), rolle: "1st Level", typ: "nachricht", intern: false, text: "Danke für die Meldung. Wir prüfen den Drucker DR-3-07 und melden uns. Bis dahin können Sie den Drucker DR-3-02 nutzen." });
  }

  // 3rd Level, P2, Warnschwelle bereits überschritten (Teamleitung informiert)
  {
    const c = vor(410);
    const id = ticket({ titel: "Systemfehler beim Speichern der Reisekostenabrechnung", beschreibung: "Beim Speichern erscheint „Interner Fehler 500“. Betrifft mehrere Kolleginnen in der Buchhaltung.", anfragende: "Anna Schulz", abteilung: "Buchhaltung", kategorie: "Sonstiges", prioritaet: "P2", klassifiziert: 1, status: "eskaliert", level: 3, eskaliert: 1, created_at: c, first_response_at: plusServiceMinuten(c, 25), first_level_start: plusServiceMinuten(c, 8), warned_at: vor(50) });
    protokoll({ ticketId: id, at: c, rolle: "Ticketsystem", typ: "erstellt", text: EINGANG, intern: false });
    protokoll({ ticketId: id, at: plusServiceMinuten(c, 25), rolle: "1st Level", typ: "eskaliert", text: "Funktional an 2nd Level Anwendungen eskaliert: keine Lösung in der Wissensdatenbank." });
    protokoll({ ticketId: id, at: plusServiceMinuten(c, 25), rolle: "1st Level", typ: "nachricht", intern: false, text: "Ihr Anliegen wurde an das Fachteam Anwendungen weitergegeben." });
    protokoll({ ticketId: id, at: plusServiceMinuten(c, 120), rolle: "2nd Level", typ: "eskaliert", text: "Spezialwissen erforderlich: Fehler im Produktkern, Herstellerfall eröffnet (3rd Level)." });
    protokoll({ ticketId: id, at: vor(50), rolle: "Ticketsystem", typ: "sla_warnung", text: "75 % der Lösungszeit (8 Stunden) sind verbraucht. Teamleitung ist informiert (hierarchische Eskalation)." });
  }

  // 2nd Level, P1, halbe Lösungszeit verbraucht
  {
    const c = vor(115);
    const id = ticket({ titel: "Warenwirtschaft am Standort Nord nicht erreichbar", beschreibung: "Seit kurz vor 10 Uhr kann am Standort Nord niemand mehr Aufträge im Warenwirtschaftssystem erfassen.", anfragende: "Felix Wolf", abteilung: "Logistik", kategorie: "Netzwerk & VPN", prioritaet: "P1", klassifiziert: 1, status: "eskaliert", level: 2, eskaliert: 1, created_at: c, first_response_at: plusServiceMinuten(c, 7), first_level_start: plusServiceMinuten(c, 3) });
    protokoll({ ticketId: id, at: c, rolle: "Ticketsystem", typ: "erstellt", text: EINGANG, intern: false });
    protokoll({ ticketId: id, at: plusServiceMinuten(c, 7), rolle: "1st Level", typ: "eskaliert", text: "P1: Kernprozess blockiert. Sofort an 2nd Level Netzwerk eskaliert." });
    protokoll({ ticketId: id, at: plusServiceMinuten(c, 7), rolle: "1st Level", typ: "nachricht", intern: false, text: "Wir haben die Störung mit höchster Priorität an das Netzwerkteam übergeben." });
  }

  // Rückfrage offen: Uhr pausiert
  {
    const c = vor(ARBEITSTAG_MIN + 60);
    const id = ticket({ titel: "Projektlaufwerk wird nicht verbunden", beschreibung: "Das Laufwerk P: ist seit gestern weg.", anfragende: "Jonas Becker", abteilung: "Projektmanagement", kategorie: "Netzwerk & VPN", prioritaet: "P3", klassifiziert: 1, status: "rueckfrage", created_at: c, first_response_at: plusServiceMinuten(c, 40), paused_since: plusServiceMinuten(c, 40), first_level_start: plusServiceMinuten(c, 30), rueckfrage_count: 1 });
    protokoll({ ticketId: id, at: c, rolle: "Ticketsystem", typ: "erstellt", text: EINGANG, intern: false });
    protokoll({ ticketId: id, at: plusServiceMinuten(c, 40), rolle: "1st Level", typ: "rueckfrage", intern: false, text: "Damit wir helfen können: Arbeiten Sie im Büro oder im Homeoffice (VPN)? Und welche Fehlermeldung erscheint beim Öffnen von P:?" });
  }

  // Lösung bereitgestellt, wartet auf Bestätigung
  {
    const c = vor(200);
    const id = ticket({ titel: "Outlook meldet volles Postfach", beschreibung: "Ich kann keine Mails mehr senden, Postfach voll.", anfragende: "Lena Hoffmann", abteilung: "Vertrieb", kategorie: "E-Mail & Kalender", prioritaet: "P3", klassifiziert: 1, status: "loesung_bereit", created_at: c, first_response_at: plusServiceMinuten(c, 35), resolved_at: plusServiceMinuten(c, 35), first_level_start: plusServiceMinuten(c, 20), geloest_von_level: 1 });
    protokoll({ ticketId: id, at: c, rolle: "Ticketsystem", typ: "erstellt", text: EINGANG, intern: false });
    protokoll({ ticketId: id, at: plusServiceMinuten(c, 35), rolle: "1st Level", typ: "loesung", intern: false, text: "1. Leeren Sie „Gelöschte Elemente“ und „Junk-E-Mail“.\n2. Löschen Sie große Anhänge oder legen Sie sie in OneDrive ab.\n3. Wir haben Ihr Online-Archiv aktiviert.\n\nQuelle: KB-009" });
  }

  // Wartet auf größere Änderung (EPK 3) – Rechenbeispiel aus dem Konzept
  {
    const c = vor(4 * ARBEITSTAG_MIN);
    const id = ticket({ titel: "Viele Passwort-Tickets: Self-Service gewünscht", beschreibung: "Der Service Desk bearbeitet rund 120 Passwort-Resets pro Monat. Vorschlag: Self-Service-Portal für Passwort-Resets.", anfragende: "Clara Lange", abteilung: "Kundenservice", kategorie: "Konto & Passwort", prioritaet: "P4", klassifiziert: 1, status: "change", level: 2, eskaliert: 1, created_at: c, first_response_at: plusServiceMinuten(c, 60), first_level_start: plusServiceMinuten(c, 30) });
    protokoll({ ticketId: id, at: c, rolle: "Ticketsystem", typ: "erstellt", text: EINGANG, intern: false });
    protokoll({ ticketId: id, at: plusServiceMinuten(c, 60), rolle: "1st Level", typ: "eskaliert", text: "An 2nd Level Anwendungen: Architekturfrage." });
    const chg = db.prepare(`INSERT INTO changes (nummer, titel, beschreibung, ticket_id, investition, betrieb_jahr, personentage, zentrale_infra, abteilungsuebergreifend,
      tickets_monat, minuten_pro_ticket, stundensatz, jahre, status, wirtschaft_bewertet, wirtschaft_notiz, created_at, updated_at)
      VALUES ('CHG-2001', 'Self-Service für Passwort-Resets', ?, ?, 8000, 2000, 12, 1, 1, 120, 15, 45, 3, 'pruefung', 1, ?, ?, ?)`).run(
      "Einführung eines Self-Service-Portals, über das Beschäftigte ihr Passwort nach MFA-Prüfung selbst zurücksetzen.",
      id,
      "Wirtschaftlich: ROI ca. 247 % über 3 Jahre, Amortisation nach ca. 6,8 Monaten. Die gesparte Zeit zählt nur, wenn sie im Service Desk anderweitig genutzt wird (Abbau Ticket-Rückstand).",
      plusServiceMinuten(c, 300),
      plusServiceMinuten(c, 600)
    );
    const chgId = Number(chg.lastInsertRowid);
    db.prepare("UPDATE tickets SET change_id = ? WHERE id = ?").run(chgId, id);
    protokoll({ ticketId: id, at: plusServiceMinuten(c, 300), rolle: "2nd Level", typ: "change", text: "Größere Änderung nötig → Änderungsantrag CHG-2001 erstellt (EPK 3)." });
    protokoll({ changeId: chgId, at: plusServiceMinuten(c, 300), rolle: "2nd Level", typ: "erstellt", text: "Änderungsantrag erstellt und eingereicht." });
    protokoll({ changeId: chgId, at: plusServiceMinuten(c, 600), rolle: "Controlling & Fachbereich", typ: "wirtschaft", text: "Wirtschaftlichkeit ist bewertet: wirtschaftlich." });
  }

  // Weitere Änderung: genehmigt, wartet auf Planung und Test
  {
    const c = vor(8 * ARBEITSTAG_MIN);
    const chg = db.prepare(`INSERT INTO changes (nummer, titel, beschreibung, investition, betrieb_jahr, personentage, zentrale_infra, abteilungsuebergreifend,
      tickets_monat, minuten_pro_ticket, stundensatz, jahre, status, wirtschaft_bewertet, wirtschaft_notiz, risiko_bewertet, risiko_stufe, risiko_notiz, cab_entscheidung, cab_begruendung, created_at, updated_at)
      VALUES ('CHG-2002', 'Druckerflotte 3. OG erneuern', ?, 6400, 600, 3, 0, 0, 25, 20, 45, 3, 'genehmigt', 1, ?, 1, 'gering', ?, 'genehmigen', ?, ?, ?)`).run(
      "Vier Etagendrucker sind über acht Jahre alt und verursachen gehäuft Störungen.",
      "Ersparnis gering, aber Störungen sinken deutlich.",
      "Standardgeräte aus dem Rahmenvertrag, keine neuen Datenflüsse.",
      "Genehmigt: geringe Risiken, Störungsaufkommen sinkt.",
      c,
      plusServiceMinuten(c, 3 * ARBEITSTAG_MIN)
    );
    const chgId = Number(chg.lastInsertRowid);
    protokoll({ changeId: chgId, at: c, rolle: "2nd Level", typ: "erstellt", text: "Änderungsantrag erstellt und eingereicht." });
    protokoll({ changeId: chgId, at: plusServiceMinuten(c, ARBEITSTAG_MIN), rolle: "Controlling & Fachbereich", typ: "wirtschaft", text: "Wirtschaftlichkeit ist bewertet." });
    protokoll({ changeId: chgId, at: plusServiceMinuten(c, ARBEITSTAG_MIN + 60), rolle: "Architektur, Sicherheit & Datenschutz", typ: "risiko", text: "Risiken sind bewertet: gering." });
    protokoll({ changeId: chgId, at: plusServiceMinuten(c, 3 * ARBEITSTAG_MIN), rolle: "Change Advisory Board", typ: "entscheidung", text: "Änderung ist genehmigt." });
  }

  return neue;
}
