// Uhr und Servicezeit-Rechnung (Mo–Fr, 8–17 Uhr).
// Die Demo-Uhr kann vorgespult werden, um SLA-Warnungen und Fristverletzungen live zu zeigen.
import { SERVICEZEIT } from "../shared/config.ts";

let offsetMs = 0;

export const jetzt = () => Date.now() + offsetMs;
export const getOffset = () => offsetMs;
export const setOffset = (ms: number) => {
  offsetMs = Math.max(0, ms);
};

const MIN = 60_000;

function tagesFenster(tag: Date): [number, number] | null {
  if (!(SERVICEZEIT.tage as readonly number[]).includes(tag.getDay())) return null;
  const start = new Date(tag);
  start.setHours(SERVICEZEIT.startStunde, 0, 0, 0);
  const ende = new Date(tag);
  ende.setHours(SERVICEZEIT.endStunde, 0, 0, 0);
  return [start.getTime(), ende.getTime()];
}

function naechsterTag(t: number): Date {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 1);
  return d;
}

export function inServicezeit(t = jetzt()): boolean {
  const f = tagesFenster(new Date(t));
  return !!f && t >= f[0] && t < f[1];
}

/** Servicezeit in Millisekunden zwischen a und b. */
export function serviceMsZwischen(a: number, b: number): number {
  if (b <= a) return 0;
  let summe = 0;
  let tag = new Date(a);
  tag.setHours(0, 0, 0, 0);
  while (tag.getTime() < b) {
    const f = tagesFenster(tag);
    if (f) summe += Math.max(0, Math.min(b, f[1]) - Math.max(a, f[0]));
    tag = naechsterTag(tag.getTime());
  }
  return summe;
}

export const serviceMinZwischen = (a: number, b: number) => serviceMsZwischen(a, b) / MIN;

/** Zeitpunkt, an dem ab `start` die angegebenen Service-Minuten verbraucht sind. */
export function plusServiceMinuten(start: number, minuten: number): number {
  let rest = minuten * MIN;
  let t = start;
  for (let i = 0; i < 4000; i++) {
    const f = tagesFenster(new Date(t));
    if (f && t < f[1]) {
      const von = Math.max(t, f[0]);
      const verfuegbar = f[1] - von;
      if (rest <= verfuegbar) return von + rest;
      rest -= verfuegbar;
    }
    t = naechsterTag(t).getTime();
  }
  return t;
}

/** Zeitpunkt, der `minuten` Service-Minuten vor `ende` liegt (für Demo-Daten). */
export function minusServiceMinuten(ende: number, minuten: number): number {
  let rest = minuten * MIN;
  let t = ende;
  for (let i = 0; i < 4000; i++) {
    const f = tagesFenster(new Date(t - 1));
    if (f && t > f[0]) {
      const bis = Math.min(t, f[1]);
      const verfuegbar = bis - f[0];
      if (rest <= verfuegbar) return bis - rest;
      rest -= verfuegbar;
    }
    const d = new Date(t - 1);
    d.setHours(0, 0, 0, 0);
    t = d.getTime();
  }
  return t;
}
