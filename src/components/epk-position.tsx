import { CheckIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Ticket } from "@shared/types";

// Hauptpfad von EPK 1 (mit Verweis auf EPK 2/3) – zeigt, wo das Ticket gerade steht.
const SCHRITTE = [
  { id: "erfasst", label: "Ticket erfasst", epk: "EPK 1" },
  { id: "klassifiziert", label: "Kategorisiert & priorisiert", epk: "EPK 1" },
  { id: "angaben", label: "Angaben vollständig", epk: "EPK 1" },
  { id: "loesung", label: "Lösung suchen / Fachteam", epk: "EPK 1 · 2 · 3" },
  { id: "pruefen", label: "Lösung mit Person prüfen", epk: "EPK 1" },
  { id: "abgeschlossen", label: "Abgeschlossen", epk: "EPK 1" },
] as const;

function aktuellerSchritt(t: Ticket): number {
  switch (t.status) {
    case "neu":
      return t.klassifiziert ? 2 : 1;
    case "rueckfrage":
      return 2;
    case "offen":
    case "eskaliert":
    case "change":
    case "loesung_2nd":
      return 3;
    case "loesung_bereit":
      return 4;
    case "geschlossen":
      return 6;
  }
}

const DETAIL: Partial<Record<Ticket["status"], string>> = {
  rueckfrage: "Fehlende Angaben nachgefragt – SLA-Uhr pausiert",
  eskaliert: "Prozesswegweiser → EPK 2: Bearbeitung im 2nd/3rd Level",
  change: "Prozesswegweiser → EPK 3: Größere Änderung mit Wirtschaftlichkeitsprüfung",
  loesung_2nd: "Lösung vom 2nd oder 3rd Level liegt vor",
  loesung_bereit: "XOR: Lösung bestätigt oder nicht ausreichend (zurück zur Lösungssuche)",
};

export function EpkPosition({ ticket, vertikal }: { ticket: Ticket; vertikal?: boolean }) {
  const aktiv = aktuellerSchritt(ticket);
  if (vertikal)
    return (
      <div>
        <ol className="space-y-0">
          {SCHRITTE.map((s, i) => {
            const fertig = i < aktiv;
            const jetzt = i === aktiv;
            return (
              <li key={s.id} className="relative flex gap-3 pb-3 last:pb-0">
                {i < SCHRITTE.length - 1 && <span className={cn("absolute top-5 left-[9px] h-[calc(100%-12px)] w-px", fertig ? "bg-primary" : "bg-border")} />}
                <span
                  className={cn(
                    "relative z-10 mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-full border",
                    fertig && "border-primary bg-primary text-primary-foreground",
                    jetzt && "border-primary bg-background ring-4 ring-primary/15",
                    !fertig && !jetzt && "bg-background"
                  )}
                >
                  {fertig && <CheckIcon className="size-3" />}
                  {jetzt && <span className="size-2 rounded-full bg-primary" />}
                </span>
                <div className={cn("text-sm", jetzt ? "font-medium" : "text-muted-foreground")}>
                  {s.label}
                  {jetzt && DETAIL[ticket.status] && <div className="mt-0.5 text-xs font-normal text-muted-foreground">{DETAIL[ticket.status]}</div>}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    );
  return (
    <div>
      <ol className="grid grid-cols-6 gap-1">
        {SCHRITTE.map((s, i) => {
          const fertig = i < aktiv;
          const jetzt = i === aktiv;
          return (
            <li key={s.id} className="min-w-0">
              <div className={cn("h-1.5 rounded-full", fertig ? "bg-primary" : jetzt ? "bg-primary/40 animate-pulse" : "bg-muted")} />
              <div className={cn("mt-2 flex items-start gap-1 text-[11px] leading-tight", jetzt ? "font-medium text-foreground" : "text-muted-foreground")}>
                {fertig && <CheckIcon className="mt-px size-3 shrink-0 text-primary" />}
                <span className="truncate sm:whitespace-normal">{s.label}</span>
              </div>
            </li>
          );
        })}
      </ol>
      {DETAIL[ticket.status] && <p className="mt-3 text-xs text-muted-foreground">{DETAIL[ticket.status]}</p>}
    </div>
  );
}
