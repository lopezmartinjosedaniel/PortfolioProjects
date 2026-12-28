#!/usr/bin/env node
// Inventario de los textos que ve quien usa la app (preparación de las traducciones).
// Uso: node scripts/inventario-textos.mjs [salida.json]
// Recorre app/src (sin pruebas) con el compilador de TypeScript y recoge el texto de JSX y las
// cadenas que parecen frases en español. Es una aproximación: sirve para medir el trabajo y como
// punto de partida del catálogo, no sustituye a revisar cada pantalla.
import { createRequire } from "node:module";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "app");
const ts = createRequire(join(root, "package.json"))("typescript");

const SKIP_DIR = new Set(["__tests__", "migrations"]);
const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (!SKIP_DIR.has(name)) walk(p);
    } else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name))
      files.push(p);
  }
})(join(root, "src"));

// Llamadas cuyo texto no ve quien usa la app.
const DEV_CALLS =
  /^(console\.\w+|warn|log|logEvent|track|require|import|Error|TypeError|RangeError|it|describe|test|expect|sql|setLocal|getLocal|useLocalSetting|localStorage\.\w+)$/;
const DEV_PROPS = new Set([
  "testID",
  "nativeID",
  "key",
  "name",
  "pathname",
  "href",
  "route",
  "icon",
  "id",
  "kind",
  "type",
  "event",
  "screen",
  "fontFamily",
  "mode",
  "variant",
  "style",
]);

function looksLikeText(s) {
  const t = s.trim();
  if (t.length < 2 || !/\p{L}/u.test(t)) return false;
  if (/^</.test(t)) return false; // SVG y marcas
  if (/^[#/@.]|^https?:|^\w+:\/\//.test(t)) return false; // colores, rutas, URL
  if (/^[a-z][\w.-]*$/.test(t) && !/[áéíóúñü]/.test(t)) return false; // identificadores
  if (/^[A-Z_][A-Z0-9_]+$/.test(t)) return false; // constantes
  if (/^(select|insert|update|delete|create|alter)\b/i.test(t)) return false; // SQL
  return /\s/.test(t) || /^[A-ZÁÉÍÓÚÑ¿¡]/.test(t) || /[áéíóúñü¿¡]/.test(t);
}

const entries = [];
for (const file of files) {
  const src = readFileSync(file, "utf8");
  const sf = ts.createSourceFile(
    file,
    src,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const rel = relative(root, file);
  const add = (node, text, kind) => {
    const clean = text.replace(/\s+/g, " ").trim();
    if (!looksLikeText(clean)) return;
    const { line } = sf.getLineAndCharacterOfPosition(node.getStart());
    entries.push({ file: rel, line: line + 1, kind, text: clean });
  };
  const inDevContext = (node) => {
    for (let p = node.parent; p; p = p.parent) {
      if (ts.isCallExpression(p) || ts.isNewExpression(p)) {
        const name = p.expression.getText(sf);
        if (DEV_CALLS.test(name)) return true;
        break;
      }
      if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p)) return true;
      if (ts.isJsxAttribute(p) && DEV_PROPS.has(p.name.getText(sf)))
        return true;
      if (
        ts.isPropertyAssignment(p) &&
        p.initializer !== node &&
        !ts.isPropertyAssignment(node.parent)
      )
        break;
      if (ts.isPropertyAssignment(p) && DEV_PROPS.has(p.name.getText(sf)))
        return true;
      if (
        ts.isElementAccessExpression(p) ||
        ts.isTypeNode(p) ||
        ts.isLiteralTypeNode(p)
      )
        return true;
      if (
        ts.isBinaryExpression(p) &&
        /===|!==|==|!=/.test(p.operatorToken.getText(sf))
      )
        return true;
      if (ts.isCaseClause(p)) return true;
      if (ts.isStatement(p) || ts.isJsxElement(p)) break;
    }
    return false;
  };
  (function visit(node) {
    if (ts.isJsxText(node)) add(node, node.getText(sf), "jsx");
    else if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node)
    ) {
      if (
        !ts.isPropertyName?.(node) ||
        !ts.isPropertyAssignment(node.parent) ||
        node.parent.name !== node
      ) {
        if (!inDevContext(node)) add(node, node.text, "cadena");
      }
    } else if (ts.isTemplateExpression(node)) {
      if (!inDevContext(node)) {
        let i = 0;
        const text =
          node.head.text +
          node.templateSpans.map((s) => `{${++i}}` + s.literal.text).join("");
        add(node, text, "plantilla");
      }
      node.templateSpans.forEach((s) => visit(s.expression));
      return;
    }
    ts.forEachChild(node, visit);
  })(sf);
}

// Textos que viven en JSON (novedades, privacidad, app.json).
function jsonTexts(name, pick) {
  const data = JSON.parse(readFileSync(join(root, name), "utf8"));
  for (const t of pick(data))
    if (typeof t === "string" && looksLikeText(t))
      entries.push({ file: name, line: 0, kind: "json", text: t });
}
jsonTexts("novedades.json", (d) => d.flatMap((v) => v.cambios ?? []));
jsonTexts("privacidad.json", (d) =>
  JSON.stringify(d)
    .match(/"(?:[^"\\]|\\.)*"/g)
    .map((s) => JSON.parse(s)),
);
jsonTexts("app.json", (d) => [d.expo.name, d.expo.description].filter(Boolean));

const unique = new Map();
for (const e of entries) {
  const u = unique.get(e.text) ?? { text: e.text, uses: [] };
  u.uses.push(`${e.file}:${e.line}`);
  unique.set(e.text, u);
}
const byArea = {};
for (const e of entries) {
  const area = e.file.startsWith("src/")
    ? e.file.split("/").slice(1, 2)[0]
    : e.file;
  byArea[area] = (byArea[area] ?? 0) + 1;
}
const words = [...unique.values()].reduce(
  (n, u) => n + u.text.split(/\s+/).length,
  0,
);
const result = {
  generado: new Date().toISOString().slice(0, 10),
  nota: "Aproximación automática: revisar antes de usar como catálogo.",
  resumen: {
    apariciones: entries.length,
    textosUnicos: unique.size,
    palabras: words,
    porZona: byArea,
  },
  textos: [...unique.values()].sort((a, b) =>
    a.uses[0].localeCompare(b.uses[0]),
  ),
};
const out = process.argv[2];
if (out) writeFileSync(out, JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify(result.resumen, null, 2));
