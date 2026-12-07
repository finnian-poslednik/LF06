// EPK 4: SLA-Überwachung – Warnung bei 75 % der Lösungszeit an die Teamleitung (hierarchische Eskalation).
import { useNavigate } from "react-router";
import { AlertTriangleIcon, BellRingIcon, XCircleIcon } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Kennzahl, Leer, PrioBadge, Seitenkopf, SlaBalken, StatusBadge } from "@/components/bausteine";
import { useMeta, useSla } from "@/lib/api";
import { datumZeit } from "@/lib/format";
import { PRIORITAETEN } from "@shared/config";

export default function Sla() {
  const navigate = useNavigate();
  const { data: meta } = useMeta();
  const { data } = useSla();
  const jetzt = meta?.jetzt ?? Date.now();
  const offen = data?.offen ?? [];
  const warn = offen.filter((t) => t.sla.loesung.zustand === "warnung");
  const verletzt = offen.filter((t) => t.sla.loesung.zustand === "verletzt");

  return (
    <>
      <Seitenkopf
        titel="SLA-Monitor"
        text="Das System überwacht alle offenen Tickets. Ab 75 % der Lösungszeit erhält die Teamleitung eine Warnung und passt Priorität oder Ressourcen an. Tipp: Mit der Demo-Uhr oben rechts die Zeit vorspulen."
      />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kennzahl titel="Überwacht" wert={offen.length} unter="offen, nicht gelöst" />
        <Kennzahl titel="Warnschwelle ≥ 75 %" wert={warn.length} icon={<AlertTriangleIcon className="size-4 text-amber-500" />} />
        <Kennzahl titel="Lösungszeit verletzt" wert={verletzt.length} icon={<XCircleIcon className="size-4 text-red-600" />} ok={verletzt.length === 0} />
        <Kennzahl titel="Ohne Maßnahme" wert={offen.filter((t) => t.warnedAt && !t.massnahme).length} unter="Teamleitung muss handeln" />
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Prioritätsmatrix</CardTitle>
              <CardDescription>Zeiten gelten in der Servicezeit Mo–Fr 8–17 Uhr.</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Priorität</TableHead>
                    <TableHead>Bedeutung</TableHead>
                    <TableHead>Reaktion</TableHead>
                    <TableHead>Lösung</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {Object.entries(PRIORITAETEN).map(([k, p]) => (
                    <TableRow key={k}>
                      <TableCell><PrioBadge prio={k as keyof typeof PRIORITAETEN} /></TableCell>
                      <TableCell>{p.bedeutung}</TableCell>
                      <TableCell>{p.reaktionText}</TableCell>
                      <TableCell>{p.loesungText}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
          {!offen.length ? (
            <Leer text="Keine offenen Tickets." />
          ) : (
            <div className="rounded-xl border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Ticket</TableHead>
                    <TableHead>Prio</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-44">Reaktion</TableHead>
                    <TableHead className="w-44">Lösung</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {offen.map((t) => (
                    <TableRow key={t.id} data-tour={`ticket-${t.id}`} className="cursor-pointer" onClick={() => navigate(`/tickets/${t.id}`)}>
                      <TableCell className="max-w-xs">
                        <div className="truncate font-medium">{t.titel}</div>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          {t.nummer}
                          {t.warnedAt && !t.massnahme && <Badge className="h-4 bg-amber-500 px-1 text-[10px] text-white">Maßnahme offen</Badge>}
                          {t.massnahme && <Badge variant="outline" className="h-4 px-1 text-[10px]">Maßnahme ✓</Badge>}
                        </div>
                      </TableCell>
                      <TableCell><PrioBadge prio={t.sla.prioritaet} vorlaeufig={t.sla.vorlaeufig} /></TableCell>
                      <TableCell><StatusBadge ticket={t} /></TableCell>
                      <TableCell><SlaBalken uhr={t.sla.reaktion} jetzt={jetzt} kompakt /></TableCell>
                      <TableCell><SlaBalken uhr={t.sla.loesung} jetzt={jetzt} kompakt /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><BellRingIcon className="size-4" /> Meldungen an die Teamleitung</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {!data?.meldungen.length && <p className="text-sm text-muted-foreground">Keine Meldungen.</p>}
            {data?.meldungen.map((m) => (
              <button key={m.id} onClick={() => navigate(`/tickets/${m.ticketId}`)} className="block w-full rounded-lg border p-3 text-left text-sm hover:bg-muted/50">
                <div className="flex items-center gap-2 font-medium">
                  {m.typ === "sla_verletzt" ? <XCircleIcon className="size-4 text-red-600" /> : <AlertTriangleIcon className="size-4 text-amber-500" />}
                  {m.nummer}
                  <span className="ml-auto text-xs font-normal text-muted-foreground">{datumZeit(m.at)}</span>
                </div>
                <div className="mt-1 line-clamp-2 text-xs text-muted-foreground">{m.text}</div>
              </button>
            ))}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
