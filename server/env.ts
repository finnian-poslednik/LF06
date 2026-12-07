// Lädt die .env, bevor andere Module Umgebungsvariablen lesen (muss der erste Import sein).
// Bewusst nicht über `node --env-file`: Zusammen mit `--watch` startet Node sonst in einer Endlosschleife neu.
try {
  process.loadEnvFile();
} catch {
  // keine .env vorhanden – dann gelten nur echte Umgebungsvariablen
}
