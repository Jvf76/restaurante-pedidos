import { env } from "cloudflare:workers";

export function database(): D1Database {
  if (!env.DB) throw new Error("D1 binding DB não está disponível.");
  return env.DB;
}

export function json(data: unknown, init: ResponseInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("cache-control", "no-store");
  return new Response(JSON.stringify(data), { ...init, headers });
}

export function error(message: string, status = 400) {
  return json({ error: message }, { status });
}

export function asPositiveInt(value: unknown) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}
