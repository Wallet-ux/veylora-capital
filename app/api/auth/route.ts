import { z } from "zod";
import { cookies } from "next/headers";
import { database, local, type Query } from "@/lib/database";
import { hostedSandbox } from "@/lib/release";
import { createProfile, details } from "@/lib/profile";
import {
  originOK,
  current,
  issue,
  provider,
  sessionName,
  cookie,
} from "@/lib/session";
import { bounded, limit, ensure, hash, PolicyError } from "@/lib/security";
import { seedInvestor } from "@/lib/finance";
import { randomBytes } from "node:crypto";
const email = z.string().trim().toLowerCase().pipe(z.email().max(254)),
  password = z.string().min(14).max(128);
const form = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("invite"),
    access: z.string().min(32).max(8192),
    refresh: z.string().min(8).max(512),
    password,
    confirm: password,
  }),
  z.strictObject({
    action: z.literal("signup"),
    email,
    password,
    confirm: password,
    profile: details,
  }),
  z.strictObject({
    action: z.literal("login"),
    email,
    password: z.string().max(128),
    staff: z.boolean(),
  }),
  z.strictObject({ action: z.literal("onboard"), profile: details }),
  z.strictObject({ action: z.literal("recover"), email }),
  z.strictObject({
    action: z.literal("reset"),
    password,
    confirm: password,
    code: z.string().max(6).optional(),
  }),
  z.strictObject({
    action: z.enum([
      "google",
      "factor",
      "practice",
      "logout",
      "revoke",
      "passkey",
      "addkey",
      "phone",
    ]),
  }),
  z.strictObject({
    action: z.enum(["verify", "step", "verifyphone"]),
    code: z.string().regex(/^\d{6}$/),
  }),
  z.strictObject({
    action: z.enum(["keylogin", "keysave"]),
    challengeId: z.string().max(256),
    credential: z.record(z.string(), z.unknown()),
  }),
]);
const ok = (next: string) => Response.json({ next });
async function invited(q: Query, id: string) {
  return (
    hostedSandbox &&
    (
      await q(
        "select user_id from vc_private.staff_invitations where user_id=$1 and activated_at is null and expires_at>now()",
        [id],
      )
    ).length === 1
  );
}
export async function POST(r: Request) {
  try {
    ensure(originOK(r));
    const db = await database(),
      q = db.q;
    const ip = process.env.VERCEL
      ? r.headers.get("x-real-ip") || "unknown"
      : "local";
    await limit(q, "auth" + ip, 35);
    const x = form.parse(JSON.parse(await bounded(r, 32768)));
    const jar = await cookies();
    let browser = jar.get("vc-device")?.value;
    if (!browser) {
      browser = randomBytes(24).toString("hex");
      jar.set("vc-device", browser, { ...cookie, maxAge: 7776000 });
    }
    const device = hash(browser + (r.headers.get("user-agent") || ""));
    if (x.action === "logout" || x.action === "revoke") {
      const token = hash(jar.get(sessionName)?.value || "");
      if (x.action === "revoke") {
        const principal = await current(q);
        ensure(principal);
        await q("delete from sessions where user_id=$1", [principal.id]);
      } else await q("delete from sessions where token_hash=$1", [token]);
      jar.delete(sessionName);
      if (!local)
        await (
          await provider()
        ).signOut({ scope: x.action === "logout" ? "local" : "global" });
      return ok("/login");
    }
    if (x.action === "practice") {
      ensure(local);
      await limit(q, "practice", 10);
      await db.tx(async (t) => {
        const id = await seedInvestor(t);
        await issue(t, id, false, device);
      });
      return ok("/dashboard");
    }
    const auth = await provider(),
      base = process.env.APP_ORIGIN?.trim();
    ensure(base?.startsWith("https://"));
    const callback = base + "/auth/callback";
    if (x.action === "invite") {
      ensure(
        hostedSandbox && x.confirm === x.password,
        "Passwords must match.",
        400,
      );
      const result = await auth.setSession({
        access_token: x.access,
        refresh_token: x.refresh,
      });
      const {
        data: { user },
      } = await auth.getUser();
      ensure(
        !result.error &&
          user?.email_confirmed_at &&
          (await invited(q, user.id)),
        "Staff invitation expired or unavailable.",
        403,
      );
      const changed = await auth.updateUser({ password: x.password });
      ensure(
        !changed.error,
        "Choose a different password or request a new invitation.",
        400,
      );
      jar.set("vc-staff", "yes", { ...cookie, maxAge: 600 });
      return ok("/verify");
    }
    if ("email" in x) await limit(q, "signin" + x.email.toLowerCase(), 6);
    if (x.action === "google") {
      ensure(process.env.GOOGLE_AUTH === "enabled");
      jar.delete("vc-staff");
      const { data } = await auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: callback, skipBrowserRedirect: true },
      });
      ensure(
        data.url &&
          new URL(data.url).origin ===
            new URL(process.env.SUPABASE_URL!).origin,
      );
      return ok(data.url);
    }
    if (x.action === "recover") {
      await auth.resetPasswordForEmail(x.email, {
        redirectTo: callback + "?flow=recover",
      });
      return Response.json({
        message:
          "If eligible, you will receive an email. Open it in this browser.",
      });
    }
    if (x.action === "signup" || x.action === "reset") {
      ensure(x.password === x.confirm, "Passwords must match.", 400);
      if (x.action === "signup") {
        jar.delete("vc-staff");
        const result = await auth.signUp({
          email: x.email,
          password: x.password,
          options: {
            data: { registration: x.profile },
            emailRedirectTo: callback,
          },
        });
        ensure(
          result.error?.status !== 429,
          "Email delivery is rate limited. Wait before requesting another email.",
          429,
        );
        ensure(
          result.error?.code !== "email_address_not_authorized",
          "This email cannot receive verification until a sender is configured.",
          403,
        );
        ensure(
          !result.error,
          "Registration could not be completed. Check your details and use a unique password.",
          400,
        );
        if (result.data.session) {
          await auth.signOut({ scope: "local" });
          throw new PolicyError(
            "Email verification is unavailable. Contact the site operator.",
            503,
          );
        }
        return Response.json({
          message:
            "Check your inbox. Verify your address in this browser to continue.",
        });
      }
      const { data } = await auth.getUser();
      ensure(data.user?.email_confirmed_at && data.user);
      const recoveryFactors = await auth.mfa.listFactors();
      ensure(recoveryFactors.data);
      const totp = recoveryFactors.data.totp[0];
      if (totp) {
        ensure(
          x.code && /^\d{6}$/.test(x.code),
          "An authenticator code is required.",
          400,
        );
        const checked = await auth.mfa.challengeAndVerify({
          factorId: totp.id,
          code: x.code,
        });
        ensure(!checked.error, "Code expired or incorrect.", 400);
      }
      const assigned = await q("select 1 from user_roles where user_id=$1", [
        data.user.id,
      ]);
      ensure(
        !assigned.length || totp,
        "Staff recovery requires supervised verification.",
      );
      ensure(
        !(await auth.updateUser({ password: x.password })).error,
        "Use a different password or complete identity verification.",
        400,
      );
      await q("delete from sessions where user_id=$1", [data.user.id]);
      await auth.signOut();
      return ok("/login");
    }
    if (x.action === "login") {
      const { data, error } = await auth.signInWithPassword({
        email: x.email,
        password: x.password,
      });
      if (error || !data.user?.email_confirmed_at) {
        await q("insert into security_events(event) values('Failed sign-in')");
        throw new PolicyError(
          "Check your sign-in details and email verification.",
          401,
        );
      }
      const [assigned] = await q(
        "select role from user_roles where user_id=$1",
        [data.user.id],
      );
      if (Boolean(assigned || (await invited(q, data.user.id))) !== x.staff) {
        await auth.signOut({ scope: "local" });
        throw new PolicyError(
          "Use the correct sign-in portal for this account.",
          403,
        );
      }
      jar.set("vc-staff", x.staff ? "yes" : "no", { ...cookie, maxAge: 600 });
      return ok("/verify");
    }
    if (["passkey", "keylogin", "addkey", "keysave"].includes(x.action)) {
      ensure(process.env.PASSKEYS === "enabled");
      if (x.action === "addkey" || x.action === "keysave")
        ensure((await current(q))?.fresh);
      if (x.action === "passkey" || x.action === "addkey") {
        const v =
          x.action === "passkey"
            ? await auth.passkey.startAuthentication()
            : await auth.passkey.startRegistration();
        ensure(v.data, "Passkeys unavailable.", 400);
        return Response.json(v.data);
      }
      if (x.action === "keylogin" || x.action === "keysave") {
        const args = {
          challengeId: x.challengeId,
          credential: x.credential as never,
        };
        const result =
          x.action === "keylogin"
            ? await auth.passkey.verifyAuthentication(args)
            : await auth.passkey.verifyRegistration(args);
        ensure(!result.error);
        jar.delete("vc-staff");
        return ok(x.action === "keylogin" ? "/verify" : "/dashboard/security");
      }
    }
    const {
      data: { user },
    } = await auth.getUser();
    ensure(
      user?.email_confirmed_at && user.email,
      "Verify your email or sign in again.",
      401,
    );
    await limit(q, "factor" + user.id, 12);
    const staff = jar.get("vc-staff")?.value === "yes";
    const role = (
      await q("select role from user_roles where user_id=$1", [user.id])
    )[0];
    const pending = !role && (await invited(q, user.id));
    ensure(!pending || staff, "Use the staff portal to finish setup.");
    const profile = (
      await q("select id,phone,suspended from profiles where id=$1", [user.id])
    )[0];
    ensure(!profile?.suspended);
    if (x.action === "phone" || x.action === "verifyphone") {
      ensure(
        (await current(q))?.id === user.id &&
          profile.phone &&
          process.env.SMS_VERIFICATION === "enabled",
      );
      const v =
        x.action === "phone"
          ? await auth.updateUser({ phone: profile.phone })
          : await auth.verifyOtp({
              type: "phone_change",
              phone: profile.phone,
              token: "code" in x ? x.code : "",
            });
      ensure(!v.error, "Unable to verify phone.", 400);
      return Response.json({
        message: x.action === "phone" ? "Code sent." : "Phone verified.",
      });
    }
    const { data: factors } = await auth.mfa.listFactors();
    ensure(factors);
    const factor = factors.totp[0];
    if (x.action === "factor") {
      ensure(
        Boolean(role || pending) === staff,
        "Use the correct sign-in portal.",
        403,
      );
      if (factor)
        return Response.json({ message: "Enter your authenticator code." });
      ensure(!role, "Administrator enrollment requires supervised setup.", 403);
      for (const prior of factors.all)
        if (prior.status === "unverified" && prior.factor_type === "totp")
          await auth.mfa.unenroll({ factorId: prior.id });
      const v = await auth.mfa.enroll({
        factorType: "totp",
        issuer: "Veylora Capital",
      });
      ensure(v.data);
      jar.set("vc-factor", v.data.id, { ...cookie, maxAge: 600 });
      return Response.json({
        secret: v.data.totp.secret,
        message:
          "Enter this setup key in your authenticator, then verify the code.",
      });
    }
    if (x.action === "verify" || x.action === "step") {
      const factorId = factor?.id || jar.get("vc-factor")?.value;
      ensure(factorId);
      const v = await auth.mfa.challengeAndVerify({ factorId, code: x.code });
      ensure(!v.error, "Code expired or incorrect.", 400);
      if (x.action === "step") {
        const u = await current(q);
        ensure(u?.id === user.id);
        await q("update sessions set step_at=now() where token_hash=$1", [
          u.token,
        ]);
        return Response.json({ message: "Identity confirmed." });
      }
    } else ensure(x.action === "onboard" && !profile && !role && !staff);
    ensure(
      (await auth.mfa.getAuthenticatorAssuranceLevel()).data?.currentLevel ===
        "aal2" && Boolean(role || pending) === staff,
    );
    if (pending) {
      ensure(staff && !profile && x.action === "verify");
      await db.tx(async (t) => {
        await t("select vc_private.accept_staff($1)", [user.id]);
        await issue(t, user.id, true, device);
      });
      jar.delete("vc-staff");
      jar.delete("vc-factor");
      return ok("/admin");
    }
    if (!profile) {
      const info = details.safeParse(
        x.action === "onboard" ? x.profile : user.user_metadata.registration,
      );
      if (!info.success) return ok("/onboarding");
      try {
        await db.tx((t) => createProfile(t, user.id, user.email!, info.data));
      } catch (e) {
        if ((e as { code?: string }).code !== "23505") throw e;
        if (x.action !== "onboard") return ok("/onboarding");
        throw new PolicyError(
          "Profile already in use. Choose a different username or sign in again.",
          409,
        );
      }
    }
    await db.tx((t) => issue(t, user.id, staff, device));
    jar.delete("vc-staff");
    jar.delete("vc-factor");
    return ok(staff ? "/admin" : "/dashboard");
  } catch (e) {
    return Response.json(
      {
        error:
          e instanceof PolicyError
            ? e.message
            : e instanceof z.ZodError
              ? "Check required fields, including the international phone number and password."
              : "Unable to complete authentication. Try again or contact support.",
      },
      { status: e instanceof PolicyError ? e.status : 400 },
    );
  }
}
