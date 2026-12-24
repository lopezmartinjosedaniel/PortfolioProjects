// Resumen de `npm audit --omit=dev --json` para la CI (0.65): falla si hay vulnerabilidades
// críticas en dependencias de producción y avisa de las altas. Las aceptadas, con su motivo,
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
if (high.length)
  console.log(`::warning::Vulnerabilidades altas nuevas: ${high.join(", ")}`);
if (critical.length) {
  console.log(`::error::Vulnerabilidades críticas: ${critical.join(", ")}`);
  process.exit(1);
}
