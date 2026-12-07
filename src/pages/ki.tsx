// KI-Qualität (Kapitel 5): Protokoll, Evaluation mit Alt-Tickets, Stichproben, Regelwerk und Systemprompt.
import { Fragment, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BotIcon, CheckIcon, PlayIcon, XIcon } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Kennzahl, Leer, Seitenkopf } from "@/components/bausteine";
import { Markdown } from "@/components/markdown";
import { api, useAktion, useEvaluation, useKiRuns, useMeta, useStichproben } from "@/lib/api";
import { useRolle } from "@/lib/rolle";
import { datumZeit, prozent } from "@/lib/format";
import { cn } from "@/lib/utils";
import { KATEGORIEN, KI_ZIELE, type Kategorie } from "@shared/config";
import type { KiAusgabe, KiRun } from "@shared/types";

const ART: Record<KiRun["art"], string> = {
  ticket: "Ticketanalyse",
  eval: "Evaluation",
  selfservice: "Self-Service",
  uebergabe: "Übergabenotiz",
  wissensartikel: "Wissensartikel",
  diagnose: "Diagnose",
};

function Bewertung({ run }: { run: KiRun }) {
  const bewerten = useAktion((b: "richtig" | "falsch" | null) => api(`/ki/runs/${run.id}/bewertung`, { body: { bewertung: b } }));
  return (
    <div className="flex gap-1">
      <Button size="icon" variant={run.bewertung === "richtig" ? "default" : "outline"} className="size-7" onClick={() => bewerten.mutate(run.bewertung === "richtig" ? null : "richtig")}>
        <CheckIcon />
      </Button>
      <Button size="icon" variant={run.bewertung === "falsch" ? "destructive" : "outline"} className="size-7" onClick={() => bewerten.mutate(run.bewertung === "falsch" ? null : "falsch")}>
        <XIcon />
      </Button>
    </div>
  );
}

function RunDetail({ run }: { run: KiRun }) {
  const a = run.ausgabe as Partial<KiAusgabe> & Record<string, unknown>;
  return (
    <div className="space-y-3 rounded-lg bg-muted/40 p-3 text-xs">
      <div>
        <div className="mb-1 font-medium">Eingabe an das Modell (nach Datenminimierung)</div>
        <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded border bg-background p-2">{run.eingabe}</pre>
      </div>
      {run.entfernt.length > 0 && <div>Entfernt: {run.entfernt.join(", ")}</div>}
      <div>Gefundene Quellen (BM25): {run.quellenGefunden.map((q) => `${q.id} (${q.score.toFixed(1)})`).join(", ") || "keine"}</div>
      <div>
        <div className="mb-1 font-medium">JSON-Ausgabe</div>
        <pre className="max-h-60 overflow-auto rounded border bg-background p-2">{JSON.stringify(a, null, 2)}</pre>
      </div>
      {run.fehler.length > 0 && <div className="text-destructive">Prüffehler: {run.fehler.join(" · ")}</div>}
      {run.gruende.length > 0 && <div>Regelwerk: {run.gruende.join(" · ")}</div>}
    </div>
  );
}

