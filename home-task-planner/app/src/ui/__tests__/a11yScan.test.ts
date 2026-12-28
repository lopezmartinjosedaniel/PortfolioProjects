/**
 * Revisión automática de accesibilidad (0.95.1): todo lo que se pulsa dice a TalkBack qué es
 * (rol) y, si no tiene texto dentro, qué hace (etiqueta). No sustituye a probar con TalkBack en
 * el móvil, pero evita que se cuele un botón mudo. Lo que está oculto a propósito lleva
 * `accessible={false}`.
 */
import fs from 'fs';
import path from 'path';

import ts from 'typescript';

const ROOT = path.join(__dirname, '..', '..', '..');
const PRESSABLES = [
  'Pressable',
  'TouchableOpacity',
  'TouchableHighlight',
  'TouchableWithoutFeedback',
];
// Componentes propios que ponen texto visible (se leen como etiqueta).
const TEXTY = /<(Text|SectionTitle|FieldLabel)[\s>]|\{[^}]*\b(label|title|text|name)\b/;

function files(dir: string): string[] {
  return fs.readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) return f === '__tests__' ? [] : files(p);
    return p.endsWith('.tsx') ? [p] : [];
  });
}

function problems(file: string): string[] {
  const sf = ts.createSourceFile(
    file,
    fs.readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const out: string[] = [];
  const visit = (n: ts.Node) => {
    if (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) {
      const tag = n.tagName.getText();
      const props = n.attributes.properties;
      const names = props.map((a) => (ts.isJsxAttribute(a) ? a.name.getText() : '...'));
      const pressable = PRESSABLES.includes(tag) || (tag === 'Text' && names.includes('onPress'));
      const hidden = props.some(
        (a) =>
          ts.isJsxAttribute(a) && a.name.getText() === 'accessible' && /false/.test(a.getText()),
      );
      // Con props esparcidas ({...rest}) no se puede saber: lo revisa quien las pasa.
      if (pressable && !hidden && !names.includes('...')) {
        const miss: string[] = [];
        if (!names.includes('accessibilityRole') && !names.includes('role')) miss.push('rol');
        const el = ts.isJsxOpeningElement(n) ? n.parent : null;
        const hasText = tag === 'Text' || (el ? TEXTY.test(el.getText()) : false);
        if (!hasText && !names.includes('accessibilityLabel') && !names.includes('aria-label')) {
          miss.push('etiqueta');
        }
        if (miss.length) {
          const { line } = sf.getLineAndCharacterOfPosition(n.getStart());
          out.push(`${path.relative(ROOT, file)}:${line + 1} <${tag}> sin ${miss.join(' ni ')}`);
        }
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}

describe('accesibilidad: todo lo que se pulsa se anuncia bien', () => {
  it('no hay botones sin rol ni sin etiqueta', () => {
    const all = files(path.join(ROOT, 'src'));
    expect(all.length).toBeGreaterThan(100);
    expect(all.flatMap(problems)).toEqual([]);
  });

  it('detecta un botón mudo', () => {
    const tmp = path.join(ROOT, 'src', '__a11y_probe.tsx');
    fs.writeFileSync(tmp, 'export const X = () => <Pressable onPress={f}><Icon /></Pressable>;');
    try {
      expect(problems(tmp)).toEqual(['src/__a11y_probe.tsx:1 <Pressable> sin rol ni etiqueta']);
    } finally {
      fs.unlinkSync(tmp);
    }
  });
});
