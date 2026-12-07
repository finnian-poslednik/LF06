import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Seitenkopf } from "@/components/bausteine";
import { GLOSSAR } from "@shared/config";

export default function Glossar() {
  return (
    <>
      <Seitenkopf titel="Glossar" text="Begriffe aus dem Konzept – zum Nachschlagen im Fachgespräch." />
      <div className="grid gap-6 lg:grid-cols-2">
        {GLOSSAR.map((g) => (
          <Card key={g.gruppe}>
            <CardHeader>
              <CardTitle className="text-base">{g.gruppe}</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="divide-y">
                {g.begriffe.map(([b, e]) => (
                  <div key={b} className="grid gap-1 py-2.5 sm:grid-cols-[200px_1fr] sm:gap-4">
                    <dt className="text-sm font-medium">{b}</dt>
                    <dd className="text-sm text-muted-foreground">{e}</dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
