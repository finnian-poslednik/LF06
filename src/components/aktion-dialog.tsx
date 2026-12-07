// Kleiner Dialog für Aktionen, die einen Text brauchen (Rückfrage, Eskalationsgrund, Prüfnotiz …).
import { useState, type ReactNode } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

export function AktionDialog({
  trigger,
  titel,
  beschreibung,
  label = "Text",
  platzhalter,
  vorgabe = "",
  knopf = "Senden",
  extra,
  onSenden,
  laeuft,
}: {
  trigger: ReactNode;
  titel: string;
  beschreibung?: ReactNode;
  label?: string;
  platzhalter?: string;
  vorgabe?: string;
  knopf?: string;
  extra?: ReactNode;
  onSenden: (text: string) => Promise<unknown> | void;
  laeuft?: boolean;
}) {
  const [offen, setOffen] = useState(false);
  const [text, setText] = useState(vorgabe);
  return (
    <Dialog
      open={offen}
      onOpenChange={(o) => {
        setOffen(o);
        if (o) setText(vorgabe);
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{titel}</DialogTitle>
          {beschreibung && <DialogDescription>{beschreibung}</DialogDescription>}
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await onSenden(text);
              setOffen(false);
            } catch {
              /* Toast zeigt den Fehler */
            }
          }}
        >
          {extra}
          <div className="space-y-2">
            <Label>{label}</Label>
            <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={platzhalter} rows={5} autoFocus />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={!text.trim() || laeuft}>
              {knopf}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