function Protokoll() {
  const { data } = useKiRuns();
  const [offen, setOffen] = useState<number | null>(null);
  if (!data?.length) return <Leer text="Noch keine KI-Aufrufe." />;
  return (
    <div className="rounded-xl border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Zeit</TableHead>
            <TableHead>Art</TableHead>
            <TableHead>Ticket</TableHead>
            <TableHead>Ergebnis</TableHead>
            <TableHead>Prüfung</TableHead>
            <TableHead>Entscheidung</TableHead>
            <TableHead className="text-right">Latenz</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((r) => {
            const a = r.ausgabe as Partial<KiAusgabe> | null;
            return (
              <Fragment key={r.id}>
                <TableRow className="cursor-pointer" onClick={() => setOffen(offen === r.id ? null : r.id)}>
                  <TableCell className="text-xs text-muted-foreground">{datumZeit(r.at)}</TableCell>
                  <TableCell><Badge variant="outline">{ART[r.art]}</Badge></TableCell>
                  <TableCell className="font-mono text-xs">{r.nummer ?? "–"}</TableCell>
                  <TableCell className="max-w-xs truncate text-xs">{a?.kategorie ? `${a.kategorie} · ${a.prioritaet} · ${prozent((a.konfidenz ?? 0) * 100, 0)}` : "–"}</TableCell>
                  <TableCell>{r.gueltig ? <Badge className="bg-emerald-600 text-white">gültig</Badge> : <Badge variant="destructive">{r.fehler.length} Fehler</Badge>}</TableCell>
                  <TableCell className="text-xs">{r.entscheidung ?? "–"}{r.uebernahme && ` · ${r.uebernahme}`}</TableCell>
                  <TableCell className="text-right text-xs tabular-nums">{r.latenzMs} ms</TableCell>
                </TableRow>
                {offen === r.id && (
                  <TableRow>
                    <TableCell colSpan={7}><RunDetail run={r} /></TableCell>
                  </TableRow>
                )}
              </Fragment>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

function Evaluation() {
  const { data: meta } = useMeta();
  const { data } = useEvaluation();
  const starten = useAktion(() => api("/ki/evaluation", { body: {} }), "Evaluation gestartet");
  if (!data) return null;
  const k = data.kennzahlen;
  const s = data.status;
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Test mit anonymisierten Alt-Tickets</CardTitle>
          <CardDescription>
            Im Konzept: 100 alte Tickets. Hier: {s.gesamt} Demo-Fälle mit bekannter Soll-Kategorie und -Priorität. Fachliche Richtigkeit bewerten Menschen per ✓ / ✗.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button disabled={s.laeuft || !meta?.kiAktiv} onClick={() => starten.mutate()}>
            <PlayIcon /> {s.laeuft ? "Läuft…" : "Evaluation starten"}
          </Button>
          {s.laeuft && <Progress value={(s.fertig / s.gesamt) * 100} />}
        </CardContent>
      </Card>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kennzahl titel="Kategorie korrekt" wert={prozent(k.kategorie)} ziel={`≥ ${KI_ZIELE.kategorie} %`} ok={k.kategorie == null ? null : k.kategorie >= KI_ZIELE.kategorie} />
        <Kennzahl titel="Priorität korrekt" wert={prozent(k.prioritaet)} />
        <Kennzahl titel="Gültiges JSON" wert={prozent(k.gueltig)} />
        <Kennzahl titel="Mit Quelle" wert={prozent(k.mitQuelle)} unter="Quellenpflicht" />
        <Kennzahl titel="Fachlich richtig" wert={prozent(k.fachlichRichtig)} ziel={`≥ ${KI_ZIELE.fachlichRichtig} %`} unter={`${k.bewertet}/${k.gesamt} bewertet`} ok={k.fachlichRichtig == null ? null : k.fachlichRichtig >= KI_ZIELE.fachlichRichtig} />
      </div>
      {data.ergebnisse.length > 0 && (
        <div className="rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fall</TableHead>
                <TableHead>Soll</TableHead>
                <TableHead>KI</TableHead>
                <TableHead>Antwort</TableHead>
                <TableHead>Fachlich</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.ergebnisse.map((e) => {
                const a = e.run.ausgabe as KiAusgabe | null;
                return (
                  <TableRow key={e.run.id}>
                    <TableCell className="max-w-48">
                      <div className="truncate font-medium">{e.titel}</div>
                      <div className="line-clamp-2 text-xs text-muted-foreground">{e.text}</div>
                    </TableCell>
                    <TableCell className="text-xs">{e.erwartet?.kategorie}<br />{e.erwartet?.prioritaet}</TableCell>
                    <TableCell className="text-xs">
                      <span className={e.kategorieOk ? "text-emerald-600" : "text-red-600"}>{a?.kategorie ?? "–"}</span>
                      <br />
                      <span className={e.prioritaetOk ? "text-emerald-600" : "text-red-600"}>{a?.prioritaet ?? "–"}</span>
                    </TableCell>
                    <TableCell className="max-w-md">
                      <Collapsible>
                        <CollapsibleTrigger className="line-clamp-2 text-left text-xs text-muted-foreground hover:text-foreground">{a?.antwort ?? e.run.fehler.join(", ")}</CollapsibleTrigger>
                        <CollapsibleContent className="mt-2">
                          {a && <Markdown className="prose-xs text-xs">{a.antwort}</Markdown>}
                          <div className="mt-1 text-xs text-muted-foreground">Quellen: {a?.quellen.join(", ") || "keine"}</div>
                        </CollapsibleContent>
                      </Collapsible>
                    </TableCell>
                    <TableCell><Bewertung run={e.run} /></TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

function Stichproben() {
  const { data } = useStichproben();
  const liste = data ?? [];
  const bewertet = liste.filter((r) => r.bewertung);
  const fehler = bewertet.length ? (bewertet.filter((r) => r.bewertung === "falsch").length / bewertet.length) * 100 : null;
  const wieder = liste.length ? (liste.filter((r) => r.wiedereroeffnet).length / liste.length) * 100 : null;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Kennzahl titel="Automatische Antworten" wert={liste.length} />
        <Kennzahl titel="Fehlerquote Stichprobe" wert={prozent(fehler)} ziel={`< ${KI_ZIELE.fehlerAuto} %`} unter={`${bewertet.length} bewertet`} ok={fehler == null ? null : fehler < KI_ZIELE.fehlerAuto} />
        <Kennzahl titel="Wieder geöffnet" wert={prozent(wieder)} unter="Rückmeldung aus dem Betrieb" />
      </div>
      {!liste.length ? (
        <Leer text="Noch keine automatisch beantworteten Tickets. Im Pilotmodus prüft immer ein Mensch." icon={<BotIcon className="size-6" />} />
      ) : (
        <div className="rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ticket</TableHead>
                <TableHead>Antwort</TableHead>
                <TableHead>Wieder geöffnet</TableHead>
                <TableHead>Bewertung</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {liste.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="max-w-48">
                    <div className="font-mono text-xs">{r.nummer}</div>
                    <div className="truncate text-sm">{r.titel}</div>
                  </TableCell>
                  <TableCell className="max-w-md">
                    <div className="line-clamp-3 text-xs text-muted-foreground">{(r.ausgabe as KiAusgabe | null)?.antwort}</div>
                  </TableCell>
                  <TableCell>{r.wiedereroeffnet ? <Badge variant="destructive">ja</Badge> : "nein"}</TableCell>
                  <TableCell><Bewertung run={r} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

const STUFEN = [
  ["Ticket zusammenfassen", "gering", "Entwurf, Mensch prüft", "ja"],
  ["Kategorie vorschlagen", "gering bis mittel", "Vorschlag", "ja"],
  ["Antwort aus Wissensartikel entwerfen", "mittel", "Mensch gibt frei", "ja"],
  ["Standardfrage beantworten", "mittel", "automatisch nach Pilotphase", "ja, mit Regeln"],
  ["Ähnliche Tickets finden", "gering", "Hinweis", "ja"],
  ["Rechte vergeben / Konten ändern", "hoch", "nicht automatisch", "nein"],
];

const MIDDLEWARE = [
  ["Webhook", "Neues Ticket löst einen Aufruf der Middleware aus."],
  ["Datenminimierung", "Passwörter, PINs, E-Mail-Adressen, IBAN und Telefonnummern werden vor dem Aufruf entfernt."],
  ["RAG", "BM25-Suche über freigegebene Wissensartikel; die Treffer gehen mit der Anfrage an Gemini."],
  ["JSON-Validierung", "Schema, erlaubte Kategorien/Prioritäten, Quellenpflicht, verbotene Inhalte."],
  ["Interne Notiz", "Vorschlag wird als interne Notiz gespeichert; Regelwerk entscheidet über Freigabe."],
  ["Protokoll", "Jeder Aufruf mit Eingabe, Quellen, Ausgabe, Prüfergebnis und Latenz."],
];

function Regelwerk() {
  const { rolle } = useRolle();
  const { data: meta } = useMeta();
  const { data: sp } = useQuery({ queryKey: ["systemprompt"], queryFn: () => api<{ systemprompt: string }>("/ki/systemprompt"), refetchInterval: false });
  const setzen = useAktion((b: Record<string, unknown>) => api("/einstellungen", { method: "PUT", body: b }), "Regelwerk gespeichert");
  const darf = rolle === "service_management" || rolle === "teamleitung";
  const e = meta?.einstellungen;
  if (!e) return null;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Regelwerk für automatische Antworten</CardTitle>
          <CardDescription>{darf ? "Änderungen wirken sofort auf neue Tickets." : "Nur Service Management oder Teamleitung können das Regelwerk ändern."}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 text-sm">
          <label className="flex items-center justify-between gap-4">
            <div>
              <div className="font-medium">Pilotmodus</div>
              <div className="text-xs text-muted-foreground">Jede KI-Antwort wird von einem Menschen geprüft.</div>
            </div>
            <Switch data-tour="pilotmodus" checked={e.pilotmodus} disabled={!darf} onCheckedChange={(v) => setzen.mutate({ pilotmodus: v })} />
          </label>
          <div className={cn(e.pilotmodus && "opacity-50")}>
            <div className="mb-2 font-medium">Automatisch nur in diesen Kategorien</div>
            <div className="grid grid-cols-2 gap-2">
              {KATEGORIEN.map((k) => (
                <label key={k} className="flex items-center gap-2 text-xs">
                  <Checkbox
                    checked={e.autoKategorien.includes(k)}
                    disabled={!darf}
                    onCheckedChange={(v) => setzen.mutate({ autoKategorien: v ? [...e.autoKategorien, k] : e.autoKategorien.filter((x: Kategorie) => x !== k) })}
                  />
                  {k}
                </label>
              ))}
            </div>
          </div>
          <div className={cn(e.pilotmodus && "opacity-50")}>
            <div className="mb-2 font-medium">Mindest-Konfidenz</div>
            <Input
              type="number"
              step={0.05}
              min={0}
              max={1}
              className="w-28"
              defaultValue={e.konfidenzSchwelle}
              disabled={!darf}
              onBlur={(ev) => setzen.mutate({ konfidenzSchwelle: Number(ev.target.value) })}
            />
          </div>
          <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
            <li>Immer menschliche Prüfung bei: P1/P2, Eskalationsempfehlung, fehlenden Angaben, fehlender Quelle, ungültiger Ausgabe.</li>
            <li>Nie automatisch: Rechte vergeben, Konten ändern, Lizenzen zusagen.</li>
            <li>Jede automatische Antwort trägt den Hinweis nach Art. 50 KI-Verordnung.</li>
          </ul>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Nutzungsstufen</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Aufgabe</TableHead>
                <TableHead>Risiko</TableHead>
                <TableHead>Ergebnis</TableHead>
                <TableHead>KI?</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {STUFEN.map(([a, r, e2, ok]) => (
                <TableRow key={a}>
                  <TableCell className="text-xs font-medium">{a}</TableCell>
                  <TableCell className="text-xs">{r}</TableCell>
                  <TableCell className="text-xs">{e2}</TableCell>
                  <TableCell className="text-xs">{ok}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Middleware</CardTitle>
          <CardDescription>Ticketsystem → Middleware → Gemini ({meta?.modell}) → Middleware → Ticketsystem</CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="space-y-2">
            {MIDDLEWARE.map(([t, d], i) => (
              <li key={t} className="flex gap-3 text-sm">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">{i + 1}</span>
                <div>
                  <div className="font-medium">{t}</div>
                  <div className="text-xs text-muted-foreground">{d}</div>
                </div>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Systemprompt</CardTitle>
        </CardHeader>
        <CardContent>
          <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-lg bg-muted/50 p-3 text-xs">{sp?.systemprompt}</pre>
        </CardContent>
      </Card>
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-base">Kritische Reflexion</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm md:grid-cols-3">
          <div>
            <div className="mb-1 font-medium">Chancen</div>
            <p className="text-muted-foreground">Schnellere Erstreaktion, entlastetes 1st Level, einheitliche Antworten, Wissen wird aus gelösten Fällen gesichert.</p>
          </div>
          <div>
            <div className="mb-1 font-medium">Risiken</div>
            <p className="text-muted-foreground">Halluzinationen, veraltetes Wissen, Datenschutz (personenbezogene Daten im Prompt), Prompt-Injection über Ticketinhalte, Abhängigkeit vom Anbieter.</p>
          </div>
          <div>
            <div className="mb-1 font-medium">Gegenmaßnahmen</div>
            <p className="text-muted-foreground">Quellenpflicht und RAG, Datenminimierung, Pilotmodus mit menschlicher Freigabe, Stichproben, Transparenzhinweis nach Art. 50 KI-VO, Protokollierung.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function Ki() {
  return (
    <>
      <Seitenkopf
        titel="KI-Qualität"
        text="Kapitel 5: Gemini klassifiziert, ergänzt, löst, übergibt und lernt. Hier wird geprüft, ob es zuverlässig genug ist."
      />
      <Tabs defaultValue="protokoll">
        <TabsList className="mb-4">
          <TabsTrigger value="protokoll">Protokoll</TabsTrigger>
          <TabsTrigger value="evaluation">Evaluation</TabsTrigger>
          <TabsTrigger value="stichproben">Stichproben</TabsTrigger>
          <TabsTrigger value="regelwerk" data-tour="tab-regelwerk">Regelwerk & Prompt</TabsTrigger>
        </TabsList>
        <TabsContent value="protokoll"><Protokoll /></TabsContent>
        <TabsContent value="evaluation"><Evaluation /></TabsContent>
        <TabsContent value="stichproben"><Stichproben /></TabsContent>
        <TabsContent value="regelwerk"><Regelwerk /></TabsContent>
      </Tabs>
    </>
  );
}
