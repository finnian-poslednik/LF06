// EPK 1–5 als lesbare Prozessketten mit Live-Zahlen aus dem System.
import type { ReactNode } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Seitenkopf } from "@/components/bausteine";
import { useProzesse } from "@/lib/api";
import { cn } from "@/lib/utils";

type Schritt =
  | { e: string; n?: number } // Ereignis
  | { f: string; org?: string; n?: number } // Funktion
  | { k: "XOR" | "UND" | "ODER"; zweige: Schritt[][] } // Konnektor mit Zweigen
  | { w: string }; // Prozesswegweiser

function Zahl({ n }: { n?: number }) {
  if (n == null) return null;
  return <Badge className={cn("ml-auto h-5 px-1.5 tabular-nums", n > 0 ? "bg-primary" : "bg-muted text-muted-foreground")}>{n}</Badge>;
}

function Kette({ schritte }: { schritte: Schritt[] }) {
  return (
    <div className="flex flex-col items-stretch gap-1.5">
      {schritte.map((s, i) => {
        let el: ReactNode;
        if ("e" in s)
          el = (
            <div className="flex items-center gap-2 rounded-md border border-rose-400/50 bg-rose-500/10 px-3 py-1.5 text-xs [clip-path:polygon(8px_0,calc(100%-8px)_0,100%_50%,calc(100%-8px)_100%,8px_100%,0_50%)]">
              <span className="pl-1">{s.e}</span>
              <Zahl n={s.n} />
            </div>
          );
        else if ("f" in s)
          el = (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/50 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium">
              <span>{s.f}</span>
              {s.org && <span className="font-normal text-muted-foreground">· {s.org}</span>}
              <Zahl n={s.n} />
            </div>
          );
        else if ("w" in s)
          el = <div className="rounded-md border border-dashed border-sky-500/60 bg-sky-500/10 px-3 py-1.5 text-xs">↗ {s.w}</div>;
        else
          el = (
            <div className="rounded-lg border border-dashed p-2">
              <div className="mx-auto mb-2 flex size-8 items-center justify-center rounded-full border-2 border-foreground/40 text-[10px] font-bold">{s.k}</div>
              <div className={cn("grid gap-2", s.zweige.length === 2 ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-3")}>
                {s.zweige.map((z, j) => (
                  <Kette key={j} schritte={z} />
                ))}
              </div>
            </div>
          );
        return (
          <div key={i} className="flex flex-col items-stretch">
            {i > 0 && <div className="mx-auto mb-1.5 h-2 w-px bg-foreground/30" />}
            {el}
          </div>
        );
      })}
    </div>
  );
}

export default function Prozesse() {
  const { data: p } = useProzesse();
  if (!p) return null;
  const { epk1, epk2, epk3, epk4, epk5 } = p;

  const EPKS: { titel: string; text: string; schritte: Schritt[] }[] = [
    {
      titel: "EPK 1 · Serviceanfrage bearbeiten",
      text: "Hauptprozess im 1st Level mit Prozesswegweisern zu EPK 2 und 3.",
      schritte: [
        { e: "Serviceanfrage ist eingegangen", n: epk1.neu },
        { f: "Ticket erfassen und Eingang bestätigen", org: "Ticketsystem" },
        { f: "Kategorisieren und priorisieren", org: "1st Level" },
        { k: "XOR", zweige: [[{ e: "Angaben fehlen" }, { f: "Nachfragen", n: epk1.rueckfrage }], [{ e: "Angaben vollständig", n: epk1.offen }]] },
        { f: "Lösung suchen", org: "1st Level" },
        {
          k: "XOR",
          zweige: [
            [{ e: "Lösung ≤ 30 Min. möglich" }],
            [{ e: "Mehr Aufwand / Fachwissen" }, { w: "EPK 2", }, { e: "Lösung vom Fachteam liegt vor", n: epk1.loesung_2nd }],
          ],
        },
        { f: "Lösung bereitstellen und mit Person prüfen", n: epk1.loesung_bereit },
        { k: "XOR", zweige: [[{ e: "Lösung ist bestätigt" }, { f: "Ticket schließen" }, { e: "Ticket ist abgeschlossen", n: epk1.geschlossen_heute }], [{ e: "Lösung nicht ausreichend" }, { w: "zurück zu „Lösung suchen“" }]] },
      ],
    },
    {
      titel: "EPK 2 · Eskalation 2nd/3rd Level",
      text: "Funktionale Eskalation, wenn das 1st Level nicht in 30 Minuten lösen kann.",
      schritte: [
        { e: "Ticket ist eskaliert", n: epk2.level2 + epk2.level3 + epk2.change },
        { f: "Ursache analysieren", org: "2nd Level", n: epk2.level2 },
        { k: "XOR", zweige: [[{ e: "Spezialwissen nötig" }, { f: "Analysieren", org: "3rd Level", n: epk2.level3 }], [{ e: "Größere Änderung nötig" }, { w: "EPK 3", }], [{ e: "Lösung im 2nd Level" }]] },
        { f: "Ergebnis dokumentieren, an 1st Level zurückgeben" },
        { e: "Lösung vom Fachteam liegt vor" },
      ],
    },
    {
      titel: "EPK 3 · Größere Änderung (CAB)",
      text: "> 5.000 €, > 5 PT, zentrale Infrastruktur oder abteilungsübergreifend.",
      schritte: [
        { e: "Änderungsantrag liegt vor", n: epk3.entwurf + epk3.nachbesserung },
        { k: "UND", zweige: [[{ f: "Wirtschaftlichkeit prüfen", org: "Controlling" }, { e: "Wirtschaftlichkeit ist bewertet" }], [{ f: "Technik, Sicherheit, Datenschutz prüfen", org: "Architektur" }, { e: "Risiken sind bewertet" }]] },
        { f: "Über die Änderung entscheiden", org: "CAB", n: epk3.pruefung },
        {
          k: "XOR",
          zweige: [
            [{ e: "Genehmigt", n: epk3.genehmigt }, { f: "Planen und testen", n: epk3.test_fehlgeschlagen }, { f: "Ausrollen", n: epk3.getestet }, { e: "Umgesetzt", n: epk3.umgesetzt }],
            [{ e: "Nachbesserung", n: epk3.nachbesserung }],
            [{ e: "Abgelehnt", n: epk3.abgelehnt }],
          ],
        },
      ],
    },
    {
      titel: "EPK 4 · SLA überwachen",
      text: "Hierarchische Eskalation bei 75 % der Lösungszeit.",
      schritte: [
        { e: "Ticket ist offen", n: epk4.ueberwacht },
        { f: "Lösungszeit überwachen", org: "Ticketsystem" },
        { k: "XOR", zweige: [[{ e: "< 75 % verbraucht" }], [{ e: "75 % erreicht", n: epk4.warnung }, { f: "Teamleitung informieren" }, { f: "Priorität / Ressourcen anpassen", org: "Teamleitung" }]] },
        { k: "XOR", zweige: [[{ e: "Ticket rechtzeitig gelöst" }], [{ e: "Lösungszeit verletzt", n: epk4.verletzt }, { f: "Person informieren, im Report erfassen" }]] },
      ],
    },
    {
      titel: "EPK 5 · KI-Unterstützung",
      text: "Gemini über Middleware mit RAG und Regelwerk.",
      schritte: [
        { e: "Ticket ist eingegangen" },
        { f: "Daten minimieren, Wissen suchen, Gemini fragen", org: "Middleware", n: epk5.ausstehend },
        { f: "Ausgabe prüfen (JSON, Quellen, Regeln)" },
        { k: "XOR", zweige: [[{ e: "Regel erlaubt Automatik" }, { f: "Antwort senden mit KI-Hinweis", n: epk5.auto }], [{ e: "Prüfung nötig" }, { f: "Entwurf prüfen", org: "1st Level", n: epk5.pruefung }]] },
        { e: "Antwort ist versendet" },
      ],
    },
  ];

  return (
    <>
      <Seitenkopf
        titel="Prozesse (EPK)"
        text="Die fünf ereignisgesteuerten Prozessketten aus dem Konzept. Die Zahlen zeigen live, wie viele Fälle gerade in welchem Schritt stehen."
        rechts={
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded border border-rose-400/50 bg-rose-500/10 px-2 py-0.5">Ereignis</span>
            <span className="rounded-xl border border-emerald-500/50 bg-emerald-500/10 px-2 py-0.5">Funktion</span>
            <span className="rounded-full border-2 border-foreground/40 px-2 py-0.5">Konnektor</span>
            <span className="rounded border border-dashed border-sky-500/60 bg-sky-500/10 px-2 py-0.5">Prozesswegweiser</span>
          </div>
        }
      />
      <div className="grid gap-6 lg:grid-cols-2">
        {EPKS.map((e) => (
          <Card key={e.titel}>
            <CardHeader>
              <CardTitle className="text-base">{e.titel}</CardTitle>
              <CardDescription>{e.text}</CardDescription>
            </CardHeader>
            <CardContent>
              <Kette schritte={e.schritte} />
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
