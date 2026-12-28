// Correo de una sugerencia (sin red, con pruebas en email.test.mjs).

export type Feedback = {
  id: string;
  kind: string;
  body: string;
  contact: string | null;
  tech: Record<string, unknown> | null;
  created_at: string;
};

const KINDS: Record<string, string> = {
  idea: 'Idea',
  fallo: 'Algo no funciona',
  otra: 'Otra cosa',
};

/** Solo se responde a algo con forma de correo. */
export function replyTo(contact: string | null): string | null {
  const c = contact?.trim() ?? '';
  return /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(c) && c.length <= 200 ? c : null;
}

/** Asunto y texto del correo. Texto plano: nada de lo que escriba alguien se interpreta. */
export function feedbackEmail(f: Feedback): { subject: string; text: string } {
  const kind = KINDS[f.kind] ?? f.kind;
  const first = f.body.trim().split(/\s+/).slice(0, 8).join(' ');
  const subject = `Hogarín · ${kind}: ${first.length > 60 ? `${first.slice(0, 57)}…` : first}`;
  const lines = [
    `${kind} · ${f.created_at}`,
    '',
    f.body.trim(),
    '',
    `Responder a: ${f.contact?.trim() || '(no ha dejado contacto)'}`,
  ];
  if (f.tech && Object.keys(f.tech).length > 0) {
    lines.push('', 'Datos técnicos:');
    for (const [k, v] of Object.entries(f.tech)) {
      lines.push(`- ${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`);
    }
  }
  lines.push('', `Id: ${f.id}`);
  return { subject: subject.replace(/[\r\n]+/g, ' '), text: lines.join('\n') };
}

/** Petición a Resend (https://resend.com/docs/api-reference/emails/send-email). */
export function resendRequest(
  f: Feedback,
  opts: { apiKey: string; to: string; from: string },
): { url: string; init: RequestInit } {
  const { subject, text } = feedbackEmail(f);
  const reply = replyTo(f.contact);
  return {
    url: 'https://api.resend.com/emails',
    init: {
      method: 'POST',
      headers: { Authorization: `Bearer ${opts.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: opts.from,
        to: [opts.to],
        subject,
        text,
        ...(reply ? { reply_to: reply } : {}),
      }),
    },
  };
}
