"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Button } from "./ui/button";
import { FieldGroup } from "./ui/field";
import { post, TextField, Select, problem } from "./common";
import { regions, risks } from "@/lib/domain";
export function Passkey({ register = false }: { register?: boolean }) {
  async function ceremony() {
    try {
      if (!window.PublicKeyCredential?.parseRequestOptionsFromJSON)
        throw Error("Passkeys require a compatible browser.");
      const data = await post<{
        challenge_id: string;
        options: PublicKeyCredentialCreationOptionsJSON &
          PublicKeyCredentialRequestOptionsJSON;
      }>({ action: register ? "addkey" : "passkey" }, "/api/auth");
      const key = register
        ? await navigator.credentials.create({
            publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(
              data.options,
            ),
          })
        : await navigator.credentials.get({
            publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(
              data.options,
            ),
          });
      if (key instanceof PublicKeyCredential) {
        const res = await post(
          {
            action: register ? "keysave" : "keylogin",
            credential: key.toJSON(),
            challengeId: data.challenge_id,
          },
          "/api/auth",
        );
        location.assign(res.next);
      }
    } catch (e) {
      problem(e);
    }
  }
  return (
    <Button type="button" variant="outline" onClick={ceremony}>
      {register ? "Register passkey" : "Use a passkey"}
    </Button>
  );
}
export function Auth({
  mode,
  local,
  passkeys,
  google,
  restrictedEmail,
  failedCallback,
}: {
  mode: string;
  local: boolean;
  passkeys: boolean;
  google: boolean;
  restrictedEmail: boolean;
  failedCallback: boolean;
}) {
  const [busy, set] = useState(false),
    [msg, update] = useState(
      failedCallback
        ? "That link expired or was opened in another browser. Sign in again or request a fresh recovery email."
        : "",
    ),
    [secret, save] = useState(""),
    [sent, setSent] = useState(false),
    [step, advance] = useState(false);
  const invite = mode === "invite",
    staff = mode === "admin-login" || invite,
    login = mode === "login" || mode === "admin-login",
    signup = mode === "register",
    profile = signup || mode === "onboarding";
  const invitation = useRef<{ access: string; refresh: string } | null>(null);
  useEffect(() => {
    if (!invite || !location.hash) return;
    const params = new URLSearchParams(location.hash.slice(1));
    history.replaceState(
      history.state,
      "",
      location.pathname + location.search,
    );
    const access = params.get("access_token"),
      refresh = params.get("refresh_token");
    if (params.get("type") === "invite" && access && refresh)
      invitation.current = { access, refresh };
  }, [invite]);
  async function send(body: object) {
    set(true);
    update("");
    try {
      const result = await post(body, "/api/auth");
      if (result.next) location.assign(result.next);
      else {
        update(result.message);
        if (signup || mode === "recover") setSent(true);
        if (mode === "verify") {
          save(result.secret || "");
          advance(true);
        }
      }
    } catch (e) {
      update(e instanceof Error ? e.message : "Please try again.");
    } finally {
      set(false);
    }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (signup && !step) {
      advance(true);
      return;
    }
    const { email, password, confirm, ...info } = data;
    if (invite) {
      if (!invitation.current)
        return update(
          "Open the original invitation link. If it has expired, request a fresh invitation.",
        );
      send({ action: "invite", ...invitation.current, password, confirm });
    } else if (profile)
      send(
        signup
          ? { action: "signup", email, password, confirm, profile: info }
          : { action: "onboard", profile: info },
      );
    else if (login) send({ action: "login", email, password, staff });
    else if (mode === "verify")
      send(step ? { action: "verify", code: data.code } : { action: "factor" });
    else send({ action: mode, ...data });
  }
  return (
    <div className="two">
      <div className="panel stack">
        {local ? (
          <>
            <h2>
              {staff ? "Restricted access" : "Try the investor workspace"}
            </h2>
            <p>
              {staff
                ? "Administrator access requires a dedicated Supabase project, assigned staff permissions and verified multifactor authentication."
                : "The local sandbox creates a private practice session with virtual USD. No personal details or payment information are needed. Sessions expire and practice records reset on a server restart."}
            </p>
            {!staff && (
              <Button
                disabled={busy}
                onClick={() => send({ action: "practice" })}
              >
                Open practice account →
              </Button>
            )}
            <small>
              Email registration, Google and recovery require the dedicated
              authentication service.
            </small>
          </>
        ) : (
          <>
            {restrictedEmail && (signup || mode === "recover") && (
              <p>
                Verification emails are currently limited to members of the
                Supabase project team. General email access is pending sender
                setup.
              </p>
            )}
            {sent ? (
              <Link className="gold" href="/login">
                Return to login →
              </Link>
            ) : (
              <form method="post" onSubmit={submit} className="stack">
                {invite && (
                  <p>
                    Accept your staff invitation. Set a password, then connect
                    your authenticator. This account cannot move money.
                  </p>
                )}
                {signup && (
                  <small>
                    {step
                      ? "Step 2 of 2 · Sign-in details"
                      : "Step 1 of 2 · Investor profile"}
                  </small>
                )}
                {mode === "verify" && !step && (
                  <p>
                    Continue to set up your authenticator or enter the code from
                    your existing app.
                  </p>
                )}
                {mode === "onboarding" && (
                  <p>
                    Complete your investor profile. If you already tried a
                    username, choose another one.
                  </p>
                )}
                <FieldGroup>
                  {profile && (
                    <fieldset hidden={signup && step}>
                      <FieldGroup>
                        {[
                          ["first", "First name"],
                          ["last", "Last name"],
                          ["username", "Username"],
                          ["phone", "Phone including country code"],
                        ].map(([name, label]) => (
                          <TextField
                            key={name}
                            name={name}
                            label={label}
                            required
                            type={name === "phone" ? "tel" : "text"}
                            autoComplete={
                              {
                                first: "given-name",
                                last: "family-name",
                                username: "username",
                                phone: "tel",
                              }[name]
                            }
                            placeholder={
                              name === "phone" ? "+12025550123" : undefined
                            }
                            pattern={
                              name === "phone"
                                ? "\\+[0-9]{7,15}"
                                : name === "username"
                                  ? "[A-Za-z0-9_]{3,32}"
                                  : undefined
                            }
                            maxLength={name === "username" ? 32 : 60}
                          />
                        ))}
                        <Select
                          label="Country of residence"
                          name="country"
                          required
                        >
                          {regions.map((k) => (
                            <option value={k} key={k}>
                              {new Intl.DisplayNames("en", {
                                type: "region",
                              }).of(k)}
                            </option>
                          ))}
                        </Select>
                        <Select
                          name="risk"
                          label="Highest level of loss risk you can accept"
                        >
                          {risks.slice(1).map((r, i) => (
                            <option value={i + 1} key={r}>
                              {r}
                            </option>
                          ))}
                        </Select>
                        <label>
                          <input name="accept" type="checkbox" required /> I
                          agree to the{" "}
                          <Link className="gold" href="/terms">
                            terms
                          </Link>{" "}
                          and{" "}
                          <Link className="gold" href="/privacy">
                            privacy policy
                          </Link>
                          .
                        </label>
                      </FieldGroup>
                    </fieldset>
                  )}
                  {(login || (signup && step) || mode === "recover") && (
                    <TextField
                      label="Email address"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                    />
                  )}
                  {(invite ||
                    login ||
                    (signup && step) ||
                    mode === "reset") && (
                    <TextField
                      label={
                        login ? "Password" : "Password · 14 characters minimum"
                      }
                      type="password"
                      name="password"
                      autoComplete={login ? "current-password" : "new-password"}
                      minLength={login ? 1 : 14}
                      maxLength={128}
                      required
                    />
                  )}
                  {(invite || (signup && step) || mode === "reset") && (
                    <TextField
                      label="Confirm password"
                      type="password"
                      name="confirm"
                      required
                    />
                  )}
                  {mode === "reset" && (
                    <TextField
                      name="code"
                      label="Authenticator code if enrolled"
                      autoComplete="one-time-code"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                    />
                  )}
                  {mode === "verify" && step && (
                    <>
                      {secret && (
                        <>
                          <p>
                            In your authenticator app, add a time-based account
                            using this setup key. Keep the key private.
                          </p>
                          <code className="break-all">{secret}</code>
                        </>
                      )}
                      <TextField
                        label="Authenticator code"
                        name="code"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        pattern="[0-9]{6}"
                        required
                      />
                    </>
                  )}
                </FieldGroup>
                <div className="actions">
                  {signup && step && (
                    <button type="button" onClick={() => advance(false)}>
                      Back
                    </button>
                  )}
                  <Button disabled={busy} type="submit">
                    {busy
                      ? "Please wait…"
                      : login
                        ? "Log in"
                        : signup && step
                          ? "Create account"
                          : mode === "recover"
                            ? "Send recovery email"
                            : mode === "reset"
                              ? "Update password"
                              : "Continue"}
                  </Button>
                </div>
              </form>
            )}
            {google && !sent && !staff && (login || signup) && (
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => send({ action: "google" })}
              >
                Continue with Google
              </Button>
            )}
            {login && !staff && passkeys && <Passkey />}
            {login && <Link href="/recover">Forgot password?</Link>}
          </>
        )}
        {msg && <p role="alert">{msg}</p>}
      </div>
      <div className="stack">
        <h2>
          {staff
            ? "Staff access"
            : login
              ? "Access your account"
              : "Investor access"}
        </h2>
        <p>
          Use a unique password and an authenticator. Never give anyone your
          one-time code.
        </p>
        <Link
          href={staff ? "/login" : login ? "/register" : "/login"}
          className="gold"
        >
          {staff
            ? "Investor login"
            : login
              ? "Create an account"
              : "Return to sign in"}{" "}
          →
        </Link>
        {mode === "login" && (
          <Link href="/admin-login">Administrator sign in →</Link>
        )}
        <Link href="/security">Security information →</Link>
      </div>
    </div>
  );
}
