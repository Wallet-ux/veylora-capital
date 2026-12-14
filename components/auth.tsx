"use client";
import { useState, type FormEvent } from "react";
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
}: {
  mode: string;
  local: boolean;
  passkeys: boolean;
}) {
  const [busy, set] = useState(false),
    [msg, update] = useState(""),
    [secret, save] = useState(""),
    [step, advance] = useState(false);
  const staff = mode === "admin-login",
    login = mode === "login" || staff,
    signup = mode === "register",
    profile = signup || mode === "onboarding";
  async function send(body: object) {
    set(true);
    update("");
    try {
      const result = await post(body, "/api/auth");
      if (result.next) location.assign(result.next);
      else {
        update(result.message);
        save(result.secret);
        if (mode === "verify") advance(true);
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
    if (profile)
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
            <form onSubmit={submit} className="stack">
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
                            {new Intl.DisplayNames("en", { type: "region" }).of(
                              k,
                            )}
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
                        <input name="accept" type="checkbox" required /> I agree
                        to the{" "}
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
                {(login || (signup && step) || mode === "reset") && (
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
                {((signup && step) || mode === "reset") && (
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
                    {secret && <code>{secret}</code>}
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
                  {login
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
            {!staff && (login || signup) && (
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
        <h2>{login ? "Access your account" : "Investor access"}</h2>
        <p>
          Use a unique password and an authenticator. Never give anyone your
          one-time code.
        </p>
        <Link href={login ? "/register" : "/login"} className="gold">
          {login ? "Create an account" : "Return to sign in"} →
        </Link>
        <Link href="/security">Security information →</Link>
      </div>
    </div>
  );
}
