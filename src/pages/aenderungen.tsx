// EPK 3: Liste der Änderungsanträge
import { useState } from "react";
import { useNavigate } from "react-router";
import { GitPullRequestArrowIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Leer, Seitenkopf } from "@/components/bausteine";
import { ChangeFormular, LEERER_CHANGE } from "@/components/change-formular";
import { ChangeStatusBadge } from "@/pages/aenderung";
import { api, useAktion, useChanges } from "@/lib/api";
import { useRolle } from "@/lib/rolle";
import { euro, prozent } from "@/lib/format";
import type { Change } from "@shared/types";

const AUFGABE: Record<string, (c: Change) => boolean> = {
  controlling: (c) => c.status === "pruefung" && !c.wirtschaftBewertet,
  architektur: (c) => c.status === "pruefung" && !c.risikoBewertet,
  cab: (c) => c.status === "pruefung" && c.wirtschaftBewertet && c.risikoBewertet,
  second: (c) => ["entwurf", "nachbesserung", "genehmigt", "test_fehlgeschlagen", "getestet"].includes(c.status),
  third: (c) => ["entwurf", "nachbesserung", "genehmigt", "test_fehlgeschlagen", "getestet"].includes(c.status),
};

export default function Aenderungen() {
  const { rolle } = useRolle();
  const navigate = useNavigate();
  const { data } = useChanges();
  const [offen, setOffen] = useState(false);
  const anlegen = useAktion(
    (w: Record<string, unknown>) =>
      api<{ change: Change }>("/changes", { body: w }).then((r) => {
        setOffen(false);
        navigate(`/aenderungen/${r.change.id}`);
      }),
    "Änderungsantrag angelegt"
  );
  const darfAnlegen = rolle === "second" || rolle === "third";

  return (
    <>
      <Seitenkopf
        titel="Änderungen · Change Advisory Board"
        text="EPK 3: Größere Änderungen (> 5.000 €, > 5 Personentage, zentrale Infrastruktur oder abteilungsübergreifender Prozess) werden parallel von Controlling und Architektur/Sicherheit/Datenschutz geprüft. Erst dann entscheidet das CAB."
        rechts={
          darfAnlegen && (
            <Dialog open={offen} onOpenChange={setOffen}>
              <DialogTrigger asChild>
                <Button><PlusIcon /> Neuer Antrag</Button>
              </DialogTrigger>
              <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
                <DialogHeader>
                  <DialogTitle>Änderungsantrag erstellen</DialogTitle>
                  <DialogDescription>Kriterien und Wirtschaftlichkeit werden live berechnet.</DialogDescription>
                </DialogHeader>
                <ChangeFormular start={LEERER_CHANGE} knopf="Antrag anlegen" laeuft={anlegen.isPending} onSpeichern={(w) => anlegen.mutate(w)} />
              </DialogContent>
            </Dialog>
          )
        }
      />
      {!data?.length ? (
        <Leer text="Keine Änderungsanträge." icon={<GitPullRequestArrowIcon className="size-6" />} />
      ) : (
        <div className="rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-24">Nr.</TableHead>
                <TableHead>Änderung</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Prüfungen</TableHead>
                <TableHead className="text-right">TCO</TableHead>
                <TableHead className="text-right">ROI</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((c) => (
                <TableRow key={c.id} data-tour={`change-${c.id}`} className="cursor-pointer" onClick={() => navigate(`/aenderungen/${c.id}`)}>
                  <TableCell className="font-mono text-xs text-muted-foreground">{c.nummer}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2 font-medium">
                      {c.titel}
                      {AUFGABE[rolle]?.(c) && <Badge className="bg-primary">Ihre Aufgabe</Badge>}
                    </div>
                  </TableCell>
                  <TableCell><ChangeStatusBadge status={c.status} /></TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {c.status === "pruefung" ? (
                      <>Wirtschaft {c.wirtschaftBewertet ? "✓" : "…"} · Risiko {c.risikoBewertet ? "✓" : "…"}</>
                    ) : (
                      "–"
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{euro(c.rechnung.tco)}</TableCell>
                  <TableCell className="text-right tabular-nums">{prozent(c.rechnung.roi * 100, 0)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
