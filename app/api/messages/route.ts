import { desc, eq } from "drizzle-orm";
import { ensureDbSchema, getDb } from "../../../db";
import { messages } from "../../../db/schema";
import { getAdminUser } from "../../chatgpt-auth";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, string>;
    const name = body.name?.trim();
    const email = body.email?.trim();
    const message = body.message?.trim();
    if (!name || !email || !message) {
      return Response.json(
        { error: "Preencha nome, e-mail e mensagem." },
        { status: 400 },
      );
    }
    await ensureDbSchema();
    const [created] = await getDb()
      .insert(messages)
      .values({
        name: name.slice(0, 120),
        email: email.slice(0, 160),
        service: body.service?.trim().slice(0, 100) ?? "",
        message: message.slice(0, 3000),
      })
      .returning();
    return Response.json({ message: created }, { status: 201 });
  } catch {
    return Response.json(
      { error: "Nao foi possivel registrar a mensagem." },
      { status: 500 },
    );
  }
}

export async function GET() {
  const user = await getAdminUser();
  if (!user) return Response.json({ error: "Nao autorizado" }, { status: 401 });

  try {
    await ensureDbSchema();
    return Response.json({
      messages: await getDb()
        .select()
        .from(messages)
        .orderBy(desc(messages.createdAt))
        .limit(100),
    });
  } catch {
    return Response.json({ messages: [] });
  }
}

export async function PATCH(request: Request) {
  const user = await getAdminUser();
  if (!user) return Response.json({ error: "Nao autorizado" }, { status: 401 });

  const body = (await request.json()) as { id?: number; status?: string };
  if (!body.id || !body.status) {
    return Response.json({ error: "Dados invalidos" }, { status: 400 });
  }
  await ensureDbSchema();
  await getDb()
    .update(messages)
    .set({ status: body.status })
    .where(eq(messages.id, body.id));
  return Response.json({ ok: true });
}
