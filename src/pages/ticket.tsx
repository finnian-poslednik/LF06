// Ticket-Bearbeitung für 1st/2nd/3rd Level und Teamleitung (EPK 1, 2, 4, 5).
// Aufbau: „Ihr nächster Schritt“ → geführte Bearbeitung → Verlauf/Ähnliche in Tabs; rechts SLA und Prozessposition.
import { useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  ArrowUpRightIcon,
  BotIcon,
  CheckIcon,
  ChevronDownIcon,
  GitPullRequestArrowIcon,
  HelpCircleIcon,
  LibraryIcon,
  MessageSquareIcon,
  MoreHorizontalIcon,
  RefreshCwIcon,
  SendIcon,
  ShieldAlertIcon,
  SparklesIcon,
  StethoscopeIcon,
  Trash2Icon,
  UserCogIcon,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { KiBadge, NaechsterSchritt, PrioBadge, Seitenkopf, SlaBalken, StatusBadge, type Schritt } from "@/components/bausteine";
import { Verlauf } from "@/components/verlauf";
import { Markdown } from "@/components/markdown";
import { EpkPosition } from "@/components/epk-position";
import { AktionDialog } from "@/components/aktion-dialog";
import { ChangeFormular, LEERER_CHANGE } from "@/components/change-formular";
import { api, useAktion, useMeta, useTicket, type TicketDetail } from "@/lib/api";
import { useRolle } from "@/lib/rolle";
import { datumZeit, prozent, serviceDauer } from "@/lib/format";
import { cn } from "@/lib/utils";
import { CHANGE_STATUS_LABEL, FIRST_LEVEL_MAX_MIN, KATEGORIEN, PRIORITAETEN, type Kategorie, type Prioritaet, type Rolle } from "@shared/config";
import type { Change, Ticket } from "@shared/types";

type Ausfuehren = (name: string, body?: Record<string, unknown>) => Promise<unknown>;

// ---------------------------------------------------------------------------
// Was ist für die angemeldete Rolle jetzt zu tun?
// ---------------------------------------------------------------------------
function naechsterSchritt(t: Ticket, rolle: Rolle): Schritt {
  const lvl = `${t.level}. Level`;
  const meinLevel = (rolle === "second" && t.level === 2) || (rolle === "third" && t.level === 3);
  switch (t.status) {
    case "neu":
    case "offen":
      return rolle === "first"
        ? { ton: "aktion", titel: t.klassifiziert ? "Antwort prüfen und senden – oder nachfragen / eskalieren" : "Ticket einordnen und KI-Antwort prüfen", text: "Der KI-Vorschlag ist schon eingetragen. Sie entscheiden." }
        : { ton: "warten", titel: "Liegt beim 1st Level (Service Desk)" };
    case "rueckfrage":
      return { ton: "warten", titel: "Wartet auf Angaben der anfragenden Person", text: "Die Lösungszeit ist so lange pausiert." };
    case "eskaliert":
      return meinLevel
        ? { ton: "aktion", titel: "Ursache analysieren und Ergebnis zurückgeben", text: "Die Übergabenotiz des 1st Levels steht unten." }
        : { ton: "warten", titel: `Liegt beim ${lvl}`, text: rolle === "first" ? "Sie bleiben Ansprechpartner für die Person." : undefined };
    case "change":
      return { ton: "warten", titel: "Wartet auf eine größere Änderung (EPK 3)", text: "Das CAB entscheidet über den Änderungsantrag." };
    case "loesung_2nd":
      return rolle === "first"
        ? { ton: "aktion", titel: "Lösung des Fachteams an die Person weitergeben" }
        : { ton: "warten", titel: "Lösung liegt beim 1st Level zur Weitergabe" };
    case "loesung_bereit":
      return { ton: "warten", titel: "Wartet auf Bestätigung der anfragenden Person" };
    case "geschlossen":
      return { ton: "fertig", titel: "Ticket ist abgeschlossen", text: t.closedAt ? `am ${datumZeit(t.closedAt)}` : undefined };
  }
}

function SchrittBlock({ nr, titel, fertig, rechts, children }: { nr: number; titel: string; fertig?: boolean; rechts?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex gap-4">
      <div className={cn("flex size-7 shrink-0 items-center justify-center rounded-full border text-sm font-medium", fertig ? "border-emerald-500 bg-emerald-500 text-white" : "border-primary text-primary")}>
        {fertig ? <CheckIcon className="size-4" /> : nr}
      </div>
      <div className="min-w-0 flex-1 space-y-3 pb-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-medium">{titel}</h3>
          {rechts}
        </div>
        {children}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// „Warum?“ – Details zum KI-Vorschlag (EPK 5), standardmäßig eingeklappt
// ---------------------------------------------------------------------------
function KiDetails({ d, ausfuehren }: { d: TicketDetail; ausfuehren: Ausfuehren }) {
  const ki = d.ki;
  const a = ki?.ausgabe;
  if (!ki) return null;
  return (
    <Collapsible className="rounded-lg border bg-muted/30">
      <CollapsibleTrigger className="group flex w-full items-center gap-2 px-3 py-2 text-left text-sm">
        <BotIcon className="size-4 text-violet-500" />
        <span className="font-medium">Warum schlägt die KI das vor?</span>
        <span className="text-xs text-muted-foreground">
          {ki.modell} · {ki.latenzMs} ms · {ki.entscheidung === "auto" ? "automatisch beantwortet" : "menschliche Prüfung"}
        </span>
        <ChevronDownIcon className="ml-auto size-4 transition-transform group-data-[state=open]:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-3 px-3 pb-3 text-sm">
        {a && (
          <p>
            <span className="font-medium">Begründung: </span>
            <span className="text-muted-foreground">{a.begruendung}</span>
          </p>
        )}
        <div>
          <div className="font-medium">Regelwerk</div>
          <ul className="list-disc pl-5 text-muted-foreground">{ki.gruende.map((g) => <li key={g}>{g}</li>)}</ul>
        </div>
        {ki.fehler.length > 0 && (
          <div className="text-destructive">
            <div className="font-medium">Prüfung der KI-Ausgabe</div>
            <ul className="list-disc pl-5">{ki.fehler.map((f) => <li key={f}>{f}</li>)}</ul>
          </div>
        )}
        {ki.entfernt.length > 0 && (
          <div className="flex items-center gap-2 text-amber-700">
            <ShieldAlertIcon className="size-4" /> Vor dem KI-Aufruf entfernt: {ki.entfernt.join(", ")}
          </div>
        )}
        <div>
          <div className="font-medium">Gefundene Wissensartikel</div>
          <div className="mt-1 flex flex-wrap gap-1">
            {ki.quellenGefunden.length ? (
              ki.quellenGefunden.map((q) => (
                <Badge key={q.id} variant={a?.quellen.includes(q.id) ? "default" : "outline"} className="font-normal">
                  {q.id} · {q.titel}
                </Badge>
              ))
            ) : (
              <span className="text-muted-foreground">keine</span>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => ausfuehren("ki_neu")}>
            <RefreshCwIcon /> Neu analysieren
          </Button>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

// ---------------------------------------------------------------------------
// 1st Level: geführte Bearbeitung (Einordnen → Antworten)
// ---------------------------------------------------------------------------
function letzteFachteamLoesung(d: TicketDetail) {
  const e = [...d.events].reverse().find((x) => x.typ === "loesung_2nd");
  return e ? e.text.replace(/^Lösung vom \d\. Level liegt vor:\s*/, "") : "";
}

function FirstLevel({ d, ausfuehren, laeuft }: { d: TicketDetail; ausfuehren: Ausfuehren; laeuft: boolean }) {
  const t = d.ticket;
  const ki = d.ki;
  const a = ki?.ausgabe ?? null;
  const offen = t.status === "neu" || t.status === "offen";
  const zweit = t.status === "loesung_2nd";
  const kiLaeuft = t.kiStatus === "ausstehend" || t.kiStatus === "laeuft";
  const kiEntwurf = !zweit && !!a && ki?.uebernahme == null;

  const [kat, setKat] = useState<string>(t.kategorie ?? a?.kategorie ?? "");
  const [prio, setPrio] = useState<string>((t.klassifiziert ? t.prioritaet : a?.prioritaet) ?? "");
  const vorname = t.anfragende.split(" ")[0];
  const [text, setText] = useState(
    zweit
      ? `Hallo ${vorname},\n\nunser Fachteam hat Ihr Anliegen bearbeitet:\n\n${letzteFachteamLoesung(d)}\n\nBitte bestätigen Sie kurz, ob das Problem damit gelöst ist.`
      : kiEntwurf
        ? a!.antwort
        : ""
  );
  if (!offen && !zweit) return null;

  const ueber30 = offen && t.sla.firstLevelMin != null && t.sla.firstLevelMin >= FIRST_LEVEL_MAX_MIN;
  const kiPasst = a && kat === a.kategorie && prio === a.prioritaet;

  // Einordnung wird bei Bedarf automatisch vor der eigentlichen Aktion gespeichert.
  const mitEinordnung = async (name: string, body: Record<string, unknown>) => {
    if (offen && !t.klassifiziert) {
      if (!kat || !prio) {
        toast.error("Bitte zuerst Kategorie und Priorität wählen (Schritt 1).");
        throw new Error("unvollständig");
      }
      await ausfuehren("klassifizieren", { kategorie: kat, prioritaet: prio });
    }
    return ausfuehren(name, body);
  };

  return (
    <Card>
      <CardContent className="space-y-6">
        {offen && (
          <SchrittBlock
            nr={1}
            titel="Einordnen"
            fertig={t.klassifiziert}
            rechts={
              a && !t.klassifiziert && (
                <Badge variant="outline" className="gap-1 border-violet-300 bg-violet-50 font-normal text-violet-700">
                  <SparklesIcon className="size-3" /> von KI vorausgefüllt · {prozent(a.konfidenz * 100, 0)} sicher
                </Badge>
              )
            }
          >
            <div className="flex flex-wrap items-end gap-2">
              <Select value={kat} onValueChange={setKat}>
                <SelectTrigger className="w-56"><SelectValue placeholder="Kategorie wählen" /></SelectTrigger>
                <SelectContent>{KATEGORIEN.map((k) => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
              </Select>
              <Select value={prio} onValueChange={setPrio}>
                <SelectTrigger className="w-64"><SelectValue placeholder="Priorität wählen" /></SelectTrigger>
                <SelectContent>
                  {Object.entries(PRIORITAETEN).map(([k, p]) => (
                    <SelectItem key={k} value={k}>{p.label} – {p.bedeutung}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {(!t.klassifiziert || kat !== t.kategorie || prio !== t.prioritaet) && (
                <Button data-tour="einordnen" variant={t.klassifiziert ? "outline" : "secondary"} disabled={!kat || !prio || laeuft} onClick={() => ausfuehren("klassifizieren", { kategorie: kat as Kategorie, prioritaet: prio as Prioritaet })}>
                  <CheckIcon /> {t.klassifiziert ? "Ändern" : kiPasst ? "Vorschlag bestätigen" : "Speichern"}
                </Button>
              )}
            </div>
          </SchrittBlock>
        )}

        <SchrittBlock
          nr={offen ? 2 : 1}
          titel={zweit ? "Lösung des Fachteams weitergeben" : "Antworten"}
          rechts={
            kiEntwurf && (
              <Badge variant="outline" className="gap-1 border-violet-300 bg-violet-50 font-normal text-violet-700">
                <SparklesIcon className="size-3" /> KI-Entwurf – bitte prüfen
              </Badge>
            )
          }
        >
          {ueber30 && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              <AlertTriangleIcon className="mt-0.5 size-4 shrink-0" />
              <span>
                <b>30-Minuten-Regel:</b> seit {serviceDauer(t.sla.firstLevelMin!)} im 1st Level. Braucht die Lösung mehr Aufwand, bitte an das 2nd Level eskalieren.
              </span>
            </div>
          )}
          {kiLaeuft && !text ? (
            <div className="flex items-center gap-2 rounded-lg border border-dashed px-3 py-6 text-sm text-muted-foreground">
              <BotIcon className="size-4 animate-pulse text-violet-500" />
              <span className="shimmer">KI liest das Ticket, sucht im Wissen und schreibt einen Entwurf…</span>
            </div>
          ) : (
            <Textarea rows={9} value={text} onChange={(e) => setText(e.target.value)} placeholder="Antwort an die anfragende Person…" />
          )}
          {kiEntwurf && a!.quellen.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
              Quellen:
              {a!.quellen.map((q) => (
                <Badge key={q} variant="secondary" className="font-normal">{q}</Badge>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              data-tour="senden"
              disabled={!text.trim() || laeuft}
              onClick={() => mitEinordnung("loesung_senden", kiEntwurf ? { text, kiRunId: ki!.id } : { text }).catch(() => {})}
            >
              <SendIcon /> Lösung senden
            </Button>
            {offen && (
              <>
                <AktionDialog
                  trigger={<Button variant="outline"><HelpCircleIcon /> Nachfragen</Button>}
                  titel="Fehlende Angaben nachfragen"
                  beschreibung="Die Lösungszeit pausiert, bis die Person antwortet."
                  vorgabe={
                    a?.rueckfragen.length
                      ? `Hallo ${vorname},\n\ndamit wir Ihnen helfen können, brauchen wir noch:\n${a.rueckfragen.map((r) => `- ${r}`).join("\n")}`
                      : ""
                  }
                  knopf="Rückfrage senden"
                  onSenden={(x) => mitEinordnung("rueckfrage", { text: x })}
                />
                <AktionDialog
                  trigger={<Button variant={ueber30 || a?.eskalieren ? "secondary" : "outline"}><ArrowUpRightIcon /> An 2nd Level</Button>}
                  titel="An das 2nd Level eskalieren"
                  beschreibung="Die KI schreibt automatisch eine Übergabenotiz für das Fachteam."
                  label="Grund"
                  vorgabe={ueber30 ? "Lösung braucht mehr als 30 Minuten bzw. Fachwissen." : a?.eskalieren ? a.begruendung : ""}
                  knopf="Eskalieren"
                  onSenden={(grund) => mitEinordnung("eskalieren", { grund })}
                />
              </>
            )}
            <MehrMenue>
              <NotizEintrag ausfuehren={ausfuehren} />
              {kiEntwurf && (
                <DropdownMenuItem onSelect={() => ausfuehren("ki_verwerfen", { kiRunId: ki!.id }).then(() => setText(""))}>
                  <Trash2Icon /> KI-Entwurf verwerfen
                </DropdownMenuItem>
              )}
            </MehrMenue>
          </div>
        </SchrittBlock>
        {!zweit && <KiDetails d={d} ausfuehren={ausfuehren} />}
      </CardContent>
    </Card>
  );
}

function MehrMenue({ children }: { children: ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Weitere Aktionen"><MoreHorizontalIcon /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">{children}</DropdownMenuContent>
    </DropdownMenu>
  );
}

function NotizEintrag({ ausfuehren }: { ausfuehren: Ausfuehren }) {
  const [oeffentlich, setOeffentlich] = useState(false);
  return (
    <AktionDialog
      trigger={
        <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
          <MessageSquareIcon /> Notiz / Nachricht
        </DropdownMenuItem>
      }
      titel="Notiz oder Nachricht"
      knopf="Speichern"
      extra={
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={oeffentlich} onCheckedChange={(v) => setOeffentlich(!!v)} /> für die anfragende Person sichtbar
        </label>
      }
      onSenden={(text) => ausfuehren("nachricht", { text, intern: !oeffentlich })}
    />
  );
}

// ---------------------------------------------------------------------------
// 2nd / 3rd Level (EPK 2)
// ---------------------------------------------------------------------------
function Fachteam({ d, ausfuehren, laeuft }: { d: TicketDetail; ausfuehren: Ausfuehren; laeuft: boolean }) {
  const t = d.ticket;
  const navigate = useNavigate();
  const [wissen, setWissen] = useState(true);
  const [changeOffen, setChangeOffen] = useState(false);
  const anlegen = useAktion(
    (w: Record<string, unknown>) =>
      api<{ change: Change }>("/changes", { body: { ...w, ticketId: t.id } }).then((r) => {
        setChangeOffen(false);
        navigate(`/aenderungen/${r.change.id}`);
      }),
    "Änderungsantrag angelegt"
  );
  const uebergabe = [...d.events].reverse().find((e) => e.typ === "ki_uebergabe");
  const diagnose = [...d.events].reverse().find((e) => e.typ === "ki_diagnose");

  return (
    <Card>
      <CardContent className="space-y-5">
        {uebergabe && (
          <div className="rounded-lg border bg-muted/30 p-3">
            <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <BotIcon className="size-3.5 text-violet-500" /> Übergabenotiz (KI, aus dem 1st Level)
            </div>
            <Markdown className="prose-sm">{uebergabe.text}</Markdown>
          </div>
        )}
        {diagnose && (
          <div className="rounded-lg border bg-muted/30 p-3">
            <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <StethoscopeIcon className="size-3.5 text-violet-500" /> KI-Diagnoseschritte
            </div>
            <Markdown className="prose-sm">{diagnose.text}</Markdown>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <AktionDialog
            trigger={<Button data-tour="zurueckgeben"><CheckIcon /> Ergebnis zurückgeben</Button>}
            titel="Ergebnis dokumentieren"
            beschreibung="Das 1st Level gibt die Lösung an die Person weiter."
            label="Lösung / Ergebnis"
            knopf="An 1st Level zurückgeben"
            extra={
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={wissen} onCheckedChange={(v) => setWissen(!!v)} /> KI soll daraus einen Wissensartikel-Entwurf erstellen
              </label>
            }
            onSenden={(text) => ausfuehren("loesung_zurueck", { text, wissensartikel: wissen })}
          />
          {t.level === 2 && (
            <AktionDialog
              trigger={<Button variant="outline"><ArrowUpRightIcon /> An 3rd Level</Button>}
              titel="Spezialwissen erforderlich"
              label="Grund"
              knopf="An 3rd Level übergeben"
              onSenden={(grund) => ausfuehren("an_3rd", { grund })}
            />
          )}
          <Dialog open={changeOffen} onOpenChange={setChangeOffen}>
            <DialogTrigger asChild>
              <Button variant="outline"><GitPullRequestArrowIcon /> Änderung beantragen</Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
              <DialogHeader>
                <DialogTitle>Änderungsantrag erstellen</DialogTitle>
                <DialogDescription>Kriterien und Wirtschaftlichkeit werden live berechnet.</DialogDescription>
              </DialogHeader>
              <ChangeFormular start={{ ...LEERER_CHANGE, titel: t.titel }} knopf="Antrag anlegen" laeuft={anlegen.isPending} onSpeichern={(w) => anlegen.mutate(w)} />
            </DialogContent>
          </Dialog>
          {!diagnose && (
            <Button variant="ghost" disabled={laeuft} onClick={() => ausfuehren("diagnose")}>
              <StethoscopeIcon /> KI-Diagnose
            </Button>
          )}
          <MehrMenue>
            <NotizEintrag ausfuehren={ausfuehren} />
            <DropdownMenuItem onSelect={() => ausfuehren("wissensartikel")}>
              <LibraryIcon /> Wissensartikel vorschlagen
            </DropdownMenuItem>
          </MehrMenue>
        </div>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Teamleitung (EPK 4: hierarchische Eskalation)
// ---------------------------------------------------------------------------
function Teamleitung({ t, ausfuehren }: { t: Ticket; ausfuehren: Ausfuehren }) {
  const [prio, setPrio] = useState<string>(t.prioritaet ?? "P3");
  const [level, setLevel] = useState<string>(String(t.level));
  return (
    <Card>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          {t.warnedAt ? `Warnung bei 75 % der Lösungszeit am ${datumZeit(t.warnedAt)}.` : "Noch keine Warnung – die Lösungszeit liegt unter 75 %."}
          {t.massnahme && <><br />Bisherige Maßnahme: {t.massnahme}</>}
        </p>
        <AktionDialog
          trigger={<Button data-tour="massnahme" variant={t.warnedAt && !t.massnahme ? "default" : "outline"}><UserCogIcon /> Priorität / Ressourcen anpassen</Button>}
          titel="Maßnahmen einleiten"
          label="Maßnahme"
          platzhalter="z. B. zweite Person aus dem Netzwerkteam zugeteilt"
          knopf="Maßnahme speichern"
          extra={
            <div className="flex gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Priorität</Label>
                <Select value={prio} onValueChange={setPrio}>
                  <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                  <SelectContent>{Object.keys(PRIORITAETEN).map((p) => <SelectItem key={p} value={p}>{PRIORITAETEN[p as Prioritaet].label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              {t.status === "eskaliert" && (
                <div className="space-y-1.5">
                  <Label className="text-xs">Level</Label>
                  <Select value={level} onValueChange={setLevel}>
                    <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="2">2nd Level</SelectItem>
                      <SelectItem value="3">3rd Level</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          }
          onSenden={(notiz) => ausfuehren("massnahme", { notiz, prioritaet: prio, level: Number(level) })}
        />
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
export default function TicketSeite() {
  const id = Number(useParams().id);
  const { rolle } = useRolle();
  const { data: meta } = useMeta();
  const { data: d, error } = useTicket(id, rolle);
  const aktion = useAktion(({ name, body }: { name: string; body?: Record<string, unknown> }) => api(`/tickets/${id}/aktion/${name}`, { body: body ?? {} }), "Gespeichert");
  const ausfuehren: Ausfuehren = (name, body) => aktion.mutateAsync({ name, body });
  const [tab, setTab] = useState<string | null>(null);

  if (error) return <p className="text-sm text-destructive">{error.message}</p>;
  if (!d) return null;
  const t = d.ticket;
  const jetzt = meta?.jetzt ?? Date.now();
  const schritt = naechsterSchritt(t, rolle);

  const meinLevel = (rolle === "second" && t.level === 2) || (rolle === "third" && t.level === 3);
  let bearbeitung: ReactNode = null;
  if (rolle === "first" && ["neu", "offen", "loesung_2nd"].includes(t.status))
    bearbeitung = <FirstLevel key={`${t.status}-${d.ki?.id ?? 0}`} d={d} ausfuehren={ausfuehren} laeuft={aktion.isPending} />;
  else if (meinLevel && t.status === "eskaliert") bearbeitung = <Fachteam d={d} ausfuehren={ausfuehren} laeuft={aktion.isPending} />;
  else if (rolle === "teamleitung" && t.status !== "geschlossen") bearbeitung = <Teamleitung t={t} ausfuehren={ausfuehren} />;
  const aktiverTab = tab ?? (bearbeitung ? "bearbeiten" : "verlauf");

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-2 -ml-2">
        <Link to={rolle === "teamleitung" ? "/sla" : "/desk"}><ArrowLeftIcon /> Zurück zur Liste</Link>
      </Button>
      <Seitenkopf
        titel={t.titel}
        text={<>{t.nummer} · {t.anfragende}{t.abteilung && ` (${t.abteilung})`} · {datumZeit(t.createdAt)}</>}
        rechts={
          <div className="flex items-center gap-2">
            <KiBadge ticket={t} />
            <PrioBadge prio={t.sla.prioritaet} vorlaeufig={t.sla.vorlaeufig} />
            <StatusBadge ticket={t} />
          </div>
        }
      />
      <NaechsterSchritt s={schritt} />

      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-6">
          <Card className="gap-3">
            <CardHeader>
              <CardDescription>Anfrage von {t.anfragende}</CardDescription>
            </CardHeader>
            <CardContent className="text-[15px] whitespace-pre-wrap">{t.beschreibung}</CardContent>
          </Card>

          {d.change && (
            <Link to={`/aenderungen/${d.change.id}`} className="flex items-center gap-3 rounded-xl border border-fuchsia-200 bg-fuchsia-50 px-4 py-3 text-sm hover:bg-fuchsia-100">
              <GitPullRequestArrowIcon className="size-4 text-fuchsia-600" />
              <span className="font-medium">{d.change.nummer} · {d.change.titel}</span>
              <span className="ml-auto text-muted-foreground">{CHANGE_STATUS_LABEL[d.change.status]} →</span>
            </Link>
          )}

          <Tabs value={aktiverTab} onValueChange={setTab}>
            <TabsList>
              {bearbeitung && <TabsTrigger value="bearbeiten" data-tour="tab-bearbeiten">Bearbeiten</TabsTrigger>}
              <TabsTrigger value="verlauf">Verlauf ({d.events.length})</TabsTrigger>
              {d.aehnliche.length > 0 && <TabsTrigger value="aehnliche">Ähnliche Tickets ({d.aehnliche.length})</TabsTrigger>}
            </TabsList>
            {bearbeitung && <TabsContent value="bearbeiten" className="mt-3">{bearbeitung}</TabsContent>}
            <TabsContent value="verlauf" className="mt-3">
              <Card>
                <CardContent>
                  <Verlauf events={d.events} />
                </CardContent>
              </Card>
            </TabsContent>
            <TabsContent value="aehnliche" className="mt-3 space-y-2">
              <p className="text-sm text-muted-foreground">Gleiche Muster erkennen – vielleicht gibt es schon eine Lösung.</p>
              {d.aehnliche.map((a) => (
                <Link key={a.id} to={`/tickets/${a.id}`} className="block rounded-lg border bg-card p-3 text-sm hover:bg-muted/50">
                  <div className="font-medium">{a.titel}</div>
                  <div className="text-xs text-muted-foreground">
                    {a.nummer} · {a.kategorie ?? "–"} {a.geloestVonLevel && `· gelöst im ${a.geloestVonLevel}. Level`}
                  </div>
                </Link>
              ))}
            </TabsContent>
          </Tabs>
        </div>

        <div className="space-y-4">
          <Card className="gap-4">
            <CardHeader>
              <CardTitle className="text-sm">Fristen</CardTitle>
              <CardDescription>
                {PRIORITAETEN[t.sla.prioritaet].label}
                {t.sla.vorlaeufig && " · vorläufig"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <SlaBalken uhr={t.sla.reaktion} label="Reaktion" jetzt={jetzt} />
              <SlaBalken uhr={t.sla.loesung} label="Lösung" jetzt={jetzt} />
              {t.sla.loesung.zustand === "verletzt" && <p className="text-xs text-red-600">Lösungszeit überschritten – fließt in den Monatsreport.</p>}
            </CardContent>
          </Card>
          <Card className="gap-4">
            <CardHeader>
              <CardTitle className="text-sm">Wo steht das Ticket?</CardTitle>
            </CardHeader>
            <CardContent>
              <EpkPosition ticket={t} vertikal />
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
