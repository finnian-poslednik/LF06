// Wissensdatenbank: Grundlage für RAG. Die KI nutzt nur freigegebene Artikel mit verantwortlicher Person.
import { useState } from "react";
import { BadgeCheckIcon, BotIcon, PlusIcon, SearchIcon, Trash2Icon } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Leer, Seitenkopf } from "@/components/bausteine";
import { Markdown } from "@/components/markdown";
import { api, useAktion, useWissen } from "@/lib/api";
import { useRolle } from "@/lib/rolle";
import { datumZeit } from "@/lib/format";
import { cn } from "@/lib/utils";
import { KATEGORIEN } from "@shared/config";
import type { WissensArtikel } from "@shared/types";

function Editor({ a, darf }: { a: WissensArtikel; darf: boolean }) {
  const [w, setW] = useState(a);
  const [bearbeiten, setBearbeiten] = useState(a.status === "entwurf" && darf);
  const speichern = useAktion(() => api(`/wissen/${a.id}`, { method: "PUT", body: w }), "Gespeichert");
  const freigeben = useAktion(() => api(`/wissen/${a.id}`, { method: "PUT", body: w }).then(() => api(`/wissen/${a.id}/freigeben`, { body: {} })), "Freigegeben – die KI nutzt den Artikel ab jetzt");
  const loeschen = useAktion(() => api(`/wissen/${a.id}`, { method: "DELETE" }), "Entwurf gelöscht");

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm text-muted-foreground">{a.schluessel}</span>
          {a.titel}
          {a.status === "freigegeben" ? <Badge className="bg-emerald-600 text-white">freigegeben</Badge> : <Badge variant="outline">Entwurf</Badge>}
          {a.quelleTicketId && <Badge variant="outline" className="gap-1"><BotIcon className="size-3" />aus Ticket gelernt</Badge>}
        </CardTitle>
        <CardDescription>
          {a.kategorie} · verantwortlich: {a.verantwortlich || "– (fehlt)"} · geändert {datumZeit(a.updatedAt)}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {bearbeiten ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs">Titel</Label>
                <Input value={w.titel} onChange={(e) => setW({ ...w, titel: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Kategorie</Label>
                <Select value={w.kategorie} onValueChange={(v) => setW({ ...w, kategorie: v as WissensArtikel["kategorie"] })}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>{KATEGORIEN.map((k) => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Verantwortlich (Pflicht für Freigabe)</Label>
                <Input value={w.verantwortlich} onChange={(e) => setW({ ...w, verantwortlich: e.target.value })} placeholder="z. B. Team Netzwerk" />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs">Schlagworte</Label>
                <Input value={w.schlagworte} onChange={(e) => setW({ ...w, schlagworte: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Inhalt (Markdown)</Label>
              <Textarea rows={12} value={w.inhalt} onChange={(e) => setW({ ...w, inhalt: e.target.value })} className="font-mono text-xs" />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => speichern.mutate()} disabled={speichern.isPending}>Speichern</Button>
              {a.status === "entwurf" && (
                <>
                  <Button onClick={() => freigeben.mutate()} disabled={freigeben.isPending || !w.verantwortlich.trim()}>
                    <BadgeCheckIcon /> Prüfen & freigeben
                  </Button>
                  <Button variant="ghost" onClick={() => confirm("Entwurf löschen?") && loeschen.mutate()}>
                    <Trash2Icon /> Löschen
                  </Button>
                </>
              )}
              {a.status === "freigegeben" && <Button variant="ghost" onClick={() => setBearbeiten(false)}>Fertig</Button>}
            </div>
          </>
        ) : (
          <>
            <Markdown className="prose-sm">{a.inhalt}</Markdown>
            {darf && <Button variant="outline" size="sm" onClick={() => setBearbeiten(true)}>Bearbeiten</Button>}
          </>
        )}
      </CardContent>
    </Card>
  );
}

export default function Wissen() {
  const { rolle } = useRolle();
  const { data } = useWissen();
  const [suche, setSuche] = useState("");
  const [aktiv, setAktiv] = useState<number | null>(null);
  const darf = ["first", "second", "third", "service_management"].includes(rolle);
  const neu = useAktion(() => api<{ id: number }>("/wissen", { body: { titel: "Neuer Artikel", kategorie: "Sonstiges" } }).then((r) => setAktiv(r.id)));

  const q = suche.toLowerCase();
  const liste = (data ?? []).filter((a) => !q || `${a.schluessel} ${a.titel} ${a.schlagworte} ${a.inhalt}`.toLowerCase().includes(q));
  const gewaehlt = liste.find((a) => a.id === aktiv) ?? liste[0];
  const entwuerfe = data?.filter((a) => a.status === "entwurf").length ?? 0;

  return (
    <>
      <Seitenkopf
        titel="Wissensdatenbank"
        text="Quelle für die KI (RAG): Nur freigegebene Artikel mit verantwortlicher Person werden verwendet. Neue Lösungen aus dem 2nd/3rd Level kommen als KI-Entwurf hierher und werden vor der Freigabe geprüft."
        rechts={darf && <Button onClick={() => neu.mutate()}><PlusIcon /> Neuer Artikel</Button>}
      />
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <div className="space-y-3">
          <div className="relative">
            <SearchIcon className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
            <Input className="pl-8" placeholder="Suchen…" value={suche} onChange={(e) => setSuche(e.target.value)} />
          </div>
          {entwuerfe > 0 && <p className="text-xs text-amber-600">{entwuerfe} Entwurf/Entwürfe warten auf Prüfung.</p>}
          <div className="space-y-1">
            {liste.map((a) => (
              <button
                key={a.id}
                onClick={() => setAktiv(a.id)}
                className={cn("w-full rounded-lg border px-3 py-2 text-left text-sm transition-colors hover:bg-muted/50", gewaehlt?.id === a.id && "border-primary bg-muted/50")}
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-muted-foreground">{a.schluessel}</span>
                  {a.status === "entwurf" && <Badge variant="outline" className="h-4 px-1 text-[10px]">Entwurf</Badge>}
                </div>
                <div className="truncate font-medium">{a.titel}</div>
              </button>
            ))}
          </div>
        </div>
        {gewaehlt ? <Editor key={`${gewaehlt.id}-${gewaehlt.updatedAt}`} a={gewaehlt} darf={darf} /> : <Leer text="Kein Artikel gefunden." />}
      </div>
    </>
  );
}
