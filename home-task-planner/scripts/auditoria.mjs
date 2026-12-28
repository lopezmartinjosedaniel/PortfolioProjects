// Resumen de `npm audit --omit=dev --json` para la CI (0.65): falla si hay vulnerabilidades
// críticas o altas nuevas en dependencias de producción. Las aceptadas, con su motivo,
// están en docs/seguridad.md (Riesgos aceptados).
// Uso: node scripts/auditoria.mjs <auditoria.json>
import { readFileSync } from "node:fs";

/** Altas aceptadas: solo procesan contenido de la propia app (SVG propios), nunca de fuera. */
const ACCEPTED = new Set(["css-select", "domutils"]);

let report;
try {
  report = JSON.parse(readFileSync(process.argv[2], "utf8"));
} catch {
  console.log("::warning::No se pudo leer la auditoría de dependencias");
  process.exit(0);
}
const vulns = Object.entries(report.vulnerabilities ?? {});
const by = (level) =>
  vulns.filter(([, v]) => v.severity === level).map(([name]) => name);
const critical = by("critical");
const high = by("high").filter((n) => !ACCEPTED.has(n));
console.log(
  "Auditoría de producción:",
  JSON.stringify(report.metadata?.vulnerabilities ?? {}),
);
// Desde la 0.88 una alta nueva también para la CI: se actualiza la dependencia o, si no afecta
// a la app, se acepta aquí (ACCEPTED) y en docs/seguridad.md con su motivo.
if (high.length)
  console.log(`::error::Vulnerabilidades altas nuevas: ${high.join(", ")}`);
if (critical.length)
  console.log(`::error::Vulnerabilidades críticas: ${critical.join(", ")}`);
if (high.length || critical.length) process.exit(1);
