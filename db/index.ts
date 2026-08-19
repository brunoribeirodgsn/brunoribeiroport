import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";

type SitesEnv = { DB?: D1Database };

function runtimeEnv(): SitesEnv {
  return (globalThis as typeof globalThis & { __SITES_ENV__?: SitesEnv }).__SITES_ENV__ ?? {};
}

export function getDb() {
  const env = runtimeEnv();
  if (!env.DB) {
    throw new Error(
      "Cloudflare D1 binding `DB` is unavailable. Set the `d1` field in .openai/hosting.json to `DB` or let your control plane inject the real binding values before using the database."
    );
  }

  return drizzle(env.DB, { schema });
}
