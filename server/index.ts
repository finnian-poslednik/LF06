// Service-Desk-API (Hono). Im Produktivbetrieb liefert sie auch die gebaute Oberfläche aus ./dist aus.
import "./env.ts";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono, type Context } from "hono";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { db, getEinstellungen, mapChange, mapEvent, mapKiRun, mapWissen, protokoll, setEinstellungen } from "./db.ts";
import { ladeTicket, mapTicket, slaUeberwachen } from "./tickets.ts";
import { getOffset, inServicezeit, jetzt, setOffset } from "./zeit.ts";
import { aehnlicheTickets, evalStatus, evaluationStarten, kiAktiv, MODELL, selfService, SYSTEMPROMPT, ticketAnalysieren } from "./ki.ts";
import { kpiReports, wiedereroeffnenMoeglich } from "./kpi.ts";
import { changeAktion, changeAnlegen, changeBearbeiten, Fehler, ladeChange, ticketAktion, ticketAnlegen, type Akteur } from "./prozess.ts";
import { datenbankLeeren, seed } from "./seed.ts";
import { EVAL_FAELLE } from "./seed-daten.ts";
import { KATEGORIEN, ROLLEN, berechneWirtschaftlichkeit, type Kategorie, type Rolle } from "../shared/config.ts";
import type { Einstellungen, KiAusgabe } from "../shared/types.ts";

type Row = Record<string, unknown>;
const PORT = Number(process.env.PORT) || 3000;

// --- Start: Bei jedem Start frische Demo-Daten (für Präsentationen) ----------------
// DEMO_BEHALTEN=1 in .env behält den Stand über Neustarts hinweg.

/** Demo-Uhr so stellen, dass die SLA-Uhren laufen: Liegt „jetzt“ nicht Mo–Fr 8–15 Uhr, auf den nächsten Werktag 9:30 springen. */
function uhrInServicezeit() {
  const d = new Date();
  const passt = (x: Date) => x.getDay() >= 1 && x.getDay() <= 5 && x.getHours() >= 8 && x.getHours() < 15;
  if (passt(d)) return setOffset(0);
  const ziel = new Date(d);
  if (!(ziel.getDay() >= 1 && ziel.getDay() <= 5 && ziel.getHours() < 8)) ziel.setDate(ziel.getDate() + 1);
  while (ziel.getDay() === 0 || ziel.getDay() === 6) ziel.setDate(ziel.getDate() + 1);
  ziel.setHours(9, 30, 0, 0);
  setOffset(ziel.getTime() - d.getTime());
}

const zahl = (sql: string) => Number((db.prepare(sql).get() as Row).n);
/** Kennung des aktuellen Demo-Durchlaufs – ändert sich bei jedem Neustart/Reset; das Tutorial startet dann von vorne. */
let demo = { startId: "", seedMaxTicket: 0, selfservice: 0, massnahmen: 0 };

function demoStarten() {
  datenbankLeeren();
  db.prepare("DELETE FROM einstellungen").run();
  uhrInServicezeit();
  db.prepare("INSERT INTO einstellungen (schluessel, wert) VALUES ('uhrOffset', ?)").run(String(getOffset()));
  const neue = seed();
  demo = {
    startId: String(Date.now()),
    seedMaxTicket: zahl("SELECT COALESCE(MAX(id), 0) AS n FROM tickets"),
    selfservice: zahl("SELECT COUNT(*) AS n FROM ki_runs WHERE art = 'selfservice'"),
    massnahmen: zahl("SELECT COUNT(*) AS n FROM massnahmen"),
  };
  for (const id of neue) ticketAnalysieren(id);
}

if (process.env.DEMO_BEHALTEN === "1" && zahl("SELECT COUNT(*) AS n FROM tickets") > 0) {
  setOffset(Number((db.prepare("SELECT wert FROM einstellungen WHERE schluessel = 'uhrOffset'").get() as Row | undefined)?.wert ?? 0));
  demo = { startId: "behalten", seedMaxTicket: zahl("SELECT COALESCE(MAX(id), 0) AS n FROM tickets"), selfservice: 0, massnahmen: 0 };
} else demoStarten();
// Nach einem Neustart unterbrochene KI-Analysen erneut anstoßen
for (const r of db.prepare("SELECT id FROM tickets WHERE ki_status IN ('ausstehend', 'laeuft')").all() as Row[]) ticketAnalysieren(Number(r.id));
slaUeberwachen();
setInterval(slaUeberwachen, 15_000);

