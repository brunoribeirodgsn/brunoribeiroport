import { getDb } from "../../../db";
import { pageViews } from "../../../db/schema";

export async function POST(request: Request) {
  try {
    const body = await request.json() as { path?: string };
    await getDb().insert(pageViews).values({ path: body.path?.slice(0, 200) || "/" });
    return Response.json({ ok: true }, { status: 201 });
  } catch { return Response.json({ ok: true }); }
}
