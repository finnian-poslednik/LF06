// Monatlicher SLA-Report (Kapitel 2): KPIs, Level-Verteilung, KI-Kennzahlen, Maßnahmenplan und Folgen.
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ReferenceLine, XAxis, YAxis } from "recharts";
import { AlertOctagonIcon, ClipboardListIcon } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Kennzahl, Seitenkopf } from "@/components/bausteine";
import { api, useAktion, useBerichte } from "@/lib/api";
import { useRolle } from "@/lib/rolle";
import { prozent } from "@/lib/format";
import { KI_ZIELE, KPI_ZIELE } from "@shared/config";

const KPI_CHART: ChartConfig = {
  reaktion: { label: "Reaktionszeit", color: "#3b82f6" },
  loesung: { label: "Lösungszeit", color: "#10b981" },
  fcr: { label: "Erstlösungsquote", color: "#f59e0b" },
};
const LEVEL_CHART: ChartConfig = {
  ist: { label: "Ist", color: "#3b82f6" },
  ziel: { label: "Ziel", color: "#94a3b8" },
};

function Massnahmenplan({ monat, text }: { monat: string; text: string | null }) {
  const { rolle } = useRolle();
  const [wert, setWert] = useState(text ?? "");
  const speichern = useAktion(() => api(`/berichte/${monat}/massnahmen`, { method: "PUT", body: { text: wert } }), "Maßnahmenplan gespeichert");
  if (rolle !== "service_management")
    return <p className="whitespace-pre-wrap text-sm">{text ?? <span className="text-muted-foreground">Noch kein Maßnahmenplan – Service Management erstellt ihn.</span>}</p>;
  return (
    <div className="space-y-2">
      <Textarea data-tour="massnahmenplan" rows={4} value={wert} onChange={(e) => setWert(e.target.value)} placeholder="Ursache, Maßnahme, Verantwortung, Termin…" />
      <Button size="sm" data-tour="massnahmenplan-speichern" disabled={speichern.isPending} onClick={() => speichern.mutate()}>Speichern</Button>
    </div>
  );
}

