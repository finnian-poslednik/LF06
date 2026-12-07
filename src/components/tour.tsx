// Interaktives Tutorial für die Präsentation: führt Schritt für Schritt durch das Konzept,
// erkennt selbst, was erledigt ist, und markiert das Element, das als Nächstes geklickt werden soll.
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import {
  ArrowLeftIcon,
  CheckIcon,
  ChevronDownIcon,
  GraduationCapIcon,
  Loader2Icon,
  MegaphoneIcon,
  MinusIcon,
  MousePointerClickIcon,
  RotateCcwIcon,
  XIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useMeta, useTourFakten, type TourFakten } from "@/lib/api";
import { useRolle } from "@/lib/rolle";
import { cn } from "@/lib/utils";
import { DEMO_ANWENDER, type Rolle } from "@shared/config";

// ---------------------------------------------------------------------------
// Zustand (localStorage, damit ein Neuladen der Seite die Tour nicht verliert)
// ---------------------------------------------------------------------------
type TourState = { startId: string; schritt: number; offen: boolean; minimiert: boolean; zurueck?: boolean };
const KEY = "servicedesk-tour";
let state: TourState = (() => {
  try {
    return { startId: "", schritt: 0, offen: true, minimiert: false, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return { startId: "", schritt: 0, offen: true, minimiert: false };
  }
})();
const hoerer = new Set<() => void>();
export function setTour(p: Partial<TourState>) {
  state = { ...state, ...p };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* ignorieren */
  }
  hoerer.forEach((h) => h());
}
const useTourState = () =>
  useSyncExternalStore(
    (cb) => {
      hoerer.add(cb);
      return () => hoerer.delete(cb);
    },
    () => state
  );

// ---------------------------------------------------------------------------
// Drehbuch
// ---------------------------------------------------------------------------
interface Ctx {
  rolle: Rolle;
  person: string;
  pfad: string;
  f: TourFakten;
}
interface Helfer {
  navigate: (p: string) => void;
  als: (r: Rolle, person?: string) => void;
}
interface TourSchritt {
  kapitel: string;
  titel: string;
  text: (c: Ctx) => ReactNode;
  /** Was man dabei erzählen kann (Bezug zum Konzept). */
  sagen?: string;
  /** data-tour-Ziele in Reihenfolge – das erste sichtbare wird markiert. */
  ziel?: (c: Ctx) => string[];
  /** Ohne Prüfung: Weiter-Knopf. */
  erledigt?: (c: Ctx) => boolean;
  hin?: { label: string; tun: (c: Ctx, h: Helfer) => void };
}

const B = ({ children }: { children: ReactNode }) => <b className="font-semibold text-foreground">{children}</b>;
const feldGefuellt = (tour: string) => !!(document.querySelector(`[data-tour="${tour}"]`) as HTMLInputElement | HTMLTextAreaElement | null)?.value?.trim();
const ERSTE = DEMO_ANWENDER[0].name;

