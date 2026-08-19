import { getChatGPTUser, isAdminUser } from "../../chatgpt-auth";

type SitesEnv = { BUCKET?: R2Bucket };
function runtimeEnv(): SitesEnv { return (globalThis as typeof globalThis & { __SITES_ENV__?: SitesEnv }).__SITES_ENV__ ?? {}; }

function allowed(user: Awaited<ReturnType<typeof getChatGPTUser>>) { return isAdminUser(user); }

export async function GET(request: Request) {
  const env = runtimeEnv();
  const key = new URL(request.url).searchParams.get("key");
  if (!key || !env.BUCKET) return new Response("Arquivo não encontrado", { status: 404 });
  const object = await env.BUCKET.get(key);
  if (!object) return new Response("Arquivo não encontrado", { status: 404 });
  const headers = new Headers(); object.writeHttpMetadata(headers); headers.set("etag", object.httpEtag); headers.set("cache-control", "public, max-age=31536000, immutable");
  return new Response(object.body, { headers });
}

export async function POST(request: Request) {
  const env = runtimeEnv();
  const user = await getChatGPTUser();
  if (!allowed(user)) return Response.json({ error: "Não autorizado" }, { status: 401 });
  if (!env.BUCKET) return Response.json({ error: "Armazenamento indisponível" }, { status: 503 });
  const form = await request.formData(); const file = form.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Selecione uma imagem" }, { status: 400 });
  if (!file.type.startsWith("image/") || file.size > 10 * 1024 * 1024) return Response.json({ error: "Use uma imagem de até 10 MB" }, { status: 400 });
  const safe = file.name.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(-90) || "imagem.webp";
  const key = `media/${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${safe}`;
  await env.BUCKET.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type || "application/octet-stream" } });
  return Response.json({ key, url: `/api/media?key=${encodeURIComponent(key)}` }, { status: 201 });
}

export async function DELETE(request: Request) {
  const env = runtimeEnv();
  const user = await getChatGPTUser(); if (!allowed(user)) return Response.json({ error: "Não autorizado" }, { status: 401 });
  const key = new URL(request.url).searchParams.get("key"); if (!key || !env.BUCKET) return Response.json({ error: "Arquivo inválido" }, { status: 400 });
  await env.BUCKET.delete(key); return Response.json({ ok: true });
}
