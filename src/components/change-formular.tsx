// Formular für Änderungsanträge mit Live-Prüfung der Kriterien und Wirtschaftlichkeitsrechnung (EPK 3).
import { useState } from "react";
import { CheckCircle2Icon, CircleIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { euro, prozent } from "@/lib/format";
import { berechneWirtschaftlichkeit, groessereAenderungKriterien } from "@shared/config";
import type { Change } from "@shared/types";

export type ChangeWerte = Pick<
  Change,
  "titel" | "beschreibung" | "investition" | "betriebJahr" | "personentage" | "zentraleInfra" | "abteilungsuebergreifend" | "ticketsMonat" | "minutenProTicket" | "stundensatz" | "jahre"
>;

export const LEERER_CHANGE: ChangeWerte = {
  titel: "",
  beschreibung: "",
  investition: 0,
  betriebJahr: 0,
  personentage: 0,
  zentraleInfra: false,
  abteilungsuebergreifend: false,
  ticketsMonat: 0,
  minutenProTicket: 0,
  stundensatz: 45,
  jahre: 2,
};

/** Beispiel aus dem Konzept: Self-Service-Portal für Passwort-Resets. */
export const BEISPIEL_CHANGE: ChangeWerte = {
  titel: "Self-Service-Portal für Passwort-Resets",
  beschreibung: "Mitarbeitende setzen ihr Passwort nach MFA-Prüfung selbst zurück. Entlastet den 1st Level.",
  investition: 8000,
  betriebJahr: 2000,
  personentage: 6,
  zentraleInfra: true,
  abteilungsuebergreifend: false,
  ticketsMonat: 120,
  minutenProTicket: 15,
  stundensatz: 45,
  jahre: 2,
};

export function Kriterien({ c }: { c: Pick<Change, "investition" | "personentage" | "zentraleInfra" | "abteilungsuebergreifend"> }) {
  const k = groessereAenderungKriterien(c);
  const groesser = k.some((x) => x.erfuellt);
  return (
    <div className="space-y-1.5">
      {k.map((x) => (
        <div key={x.label} className={cn("flex items-center gap-2 text-sm", !x.erfuellt && "text-muted-foreground")}>
          {x.erfuellt ? <CheckCircle2Icon className="size-4 text-primary" /> : <CircleIcon className="size-4" />}
          {x.label}
        </div>
      ))}
      <div className={cn("mt-2 rounded-md px-2 py-1 text-xs font-medium", groesser ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground")}>
        {groesser ? "Größere Änderung → Wirtschaftlichkeitsprüfung und CAB (mind. ein Kriterium erfüllt)" : "Keine größere Änderung → 2nd Level setzt direkt um und testet"}
      </div>
    </div>
  );
}

export function Rechnung({ c }: { c: Parameters<typeof berechneWirtschaftlichkeit>[0] }) {
  const r = berechneWirtschaftlichkeit(c);
  const zeilen: [string, string, string][] = [
    ["Jährliche Ersparnis", `${c.ticketsMonat} × ${(c.minutenProTicket / 60).toLocaleString("de-DE")} h × ${euro(c.stundensatz)} × 12`, euro(r.jahresErsparnis)],
    [`TCO (${c.jahre} Jahre)`, `${euro(c.investition)} + ${c.jahre} × ${euro(c.betriebJahr)}`, euro(r.tco)],
    [`Nutzen (${c.jahre} Jahre)`, `${c.jahre} × ${euro(r.jahresErsparnis)}`, euro(r.nutzen)],
    ["ROI", `(${euro(r.nutzen)} − ${euro(r.tco)}) ÷ ${euro(r.tco)}`, prozent(r.roi * 100, 0)],
    [
      "Amortisation",
      `${euro(c.investition)} ÷ (${euro(r.jahresErsparnis)} − ${euro(c.betriebJahr)}) × 12`,
      Number.isFinite(r.amortisationMonate) ? `${r.amortisationMonate.toLocaleString("de-DE", { maximumFractionDigits: 1 })} Monate` : "nie",
    ],
  ];
  return (
    <div className="space-y-2">
      <div className="divide-y rounded-lg border text-sm">
        {zeilen.map(([l, f, w]) => (
          <div key={l} className="px-3 py-2">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-medium">{l}</span>
              <span className="font-semibold tabular-nums">{w}</span>
            </div>
            <div className="text-xs text-muted-foreground">{f}</div>
          </div>
        ))}
      </div>
      <div className={cn("rounded-md px-3 py-2 text-sm font-medium", r.wirtschaftlich ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" : "bg-red-500/10 text-red-700 dark:text-red-400")}>
        {r.wirtschaftlich ? "Wirtschaftlich: Die Investition rechnet sich im Betrachtungszeitraum." : "Nicht wirtschaftlich: Nutzen deckt die Kosten nicht."}
      </div>
    </div>
  );
}

function Zahl({ label, wert, set, einheit }: { label: string; wert: number; set: (n: number) => void; einheit?: string }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">
        {label}
        {einheit && <span className="text-muted-foreground"> ({einheit})</span>}
      </Label>
      <Input type="number" min={0} value={wert} onChange={(e) => set(Number(e.target.value))} />
    </div>
  );
}

export function ChangeFormular({ start, knopf, onSpeichern, laeuft }: { start: ChangeWerte; knopf: string; onSpeichern: (w: ChangeWerte) => void; laeuft?: boolean }) {
  const [w, setW] = useState(start);
  const set = <K extends keyof ChangeWerte>(k: K) => (v: ChangeWerte[K]) => setW((x) => ({ ...x, [k]: v }));
  return (
    <form
      className="grid gap-6 lg:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        onSpeichern(w);
      }}
    >
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label className="text-xs">Titel</Label>
          <Input value={w.titel} onChange={(e) => set("titel")(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Beschreibung</Label>
          <Textarea rows={3} value={w.beschreibung} onChange={(e) => set("beschreibung")(e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Zahl label="Investition" einheit="€" wert={w.investition} set={set("investition")} />
          <Zahl label="Aufwand" einheit="Personentage" wert={w.personentage} set={set("personentage")} />
        </div>
        <div className="flex flex-col gap-3 rounded-lg border p-3">
          <label className="flex items-center justify-between gap-2 text-sm">
            Eingriff in zentrale Infrastruktur
            <Switch checked={w.zentraleInfra} onCheckedChange={set("zentraleInfra")} />
          </label>
          <label className="flex items-center justify-between gap-2 text-sm">
            Abteilungsübergreifender Prozess
            <Switch checked={w.abteilungsuebergreifend} onCheckedChange={set("abteilungsuebergreifend")} />
          </label>
        </div>
        <Kriterien c={w} />
      </div>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Zahl label="Betrieb pro Jahr" einheit="€" wert={w.betriebJahr} set={set("betriebJahr")} />
          <Zahl label="Betrachtung" einheit="Jahre" wert={w.jahre} set={set("jahre")} />
          <Zahl label="Betroffene Tickets" einheit="pro Monat" wert={w.ticketsMonat} set={set("ticketsMonat")} />
          <Zahl label="Aufwand je Ticket" einheit="Min." wert={w.minutenProTicket} set={set("minutenProTicket")} />
          <Zahl label="Stundensatz" einheit="€" wert={w.stundensatz} set={set("stundensatz")} />
        </div>
        <Rechnung c={w} />
        <div className="flex gap-2">
          <Button type="submit" disabled={!w.titel.trim() || laeuft}>
            {knopf}
          </Button>
          <Button type="button" variant="outline" onClick={() => setW(BEISPIEL_CHANGE)}>
            Beispiel aus dem Konzept
          </Button>
        </div>
      </div>
    </form>
  );
}
