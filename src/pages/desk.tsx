// Arbeitsliste des Service Desks bzw. der Fachteams – sortiert nach verbrauchter Lösungszeit.
import { useState } from "react";
import { useNavigate } from "react-router";
import { InboxIcon } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Kennzahl, KiBadge, Leer, PrioBadge, Seitenkopf, SlaBalken, StatusBadge } from "@/components/bausteine";
import { useMeta, useTickets } from "@/lib/api";
import { useRolle } from "@/lib/rolle";
import { relativ } from "@/lib/format";
import type { Ticket } from "@shared/types";

const MEIN_LEVEL: Record<string, (t: Ticket) => boolean> = {
  first: (t) => t.level === 1 || t.status === "loesung_2nd",
  second: (t) => t.level === 2 && (t.status === "eskaliert" || t.status === "change"),
  third: (t) => t.level === 3 && (t.status === "eskaliert" || t.status === "change"),
};

export default function Desk() {
  const { rolle, person } = useRolle();
  const navigate = useNavigate();
  const { data: meta } = useMeta();
  const hatLevel = rolle in MEIN_LEVEL;
  const [tab, setTab] = useState(hatLevel ? "mein" : "alle");
  const { data: offen } = useTickets("offen", rolle, person);
  const { data: zu } = useTickets("geschlossen", rolle, person);
  const jetzt = meta?.jetzt ?? Date.now();

  const liste = (tab === "zu" ? zu : tab === "mein" && hatLevel ? offen?.filter(MEIN_LEVEL[rolle]) : offen) ?? [];
  const o = offen ?? [];
  const titel = rolle === "second" ? "2nd Level · Fachteams" : rolle === "third" ? "3rd Level" : "Service Desk";

  return (
    <>
      <Seitenkopf
        titel={titel}
        text="Dringendste zuerst: sortiert nach verbrauchter Lösungszeit. Die Uhren laufen nur in der Servicezeit (Mo–Fr 8–17 Uhr) und stehen, solange auf Angaben gewartet wird."
      />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kennzahl titel="Neu eingegangen" wert={o.filter((t) => t.status === "neu").length} unter="KI-Vorschlag liegt meist schon vor" />
        <Kennzahl titel="Im 1st Level" wert={o.filter((t) => t.level === 1 && t.status !== "loesung_bereit").length} unter="Ziel: 70 % hier lösen" />
        <Kennzahl titel="Eskaliert 2nd/3rd" wert={o.filter((t) => t.status === "eskaliert" || t.status === "change").length} />
        <Kennzahl titel="Über 75 % Lösungszeit" wert={o.filter((t) => t.sla.loesung.anteil >= 0.75 && t.status !== "loesung_bereit").length} unter="Teamleitung informiert" ok={o.every((t) => t.sla.loesung.zustand !== "verletzt")} />
      </div>
      <Tabs value={tab} onValueChange={setTab} className="mb-3">
        <TabsList>
          {hatLevel && <TabsTrigger value="mein">Mein Level</TabsTrigger>}
          <TabsTrigger value="alle">Alle offenen</TabsTrigger>
          <TabsTrigger value="zu">Abgeschlossen</TabsTrigger>
        </TabsList>
      </Tabs>
      {!liste.length ? (
        <Leer text="Keine Tickets in dieser Ansicht." icon={<InboxIcon className="size-6" />} />
      ) : (
        <div className="rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-20">Nr.</TableHead>
                <TableHead>Anfrage</TableHead>
                <TableHead>Prio</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-40">Lösungszeit</TableHead>
                <TableHead className="text-right">Eingang</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {liste.map((t) => (
                <TableRow key={t.id} data-tour={`ticket-${t.id}`} className="cursor-pointer" onClick={() => navigate(`/tickets/${t.id}`)}>
                  <TableCell className="font-mono text-xs text-muted-foreground">{t.nummer}</TableCell>
                  <TableCell className="max-w-md">
                    <div className="truncate font-medium">{t.titel}</div>
                    <div className="flex items-center gap-2 truncate text-xs text-muted-foreground">
                      {t.anfragende} · {t.kategorie ?? "nicht kategorisiert"}
                      <KiBadge ticket={t} />
                    </div>
                  </TableCell>
                  <TableCell>
                    <PrioBadge prio={t.sla.prioritaet} vorlaeufig={t.sla.vorlaeufig} />
                  </TableCell>
                  <TableCell>
                    <StatusBadge ticket={t} />
                  </TableCell>
                  <TableCell>
                    <SlaBalken uhr={t.sla.loesung} jetzt={jetzt} kompakt />
                  </TableCell>
                  <TableCell className="text-right text-xs text-muted-foreground">{relativ(t.createdAt, jetzt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
