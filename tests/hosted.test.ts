import { expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { releaseMode } from "../lib/release";
import { embedded } from "../lib/database";
import { createProfile } from "../lib/profile";
import { identify } from "../lib/principal";
import { consoleData } from "../lib/administration";
import { account } from "../lib/account";

it("requires a complete, matching, explicitly enabled production binding", () => {
  const ref = "a".repeat(20);
  const env = {
    VERCEL: "1",
    VERCEL_ENV: "production",
    VERCEL_PROJECT_PRODUCTION_URL: "example.test",
    VEYLORA_ACCOUNT_MODE: "sandbox",
    APP_ORIGIN: "https://example.test",
    SUPABASE_URL: "https://" + ref + ".supabase.co",
    SUPABASE_PUBLISHABLE_KEY: "sb_publishable_" + randomUUID(),
    SUPABASE_CA_BASE64: randomUUID(),
    DATABASE_URL:
      "postgresql://vc_app." +
      ref +
      ":" +
      randomUUID() +
      "@region.pooler.supabase.com:6543/postgres",
  };
  expect(releaseMode(env)).toBe("sandbox");
  for (const k of Object.keys(env).filter((k) => k !== "VERCEL"))
    expect(releaseMode({ ...env, [k]: "" })).toBe("preview");
  expect(releaseMode({ ...env, VEYLORA_PUBLIC_PREVIEW: "1" })).toBe("preview");
  expect(
    releaseMode({
      ...env,
      DATABASE_URL: env.DATABASE_URL.replace("vc_app", "postgres"),
    }),
  ).toBe("preview");
  expect(releaseMode({ ...env, VERCEL_ENV: "preview" })).toBe("preview");
});

it("isolates staff activation, investor profiles and read-only finance under the server role", async () => {
  const db = await embedded();
  const owner = randomUUID(),
    investor = randomUUID();
  try {
    await db.p.exec(
      "alter table auth.users add email text, add invited_at timestamptz, add email_confirmed_at timestamptz; create table auth.mfa_factors(user_id uuid,factor_type text,status text)",
    );
    for (const file of [
      "migrations/202612140002_staff_invitations.sql",
      "hosted-sandbox.sql",
    ])
      await db.p.exec(await readFile("supabase/" + file, "utf8"));
    await db.q(
      "insert into auth.users values($1,'staff@example.test',now(),null),($2,'investor@example.test',null,now())",
      [owner, investor],
    );
    await db.q(
      "insert into vc_private.staff_invitations(user_id,email,role,approved_by) values($1,'staff@example.test','super','test')",
      [owner],
    );
    const activate = (id: string) =>
      db.q("select vc_private.accept_staff($1)", [id]);
    await db.q("set role vc_app");
    await expect(activate(owner)).rejects.toThrow();
    await db.q("reset role");
    await db.q("update auth.users set email_confirmed_at=now()");
    await db.q("set role vc_app");
    await expect(activate(owner)).rejects.toThrow();
    await db.q("reset role");
    await db.q(
      "insert into auth.mfa_factors select id,'totp','verified' from auth.users",
    );
    await db.q("set role vc_app");
    await expect(activate(investor)).rejects.toThrow();
    await activate(owner);
    await expect(activate(owner)).rejects.toThrow();
    await createProfile(db.q, investor, "investor@example.test", {
      first: "Test",
      last: "Account",
      phone: "+12025550123",
      username: "testaccount",
      country: "US",
      risk: 3,
      accept: "on",
    });
    expect((await account(db.q, investor)).cash).toBe(0);
    await db.q(
      "insert into sessions(token_hash,user_id,staff) values('owner',$1,true),('investor',$2,false)",
      [owner, investor],
    );
    const staff = await identify(db.q, "owner"),
      user = await identify(db.q, "investor");
    expect((await consoleData(db.q, staff)).role).toBe("super");
    await expect(consoleData(db.q, user)).rejects.toThrow();
    await expect(
      db.q("insert into user_roles values($1,'super')", [investor]),
    ).rejects.toThrow();
    await expect(
      db.q(
        "insert into transactions(user_id,request_id,kind,amount) values($1,$2,'deposit',30000)",
        [investor, randomUUID()],
      ),
    ).rejects.toThrow();
  } finally {
    await db.p.close();
  }
});
