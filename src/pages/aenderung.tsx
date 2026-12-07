// EPK 3: Detail eines Änderungsantrags mit paralleler Prüfung (UND), CAB-Entscheidung (XOR), Test und Rollout.
import { useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeftIcon, CheckCircle2Icon, CircleDashedIcon, FlaskConicalIcon, GavelIcon, RocketIcon, SendIcon, ShieldCheckIcon, WalletIcon } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { NaechsterSchritt, Seitenkopf, type Schritt } from "@/components/bausteine";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Verlauf } from "@/components/verlauf";
import { AktionDialog } from "@/components/aktion-dialog";
import { ChangeFormular, Kriterien, Rechnung } from "@/components/change-formular";
import { api, useAktion, useChange } from "@/lib/api";
import { useRolle } from "@/lib/rolle";
import { cn } from "@/lib/utils";
import { euro, prozent } from "@/lib/format";
import { CHANGE_STATUS_LABEL, type ChangeStatus, type Rolle } from "@shared/config";
import type { Change } from "@shared/types";

function schrittFuer(c: Change, rolle: Rolle): Schritt {
  const fachteam = rolle === "second" || rolle === "third";
  switch (c.status) {
    case "entwurf":
    case "nachbesserung":
      return fachteam
        ? { ton: "aktion", titel: c.status === "nachbesserung" ? "Antrag nachbessern und erneut einreichen" : "Antrag vervollständigen und einreichen", text: c.cabBegruendung && c.status === "nachbesserung" ? `CAB: ${c.cabBegruendung}` : undefined }
        : { ton: "warten", titel: "Das Fachteam erstellt den Antrag" };
    case "pruefung":
      if (rolle === "controlling" && !c.wirtschaftBewertet) return { ton: "aktion", titel: "Wirtschaftlichkeit bewerten", text: "Rechnung prüfen und Bewertung abgeben (Tab „Prüfung & Umsetzung“)." };
      if (rolle === "architektur" && !c.risikoBewertet) return { ton: "aktion", titel: "Technik, Sicherheit und Datenschutz bewerten" };
      if (rolle === "cab" && c.wirtschaftBewertet && c.risikoBewertet) return { ton: "aktion", titel: "Über die Änderung entscheiden", text: "Beide Prüfungen liegen vor." };
      return {
        ton: "warten",
        titel: "In paralleler Prüfung",
        text: `Wirtschaftlichkeit ${c.wirtschaftBewertet ? "✓ bewertet" : "offen"} · Risiken ${c.risikoBewertet ? "✓ bewertet" : "offen"} – danach entscheidet das CAB.`,
      };
    case "genehmigt":
    case "test_fehlgeschlagen":
      return fachteam ? { ton: "aktion", titel: c.status === "genehmigt" ? "Änderung planen und testen" : "Fehler beheben und erneut testen" } : { ton: "warten", titel: "Genehmigt – Fachteam plant und testet" };
    case "getestet":
      return fachteam ? { ton: "aktion", titel: "Änderung ausrollen und dokumentieren" } : { ton: "warten", titel: "Test erfolgreich – wird ausgerollt" };
    case "umgesetzt":
      return { ton: "fertig", titel: "Änderung ist umgesetzt" };
    case "abgelehnt":
      return { ton: "fertig", titel: "Änderung ist abgelehnt", text: c.cabBegruendung ?? undefined };
  }
}

const FARBE: Record<ChangeStatus, string> = {
  entwurf: "bg-muted text-muted-foreground",
  pruefung: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  nachbesserung: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  genehmigt: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  test_fehlgeschlagen: "bg-red-500/15 text-red-700 dark:text-red-300",
  getestet: "bg-teal-500/15 text-teal-700 dark:text-teal-300",
  umgesetzt: "bg-emerald-600 text-white",
  abgelehnt: "bg-red-600 text-white",
};
export const ChangeStatusBadge = ({ status }: { status: ChangeStatus }) => <Badge className={FARBE[status]}>{CHANGE_STATUS_LABEL[status]}</Badge>;

