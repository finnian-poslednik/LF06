// Einfache Volltextsuche (BM25) für RAG: passende freigegebene Wissensartikel
// und ähnliche gelöste Tickets finden. Ohne externe Dienste, nachvollziehbar erklärbar.

const STOPPWOERTER = new Set(
  "der die das und oder ein eine einer eines einem einen ich du er sie es wir ihr mein meine mir mich nicht nicht kein keine ist sind war bin habe hat haben wird werden mit von zu zum zur im in am an auf aus bei für fuer seit nach vor über ueber unter um wie was wenn dann auch noch nur schon sehr mehr bitte danke hallo heute morgen etwa als so da dass den dem des bis ab man kann können koennen muss soll".split(" ")
);

export function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2 && !STOPPWOERTER.has(w))
    .map((w) => w.replace(/(ungen|ung|en|er|es|e|n|s)$/, "")) // grobe Wortstamm-Kürzung
    .filter((w) => w.length > 2);
}

export interface Dokument {
  id: string;
  titel: string;
  text: string; // Titel wird doppelt gewichtet
}

export function bm25<T extends Dokument>(anfrage: string, dokumente: T[], k = 3): { doc: T; score: number }[] {
  const q = [...new Set(tokens(anfrage))];
  if (!q.length || !dokumente.length) return [];
  const docTokens = dokumente.map((d) => tokens(`${d.titel} ${d.titel} ${d.text}`));
  const avgLen = docTokens.reduce((s, t) => s + t.length, 0) / docTokens.length;
  const df = new Map<string, number>();
  for (const t of docTokens) for (const w of new Set(t)) df.set(w, (df.get(w) ?? 0) + 1);
  const N = dokumente.length;
  const k1 = 1.4;
  const b = 0.75;

  return dokumente
    .map((doc, i) => {
      const t = docTokens[i];
      let score = 0;
      for (const w of q) {
        const tf = t.filter((x) => x === w).length;
        if (!tf) continue;
        const idf = Math.log(1 + (N - (df.get(w) ?? 0) + 0.5) / ((df.get(w) ?? 0) + 0.5));
        score += idf * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * t.length) / avgLen)));
      }
      return { doc, score: Math.round(score * 100) / 100 };
    })
    .filter((x) => x.score > 0.5)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}
