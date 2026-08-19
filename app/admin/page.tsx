import { count, eq } from "drizzle-orm";
import { ensureDbSchema, getDb } from "../../db";
import { messages, pageViews } from "../../db/schema";
import { getPortfolioContent } from "../../lib/content";
import { requireAdminUser } from "../chatgpt-auth";
import { AdminPanel } from "../../components/AdminPanel";

export const dynamic = "force-dynamic";

async function dashboardStats() {
  try {
    await ensureDbSchema();
    const db = getDb();
    const [[views], [allMessages], [newMessages]] = await Promise.all([
      db.select({ value: count() }).from(pageViews), db.select({ value: count() }).from(messages), db.select({ value: count() }).from(messages).where(eq(messages.status, "new")),
    ]);
    return { views: views.value, messages: allMessages.value, newMessages: newMessages.value };
  } catch { return { views: 0, messages: 0, newMessages: 0 }; }
}

export default async function AdminPage() {
  const user = process.env.NODE_ENV === "production" ? await requireAdminUser("/admin") : { displayName: "Bruno Ribeiro", email: "preview@local", fullName: "Bruno Ribeiro" };
  const [content, stats] = await Promise.all([getPortfolioContent(), dashboardStats()]);
  return <AdminPanel initialContent={content} user={user} stats={stats} />;
}
