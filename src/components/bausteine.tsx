import type { ReactNode } from "react";
import { AlertTriangleIcon, ArrowRightCircleIcon, HourglassIcon, BotIcon, CheckCircle2Icon, CircleDashedIcon, Clock3Icon, PauseIcon, XCircleIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { PRIORITAETEN, STATUS_LABEL, WARNSCHWELLE, type Prioritaet, type TicketStatus } from "@shared/config";
import type { SlaUhr, Ticket } from "@shared/types";
import { relativ, serviceDauer, datumZeit } from "@/lib/format";

export function Seitenkopf({ titel, text, rechts }: { titel: string; text?: ReactNode; rechts?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{titel}</h1>
        {text && <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{text}</p>}
      </div>
      {rechts}
    </div>
  );
}

const PRIO_FARBE: Record<Prioritaet, string> = {
  P1: "bg-red-600 text-white dark:bg-red-500",
  P2: "bg-orange-500 text-white",
  P3: "bg-sky-600/15 text-sky-700 dark:text-sky-300",
  P4: "bg-muted text-muted-foreground",
};

export function PrioBadge({ prio, vorlaeufig }: { prio: Prioritaet | null; vorlaeufig?: boolean }) {
  if (!prio) return <Badge variant="outline">ohne Prio</Badge>;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge className={cn(PRIO_FARBE[prio], vorlaeufig && "opacity-70 ring-1 ring-dashed ring-current")}>
          {prio}
          {vorlaeufig && "?"}
        </Badge>
      </TooltipTrigger>
      <TooltipContent>
        {PRIORITAETEN[prio].label}: {PRIORITAETEN[prio].bedeutung}
        {vorlaeufig && " – KI-Vorschlag, noch nicht bestätigt"}
      </TooltipContent>
    </Tooltip>
  );
}

const STATUS_FARBE: Partial<Record<TicketStatus, string>> = {
  neu: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  rueckfrage: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  eskaliert: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  change: "bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300",
  loesung_2nd: "bg-teal-500/15 text-teal-700 dark:text-teal-300",
  loesung_bereit: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  geschlossen: "bg-muted text-muted-foreground",
};

export function StatusBadge({ ticket }: { ticket: Pick<Ticket, "status" | "level"> }) {
  const label = ticket.status === "eskaliert" ? `Eskaliert · ${ticket.level === 3 ? "3rd" : "2nd"} Level` : STATUS_LABEL[ticket.status];
  return <Badge className={cn("font-medium", STATUS_FARBE[ticket.status] ?? "bg-secondary text-secondary-foreground")}>{label}</Badge>;
}

export function KiBadge({ ticket }: { ticket: Pick<Ticket, "kiStatus" | "kiEntscheidung" | "kiGeloest"> }) {
  if (ticket.kiGeloest) return <Badge variant="outline" className="gap-1"><BotIcon className="size-3" />KI-Antwort</Badge>;
  if (ticket.kiStatus === "ausstehend" || ticket.kiStatus === "laeuft")
    return <Badge variant="outline" className="gap-1 animate-pulse"><BotIcon className="size-3" />KI analysiert…</Badge>;
  if (ticket.kiStatus === "fertig" && ticket.kiEntscheidung === "pruefung") return <Badge variant="outline" className="gap-1"><BotIcon className="size-3" />Entwurf</Badge>;
  if (ticket.kiStatus === "fehler") return <Badge variant="outline" className="gap-1 text-destructive"><BotIcon className="size-3" />KI-Fehler</Badge>;
  return null;
}

const ZUSTAND: Record<SlaUhr["zustand"], { farbe: string; icon: typeof Clock3Icon; text: string }> = {
  ok: { farbe: "bg-emerald-500", icon: Clock3Icon, text: "im Plan" },
  warnung: { farbe: "bg-amber-500", icon: AlertTriangleIcon, text: "Warnschwelle" },
  verletzt: { farbe: "bg-red-600", icon: XCircleIcon, text: "verletzt" },
  erfuellt: { farbe: "bg-emerald-500", icon: CheckCircle2Icon, text: "eingehalten" },
  pausiert: { farbe: "bg-slate-400", icon: PauseIcon, text: "pausiert" },
};

