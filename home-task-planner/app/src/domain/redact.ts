/**
 * Tapa en un texto lo que daría acceso a la cuenta si alguien lo leyera (0.58): sesiones (JWT y
 * «Bearer …»), enlaces e identificadores de invitación y códigos de recuperación. Se aplica a
 * todo lo que va al registro de la app (Ajustes › Diagnóstico), que se puede compartir.
 */
const RULES: [RegExp, string][] = [
  [/eyJ[\w-]{5,}\.[\w-]{5,}\.[\w-]+/g, '[sesión]'],
  [/(Bearer\s+)[^\s"',]+/gi, '$1[sesión]'],
  [/([?&#](?:t|token|access_token|refresh_token)=)[^&\s"']+/gi, '$1[oculto]'],
  [/\b[0-9a-f]{32}\b/gi, '[token]'],
  [/\b[A-Z2-9]{4}(?:-[A-Z2-9]{4}){4}\b/g, '[código]'],
  [/\b[ABCDEFGHJKMNPQRSTWXYZ2-9]{20}\b/g, '[código]'],
];

export function redact(text: string): string {
  return RULES.reduce((out, [re, by]) => out.replace(re, by), text);
}
