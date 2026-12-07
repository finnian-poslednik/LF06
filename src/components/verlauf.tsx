import { BotIcon, LockIcon } from "lucide-react";
import { Markdown } from "@/components/markdown";
import { cn } from "@/lib/utils";
import { datumZeit } from "@/lib/format";
import type { TicketEvent } from "@shared/types";

const TYP_LABEL: Record<string, string> = {
  erstellt: "Eingang",
  klassifiziert: "Kategorisiert & priorisiert",
  rueckfrage: "Rückfrage",
  angaben: "Angaben ergänzt",
  loesung: "Lösung",
  loesung_2nd: "Lösung vom Fachteam",
  nachricht: "Nachricht",
  eskaliert: "Eskalation",
  geschlossen: "Abgeschlossen",
  abgelehnt: "Lösung nicht ausreichend",
  wiedereroeffnet: "Wieder geöffnet",
  sla_warnung: "SLA-Warnung",
  sla_verletzt: "SLA verletzt",
  massnahme: "Maßnahme Teamleitung",
  ki_vorschlag: "KI-Vorschlag",
  ki_uebergabe: "KI-Übergabenotiz",
  ki_diagnose: "KI-Diagnose",
  ki_wissen: "KI-Wissensartikel",
  ki_fehler: "KI nicht verfügbar",
  ki: "KI",
  datenschutz: "Datenschutz",
  change: "Änderung",
  eingereicht: "Eingereicht",
  wirtschaft: "Wirtschaftlichkeit",
  risiko: "Risiken",
  entscheidung: "CAB-Entscheidung",
  test: "Test",
  umgesetzt: "Umgesetzt",
};

export function Verlauf({ events }: { events: TicketEvent[] }) {
  return (
    <ol className="relative space-y-4 border-l pl-6">
      {events.map((e) => {
        const ki = e.typ.startsWith("ki") || e.rolle.startsWith("KI");
        const warn = e.typ.startsWith("sla") || e.typ === "datenschutz";
        return (
          <li key={e.id} className="relative">
            <span
              className={cn(
                "absolute -left-[31px] top-1 flex size-4 items-center justify-center rounded-full border-2 border-background",
                e.intern ? "bg-muted-foreground/40" : "bg-primary",
                ki && "bg-violet-500",
                warn && "bg-amber-500",
                e.typ === "sla_verletzt" && "bg-red-600"
              )}
            />
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{TYP_LABEL[e.typ] ?? e.typ}</span>
              <span>· {e.rolle}</span>
              <span>· {datumZeit(e.at)}</span>
              {e.intern ? (
                <span className="flex items-center gap-1"><LockIcon className="size-3" />intern</span>
              ) : (
                <span className="text-primary">für anfragende Person sichtbar</span>
              )}
              {ki && <BotIcon className="size-3 text-violet-500" />}
            </div>
            {e.text && (
              <div className={cn("mt-1.5 rounded-lg text-sm", !e.intern && "border bg-card px-3 py-2", e.intern && e.text.length > 120 && "rounded-lg bg-muted/50 px-3 py-2")}>
                <Markdown className="prose-sm">{e.text}</Markdown>
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