export default function Berichte() {
  const { data } = useBerichte();
  const [auswahl, setAuswahl] = useState<string | null>(null);
  if (!data) return null;
  const abgeschlossen = data.filter((r) => !r.laufend);
  const r = data.find((x) => x.monat === auswahl) ?? abgeschlossen.at(-1) ?? data.at(-1)!;
  const verlauf = data.map((x) => ({ monat: x.label.split(" ")[0], reaktion: x.reaktion.wert, loesung: x.loesung.wert, fcr: x.fcr.wert }));
  const level = r.level.map((l) => ({ level: `${l.level}. Level`, ist: l.anteil ?? 0, ziel: l.ziel }));

  return (
    <>
      <Seitenkopf
        titel="SLA-Report & KPIs"
        text="Monatlicher Bericht des Service Managements. Wird ein Ziel verfehlt, ist ein Maßnahmenplan nötig; bei zwei verfehlten Monaten in Folge greift die vereinbarte Folge (z. B. Gutschrift)."
        rechts={
          <Tabs value={r.monat} onValueChange={setAuswahl}>
            <TabsList>
              {data.map((x) => (
                <TabsTrigger key={x.monat} value={x.monat}>
                  {x.label}
                  {x.laufend && " (laufend)"}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        }
      />

      {r.folgeGreift.length > 0 && (
        <Alert variant="destructive" className="mb-4">
          <AlertOctagonIcon />
          <AlertTitle>Zweiter verfehlter Monat in Folge: {r.folgeGreift.join(", ")}</AlertTitle>
          <AlertDescription>Die im SLA vereinbarte Folge greift – z. B. eine Gutschrift für den Fachbereich.</AlertDescription>
        </Alert>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kennzahl titel="Einhaltung Reaktionszeit" wert={prozent(r.reaktion.wert)} ziel={`≥ ${KPI_ZIELE.reaktion} %`} unter={`${r.reaktion.zaehler} / ${r.reaktion.nenner}`} ok={r.reaktion.erfuellt} />
        <Kennzahl titel="Einhaltung Lösungszeit" wert={prozent(r.loesung.wert)} ziel={`≥ ${KPI_ZIELE.loesung} %`} unter={`${r.loesung.zaehler} / ${r.loesung.nenner}`} ok={r.loesung.erfuellt} />
        <Kennzahl titel="Lösungszeit P1" wert={prozent(r.loesungP1.wert)} ziel={`≥ ${KPI_ZIELE.loesungP1} %`} unter={`${r.loesungP1.zaehler} / ${r.loesungP1.nenner}`} ok={r.loesungP1.erfuellt} />
        <Kennzahl titel="Erstlösungsquote" wert={prozent(r.fcr.wert)} ziel={`≥ ${KPI_ZIELE.fcr} %`} unter={`${r.fcr.zaehler} / ${r.fcr.nenner}`} ok={r.fcr.erfuellt} />
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">KPI-Verlauf</CardTitle>
            <CardDescription>Erfüllungsgrad in % je Monat</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={KPI_CHART} className="h-64 w-full">
              <BarChart data={verlauf}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="monat" tickLine={false} axisLine={false} />
                <YAxis domain={[0, 100]} tickLine={false} axisLine={false} width={32} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <ChartLegend content={<ChartLegendContent />} />
                <Bar dataKey="reaktion" fill="var(--color-reaktion)" radius={4} />
                <Bar dataKey="loesung" fill="var(--color-loesung)" radius={4} />
                <Bar dataKey="fcr" fill="var(--color-fcr)" radius={4} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Gelöst nach Level · {r.label}</CardTitle>
            <CardDescription>Ziel 70 % / 22 % / 8 %</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={LEVEL_CHART} className="h-64 w-full">
              <BarChart data={level}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="level" tickLine={false} axisLine={false} />
                <YAxis domain={[0, 100]} tickLine={false} axisLine={false} width={32} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <ChartLegend content={<ChartLegendContent />} />
                <ReferenceLine y={0} />
                <Bar dataKey="ist" fill="var(--color-ist)" radius={4} />
                <Bar dataKey="ziel" fill="var(--color-ziel)" radius={4} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Begleitkennzahlen · {r.label}</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 text-sm">
            <div className="text-muted-foreground">Tickets eingegangen</div><div className="text-right font-medium">{r.tickets}</div>
            <div className="text-muted-foreground">Wiederöffnungsquote</div><div className="text-right font-medium">{prozent(r.wiedereroeffnung.wert)}</div>
            <div className="text-muted-foreground">KI-Vorschläge</div><div className="text-right font-medium">{r.ki.vorschlaege}</div>
            <div className="text-muted-foreground">davon unverändert übernommen</div><div className="text-right font-medium">{prozent(r.ki.unveraendert)}</div>
            <div className="text-muted-foreground">automatisch beantwortet</div><div className="text-right font-medium">{r.ki.auto}</div>
            <div className="text-muted-foreground">Fehlerquote Stichprobe (Ziel &lt; {KI_ZIELE.fehlerAuto} %)</div><div className="text-right font-medium">{prozent(r.ki.stichprobenFehler)}</div>
          </CardContent>
        </Card>
        <Card className={r.verfehlt.length ? "border-amber-500/50" : ""}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><ClipboardListIcon className="size-4" /> Maßnahmenplan · {r.label}</CardTitle>
            <CardDescription>
              {r.verfehlt.length ? (
                <span className="flex flex-wrap gap-1">Verfehlt: {r.verfehlt.map((v) => <Badge key={v} variant="destructive">{v}</Badge>)}</span>
              ) : (
                "Alle Ziele erreicht – kein Maßnahmenplan nötig."
              )}
            </CardDescription>
          </CardHeader>
          {r.verfehlt.length > 0 && (
            <CardContent>
              <Massnahmenplan key={r.monat} monat={r.monat} text={r.massnahmenplan} />
            </CardContent>
          )}
        </Card>
      </div>
    </>
  );
}
