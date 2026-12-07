// Ticketansicht für die anfragende Person: nur öffentliche Nachrichten, Bestätigen / Ablehnen / Ergänzen / Wieder öffnen.
import { useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeftIcon, CheckIcon, MessageSquareReplyIcon, RotateCcwIcon, XIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Seitenkopf, StatusBadge } from "@/components/bausteine";
import { Verlauf } from "@/components/verlauf";
import { EpkPosition } from "@/components/epk-position";
import { AktionDialog } from "@/components/aktion-dialog";
import { api, useAktion, useTicket } from "@/lib/api";
import { useRolle } from "@/lib/rolle";
import { datumZeit } from "@/lib/format";
import { PRIORITAETEN } from "@shared/config";

export default function PortalTicket() {
  const id = Number(useParams().id);
  const { rolle } = useRolle();
  const { data, error } = useTicket(id, rolle);
  const [antwort, setAntwort] = useState("");
  const aktion = useAktion(({ name, body }: { name: string; body: Record<string, unknown> }) => api(`/tickets/${id}/aktion/${name}`, { body }), "Gespeichert");

  if (error) return <p className="text-sm text-destructive">{error.message}</p>;
  if (!data) return null;
  const { ticket: t, events } = data;
  const prio = t.prioritaet && t.klassifiziert ? PRIORITAETEN[t.prioritaet] : null;

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-2 -ml-2">
        <Link to="/portal">
          <ArrowLeftIcon /> Meine Anfragen
        </Link>
      </Button>
      <Seitenkopf titel={t.titel} text={<>{t.nummer} · eingegangen {datumZeit(t.createdAt)}</>} rechts={<StatusBadge ticket={t} />} />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          {t.status === "rueckfrage" && (
            <Card className="border-amber-500/50">
              <CardHeader>
                <CardTitle className="text-base">Der Service Desk braucht noch Angaben von Ihnen</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Textarea rows={4} value={antwort} onChange={(e) => setAntwort(e.target.value)} placeholder="Ihre Antwort…" />
                <Button
                  disabled={!antwort.trim() || aktion.isPending}
                  onClick={() => aktion.mutate({ name: "angaben_ergaenzen", body: { text: antwort } }, { onSuccess: () => setAntwort("") })}
                >
                  <MessageSquareReplyIcon /> Angaben senden
                </Button>
              </CardContent>
            </Card>
          )}
          {t.status === "loesung_bereit" && (
            <Alert className="border-emerald-500/50">
              <CheckIcon />
              <AlertTitle>Eine Lösung liegt vor – hat sie geholfen?</AlertTitle>
              <AlertDescription>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button size="sm" data-tour="bestaetigen" onClick={() => aktion.mutate({ name: "bestaetigen", body: {} })}>
                    <CheckIcon /> Ja, Problem gelöst
                  </Button>
                  <AktionDialog
                    trigger={
                      <Button size="sm" variant="outline">
                        <XIcon /> Nein, nicht ausreichend
                      </Button>
                    }
                    titel="Lösung nicht ausreichend"
                    label="Was fehlt noch?"
                    knopf="Zurück an den Service Desk"
                    onSenden={(grund) => aktion.mutateAsync({ name: "ablehnen", body: { grund } })}
                  />
                </div>
              </AlertDescription>
            </Alert>
          )}
          {t.status === "geschlossen" && data.wiedereroeffnenMoeglich && (
            <Alert>
              <RotateCcwIcon />
              <AlertTitle>Problem wieder aufgetreten?</AlertTitle>
              <AlertDescription>
                Innerhalb von 5 Arbeitstagen nach Abschluss können Sie das Ticket wieder öffnen.
                <AktionDialog
                  trigger={
                    <Button size="sm" variant="outline" className="mt-2">
                      <RotateCcwIcon /> Wieder öffnen
                    </Button>
                  }
                  titel="Ticket wieder öffnen"
                  label="Was ist passiert?"
                  knopf="Wieder öffnen"
                  onSenden={(grund) => aktion.mutateAsync({ name: "wiedereroeffnen", body: { grund } })}
                />
              </AlertDescription>
            </Alert>
          )}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Verlauf</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="mb-5 rounded-lg bg-muted/50 p-3 text-sm whitespace-pre-wrap">{t.beschreibung}</div>
              <Verlauf events={events} />
            </CardContent>
          </Card>
        </div>
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Bearbeitungsstand</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <EpkPosition ticket={t} />
              {prio && (
                <div className="rounded-lg border p-3 text-xs">
                  <div className="font-medium">{prio.label}</div>
                  <div className="text-muted-foreground">
                    Reaktion innerhalb {prio.reaktionText}, Lösung innerhalb {prio.loesungText} (Servicezeit Mo–Fr 8–17 Uhr).
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
