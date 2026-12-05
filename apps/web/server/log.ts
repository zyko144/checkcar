/**
 * Journaux structurés (JSON, une ligne par événement) : jamais de secret, de jeton, de contenu de document
 * ni de donnée personnelle superflue. Les clés sensibles sont masquées par sécurité.
 */
type Level = 'info' | 'warn' | 'error';
const SENSITIVE =
  /(token|secret|key|password|authorization|cookie|email|phone|body|content|base64|image)/i;

export function redact(data: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(data).map(([k, v]) => [
      k,
      SENSITIVE.test(k) ? '[masqué]' : typeof v === 'string' ? v.slice(0, 200) : v,
    ]),
  );
}

export function log(level: Level, event: string, data: Record<string, unknown> = {}) {
  const line = JSON.stringify({ level, event, at: new Date().toISOString(), ...redact(data) });
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.info(line);
}

export const reason = (e: unknown) =>
  (e instanceof Error ? e.message : typeof e === 'string' ? e : 'unknown').slice(0, 120);
