// API-Anbindung: fetch mit Rollen-Kopfzeilen + TanStack-Query-Hooks.
import { QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { Change, KiAusgabe, KiRun, Meta, Ticket, TicketEvent, WissensArtikel } from "@shared/types";
import type { Rolle } from "@shared/config";
import type { MonatsReport } from "../../server/kpi";

let akteur: { rolle: Rolle; person: string } = { rolle: "anwender", person: "" };
export const setAkteur = (a: typeof akteur) => {
  akteur = a;
};

export async function api<T>(pfad: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const r = await fetch(`/api${pfad}`, {
    method: init?.method ?? (init?.body ? "POST" : "GET"),
    headers: { "Content-Type": "application/json", "x-rolle": akteur.rolle, "x-person": encodeURIComponent(akteur.person) },
    body: init?.body ? JSON.stringify(init.body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((data as { error?: string }).error ?? `Fehler ${r.status}`);
  return data as T;
}

export const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchInterval: 4000, staleTime: 1000, retry: 1 } },
});

const live = { refetchInterval: 4000 } as const;

export const useMeta = () => useQuery({ queryKey: ["meta"], queryFn: () => api<Meta>("/meta"), refetchInterval: 2000 });

export const useTickets = (ansicht: "offen" | "geschlossen", rolle: string, person: string) =>
  useQuery({ queryKey: ["tickets", ansicht, rolle, person], queryFn: () => api<Ticket[]>(`/tickets?ansicht=${ansicht}`), ...live });

export interface TicketDetail {
  ticket: Ticket;
  events: TicketEvent[];
  ki: (KiRun & { ausgabe: KiAusgabe | null }) | null;
  change: Change | null;
  aehnliche: { id: number; nummer: string; titel: string; kategorie: string | null; geloestVonLevel: number | null; score: number }[];
  wiedereroeffnenMoeglich: boolean;
}
export const useTicket = (id: number, rolle: string) =>
  useQuery({ queryKey: ["ticket", id, rolle], queryFn: () => api<TicketDetail>(`/tickets/${id}`), ...live });

export const useSla = () =>
  useQuery({ queryKey: ["sla"], queryFn: () => api<{ offen: Ticket[]; meldungen: (TicketEvent & { nummer: string; titel: string })[] }>("/sla"), ...live });

export const useBerichte = () => useQuery({ queryKey: ["berichte"], queryFn: () => api<MonatsReport[]>("/berichte"), refetchInterval: 10000 });

export type Rechnung = { jahresErsparnis: number; tco: number; nutzen: number; roi: number; amortisationMonate: number; wirtschaftlich: boolean };
export const useChanges = () => useQuery({ queryKey: ["changes"], queryFn: () => api<(Change & { rechnung: Rechnung })[]>("/changes"), ...live });
export const useChange = (id: number) =>
  useQuery({ queryKey: ["change", id], queryFn: () => api<{ change: Change; rechnung: Rechnung; events: TicketEvent[]; ticket: Ticket | null }>(`/changes/${id}`), ...live });

export const useWissen = () => useQuery({ queryKey: ["wissen"], queryFn: () => api<WissensArtikel[]>("/wissen"), ...live });

export type KiRunMitNummer = KiRun & { nummer: string | null };
export const useKiRuns = () => useQuery({ queryKey: ["ki-runs"], queryFn: () => api<KiRunMitNummer[]>("/ki/runs"), ...live });
export const useStichproben = () =>
  useQuery({ queryKey: ["stichproben"], queryFn: () => api<(KiRun & { nummer: string; titel: string; wiedereroeffnet: boolean })[]>("/ki/stichproben"), ...live });

export interface EvalErgebnis {
  status: { laeuft: boolean; batch: string | null; fertig: number; gesamt: number };
  batch: string | null;
  ergebnisse: { run: KiRun; titel: string; text: string; erwartet?: { kategorie: string; prioritaet: string }; kategorieOk: boolean; prioritaetOk: boolean }[];
  kennzahlen: { kategorie: number | null; prioritaet: number | null; gueltig: number | null; mitQuelle: number | null; fachlichRichtig: number | null; bewertet: number; gesamt: number };
}
export const useEvaluation = () => useQuery({ queryKey: ["evaluation"], queryFn: () => api<EvalErgebnis>("/ki/evaluation"), refetchInterval: 2000 });

export type Prozesse = Record<"epk1" | "epk2" | "epk3" | "epk4" | "epk5", Record<string, number>>;
export const useProzesse = () => useQuery({ queryKey: ["prozesse"], queryFn: () => api<Prozesse>("/prozesse"), ...live });

/** Mutation, die danach alle Daten neu lädt und Fehler als Toast zeigt. */
export function useAktion<V = void>(fn: (v: V) => Promise<unknown>, erfolg?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      if (erfolg) toast.success(erfolg);
      void qc.invalidateQueries();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Fehler"),
  });
}

// --- Interaktives Tutorial ------------------------------------------------------
export interface TourTicket {
  id: number;
  nummer: string;
  titel: string;
  status: Ticket["status"];
  klassifiziert: boolean;
  anfragende: string;
  kiStatus: Ticket["kiStatus"];
  kiGeloest: boolean;
  kiEntscheidung: Ticket["kiEntscheidung"];
  warned: boolean;
  massnahme: boolean;
}
export interface TourFakten {
  startId: string;
  selfservice: boolean;
  massnahmenplan: boolean;
  pilotmodus: boolean;
  neu: TourTicket | null;
  letztes: TourTicket | null;
  drucker: TourTicket | null;
  p1: TourTicket | null;
  chg: { id: number; nummer: string; status: Change["status"]; risikoBewertet: boolean } | null;
}
export const useTourFakten = (aktiv: boolean) =>
  useQuery({ queryKey: ["tour"], queryFn: () => api<TourFakten>("/demo/tutorial"), refetchInterval: 1500, enabled: aktiv });
