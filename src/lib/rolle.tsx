// Demo-Anmeldung: Wer arbeitet gerade im System? (Rolle + bei Anwender:innen die Person)
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { DEMO_ANWENDER, type Rolle } from "@shared/config";
import { setAkteur } from "./api";

interface RolleKontext {
  rolle: Rolle;
  person: string;
  setRolle: (r: Rolle) => void;
  setPerson: (p: string) => void;
}

const Ctx = createContext<RolleKontext | null>(null);

function lade(): { rolle: Rolle; person: string } {
  try {
    const v = JSON.parse(localStorage.getItem("servicedesk-akteur") ?? "null");
    if (v?.rolle) return v;
  } catch {
    /* ignorieren */
  }
  return { rolle: "anwender", person: DEMO_ANWENDER[0].name };
}

export function RolleProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(lade);
  const qc = useQueryClient();
  setAkteur(state); // synchron, damit die erste Anfrage schon die richtige Rolle trägt

  useEffect(() => {
    try {
      localStorage.setItem("servicedesk-akteur", JSON.stringify(state));
    } catch {
      /* ignorieren */
    }
    void qc.invalidateQueries();
  }, [state, qc]);

  return (
    <Ctx.Provider
      value={{
        ...state,
        setRolle: (rolle) => setState((s) => ({ ...s, rolle })),
        setPerson: (person) => setState((s) => ({ ...s, person })),
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useRolle() {
  const c = useContext(Ctx);
  if (!c) throw new Error("RolleProvider fehlt");
  return c;
}
