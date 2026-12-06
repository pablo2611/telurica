import { createHmac } from "node:crypto";
import { kv } from "@/lib/kv";

export class ChatError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function isConfigured() {
  return process.env["SAVIA_ENABLED"] === "true" && !!process.env["NVIDIA_API_KEY"];
}

export function privateHash(value: string) {
  return createHmac("sha256", process.env["SAVIA_HASH_SECRET"] ?? process.env["NVIDIA_API_KEY"] ?? "").update(value).digest("hex");
}

export async function redis<T>(command: (string | number)[]): Promise<T> {
  try { return await kv<T>(command); } catch { throw new ChatError(503, "La caché está temporalmente desconectada."); }
}
