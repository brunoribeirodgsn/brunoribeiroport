import { ensureDbSchema, getDb } from "../../../db";
import { portfolioState } from "../../../db/schema";
import { defaultContent, type PortfolioContent } from "../../../lib/content";
import { getAdminUser } from "../../chatgpt-auth";

export async function GET() {
  try {
    await ensureDbSchema();
    const [row] = await getDb().select().from(portfolioState).limit(1);
    return Response.json({
      content: row?.content ? JSON.parse(row.content) : defaultContent,
    });
  } catch {
    return Response.json({ content: defaultContent });
  }
}

export async function PUT(request: Request) {
  const user = await getAdminUser();
  if (!user) return Response.json({ error: "Nao autorizado" }, { status: 401 });

  try {
    const body = (await request.json()) as { content?: PortfolioContent };
    if (!body.content || typeof body.content !== "object") {
      return Response.json({ error: "Conteudo invalido" }, { status: 400 });
    }
    const serialized = JSON.stringify(body.content);
    if (serialized.length > 1_500_000) {
      return Response.json({ error: "Conteudo muito grande" }, { status: 413 });
    }
    await ensureDbSchema();
    await getDb()
      .insert(portfolioState)
      .values({ id: 1, content: serialized })
      .onConflictDoUpdate({
        target: portfolioState.id,
        set: { content: serialized, updatedAt: new Date().toISOString() },
      });
    return Response.json({ ok: true, updatedAt: new Date().toISOString() });
  } catch {
    return Response.json({ error: "Nao foi possivel salvar." }, { status: 500 });
  }
}