const SCHRITTE: { id: string; label: string; aktiv: ChangeStatus[] }[] = [
  { id: "antrag", label: "Antrag", aktiv: ["entwurf", "nachbesserung"] },
  { id: "pruefung", label: "Parallele Prüfung", aktiv: ["pruefung"] },
  { id: "cab", label: "CAB-Entscheidung", aktiv: [] },
  { id: "test", label: "Planen & testen", aktiv: ["genehmigt", "test_fehlgeschlagen"] },
  { id: "rollout", label: "Ausrollen", aktiv: ["getestet"] },
  { id: "fertig", label: "Umgesetzt", aktiv: ["umgesetzt"] },
];
const POS: Record<ChangeStatus, number> = { entwurf: 0, nachbesserung: 0, pruefung: 1, genehmigt: 3, test_fehlgeschlagen: 3, getestet: 4, umgesetzt: 6, abgelehnt: 2 };

function Pruefung({ titel, icon: Icon, erledigt, notiz, rolle, children }: { titel: string; icon: typeof WalletIcon; erledigt: boolean; notiz: string | null; rolle: string; children?: React.ReactNode }) {
  return (
    <div className={cn("rounded-xl border p-4", erledigt && "border-emerald-500/40 bg-emerald-500/5")}>
      <div className="flex items-center gap-2 text-sm font-medium">
        <Icon className="size-4" /> {titel}
        {erledigt ? <CheckCircle2Icon className="ml-auto size-4 text-emerald-600" /> : <CircleDashedIcon className="ml-auto size-4 text-muted-foreground" />}
      </div>
      <div className="mt-1 text-xs text-muted-foreground">{rolle}</div>
      {notiz && <p className="mt-2 text-sm">{notiz}</p>}
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}

export default function AenderungSeite() {
  const id = Number(useParams().id);
  const { rolle } = useRolle();
  const { data } = useChange(id);
  const aktion = useAktion(({ name, body }: { name: string; body: Record<string, unknown> }) => api(`/changes/${id}/aktion/${name}`, { body }), "Gespeichert");
  const speichern = useAktion((w: Record<string, unknown>) => api(`/changes/${id}`, { method: "PUT", body: w }), "Antrag gespeichert");
  const ausfuehren = (name: string, body: Record<string, unknown> = {}) => aktion.mutateAsync({ name, body });
  const [stufe, setStufe] = useState("gering");
  const [entscheidung, setEntscheidung] = useState("genehmigen");
  const [tab, setTab] = useState<string | null>(null);

  if (!data) return null;
  const { change: c, rechnung: r, events, ticket } = data;
  const fachteam = rolle === "second" || rolle === "third";
  const pos = POS[c.status];
  const pruefRolle = rolle === "controlling" || rolle === "architektur" || rolle === "cab";
  const aktiverTab = tab ?? (pruefRolle || (fachteam && ["genehmigt", "test_fehlgeschlagen", "getestet"].includes(c.status)) ? "pruefung" : "antrag");

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-2 -ml-2">
        <Link to="/aenderungen"><ArrowLeftIcon /> Änderungen</Link>
      </Button>
      <Seitenkopf
        titel={c.titel}
        text={
          <>
            {c.nummer}
            {ticket && (
              <>
                {" · aus Ticket "}
                <Link className="underline" to={`/tickets/${ticket.id}`}>{ticket.nummer}</Link>
              </>
            )}
            {c.beschreibung && ` · ${c.beschreibung}`}
          </>
        }
        rechts={<ChangeStatusBadge status={c.status} />}
      />

      <ol className="mb-6 grid grid-cols-6 gap-1">
        {SCHRITTE.map((s, i) => (
          <li key={s.id}>
            <div className={cn("h-1.5 rounded-full", c.status === "abgelehnt" && i === 2 ? "bg-red-600" : i < pos ? "bg-primary" : i === pos ? "animate-pulse bg-primary/40" : "bg-muted")} />
            <div className={cn("mt-2 text-[11px]", i === pos ? "font-medium" : "text-muted-foreground")}>{s.label}</div>
          </li>
        ))}
      </ol>

      <NaechsterSchritt s={schrittFuer(c, rolle)} />

      <Tabs value={aktiverTab} onValueChange={setTab}>
        <TabsList className="mb-3">
          <TabsTrigger value="antrag">Antrag & Wirtschaftlichkeit</TabsTrigger>
          <TabsTrigger value="pruefung" data-tour="tab-pruefung">Prüfung & Umsetzung</TabsTrigger>
          <TabsTrigger value="verlauf">Verlauf ({events.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="antrag" className="space-y-6">
          {fachteam && (c.status === "entwurf" || c.status === "nachbesserung") ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Antrag bearbeiten</CardTitle>
                {c.cabBegruendung && c.status === "nachbesserung" && <CardDescription className="text-amber-600">CAB: {c.cabBegruendung}</CardDescription>}
              </CardHeader>
              <CardContent className="space-y-4">
                <ChangeFormular key={c.updatedAt} start={c} knopf="Speichern" laeuft={speichern.isPending} onSpeichern={(w) => speichern.mutate(w)} />
                <Button onClick={() => ausfuehren("einreichen")} disabled={aktion.isPending}>
                  <SendIcon /> Antrag einreichen
                </Button>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Wirtschaftlichkeit</CardTitle>
                <CardDescription>Rechenweg wie im Konzept (TCO, Nutzen, ROI, Amortisation).</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-6 lg:grid-cols-2">
                <div className="space-y-3 text-sm">
                  <div className="grid grid-cols-2 gap-2 text-muted-foreground">
                    <span>Investition</span><span className="text-right text-foreground">{euro(c.investition)}</span>
                    <span>Betrieb / Jahr</span><span className="text-right text-foreground">{euro(c.betriebJahr)}</span>
                    <span>Tickets / Monat</span><span className="text-right text-foreground">{c.ticketsMonat}</span>
                    <span>Min. je Ticket</span><span className="text-right text-foreground">{c.minutenProTicket}</span>
                    <span>Stundensatz</span><span className="text-right text-foreground">{euro(c.stundensatz)}</span>
                    <span>Personentage</span><span className="text-right text-foreground">{c.personentage}</span>
                  </div>
                  <Kriterien c={c} />
                </div>
                <Rechnung c={c} />
              </CardContent>
            </Card>
          )}

        </TabsContent>
        <TabsContent value="pruefung" className="space-y-6">
          {(c.status === "entwurf" || c.status === "nachbesserung") && !c.wirtschaftBewertet && (
            <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">Der Antrag ist noch nicht eingereicht. Die Prüfung beginnt nach dem Einreichen.</p>
          )}
          {(c.status === "pruefung" || c.wirtschaftBewertet || c.risikoBewertet) && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Parallele Prüfung (UND-Konnektor)</CardTitle>
                <CardDescription>Beide Bewertungen müssen vorliegen, bevor das CAB entscheidet.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-2">
                <Pruefung titel="Wirtschaftlichkeit" icon={WalletIcon} erledigt={c.wirtschaftBewertet} notiz={c.wirtschaftNotiz} rolle="Controlling & Fachbereich">
                  {rolle === "controlling" && c.status === "pruefung" && !c.wirtschaftBewertet && (
                    <AktionDialog
                      trigger={<Button size="sm">Wirtschaftlichkeit bewerten</Button>}
                      titel="Wirtschaftlichkeit bewerten"
                      label="Bewertung"
                      vorgabe={`TCO ${euro(r.tco)}, Nutzen ${euro(r.nutzen)}, ROI ${prozent(r.roi * 100, 0)}, Amortisation ${Number.isFinite(r.amortisationMonate) ? r.amortisationMonate.toLocaleString("de-DE", { maximumFractionDigits: 1 }) + " Monate" : "keine"}. ${r.wirtschaftlich ? "Wirtschaftlich sinnvoll." : "Nicht wirtschaftlich."}`}
                      knopf="Bewertung abgeben"
                      onSenden={(notiz) => ausfuehren("wirtschaft", { notiz })}
                    />
                  )}
                </Pruefung>
                <Pruefung
                  titel={`Technik, Sicherheit & Datenschutz${c.risikoStufe ? ` · Risiko ${c.risikoStufe}` : ""}`}
                  icon={ShieldCheckIcon}
                  erledigt={c.risikoBewertet}
                  notiz={c.risikoNotiz}
                  rolle="Architektur, Sicherheit & Datenschutz"
                >
                  {rolle === "architektur" && c.status === "pruefung" && !c.risikoBewertet && (
                    <AktionDialog
                      trigger={<Button size="sm" data-tour="risiko">Risiken bewerten</Button>}
                      titel="Technik, Sicherheit und Datenschutz prüfen"
                      label="Bewertung"
                      platzhalter="z. B. MFA-Pflicht, Protokollierung, keine personenbezogenen Daten außerhalb der EU"
                      knopf="Bewertung abgeben"
                      extra={
                        <div className="space-y-1.5">
                          <Label className="text-xs">Risikostufe</Label>
                          <Select value={stufe} onValueChange={setStufe}>
                            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {["gering", "mittel", "hoch"].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>
                      }
                      onSenden={(notiz) => ausfuehren("risiko", { notiz, stufe })}
                    />
                  )}
                </Pruefung>
              </CardContent>
            </Card>
          )}

          {rolle === "cab" && c.status === "pruefung" && (
            <Card className="border-primary/40">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base"><GavelIcon className="size-4" /> CAB-Entscheidung (XOR)</CardTitle>
                <CardDescription>
                  {c.wirtschaftBewertet && c.risikoBewertet ? "Beide Prüfungen liegen vor." : "Warten auf beide Prüfungen – erst dann ist eine Entscheidung möglich."}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <AktionDialog
                  trigger={<Button data-tour="entscheiden" disabled={!c.wirtschaftBewertet || !c.risikoBewertet}>Entscheiden</Button>}
                  titel="Über die Änderung entscheiden"
                  label="Begründung"
                  knopf="Entscheidung speichern"
                  extra={
                    <Select value={entscheidung} onValueChange={setEntscheidung}>
                      <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="genehmigen">Änderung ist genehmigt</SelectItem>
                        <SelectItem value="nachbessern">Nachbesserung ist erforderlich</SelectItem>
                        <SelectItem value="ablehnen">Änderung ist abgelehnt</SelectItem>
                      </SelectContent>
                    </Select>
                  }
                  onSenden={(begruendung) => ausfuehren("entscheiden", { entscheidung, begruendung })}
                />
              </CardContent>
            </Card>
          )}

          {fachteam && ["genehmigt", "test_fehlgeschlagen", "getestet"].includes(c.status) && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Umsetzung</CardTitle>
                <CardDescription>Testversuche bisher: {c.testVersuche}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {c.status !== "getestet" ? (
                  <>
                    <AktionDialog
                      trigger={<Button><FlaskConicalIcon /> Test erfolgreich</Button>}
                      titel="Test erfolgreich"
                      label="Testprotokoll"
                      knopf="Speichern"
                      onSenden={(notiz) => ausfuehren("test", { erfolg: true, notiz })}
                    />
                    <AktionDialog
                      trigger={<Button variant="outline">Test fehlgeschlagen</Button>}
                      titel="Test fehlgeschlagen"
                      label="Was ist schiefgegangen?"
                      knopf="Speichern"
                      onSenden={(notiz) => ausfuehren("test", { erfolg: false, notiz })}
                    />
                  </>
                ) : (
                  <AktionDialog
                    trigger={<Button><RocketIcon /> Ausrollen und dokumentieren</Button>}
                    titel="Änderung ausrollen"
                    label="Dokumentation"
                    knopf="Ausgerollt"
                    onSenden={(notiz) => ausfuehren("ausrollen", { notiz })}
                  />
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>
        <TabsContent value="verlauf">
          <Card>
            <CardContent>
              <Verlauf events={events} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  );
}