// --- Hilfen -------------------------------------------------------------------
const app = new Hono();

function akteur(c: Context): Akteur {
  const rolle = (c.req.header("x-rolle") ?? "anwender") as Rolle;
  if (!(rolle in ROLLEN)) throw new Fehler("Unbekannte Rolle", 403);
  return { rolle, person: decodeURIComponent(c.req.header("x-person") ?? "") };
}
const body = async (c: Context) => ((await c.req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;
const idParam = (c: Context) => Number(c.req.param("id"));

app.onError((err, c) => {
  if (err instanceof Fehler) return c.json({ error: err.message }, err.status);
  console.error(err);
  return c.json({ error: err.message || "Serverfehler" }, 500);
});

// --- Meta, Demo-Uhr, Einstellungen -------------------------------------------
app.get("/api/meta", (c) =>
  c.json({ startId: demo.startId, jetzt: jetzt(), offsetMs: getOffset(), inServicezeit: inServicezeit(), modell: MODELL, kiAktiv: kiAktiv(), einstellungen: getEinstellungen() })
);

app.post("/api/demo/uhr", async (c) => {
  const b = await body(c);
  setOffset(b.reset ? 0 : getOffset() + Number(b.minuten ?? 0) * 60_000);
  db.prepare("INSERT INTO einstellungen (schluessel, wert) VALUES ('uhrOffset', ?) ON CONFLICT(schluessel) DO UPDATE SET wert = excluded.wert").run(String(getOffset()));
  slaUeberwachen();
  return c.json({ ok: true, offsetMs: getOffset() });
});

app.post("/api/demo/reset", (c) => {
  demoStarten();
  slaUeberwachen();
  return c.json({ ok: true });
});

app.put("/api/einstellungen", async (c) => {
  const a = akteur(c);
  if (!["service_management", "teamleitung"].includes(a.rolle)) throw new Fehler("Nur Service Management oder Teamleitung ändern das Regelwerk.", 403);
  const b = (await body(c)) as Partial<Einstellungen>;
  const teil: Partial<Einstellungen> = {};
  if (typeof b.pilotmodus === "boolean") teil.pilotmodus = b.pilotmodus;
  if (Array.isArray(b.autoKategorien)) teil.autoKategorien = b.autoKategorien.filter((k): k is Kategorie => (KATEGORIEN as readonly string[]).includes(k));
  if (typeof b.konfidenzSchwelle === "number") teil.konfidenzSchwelle = Math.min(1, Math.max(0, b.konfidenzSchwelle));
  setEinstellungen(teil);
  protokoll({ at: jetzt(), rolle: ROLLEN[a.rolle].label, typ: "regelwerk", text: `Regelwerk geändert: ${JSON.stringify(teil)}` });
  return c.json(getEinstellungen());
});

// Fortschritt für das interaktive Tutorial: Was hat die vorführende Person schon gemacht?
app.get("/api/demo/tutorial", (c) => {
  const t = jetzt();
  const kurz = (r: Row | undefined) => {
    if (!r) return null;
    const x = mapTicket(r, t);
    return { id: x.id, nummer: x.nummer, titel: x.titel, status: x.status, klassifiziert: x.klassifiziert, anfragende: x.anfragende, kiStatus: x.kiStatus, kiGeloest: x.kiGeloest, kiEntscheidung: x.kiEntscheidung, warned: !!x.warnedAt, massnahme: !!x.massnahme };
  };
  const neu = db.prepare("SELECT * FROM tickets WHERE id > ? ORDER BY id LIMIT 1").get(demo.seedMaxTicket) as Row | undefined;
  const letztes = neu ? (db.prepare("SELECT * FROM tickets WHERE id > ? ORDER BY id DESC LIMIT 1").get(Number(neu.id)) as Row | undefined) : undefined;
  const chg = db.prepare("SELECT * FROM changes WHERE nummer = 'CHG-2001'").get() as Row | undefined;
  return c.json({
    startId: demo.startId,
    selfservice: zahl("SELECT COUNT(*) AS n FROM ki_runs WHERE art = 'selfservice'") > demo.selfservice,
    massnahmenplan: zahl("SELECT COUNT(*) AS n FROM massnahmen WHERE TRIM(text) != ''") > demo.massnahmen,
    pilotmodus: getEinstellungen().pilotmodus,
    neu: kurz(neu),
    letztes: kurz(letztes),
    drucker: kurz(db.prepare("SELECT * FROM tickets WHERE titel LIKE 'Drucker 3. OG%' ORDER BY id LIMIT 1").get() as Row | undefined),
    p1: kurz(db.prepare("SELECT * FROM tickets WHERE titel LIKE 'Warenwirtschaft%' ORDER BY id LIMIT 1").get() as Row | undefined),
    chg: chg ? { id: Number(chg.id), nummer: String(chg.nummer), status: String(chg.status), risikoBewertet: !!chg.risiko_bewertet } : null,
  });
});

// --- Tickets ----------------------------------------------------------------
app.get("/api/tickets", (c) => {
  const a = akteur(c);
  const t = jetzt();
  const ansicht = c.req.query("ansicht") ?? "offen";
  let rows: Row[];
  if (a.rolle === "anwender") {
    rows = db.prepare("SELECT * FROM tickets WHERE anfragende = ? ORDER BY created_at DESC LIMIT 100").all(a.person) as Row[];
  } else if (ansicht === "geschlossen") {
    rows = db.prepare("SELECT * FROM tickets WHERE status = 'geschlossen' ORDER BY closed_at DESC LIMIT 100").all() as Row[];
  } else {
    rows = db.prepare("SELECT * FROM tickets WHERE status != 'geschlossen'").all() as Row[];
  }
  const tickets = rows.map((r) => mapTicket(r, t));
  if (a.rolle !== "anwender" && ansicht !== "geschlossen") {
    // Dringendste zuerst: größter Anteil verbrauchter Lösungszeit
    tickets.sort((x, y) => (x.status === "loesung_bereit" ? 1 : 0) - (y.status === "loesung_bereit" ? 1 : 0) || y.sla.loesung.anteil - x.sla.loesung.anteil);
  }
  return c.json(tickets);
});

app.post("/api/tickets", async (c) => {
  const id = ticketAnlegen(await body(c), akteur(c));
  return c.json(ladeTicket(id), 201);
});

app.get("/api/tickets/:id", (c) => {
  const a = akteur(c);
  const id = idParam(c);
  const ticket = ladeTicket(id);
  if (!ticket) throw new Fehler("Ticket nicht gefunden", 404);
  const anwender = a.rolle === "anwender";
  if (anwender && ticket.anfragende !== a.person) throw new Fehler("Kein Zugriff auf dieses Ticket", 403);
  const events = (db.prepare("SELECT * FROM events WHERE ticket_id = ? ORDER BY at, id").all(id) as Row[]).map(mapEvent).filter((e) => !anwender || !e.intern);
  const run = db.prepare("SELECT * FROM ki_runs WHERE ticket_id = ? AND art = 'ticket' ORDER BY id DESC LIMIT 1").get(id) as Row | undefined;
  return c.json({
    ticket,
    events,
    ki: anwender || !run ? null : mapKiRun(run),
    change: ticket.changeId ? ladeChange(ticket.changeId) : null,
    aehnliche: anwender ? [] : aehnlicheTickets(id),
    wiedereroeffnenMoeglich: ticket.status === "geschlossen" && wiedereroeffnenMoeglich(ticket.closedAt),
  });
});

app.post("/api/tickets/:id/aktion/:aktion", async (c) => {
  const id = idParam(c);
  await ticketAktion(id, c.req.param("aktion"), await body(c), akteur(c));
  return c.json(ladeTicket(id));
});

// --- SLA-Monitor (EPK 4) -----------------------------------------------------
app.get("/api/sla", (c) => {
  const t = jetzt();
  const offen = (db.prepare("SELECT * FROM tickets WHERE status != 'geschlossen' AND resolved_at IS NULL").all() as Row[]).map((r) => mapTicket(r, t));
  offen.sort((a, b) => b.sla.loesung.anteil - a.sla.loesung.anteil);
  const meldungen = (db.prepare("SELECT e.*, t.nummer, t.titel FROM events e JOIN tickets t ON t.id = e.ticket_id WHERE e.typ IN ('sla_warnung', 'sla_verletzt') ORDER BY e.at DESC LIMIT 30").all() as Row[]).map(
    (r) => ({ ...mapEvent(r), nummer: String(r.nummer), titel: String(r.titel) })
  );
  return c.json({ offen, meldungen });
});

// --- Berichte ------------------------------------------------------------------
app.get("/api/berichte", (c) => c.json(kpiReports(3)));
app.put("/api/berichte/:monat/massnahmen", async (c) => {
  const a = akteur(c);
  if (a.rolle !== "service_management") throw new Fehler("Nur das Service Management legt Maßnahmenpläne fest.", 403);
  const b = await body(c);
  db.prepare("INSERT INTO massnahmen (monat, text, at) VALUES (?, ?, ?) ON CONFLICT(monat) DO UPDATE SET text = excluded.text, at = excluded.at").run(c.req.param("monat"), String(b.text ?? ""), jetzt());
  return c.json({ ok: true });
});

// --- Änderungen (EPK 3) ------------------------------------------------------
const changeMitRechnung = (id: number) => {
  const ch = ladeChange(id);
  const events = (db.prepare("SELECT * FROM events WHERE change_id = ? ORDER BY at, id").all(id) as Row[]).map(mapEvent);
  const ticket = ch.ticketId ? ladeTicket(ch.ticketId) : null;
  return { change: ch, rechnung: berechneWirtschaftlichkeit(ch), events, ticket };
};
app.get("/api/changes", (c) =>
  c.json((db.prepare("SELECT * FROM changes ORDER BY updated_at DESC").all() as Row[]).map(mapChange).map((ch) => ({ ...ch, rechnung: berechneWirtschaftlichkeit(ch) })))
);
app.get("/api/changes/:id", (c) => c.json(changeMitRechnung(idParam(c))));
app.post("/api/changes", async (c) => c.json(changeMitRechnung(changeAnlegen(await body(c), akteur(c))), 201));
app.put("/api/changes/:id", async (c) => {
  changeBearbeiten(idParam(c), await body(c), akteur(c));
  return c.json(changeMitRechnung(idParam(c)));
});
app.post("/api/changes/:id/aktion/:aktion", async (c) => {
  changeAktion(idParam(c), c.req.param("aktion"), await body(c), akteur(c));
  return c.json(changeMitRechnung(idParam(c)));
});

// --- Wissensdatenbank --------------------------------------------------------
app.get("/api/wissen", (c) => c.json((db.prepare("SELECT * FROM wissen ORDER BY status DESC, schluessel").all() as Row[]).map(mapWissen)));
app.get("/api/wissen/:id", (c) => {
  const r = db.prepare("SELECT * FROM wissen WHERE id = ?").get(idParam(c)) as Row | undefined;
  if (!r) throw new Fehler("Artikel nicht gefunden", 404);
  return c.json(mapWissen(r));
});
const darfWissen = (a: Akteur) => {
  if (!["first", "second", "third", "service_management"].includes(a.rolle)) throw new Fehler("Wissensartikel pflegen Support-Level und Service Management.", 403);
};
app.post("/api/wissen", async (c) => {
  const a = akteur(c);
  darfWissen(a);
  const b = await body(c);
  const t = jetzt();
  const n = (db.prepare("SELECT COUNT(*) AS n FROM wissen").get() as { n: number }).n + 1;
  const res = db
    .prepare("INSERT INTO wissen (schluessel, titel, inhalt, kategorie, schlagworte, status, verantwortlich, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'entwurf', ?, ?, ?)")
    .run(`KB-${String(n).padStart(3, "0")}`, String(b.titel ?? "Neuer Artikel"), String(b.inhalt ?? ""), String(b.kategorie ?? "Sonstiges"), String(b.schlagworte ?? ""), String(b.verantwortlich ?? ""), t, t);
  return c.json({ id: Number(res.lastInsertRowid) }, 201);
});
app.put("/api/wissen/:id", async (c) => {
  darfWissen(akteur(c));
  const b = await body(c);
  db.prepare("UPDATE wissen SET titel = ?, inhalt = ?, kategorie = ?, schlagworte = ?, verantwortlich = ?, updated_at = ? WHERE id = ?").run(
    String(b.titel),
    String(b.inhalt),
    String(b.kategorie),
    String(b.schlagworte ?? ""),
    String(b.verantwortlich ?? ""),
    jetzt(),
    idParam(c)
  );
  return c.json({ ok: true });
});
app.post("/api/wissen/:id/freigeben", (c) => {
  const a = akteur(c);
  darfWissen(a);
  const r = db.prepare("SELECT verantwortlich FROM wissen WHERE id = ?").get(idParam(c)) as Row | undefined;
  if (!r) throw new Fehler("Artikel nicht gefunden", 404);
  if (!String(r.verantwortlich).trim()) throw new Fehler("Vor der Freigabe eine verantwortliche Person oder ein Team eintragen.");
  db.prepare("UPDATE wissen SET status = 'freigegeben', updated_at = ? WHERE id = ?").run(jetzt(), idParam(c));
  return c.json({ ok: true });
});
app.delete("/api/wissen/:id", (c) => {
  darfWissen(akteur(c));
  db.prepare("DELETE FROM wissen WHERE id = ? AND status = 'entwurf'").run(idParam(c));
  return c.json({ ok: true });
});

// --- KI: Protokoll, Kennzahlen, Evaluation, Stichproben, Self-Service ----------
app.get("/api/ki/runs", (c) => {
  const art = c.req.query("art");
  const rows = (art
    ? db.prepare("SELECT k.*, t.nummer FROM ki_runs k LEFT JOIN tickets t ON t.id = k.ticket_id WHERE k.art = ? ORDER BY k.id DESC LIMIT 100").all(art)
    : db.prepare("SELECT k.*, t.nummer FROM ki_runs k LEFT JOIN tickets t ON t.id = k.ticket_id WHERE k.modell != 'gemini (Pilot)' ORDER BY k.id DESC LIMIT 100").all()) as Row[];
  return c.json(rows.map((r) => ({ ...mapKiRun(r), nummer: (r.nummer as string) ?? null })));
});

app.get("/api/ki/systemprompt", (c) => c.json({ systemprompt: SYSTEMPROMPT }));

app.post("/api/ki/runs/:id/bewertung", async (c) => {
  const a = akteur(c);
  if (!["service_management", "teamleitung", "first"].includes(a.rolle)) throw new Fehler("Stichproben bewerten Service Management, Teamleitung oder 1st Level.", 403);
  const b = await body(c);
  const bewertung = b.bewertung === "richtig" || b.bewertung === "falsch" ? b.bewertung : null;
  db.prepare("UPDATE ki_runs SET bewertung = ? WHERE id = ?").run(bewertung, idParam(c));
  return c.json({ ok: true });
});

app.get("/api/ki/stichproben", (c) => {
  const rows = db.prepare("SELECT k.*, t.nummer, t.titel, t.reopen_count FROM ki_runs k JOIN tickets t ON t.id = k.ticket_id WHERE k.art = 'ticket' AND k.entscheidung = 'auto' ORDER BY k.id DESC LIMIT 50").all() as Row[];
  return c.json(rows.map((r) => ({ ...mapKiRun(r), nummer: String(r.nummer), titel: String(r.titel), wiedereroeffnet: Number(r.reopen_count) > 0 })));
});

app.post("/api/ki/evaluation", (c) => c.json({ batch: evaluationStarten() }));
app.get("/api/ki/evaluation", (c) => {
  const letzte = (db.prepare("SELECT batch FROM ki_runs WHERE art = 'eval' ORDER BY id DESC LIMIT 1").get() as Row | undefined)?.batch;
  const batch = evalStatus.laeuft ? evalStatus.batch : (letzte as string | undefined) ?? null;
  const runs = batch ? (db.prepare("SELECT * FROM ki_runs WHERE batch = ? ORDER BY id").all(batch) as Row[]).map(mapKiRun) : [];
  const ergebnisse = runs.map((r) => {
    const erwartet = (r.meta as { erwartet: { kategorie: string; prioritaet: string }; titel: string; fall: number }) ?? null;
    const aus = r.ausgabe as KiAusgabe | null;
    return {
      run: r,
      titel: erwartet?.titel ?? "",
      text: EVAL_FAELLE[erwartet?.fall ?? 0]?.text ?? "",
      erwartet: erwartet?.erwartet,
      kategorieOk: !!aus && aus.kategorie === erwartet?.erwartet.kategorie,
      prioritaetOk: !!aus && aus.prioritaet === erwartet?.erwartet.prioritaet,
    };
  });
  const n = ergebnisse.length;
  const bewertet = ergebnisse.filter((e) => e.run.bewertung);
  const pct = (x: number, y: number) => (y ? (x / y) * 100 : null);
  return c.json({
    status: { ...evalStatus },
    batch,
    ergebnisse,
    kennzahlen: {
      kategorie: pct(ergebnisse.filter((e) => e.kategorieOk).length, n),
      prioritaet: pct(ergebnisse.filter((e) => e.prioritaetOk).length, n),
      gueltig: pct(ergebnisse.filter((e) => e.run.gueltig).length, n),
      mitQuelle: pct(ergebnisse.filter((e) => ((e.run.ausgabe as KiAusgabe | null)?.quellen?.length ?? 0) > 0).length, n),
      fachlichRichtig: pct(bewertet.filter((e) => e.run.bewertung === "richtig").length, bewertet.length),
      bewertet: bewertet.length,
      gesamt: n,
    },
  });
});

app.post("/api/selfservice", async (c) => {
  const b = await body(c);
  const frage = String(b.frage ?? "").trim().slice(0, 2000);
  if (!frage) throw new Fehler("Bitte eine Frage eingeben.");
  const verlauf = Array.isArray(b.verlauf) ? (b.verlauf as { rolle: "nutzer" | "assistent"; text: string }[]) : [];
  return c.json(await selfService(frage, verlauf));
});

// --- Prozesslandkarte: wie viele Fälle stehen gerade in welchem EPK-Schritt -------
app.get("/api/prozesse", (c) => {
  const zahl = (sql: string, ...p: unknown[]) => Number((db.prepare(sql).get(...(p as never[])) as Row).n);
  const heute = new Date(jetzt());
  heute.setHours(0, 0, 0, 0);
  const s = (status: string) => zahl("SELECT COUNT(*) AS n FROM tickets WHERE status = ?", status);
  const cs = (status: string) => zahl("SELECT COUNT(*) AS n FROM changes WHERE status = ?", status);
  return c.json({
    epk1: {
      neu: s("neu"),
      offen: s("offen"),
      rueckfrage: s("rueckfrage"),
      eskaliert: zahl("SELECT COUNT(*) AS n FROM tickets WHERE status IN ('eskaliert', 'change')"),
      loesung_2nd: s("loesung_2nd"),
      loesung_bereit: s("loesung_bereit"),
      geschlossen_heute: zahl("SELECT COUNT(*) AS n FROM tickets WHERE status = 'geschlossen' AND closed_at >= ?", heute.getTime()),
    },
    epk2: {
      level2: zahl("SELECT COUNT(*) AS n FROM tickets WHERE status = 'eskaliert' AND level = 2"),
      level3: zahl("SELECT COUNT(*) AS n FROM tickets WHERE status = 'eskaliert' AND level = 3"),
      change: s("change"),
    },
    epk3: Object.fromEntries(["entwurf", "pruefung", "nachbesserung", "genehmigt", "test_fehlgeschlagen", "getestet", "umgesetzt", "abgelehnt"].map((k) => [k, cs(k)])),
    epk4: {
      ueberwacht: zahl("SELECT COUNT(*) AS n FROM tickets WHERE status != 'geschlossen' AND resolved_at IS NULL"),
      warnung: zahl("SELECT COUNT(*) AS n FROM tickets WHERE status != 'geschlossen' AND resolved_at IS NULL AND warned_at IS NOT NULL AND resolution_breach_at IS NULL"),
      verletzt: zahl("SELECT COUNT(*) AS n FROM tickets WHERE status != 'geschlossen' AND resolution_breach_at IS NOT NULL"),
    },
    epk5: {
      ausstehend: zahl("SELECT COUNT(*) AS n FROM tickets WHERE ki_status IN ('ausstehend', 'laeuft')"),
      pruefung: zahl("SELECT COUNT(*) AS n FROM tickets WHERE ki_entscheidung = 'pruefung' AND status IN ('neu', 'offen')"),
      auto: zahl("SELECT COUNT(*) AS n FROM tickets WHERE ki_geloest = 1 AND status = 'loesung_bereit'"),
      uebergeben: zahl("SELECT COUNT(*) AS n FROM tickets WHERE ki_geloest = 1 AND status != 'loesung_bereit' AND status != 'geschlossen'"),
    },
  });
});

// --- Gebaute Oberfläche ausliefern (npm start) --------------------------------
const DIST = join(import.meta.dirname, "..", "dist");
app.use("/*", serveStatic({ root: "./dist" }));
app.get("*", async (c) => {
  try {
    return c.html(await readFile(join(DIST, "index.html"), "utf8"));
  } catch {
    return c.text("Oberfläche nicht gebaut – im Entwicklungsmodus http://localhost:5173 öffnen.", 404);
  }
});

serve({ fetch: app.fetch, port: PORT }, () => {
  console.log(`🛟  Service-Desk-API auf http://localhost:${PORT} · KI: ${kiAktiv() ? MODELL : "aus (kein GEMINI_API_KEY)"}`);
}).on("error", (err: NodeJS.ErrnoException) => {
  if (err.code !== "EADDRINUSE") throw err;
  console.error(`❌ Port ${PORT} ist schon belegt – läuft der Server noch in einem anderen Terminal?\n   Beenden mit:  kill $(lsof -t -i:${PORT})`);
  process.exit(1);
});
