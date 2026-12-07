// Anwenderportal: Self-Service mit KI (Wissensdatenbank) und Ticket-Erfassung (EPK 1 / EPK 5).
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { BotIcon, ChevronRightIcon, InfoIcon, SendIcon, ShieldAlertIcon, TicketPlusIcon } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Seitenkopf, StatusBadge, Leer } from "@/components/bausteine";
import { Markdown } from "@/components/markdown";
import { api, useAktion, useMeta, useTickets } from "@/lib/api";
import { useRolle } from "@/lib/rolle";
import { datumZeit } from "@/lib/format";
import { DEMO_ANWENDER } from "@shared/config";
import type { Ticket } from "@shared/types";

const BEISPIELE = [
  { titel: "VPN verbindet nicht", beschreibung: "Seit heute Morgen kann ich mich im Homeoffice nicht mehr mit dem VPN verbinden. Fehlermeldung: Zertifikat ungültig." },
  { titel: "Software für Diagramme benötigt", beschreibung: "Ich brauche für mein Projekt ein Programm, um Prozessdiagramme zu zeichnen." },
  { titel: "Konto gesperrt", beschreibung: "Mein Benutzerkonto ist gesperrt, nachdem ich das Passwort mehrmals falsch eingegeben habe." },
];

type Nachricht = { rolle: "nutzer" | "assistent"; text: string; quellen?: { id: string; titel: string }[]; loesbar?: boolean; entfernt?: string[] };