/** Fortschrittsbalken der Lösungs- oder Reaktionszeit mit 75-%-Markierung. */
export function SlaBalken({ uhr, label, jetzt, kompakt }: { uhr: SlaUhr; label?: string; jetzt: number; kompakt?: boolean }) {
  const z = ZUSTAND[uhr.zustand];
  const Icon = z.icon;
  const breite = Math.min(100, uhr.anteil * 100);
  return (
    <div className={cn("min-w-0", kompakt ? "w-36" : "w-full")}>
      <div className="mb-1 flex items-center justify-between gap-2 text-xs">
        <span className="flex items-center gap-1 text-muted-foreground">
          <Icon className={cn("size-3.5", uhr.zustand === "verletzt" && "text-red-600", uhr.zustand === "warnung" && "text-amber-600")} />
          {label ?? z.text}
        </span>
        <span className="tabular-nums text-muted-foreground">
          {Math.round(uhr.anteil * 100)} %
        </span>
      </div>
      <div className="relative h-1.5 overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full transition-all", z.farbe)} style={{ width: `${breite}%` }} />
        <div className="absolute inset-y-0 w-px bg-foreground/40" style={{ left: `${WARNSCHWELLE * 100}%` }} />
      </div>
      {!kompakt && (
        <div className="mt-1 text-xs text-muted-foreground">
          {serviceDauer(uhr.verbrauchtMin)} von {serviceDauer(uhr.zielMin)}
          {uhr.frist && <> · Frist {datumZeit(uhr.frist)} ({relativ(uhr.frist, jetzt)})</>}
        </div>
      )}
    </div>
  );
}

export function Kennzahl({ titel, wert, unter, ziel, ok, icon }: { titel: string; wert: ReactNode; unter?: ReactNode; ziel?: string; ok?: boolean | null; icon?: ReactNode }) {
  return (
    <Card className="gap-0 py-4">
      <CardContent className="px-4">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span className="flex items-center gap-2">{icon}{titel}</span>
          {ok != null && (ok ? <CheckCircle2Icon className="size-4 text-emerald-600" /> : <XCircleIcon className="size-4 text-red-600" />)}
        </div>
        <div className="mt-2 text-2xl font-semibold tabular-nums tracking-tight">{wert}</div>
        {(unter || ziel) && (
          <div className="mt-1 text-xs text-muted-foreground">
            {ziel && <span>Ziel {ziel}</span>}
            {ziel && unter && " · "}
            {unter}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function Leer({ text, icon }: { text: string; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed py-12 text-sm text-muted-foreground">
      {icon ?? <CircleDashedIcon className="size-6" />}
      {text}
    </div>
  );
}

/** Hinweis „Was ist jetzt zu tun?“ – oben auf Detailseiten. */
export type Schritt = { titel: string; text?: ReactNode; ton: "aktion" | "warten" | "fertig" };
export function NaechsterSchritt({ s, children }: { s: Schritt; children?: ReactNode }) {
  const Icon = s.ton === "aktion" ? ArrowRightCircleIcon : s.ton === "warten" ? HourglassIcon : CheckCircle2Icon;
  return (
    <div
      className={cn(
        "mb-6 flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3",
        s.ton === "aktion" && "border-blue-200 bg-blue-50",
        s.ton === "warten" && "border-amber-500/30 bg-amber-500/5",
        s.ton === "fertig" && "border-emerald-500/30 bg-emerald-500/5"
      )}
    >
      <Icon className={cn("size-5 shrink-0", s.ton === "aktion" && "text-blue-600", s.ton === "warten" && "text-amber-600", s.ton === "fertig" && "text-emerald-600")} />
      <div className="min-w-0 flex-1">
        <div className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{s.ton === "aktion" ? "Ihr nächster Schritt" : s.ton === "warten" ? "Aktueller Stand" : "Erledigt"}</div>
        <div className="font-medium">{s.titel}</div>
        {s.text && <div className="text-sm text-muted-foreground">{s.text}</div>}
      </div>
      {children}
    </div>
  );
}
