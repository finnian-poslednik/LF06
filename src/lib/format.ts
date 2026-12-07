import { ARBEITSTAG_MIN } from "@shared/config";

export const datumZeit = (t: number | null | undefined) =>
  t ? new Date(t).toLocaleString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "–";

export const uhrzeit = (t: number) => new Date(t).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });

/** Relative Zeit zur Demo-Uhr, z. B. „vor 12 Min.“ */
export function relativ(t: number, jetzt: number) {
  const d = Math.round((jetzt - t) / 60000);
  if (Math.abs(d) < 1) return "gerade eben";
  const fmt = (m: number) => (m < 60 ? `${m} Min.` : m < 60 * 24 ? `${Math.round(m / 60)} Std.` : `${Math.round(m / 1440)} Tg.`);
  return d > 0 ? `vor ${fmt(d)}` : `in ${fmt(-d)}`;
}

/** Service-Minuten lesbar: „45 Min.“, „3:20 Std.“, „2,4 AT“ */
export function serviceDauer(min: number) {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${m} Min.`;
  if (m < ARBEITSTAG_MIN) return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")} Std.`;
  return `${(m / ARBEITSTAG_MIN).toLocaleString("de-DE", { maximumFractionDigits: 1 })} AT`;
}

export const euro = (n: number) => n.toLocaleString("de-DE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
export const prozent = (n: number | null | undefined, stellen = 1) =>
  n == null || !Number.isFinite(n) ? "–" : `${n.toLocaleString("de-DE", { maximumFractionDigits: stellen, minimumFractionDigits: stellen })} %`;