function SelfService({ onTicket }: { onTicket: (frage: string) => void }) {
  const { data: meta } = useMeta();
  const [verlauf, setVerlauf] = useState<Nachricht[]>([]);
  const [frage, setFrage] = useState("");
  const fragen = useAktion((f: string) =>
    api<{ antwort: string; quellen: { id: string; titel: string }[]; loesbar: boolean; entfernt: string[] }>("/selfservice", {
      body: { frage: f, verlauf: verlauf.map(({ rolle, text }) => ({ rolle, text })) },
    }).then((r) => setVerlauf((v) => [...v, { rolle: "assistent", text: r.antwort, quellen: r.quellen, loesbar: r.loesbar, entfernt: r.entfernt }]))
  );
  const senden = () => {
    const f = frage.trim();
    if (!f || fragen.isPending) return;
    setVerlauf((v) => [...v, { rolle: "nutzer", text: f }]);
    setFrage("");
    fragen.mutate(f);
  };
  const ersteFrage = verlauf.find((v) => v.rolle === "nutzer")?.text ?? "";

  return (
    <Card className="flex flex-col">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BotIcon className="size-5 text-violet-500" /> Self-Service-Assistent
        </CardTitle>
        <CardDescription>Antwortet nur aus freigegebenen Wissensartikeln – mit Quellenangabe.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3">
        <Alert className="border-violet-500/30 bg-violet-500/5">
          <InfoIcon />
          <AlertDescription className="text-xs">
            Sie sprechen mit einer KI (Art. 50 KI-Verordnung). Geben Sie bitte keine Passwörter oder PINs ein. Wenn die Antwort nicht hilft, erstellen Sie ein Ticket – dann übernimmt ein Mensch.
          </AlertDescription>
        </Alert>
        <div className="flex max-h-[420px] min-h-40 flex-1 flex-col gap-3 overflow-y-auto">
          {verlauf.length === 0 && (
            <div className="space-y-2 py-4 text-center text-sm text-muted-foreground">
              <p>Beschreiben Sie Ihr Anliegen, z. B.:</p>
              <div className="flex flex-wrap justify-center gap-2">
                {["Wie richte ich MFA ein?", "VPN: Zertifikat ungültig", "Drucker druckt nicht"].map((b) => (
                  <Button key={b} variant="outline" size="sm" onClick={() => setFrage(b)} data-tour={b.startsWith("VPN") ? "selfservice-vorschlag" : undefined}>
                    {b}
                  </Button>
                ))}
              </div>
            </div>
          )}
          {verlauf.map((n, i) =>
            n.rolle === "nutzer" ? (
              <div key={i} className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-3 py-2 text-sm text-primary-foreground">
                {n.text}
              </div>
            ) : (
              <div key={i} className="max-w-[90%] space-y-2 rounded-2xl rounded-bl-sm border bg-card px-3 py-2">
                {n.entfernt && n.entfernt.length > 0 && (
                  <div className="flex items-center gap-1 text-xs text-amber-600">
                    <ShieldAlertIcon className="size-3" /> Vor dem KI-Aufruf entfernt: {n.entfernt.join(", ")}
                  </div>
                )}
                <Markdown className="prose-sm">{n.text}</Markdown>
                {n.quellen && n.quellen.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {n.quellen.map((q) => (
                      <Badge key={q.id} variant="outline" className="text-[11px]">
                        {q.id} · {q.titel}
                      </Badge>
                    ))}
                  </div>
                )}
                {n.loesbar === false && (
                  <Button size="sm" variant="secondary" onClick={() => onTicket(ersteFrage)}>
                    <TicketPlusIcon /> Ticket an den Service Desk
                  </Button>
                )}
              </div>
            )
          )}
          {fragen.isPending && <div className="shimmer w-fit text-sm text-muted-foreground">Durchsucht Wissensdatenbank…</div>}
        </div>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            senden();
          }}
        >
          <Input data-tour="selfservice" value={frage} onChange={(e) => setFrage(e.target.value)} placeholder={meta?.kiAktiv ? "Ihre Frage…" : "KI nicht aktiv (kein API-Key)"} disabled={!meta?.kiAktiv} />
          <Button type="submit" size="icon" data-tour="selfservice-senden" disabled={!frage.trim() || fragen.isPending}>
            <SendIcon />
          </Button>
        </form>
        {verlauf.length > 0 && (
          <Button variant="link" size="sm" className="self-start px-0" onClick={() => onTicket(ersteFrage)}>
            Hat nicht geholfen? Ticket erstellen
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

function NeuesTicket({ vorlage }: { vorlage: { titel: string; beschreibung: string; n: number } }) {
  const { person } = useRolle();
  const navigate = useNavigate();
  const [titel, setTitel] = useState(vorlage.titel);
  const [beschreibung, setBeschreibung] = useState(vorlage.beschreibung);
  const [n, setN] = useState(vorlage.n);
  if (n !== vorlage.n) {
    setN(vorlage.n);
    setTitel(vorlage.titel);
    setBeschreibung(vorlage.beschreibung);
  }
  const abteilung = DEMO_ANWENDER.find((p) => p.name === person)?.abteilung ?? "";
  const anlegen = useAktion(
    () => api<Ticket>("/tickets", { body: { titel, beschreibung, abteilung } }).then((t) => navigate(`/portal/${t.id}`)),
    "Anfrage ist eingegangen"
  );
  return (
    <Card id="neues-ticket">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TicketPlusIcon className="size-5" /> Neue Serviceanfrage
        </CardTitle>
        <CardDescription>Der Service Desk ist Ihr einziger Ansprechpartner (Single Point of Contact). Servicezeit Mo–Fr 8–17 Uhr.</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            anlegen.mutate();
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="titel">Betreff</Label>
            <Input id="titel" data-tour="ticket-titel" value={titel} onChange={(e) => setTitel(e.target.value)} placeholder="Kurz: Was funktioniert nicht oder was brauchen Sie?" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="beschreibung">Beschreibung</Label>
            <Textarea id="beschreibung" rows={5} value={beschreibung} onChange={(e) => setBeschreibung(e.target.value)} placeholder="Was ist passiert? Seit wann? Fehlermeldung? Wie viele Personen sind betroffen?" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">Beispiele:</span>
            {BEISPIELE.map((b, i) => (
              <Button
                key={b.titel}
                data-tour={`beispiel-${i}`}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setTitel(b.titel);
                  setBeschreibung(b.beschreibung);
                }}
              >
                {b.titel}
              </Button>
            ))}
          </div>
          <div className="flex justify-end border-t pt-4">
            <Button type="submit" size="lg" data-tour="ticket-senden" disabled={!titel.trim() || !beschreibung.trim() || anlegen.isPending}>
              <SendIcon /> Anfrage senden
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

export default function Portal() {
  const { rolle, person } = useRolle();
  const { data: tickets } = useTickets("offen", rolle, person);
  const [vorlage, setVorlage] = useState({ titel: "", beschreibung: "", n: 0 });
  const [tab, setTab] = useState<string | null>(null);
  const liste = tickets ?? [];
  const handlung = liste.filter((t) => t.status === "rueckfrage" || t.status === "loesung_bereit");
  const offen = liste.filter((t) => t.status !== "geschlossen");
  const aktiv = tab ?? (handlung.length ? "anfragen" : "hilfe");

  return (
    <div className="mx-auto max-w-4xl">
      <Seitenkopf titel={`Hallo ${person.split(" ")[0]} 👋`} text="Wobei können wir helfen? Probieren Sie zuerst den Assistenten – oft geht es so am schnellsten." />
      {handlung.length > 0 && aktiv !== "anfragen" && (
        <button onClick={() => setTab("anfragen")} className="mb-6 flex w-full items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-left text-sm hover:bg-amber-100">
          <InfoIcon className="size-4 text-amber-600" />
          <span className="font-medium">{handlung.length === 1 ? "Eine Anfrage wartet" : `${handlung.length} Anfragen warten`} auf Ihre Rückmeldung</span>
          <ChevronRightIcon className="ml-auto size-4" />
        </button>
      )}
      <Tabs value={aktiv} onValueChange={setTab}>
        <TabsList className="mb-4 grid w-full grid-cols-3 group-data-horizontal/tabs:h-10">
          <TabsTrigger value="hilfe" data-tour="tab-hilfe"><BotIcon /> Hilfe finden</TabsTrigger>
          <TabsTrigger value="neu" data-tour="tab-neu"><TicketPlusIcon /> Neue Anfrage</TabsTrigger>
          <TabsTrigger value="anfragen" data-tour="tab-anfragen">
            Meine Anfragen
            {handlung.length > 0 ? <Badge className="ml-1 h-5 bg-amber-500 px-1.5 text-white">{handlung.length}</Badge> : offen.length > 0 && <Badge variant="secondary" className="ml-1 h-5 px-1.5">{offen.length}</Badge>}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="hilfe">
          <SelfService
            onTicket={(f) => {
              setVorlage((v) => ({ titel: f.slice(0, 80), beschreibung: f, n: v.n + 1 }));
              setTab("neu");
            }}
          />
        </TabsContent>
        <TabsContent value="neu">
          <NeuesTicket vorlage={vorlage} />
        </TabsContent>
        <TabsContent value="anfragen">
          {!liste.length ? (
            <Leer text="Sie haben noch keine Anfragen." />
          ) : (
            <div className="divide-y rounded-xl border bg-card">
              {liste.map((t) => (
                <Link key={t.id} to={`/portal/${t.id}`} data-tour={`portal-ticket-${t.id}`} className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/50">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{t.titel}</div>
                    <div className="text-xs text-muted-foreground">{t.nummer} · {datumZeit(t.createdAt)}</div>
                  </div>
                  {t.status === "rueckfrage" && <Badge className="bg-amber-500 text-white">Bitte antworten</Badge>}
                  {t.status === "loesung_bereit" && <Badge className="bg-emerald-600 text-white">Bitte bestätigen</Badge>}
                  {t.status !== "rueckfrage" && t.status !== "loesung_bereit" && <StatusBadge ticket={t} />}
                  <ChevronRightIcon className="size-4 text-muted-foreground" />
                </Link>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
