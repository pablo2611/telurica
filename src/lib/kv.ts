/**
 * Cliente mínimo de Redis (Upstash REST). Solo para código de servidor: lee las
 * credenciales de la integración de Vercel (KV_*) o de Upstash (UPSTASH_*).
 */
export function kvConfigured() {
  const endpoint = process.env["UPSTASH_REDIS_REST_URL"] ?? process.env["KV_REST_API_URL"];
  return !!endpoint && endpoint.startsWith("https://");
}

export class KvError extends Error {}

export async function kv<T>(command: (string | number)[], timeoutMs = 2500): Promise<T> {
  const endpoint = process.env["UPSTASH_REDIS_REST_URL"] ?? process.env["KV_REST_API_URL"];
  if (!endpoint || !endpoint.startsWith("https://")) throw new KvError("Redis no está configurado");
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env["UPSTASH_REDIS_REST_TOKEN"] ?? process.env["KV_REST_API_TOKEN"]}`, "Content-Type": "application/json" },
    body: JSON.stringify(command), signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new KvError(`Redis respondió ${response.status}`);
  const body = await response.json() as { result: T; error?: string };
  if (body.error) throw new KvError("Redis devolvió un error");
  return body.result;
}