const SCHRITTE: TourSchritt[] = [
  // --- Kapitel 1 -------------------------------------------------------------
  {
    kapitel: "Start",
    titel: "Willkommen zur Demo-Tour",
    text: () => (
      <>
        In etwa 10 Minuten durch das ganze Konzept: <B>Anfrage → 1st Level → SLA → Fachteam → CAB → Report → KI</B>. Die Tour merkt selbst, was du erledigt hast.
        <br />
        <span className="mt-2 inline-flex items-center gap-1">
          <span className="tour-ziel inline-block rounded px-1.5 text-xs">blau markiert</span> = hier klicken.
        </span>
      </>
    ),
    sagen: "Wir zeigen ein Ticketsystem, das unser Konzept umsetzt: drei Support-Level, ein SLA mit Prioritätsmatrix, fünf EPKs und KI-Unterstützung mit Gemini statt ChatGPT.",
    hin: { label: "Als Lena starten", tun: (_c, h) => (h.als("anwender", ERSTE), h.navigate("/portal")) },
  },
  {
    kapitel: "Anwenderin",
    titel: "Self-Service ausprobieren",
    text: () => (
      <>
        Im Tab <B>Hilfe finden</B> einen Vorschlag anklicken, z. B. „VPN: Zertifikat ungültig“, und absenden.
      </>
    ),
    sagen: "Bevor ein Ticket entsteht, hilft der Self-Service-Assistent. Er antwortet nur aus freigegebenen Wissensartikeln, nennt seine Quellen und sagt nach Art. 50 KI-Verordnung, dass er eine KI ist.",
    ziel: () => (feldGefuellt("selfservice") ? ["selfservice-senden"] : ["selfservice-vorschlag", "selfservice", "tab-hilfe"]),
    erledigt: (c) => c.f.selfservice,
    hin: { label: "Zum Portal", tun: (_c, h) => (h.als("anwender", ERSTE), h.navigate("/portal")) },
  },
  {
    kapitel: "Anwenderin",
    titel: "Ticket erstellen",
    text: () => (
      <>
        Tab <B>Neue Anfrage</B> → Beispiel <B>VPN verbindet nicht</B> → <B>Anfrage senden</B>.
      </>
    ),
    sagen: "Das ist das erste Beispiel aus dem Konzept. Damit startet EPK 1: Ticket erfassen und Eingang bestätigen – die automatische Bestätigung zählt aber nicht als Reaktion. Gleichzeitig ruft ein Webhook die KI-Middleware auf.",
    ziel: () => (feldGefuellt("ticket-titel") ? ["ticket-senden"] : ["beispiel-0", "tab-neu"]),
    erledigt: (c) => !!c.f.neu,
    hin: { label: "Zum Portal", tun: (_c, h) => (h.als("anwender", ERSTE), h.navigate("/portal")) },
  },
  // --- Kapitel 2 -------------------------------------------------------------
  {
    kapitel: "1st Level",
    titel: "Rolle wechseln: Service Desk",
    text: () => (
      <>
        Unten links bei <B>Angemeldet als</B> auf <B>1st Level · Service Desk</B> wechseln.
      </>
    ),
    sagen: "Jetzt sind wir der Service Desk – der einzige Ansprechpartner für alle. Ziel laut Konzept: 70 % der Tickets hier lösen.",
    ziel: () => ["rolle"],
    erledigt: (c) => c.rolle === "first",
    hin: { label: "Rolle wechseln", tun: (_c, h) => (h.als("first"), h.navigate("/desk")) },
  },
  {
    kapitel: "1st Level",
    titel: "Neues Ticket öffnen",
    text: (c) => (
      <>
        In der Liste dein Ticket <B>{c.f.neu?.nummer}</B> („{c.f.neu?.titel}“) anklicken.
      </>
    ),
    sagen: "Die Liste ist nach verbrauchter Lösungszeit sortiert – das Dringendste steht oben. Das Fragezeichen an der Priorität heißt: vorläufig, von der KI vorgeschlagen, noch nicht bestätigt.",
    ziel: (c) => [`ticket-${c.f.neu?.id}`, "nav-/desk"],
    erledigt: (c) => c.pfad === `/tickets/${c.f.neu?.id}`,
    hin: { label: "Ticket öffnen", tun: (c, h) => (h.als("first"), h.navigate(`/tickets/${c.f.neu?.id}`)) },
  },
  {
    kapitel: "1st Level",
    titel: "KI-Vorschlag bestätigen",
    text: (c) => (
      <>
        {c.f.neu && c.f.neu.kiStatus !== "fertig" && c.f.neu.kiStatus !== "fehler" ? (
          <span className="mb-1 flex items-center gap-1.5 text-violet-700">
            <Loader2Icon className="size-3.5 animate-spin" /> Gemini analysiert noch – einen Moment …
          </span>
        ) : null}
        Kategorie und Priorität sind von der KI vorausgefüllt. Klicke <B>Vorschlag bestätigen</B>. Tipp: Aufklappen von <B>„Warum schlägt die KI das vor?“</B> zeigt Begründung, Regelwerk und Quellen.
      </>
    ),
    sagen: "Die KI ordnet nur ein – entscheiden tut der Mensch. Vorher entfernt die Middleware Passwörter, E-Mail-Adressen und IBANs (Datenminimierung) und sucht passende Wissensartikel (RAG).",
    ziel: () => ["einordnen", "tab-bearbeiten"],
    erledigt: (c) => !!c.f.neu?.klassifiziert,
    hin: { label: "Ticket öffnen", tun: (c, h) => (h.als("first"), h.navigate(`/tickets/${c.f.neu?.id}`)) },
  },
  {
    kapitel: "1st Level",
    titel: "Lösung senden",
    text: () => (
      <>
        Den KI-Entwurf im Textfeld lesen (du kannst ihn ändern) und <B>Lösung senden</B> klicken.
      </>
    ),
    sagen: "Im Pilotmodus prüft immer ein Mensch. Gemessen wird, ob der Entwurf unverändert oder korrigiert rausging – das ist eine Kennzahl für die Qualität der KI.",
    ziel: () => ["senden"],
    erledigt: (c) => ["loesung_bereit", "geschlossen"].includes(c.f.neu?.status ?? ""),
    hin: { label: "Ticket öffnen", tun: (c, h) => (h.als("first"), h.navigate(`/tickets/${c.f.neu?.id}`)) },
  },
  // --- Kapitel 3 -------------------------------------------------------------
  {
    kapitel: "Bestätigung",
    titel: "Zurück zur anfragenden Person",
    text: (c) => (
      <>
        Rolle wieder auf <B>Anwender:in</B> stellen (Person: <B>{c.f.neu?.anfragende}</B>).
      </>
    ),
    sagen: "Die Lösung ist bereitgestellt – jetzt prüft die Person, ob sie hilft.",
    ziel: (c) => (c.rolle === "anwender" ? ["person"] : ["rolle"]),
    erledigt: (c) => c.rolle === "anwender" && c.person === c.f.neu?.anfragende,
    hin: { label: "Rolle wechseln", tun: (c, h) => (h.als("anwender", c.f.neu?.anfragende), h.navigate(`/portal/${c.f.neu?.id}`)) },
  },
  {
    kapitel: "Bestätigung",
    titel: "Lösung bestätigen",
    text: () => (
      <>
        Unter <B>Meine Anfragen</B> die Anfrage öffnen und <B>Ja, Problem gelöst</B> klicken.
      </>
    ),
    sagen: "Erst nach der Bestätigung wird geschlossen – der XOR-Konnektor am Ende von EPK 1. Ohne Rückfrage, Eskalation und Wiedereröffnung zählt das Ticket für die Erstlösungsquote.",
    ziel: (c) => ["bestaetigen", `portal-ticket-${c.f.neu?.id}`, "tab-anfragen"],
    erledigt: (c) => c.f.neu?.status === "geschlossen",
    hin: { label: "Anfrage öffnen", tun: (c, h) => (h.als("anwender", c.f.neu?.anfragende), h.navigate(`/portal/${c.f.neu?.id}`)) },
  },
  // --- Kapitel 4 -------------------------------------------------------------
  {
    kapitel: "SLA (EPK 4)",
    titel: "Rolle wechseln: Teamleitung",
    text: () => (
      <>
        Auf <B>Teamleitung</B> wechseln – du landest im <B>SLA-Monitor</B>.
      </>
    ),
    sagen: "Hier sieht man die Prioritätsmatrix P1 bis P4 und alle offenen Tickets mit Reaktions- und Lösungszeit. Die Uhren laufen nur Mo–Fr 8–17 Uhr und pausieren, solange auf Angaben gewartet wird.",
    ziel: (c) => (c.rolle === "teamleitung" ? ["nav-/sla"] : ["rolle"]),
    erledigt: (c) => c.rolle === "teamleitung" && c.pfad === "/sla",
    hin: { label: "Rolle wechseln", tun: (_c, h) => (h.als("teamleitung"), h.navigate("/sla")) },
  },
  {
    kapitel: "SLA (EPK 4)",
    titel: "Zeit vorspulen",
    text: (c) => (
      <>
        Das Drucker-Ticket <B>{c.f.drucker?.nummer}</B> steht bei rund 70 % der Lösungszeit. Oben rechts <B>Demo-Uhr → + 1 Stunde</B>.
      </>
    ),
    sagen: "Wir spulen eine Stunde vor. Bei 75 % der Lösungszeit informiert das System automatisch die Teamleitung – die hierarchische Eskalation aus EPK 4.",
    ziel: () => ["uhr-1h", "uhr"],
    erledigt: (c) => !!c.f.drucker?.warned,
    hin: { label: "Zum SLA-Monitor", tun: (_c, h) => (h.als("teamleitung"), h.navigate("/sla")) },
  },
  {
    kapitel: "SLA (EPK 4)",
    titel: "Maßnahme einleiten",
    text: () => (
      <>
        Drucker-Ticket öffnen → <B>Priorität / Ressourcen anpassen</B> → z. B. „Zweite Person aus dem Hardware-Team zugeteilt“ → speichern.
      </>
    ),
    sagen: "Die Teamleitung erhöht die Priorität oder verteilt Ressourcen um. Alles wird im Verlauf protokolliert.",
    ziel: (c) => ["massnahme", "tab-bearbeiten", `ticket-${c.f.drucker?.id}`],
    erledigt: (c) => !!c.f.drucker?.massnahme,
    hin: { label: "Ticket öffnen", tun: (c, h) => (h.als("teamleitung"), h.navigate(`/tickets/${c.f.drucker?.id}`)) },
  },
  // --- Kapitel 5 -------------------------------------------------------------
  {
    kapitel: "Fachteam (EPK 2)",
    titel: "2nd Level: Störung öffnen",
    text: (c) => (
      <>
        Auf <B>2nd Level · Fachteams</B> wechseln und <B>{c.f.p1?.nummer}</B> („Warenwirtschaft … nicht erreichbar“, P1) öffnen.
      </>
    ),
    sagen: "Funktionale Eskalation: Wenn das 1st Level nicht innerhalb von 30 Minuten lösen kann, geht das Ticket ans Fachteam. Der Service Desk bleibt trotzdem Ansprechpartner.",
    ziel: (c) => (c.rolle === "second" ? [`ticket-${c.f.p1?.id}`, "nav-/desk"] : ["rolle"]),
    erledigt: (c) => c.rolle === "second" && c.pfad === `/tickets/${c.f.p1?.id}`,
    hin: { label: "Hinbringen", tun: (c, h) => (h.als("second"), h.navigate(`/tickets/${c.f.p1?.id}`)) },
  },
  {
    kapitel: "Fachteam (EPK 2)",
    titel: "Ergebnis zurückgeben",
    text: () => (
      <>
        Optional <B>KI-Diagnose</B> ausprobieren. Dann <B>Ergebnis zurückgeben</B>, z. B. „Switch am Standort Nord neu gestartet, Verbindung wieder da.“
      </>
    ),
    sagen: "Das Fachteam dokumentiert das Ergebnis und gibt es ans 1st Level zurück. Auf Wunsch macht die KI daraus einen Wissensartikel-Entwurf – so lernt das System aus gelösten Fällen.",
    ziel: () => ["zurueckgeben", "tab-bearbeiten"],
    erledigt: (c) => ["loesung_2nd", "loesung_bereit", "geschlossen"].includes(c.f.p1?.status ?? ""),
    hin: { label: "Ticket öffnen", tun: (c, h) => (h.als("second"), h.navigate(`/tickets/${c.f.p1?.id}`)) },
  },
  // --- Kapitel 6 -------------------------------------------------------------
  {
    kapitel: "Änderung (EPK 3)",
    titel: "Änderungsantrag öffnen",
    text: () => (
      <>
        Auf <B>Architektur, Sicherheit & Datenschutz</B> wechseln und <B>CHG-2001</B> öffnen.
      </>
    ),
    sagen: "Eine größere Änderung liegt vor, wenn sie über 5.000 € kostet, über 5 Personentage braucht, zentrale Infrastruktur betrifft oder abteilungsübergreifend ist. Im Tab Antrag & Wirtschaftlichkeit steht die Rechnung aus dem Konzept: Ersparnis 16.200 € pro Jahr, ROI 247 %, Amortisation nach 6,8 Monaten.",
    ziel: (c) => (c.rolle === "architektur" ? [`change-${c.f.chg?.id}`, "nav-/aenderungen"] : ["rolle"]),
    erledigt: (c) => c.rolle === "architektur" && c.pfad === `/aenderungen/${c.f.chg?.id}`,
    hin: { label: "Hinbringen", tun: (c, h) => (h.als("architektur"), h.navigate(`/aenderungen/${c.f.chg?.id}`)) },
  },
  {
    kapitel: "Änderung (EPK 3)",
    titel: "Risiken bewerten",
    text: () => (
      <>
        Tab <B>Prüfung & Umsetzung</B> → <B>Risiken bewerten</B>: Stufe wählen, kurze Notiz, speichern.
      </>
    ),
    sagen: "Wirtschaftlichkeit (Controlling) und Risiken (Architektur) werden parallel geprüft – ein UND-Konnektor. Das Controlling hat schon bewertet.",
    ziel: () => ["risiko", "tab-pruefung"],
    erledigt: (c) => !!c.f.chg?.risikoBewertet,
    hin: { label: "Antrag öffnen", tun: (c, h) => (h.als("architektur"), h.navigate(`/aenderungen/${c.f.chg?.id}`)) },
  },
  {
    kapitel: "Änderung (EPK 3)",
    titel: "CAB entscheidet",
    text: () => (
      <>
        Auf <B>Change Advisory Board</B> wechseln → <B>Entscheiden</B> → „Änderung ist genehmigt“ + Begründung.
      </>
    ),
    sagen: "Erst wenn beide Bewertungen vorliegen, entscheidet das CAB: genehmigen, nachbessern oder ablehnen – ein XOR-Konnektor.",
    ziel: (c) => (c.rolle === "cab" ? ["entscheiden", "tab-pruefung"] : ["rolle"]),
    erledigt: (c) => !!c.f.chg && c.f.chg.status !== "pruefung",
    hin: { label: "Rolle wechseln", tun: (c, h) => (h.als("cab"), h.navigate(`/aenderungen/${c.f.chg?.id}`)) },
  },
  // --- Kapitel 7 -------------------------------------------------------------
  {
    kapitel: "Report & KPIs",
    titel: "SLA-Report ansehen",
    text: () => (
      <>
        Auf <B>Service Management</B> wechseln – du landest im <B>SLA-Report</B> (November).
      </>
    ),
    sagen: "Drei KPIs: Reaktionszeit mindestens 95 %, Lösungszeit mindestens 90 % (P1: 95 %), Erstlösungsquote mindestens 65 %. Im November sind alle verfehlt – die Lösungszeit schon zum zweiten Mal in Folge. Deshalb greift die vereinbarte Folge, zum Beispiel eine Gutschrift.",
    ziel: (c) => (c.rolle === "service_management" ? ["nav-/berichte"] : ["rolle"]),
    erledigt: (c) => c.rolle === "service_management" && c.pfad === "/berichte",
    hin: { label: "Rolle wechseln", tun: (_c, h) => (h.als("service_management"), h.navigate("/berichte")) },
  },
  {
    kapitel: "Report & KPIs",
    titel: "Maßnahmenplan festlegen",
    text: () => (
      <>
        Unten rechts einen <B>Maßnahmenplan</B> eintragen (z. B. „Zusätzliche Person im 2nd Level zu Stoßzeiten, Verantwortung: Teamleitung, bis 31.01.“) und <B>Speichern</B>.
      </>
    ),
    sagen: "Wird ein Ziel verfehlt, ist ein Maßnahmenplan Pflicht: Ursache, Maßnahme, Verantwortung, Termin.",
    ziel: () => (feldGefuellt("massnahmenplan") ? ["massnahmenplan-speichern"] : ["massnahmenplan"]),
    erledigt: (c) => c.f.massnahmenplan,
    hin: { label: "Zum Report", tun: (_c, h) => (h.als("service_management"), h.navigate("/berichte")) },
  },
  // --- Kapitel 8 -------------------------------------------------------------
  {
    kapitel: "KI-Automatik (EPK 5)",
    titel: "Pilotmodus beenden",
    text: () => (
      <>
        <B>KI-Qualität</B> → Tab <B>Regelwerk & Prompt</B> → Schalter <B>Pilotmodus</B> aus.
      </>
    ),
    sagen: "Nach der Pilotphase darf die KI Standardfälle selbst beantworten – aber nur in freigegebenen Kategorien, mit Quelle und genug Sicherheit. Nie bei P1/P2, bei fehlenden Angaben oder bei Rechtevergaben.",
    ziel: () => ["pilotmodus", "tab-regelwerk", "nav-/ki"],
    erledigt: (c) => !c.f.pilotmodus,
    hin: { label: "Hinbringen", tun: (_c, h) => (h.als("service_management"), h.navigate("/ki")) },
  },
  {
    kapitel: "KI-Automatik (EPK 5)",
    titel: "Neue Anfrage – KI antwortet selbst",
    text: (c) => (
      <>
        {c.f.letztes && c.f.letztes.kiStatus !== "fertig" && c.f.letztes.kiStatus !== "fehler" ? (
          <span className="flex items-center gap-1.5 text-violet-700">
            <Loader2Icon className="size-3.5 animate-spin" /> Gemini bearbeitet {c.f.letztes.nummer} …
          </span>
        ) : (
          <>
            Als <B>Anwender:in</B>: <B>Neue Anfrage</B> → Beispiel <B>Konto gesperrt</B> → senden. Dann ca. 15 Sekunden warten.
          </>
        )}
      </>
    ),
    sagen: "Dieselbe Pipeline wie vorhin – nur entscheidet jetzt das Regelwerk, ob die KI direkt antworten darf.",
    ziel: (c) => (c.rolle !== "anwender" ? ["rolle"] : feldGefuellt("ticket-titel") ? ["ticket-senden"] : ["beispiel-2", "tab-neu"]),
    erledigt: (c) => !!c.f.letztes && (c.f.letztes.kiStatus === "fertig" || c.f.letztes.kiStatus === "fehler"),
    hin: { label: "Zum Portal", tun: (_c, h) => (h.als("anwender", ERSTE), h.navigate("/portal")) },
  },
  {
    kapitel: "KI-Automatik (EPK 5)",
    titel: "Ergebnis ansehen",
    text: (c) =>
      c.f.letztes?.kiGeloest ? (
        <>
          Die KI hat <B>automatisch geantwortet</B>. Öffne die Anfrage <B>{c.f.letztes.nummer}</B> – die Antwort trägt Quellen und den KI-Hinweis.
        </>
      ) : (
        <>
          Das Regelwerk hat hier trotzdem eine <B>menschliche Prüfung</B> verlangt (z. B. fehlende Angaben oder zu geringe Sicherheit). Öffne die Anfrage <B>{c.f.letztes?.nummer}</B> – genau so soll es sein: im Zweifel ein Mensch.
        </>
      ),
    sagen: "Jede automatische Antwort trägt den Hinweis nach Art. 50 KI-Verordnung. Geprüft wird per Stichprobe: höchstens 2 % Fehler. Jede Wiedereröffnung fließt in die Bewertung ein.",
    ziel: (c) => [`portal-ticket-${c.f.letztes?.id}`, "tab-anfragen"],
    erledigt: (c) => c.pfad === `/portal/${c.f.letztes?.id}`,
    hin: { label: "Anfrage öffnen", tun: (c, h) => (h.als("anwender", c.f.letztes?.anfragende ?? ERSTE), h.navigate(`/portal/${c.f.letztes?.id}`)) },
  },
  {
    kapitel: "Abschluss",
    titel: "Geschafft 🎉",
    text: () => (
      <>
        Zum Schluss: <B>Prozesse (EPK)</B> zeigt alle fünf Prozessketten mit Live-Zahlen – darin stecken jetzt deine Klicks. Das <B>Glossar</B> hilft bei Fragen im Fachgespräch.
      </>
    ),
    sagen: "Fazit: Das System bildet Support-Level, SLA mit KPIs, alle fünf EPKs und eine kontrollierte KI-Unterstützung ab. Die KI entlastet, aber Menschen entscheiden – abgesichert durch Regelwerk, Quellenpflicht, Stichproben und Transparenz.",
    hin: { label: "Prozesse zeigen", tun: (_c, h) => (h.als("service_management"), h.navigate("/prozesse")) },
  },
];

