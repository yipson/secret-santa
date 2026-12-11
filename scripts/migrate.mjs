// Aplica las migraciones pendientes (prisma migrate deploy) durante el build.
// Es idempotente: si no hay nada pendiente, no cambia nada.
// Usa DIRECT_URL (conexión directa a Neon, sin "-pooler") si existe; si no, DATABASE_URL.
// Las migraciones con el pooler pueden fallar por los locks de Postgres.
import "dotenv/config";
import { spawnSync } from "node:child_process";

const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!url) {
  console.error("Falta DATABASE_URL (o DIRECT_URL): no se puede migrar la base de datos.");
  process.exit(1);
}
console.log(`Migrando con ${process.env.DIRECT_URL ? "DIRECT_URL" : "DATABASE_URL"}…`);

const res = spawnSync("./node_modules/.bin/prisma", ["migrate", "deploy"], {
  stdio: "inherit",
  env: { ...process.env, DATABASE_URL: url },
});
process.exit(res.status ?? 1);
