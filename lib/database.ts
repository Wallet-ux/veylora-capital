import type { PGlite, Transaction } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import postgres from "postgres";
import { publicPreview } from "./release";
export type Query = <T = Record<string, string>>(
  text: string,
  values?: unknown[],
) => Promise<T[]>;
export type DB = {
  q: Query;
  tx: <T>(work: (q: Query) => Promise<T>) => Promise<T>;
};
function lite(p: PGlite | Transaction): Query {
  return async <T>(sql: string, values: unknown[] = []) =>
    (await p.query<T>(sql, values)).rows;
}
export async function embedded() {
  const { PGlite } = await import("@electric-sql/pglite");
  const p = new PGlite();
  for (const file of [
    "local.sql",
    "migrations/202612140001_core.sql",
    "seed.sql",
  ])
    await p.exec(await readFile(process.cwd() + "/supabase/" + file, "utf8"));
  return {
    p,
    q: lite(p),
    tx: <T>(work: (q: Query) => Promise<T>) =>
      p.transaction((t) => work(lite(t))),
  };
}
export function loopback(origin: string) {
  try {
    const url = new URL(origin);
    return (
      url.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(url.hostname) &&
      url.origin === origin
    );
  } catch {
    return false;
  }
}
export const local =
  !publicPreview &&
  !process.env.DATABASE_URL &&
  !process.env.VERCEL &&
  (!process.env.APP_ORIGIN || loopback(process.env.APP_ORIGIN));
async function open(): Promise<DB> {
  if (publicPreview) throw Error("No account database in public preview");
  if (local) return embedded();
  if (!process.env.DATABASE_URL) throw Error("Database unavailable");
  const sql = postgres(process.env.DATABASE_URL, {
    ssl: process.env.SUPABASE_CA_BASE64
      ? {
          ca: Buffer.from(process.env.SUPABASE_CA_BASE64, "base64"),
          rejectUnauthorized: true,
        }
      : "verify-full",
    prepare: false,
    max: 3,
    idle_timeout: 10,
    connect_timeout: 6,
  });
  const wrap =
    (s: Pick<typeof sql, "unsafe">): Query =>
    async <T>(t: string, v: unknown[] = []) =>
      Array.from(await s.unsafe(t, v as never[])) as T[];
  const [identity] = await sql`select current_user as name`;
  if (identity.name !== "vc_app") {
    await sql.end();
    throw Error("Restricted application login required");
  }
  return {
    q: wrap(sql),
    tx: <T>(work: (q: Query) => Promise<T>) =>
      sql.begin((s) => work(wrap(s))) as Promise<T>,
  };
}
const cache = globalThis as typeof globalThis & { vcDatabase?: Promise<DB> };
export function database() {
  return (cache.vcDatabase ??= open().catch((error) => {
    delete cache.vcDatabase;
    throw error;
  }));
}