// ---------------------------------------------------------------------------
// Oberfläche
// ---------------------------------------------------------------------------
export function TourKnopf() {
  const s = useTourState();
  return (
    <Button variant={s.offen ? "secondary" : "outline"} size="sm" onClick={() => setTour({ offen: true, minimiert: false })}>
      <GraduationCapIcon /> Tour
    </Button>
  );
}

export function Tour() {
  const s = useTourState();
  const { data: meta } = useMeta();
  const { rolle, person, setRolle, setPerson } = useRolle();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { data: f } = useTourFakten(s.offen);

  // Neuer Serverstart / Demo-Reset → Tour beginnt von vorne, als Anwenderin im Portal.
  useEffect(() => {
    if (!meta || meta.startId === s.startId) return;
    // Fensterzustand (minimiert/geschlossen) bleibt erhalten – nur der Fortschritt beginnt von vorne.
    const ersterStart = !s.startId;
    setTour({ startId: meta.startId, schritt: 0, zurueck: false, ...(ersterStart ? { offen: true, minimiert: false } : {}) });
    setRolle("anwender");
    setPerson(ERSTE);
    navigate("/portal");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta?.startId]);

  const index = Math.min(s.schritt, SCHRITTE.length - 1);
  const schritt = SCHRITTE[index];
  const ctx: Ctx | null = f ? { rolle, person, pfad: pathname, f } : null;
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;
  const fertig = !!ctx && !!schritt.erledigt?.(ctx) && !s.zurueck;
  const aktiv = s.offen && !s.minimiert;

  // Erledigt → kurz Haken zeigen, dann weiter.
  useEffect(() => {
    if (!fertig || !s.offen) return;
    const t = setTimeout(() => setTour({ schritt: Math.min(index + 1, SCHRITTE.length - 1), zurueck: false }), 1200);
    return () => clearTimeout(t);
  }, [fertig, index, s.offen]);

  // Ziel-Element markieren (und einmal in den sichtbaren Bereich scrollen).
  useEffect(() => {
    if (!aktiv || fertig) return;
    let el: Element | null = null;
    const tick = () => {
      const c = ctxRef.current;
      const ziele = c && schritt.ziel ? schritt.ziel(c) : [];
      let neu: Element | null = null;
      for (const z of ziele) {
        const e = document.querySelector(`[data-tour="${z}"]`);
        if (e && e.getClientRects().length) {
          neu = e;
          break;
        }
      }
      if (neu !== el) {
        el?.classList.remove("tour-ziel");
        el = neu;
        if (el) {
          el.classList.add("tour-ziel");
          el.scrollIntoView({ block: "nearest", behavior: "smooth" });
        }
      }
    };
    tick();
    const iv = setInterval(tick, 400);
    return () => {
      clearInterval(iv);
      el?.classList.remove("tour-ziel");
    };
  }, [aktiv, fertig, index, schritt]);

  if (!s.offen) return null;

  const helfer: Helfer = {
    navigate,
    als: (r, p) => {
      setRolle(r);
      if (p) setPerson(p);
    },
  };
  const kapitel = [...new Set(SCHRITTE.map((x) => x.kapitel))];
  const kapNr = kapitel.indexOf(schritt.kapitel) + 1;
  const letzter = index === SCHRITTE.length - 1;

  if (s.minimiert)
    return (
      <button
        onClick={() => setTour({ minimiert: false })}
        className="fixed right-4 bottom-4 z-40 flex max-w-sm items-center gap-2 rounded-full border bg-background px-4 py-2 text-sm shadow-lg hover:bg-muted"
      >
        <GraduationCapIcon className="size-4 text-blue-600" />
        <span className="truncate">
          Schritt {index + 1}/{SCHRITTE.length}: {schritt.titel}
        </span>
      </button>
    );

  return (
    <div className="fixed right-4 bottom-4 z-40 w-[min(400px,calc(100vw-2rem))] overflow-hidden rounded-2xl border bg-background shadow-2xl">
      {/* Kopf */}
      <div className="flex items-center gap-2 border-b bg-blue-50 px-4 py-2.5">
        <GraduationCapIcon className="size-4 text-blue-600" />
        <div className="min-w-0 flex-1 text-xs">
          <div className="font-medium text-blue-900">Demo-Tour</div>
          <div className="truncate text-blue-900/70">
            Kapitel {kapNr}/{kapitel.length}: {schritt.kapitel} · Schritt {index + 1}/{SCHRITTE.length}
          </div>
        </div>
        <Button variant="ghost" size="icon" className="size-7" title="Tour von vorne" onClick={() => setTour({ schritt: 0, zurueck: false })}>
          <RotateCcwIcon />
        </Button>
        <Button variant="ghost" size="icon" className="size-7" title="Minimieren" onClick={() => setTour({ minimiert: true })}>
          <MinusIcon />
        </Button>
        <Button variant="ghost" size="icon" className="size-7" title="Schließen (oben über „Tour“ wieder öffnen)" onClick={() => setTour({ offen: false })}>
          <XIcon />
        </Button>
      </div>
      <div className="h-1 bg-blue-100">
        <div className="h-full bg-blue-600 transition-all duration-500" style={{ width: `${((index + (fertig ? 1 : 0)) / SCHRITTE.length) * 100}%` }} />
      </div>

      {/* Inhalt */}
      <div className="space-y-3 px-4 py-4">
        <div className="flex items-start gap-2">
          <span
            className={cn(
              "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors",
              fertig ? "bg-emerald-500 text-white" : "bg-blue-600 text-white"
            )}
          >
            {fertig ? <CheckIcon className="size-3.5" /> : index + 1}
          </span>
          <div className="min-w-0">
            <div className="font-semibold">{fertig ? "Erledigt!" : schritt.titel}</div>
            {!fertig && <div className="mt-1 text-sm leading-relaxed text-muted-foreground">{ctx ? schritt.text(ctx) : "Lädt …"}</div>}
          </div>
        </div>

        {schritt.sagen && !fertig && (
          <Collapsible defaultOpen>
            <CollapsibleTrigger className="group flex w-full items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground">
              <MegaphoneIcon className="size-3.5" /> Was du dabei sagen kannst
              <ChevronDownIcon className="ml-auto size-3.5 transition-transform group-data-[state=open]:rotate-180" />
            </CollapsibleTrigger>
            <CollapsibleContent>
              <p className="mt-1.5 rounded-lg bg-muted/60 px-3 py-2 text-xs leading-relaxed italic">„{schritt.sagen}“</p>
            </CollapsibleContent>
          </Collapsible>
        )}
      </div>

      {/* Fuß */}
      <div className="flex items-center gap-2 border-t px-4 py-2.5">
        <Button variant="ghost" size="sm" disabled={index === 0} onClick={() => setTour({ schritt: index - 1, zurueck: true })}>
          <ArrowLeftIcon /> Zurück
        </Button>
        <div className="ml-auto flex gap-2">
          {schritt.hin && ctx && !fertig && (
            <Button variant="outline" size="sm" onClick={() => schritt.hin!.tun(ctx, helfer)} title="Rolle/Seite automatisch einstellen">
              <MousePointerClickIcon /> {schritt.hin.label}
            </Button>
          )}
          {!schritt.erledigt || s.zurueck ? (
            <Button size="sm" onClick={() => (letzter ? setTour({ offen: false }) : setTour({ schritt: index + 1, zurueck: false }))}>
              {letzter ? "Tour beenden" : index === 0 ? "Los geht's" : "Weiter"}
            </Button>
          ) : (
            !fertig && (
              <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setTour({ schritt: index + 1, zurueck: false })}>
                Überspringen
              </Button>
            )
          )}
        </div>
      </div>
    </div>
  );
}
