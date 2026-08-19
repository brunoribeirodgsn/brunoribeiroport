import { del, get, put } from "@vercel/blob";
import { getChatGPTUser, isAdminUser } from "../../chatgpt-auth";

function allowed(user: Awaited<ReturnType<typeof getChatGPTUser>>) { return isAdminUser(user); }

export async function GET(request: Request) {
  const key = new URL(request.url).searchParams.get("key");
  if (!key) return new Response("Arquivo nao encontrado", { status: 404 });
  try {
    const result = await get(key, { access: "public" });
    if (!result || result.statusCode !== 200) return new Response("Arquivo nao encontrado", { status: 404 });
    return Response.redirect(result.blob.url, 302);
  } catch { return new Response("Arquivo nao encontrado", { status: 404 }); }
}

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!allowed(user)) return Response.json({ error: "Nao autorizado" }, { status: 401 });
  if (!process.env.BLOB_READ_WRITE_TOKEN) return Response.json({ error: "Armazenamento indisponivel" }, { status: 503 });
  const form = await request.formData(); const file = form.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Selecione uma imagem" }, { status: 400 });
  if (!file.type.startsWith("image/") || file.size > 10 * 1024 * 1024) return Response.json({ error: "Use uma imagem de ate 10 MB" }, { status: 400 });
  const safe = file.name.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(-90) || "imagem.webp";
  const key = `media/${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${safe}`;
  const blob = await put(key, file, { access: "public", contentType: file.type || "application/octet-stream", addRandomSuffix: false, cacheControlMaxAge: 31536000 });
  return Response.json({ key: blob.pathname, url: blob.url }, { status: 201 });
}

export async function DELETE(request: Request) {
  const user = await getChatGPTUser(); if (!allowed(user)) return Response.json({ error: "Nao autorizado" }, { status: 401 });
  const key = new URL(request.url).searchParams.get("key"); if (!key) return Response.json({ error: "Arquivo invalido" }, { status: 400 });
  await del(key); return Response.json({ ok: true });
}
