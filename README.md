# Veylora Capital

**Invest Beyond Boundaries.** Educational account sandbox, 14 December 2026. No brokerage, custody, real deposits, withdrawals or trades. Never upload payment or identity documents. No live-money mode exists. Read the [security audit](SECURITY_AUDIT.md) and [financial release gates](DEPLOYMENT_CHECKLIST.md).

## Public website

The [hosted sandbox](https://veylora-capital.vercel.app) supports [registration](https://veylora-capital.vercel.app/register), [investor login](https://veylora-capital.vercel.app/login) and [staff login](https://veylora-capital.vercel.app/admin-login). Email verification and authenticator enrollment are required. New investors have zero funds. Hosted orders, adjustments, deposits, withdrawals and bank callbacks are disabled. The local practice environment is separate.

The [built-in Supabase sender](https://supabase.com/docs/guides/auth/auth-smtp) only delivers to project team members. Use a dedicated verified domain and configure custom SMTP in Supabase before external onboarding. Test signup and recovery in the originating browser and only then set AUTH_CUSTOM_SMTP=enabled in Vercel to remove the notice. GOOGLE_AUTH=enabled is separate and requires a configured OAuth client. Never grant someone project access to work around the email restriction.

On a new empty project apply both migrations in order, then seed.sql and hosted-sandbox.sql. Review the exact site and callback URLs in supabase/config.toml before applying the auth configuration. Set VEYLORA_ACCOUNT_MODE=sandbox only on the dedicated production target with APP_ORIGIN matching its canonical Vercel domain, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_CA_BASE64 (base64 of the provider PEM root CA), and a TLS DATABASE_URL using the restricted vc_app.<project-ref> transaction pooler on port 6543 and database postgres. Store secrets with the deployment provider. Never use a service key in the application. To disable account access set VEYLORA_PUBLIC_PREVIEW=1 and redeploy. Missing or mismatched bindings default to the educational preview.

Exchange-rate history comes from the [European Central Bank](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html) via [Frankfurter](https://frankfurter.dev). Dated values are indicative. The public site checks for newer observations and falls back to its dated snapshot. Other feeds remain subject to distribution rights.

## Run locally

Use Node 24 and npm. The local database is an isolated, in-memory PostgreSQL instance via PGlite. No Docker, personal accounts or secrets are required. From the repository root in PowerShell run the following commands.

```powershell
npm.cmd ci --ignore-scripts
npm.cmd run markets
npm.cmd run dev
```

Open [the local application](http://127.0.0.1:3000). Choose **Log in → Open practice account**. Each entry creates an independent virtual investor. The ledger starts with a $62,500 virtual deposit and four allocations totaling $51,000. Try investing $300, examining the receipt, placing a withdrawal request, opening a ticket and revoking all sessions. Restarting the server discards local records. Requests remain pending in this UI until separately reconciled and approved. Run `npm run demo` for a complete isolated settlement walkthrough with two synthetic reviewers. That script uses its own database and never issues a browser administrator session.

`npm run markets` downloads actual daily or monthly history into the ignored .sandbox directory. Network access to FRED and Frankfurter is needed for the first fetch. Missing series show an unavailable state. Refresh the local cache with the same command and restart to clear the 15-minute process cache. Use `npm run build` and `npm run start` for an optimized local evaluation on port 3000 after stopping development. Leave .env.local absent for practice. Use a secrets manager outside cloud-synced folders for provider credentials.

## Application map

|Path or module|Responsibility|
|---|---|
|app/[[...path]] and components|Public catalog, plan detail, comparison, calculator, markets, support and statutory drafts, account entry|
|app/dashboard and components/workspace|Investor charts, wallet, tickets, notification inbox, settings, account and session controls|
|app/admin and lib/administration|Separate authorization boundary, review queues, publishing, reconciliation, audit and reports|
|app/api and lib/session|Same-origin validated JSON actions, verified provider identity, scoped reads and step-up|
|lib/finance, lib/account, lib/domain|Double-entry journal, valuation reads, portfolio arithmetic and USD formatting|
|supabase|PostgreSQL migrations, hosted financial restrictions, illustrative portfolio seed and a local-only Auth schema shim|
|tests, ops and .github|Regression tests, backup worker templates and private CI configuration|

Read [design tokens](DESIGN.md), [the implementation plan](IMPLEMENTATION_PLAN.md), [threat model](THREAT_MODEL.md), [security architecture](SECURITY.md), [authorization](ACCESS_CONTROL.md), [privacy](DATA_PRIVACY.md), [incident playbook](INCIDENT_RESPONSE.md), [recovery](DISASTER_RECOVERY.md) and [test evidence](TESTING.md).

## Financial conventions

The latest investor instruction sets the minimum at $300. Essential, Foundation and Momentum now start at $300, $350 and $400, preserving separate tiers below Growth at $500. Strategic, Premier, Capital, Prestige, Signature and Private Reserve retain $1,000, $2,000, $5,000, $10,000, $25,000 and $50,000. Minimums are enforced in USD cents. No independent securities can be purchased. Illustrative fees and projections are editable assumptions. Plans must contain five positive allocations totaling 100%. Eligibility is a per-country demo allowlist plus a self-declared risk ceiling. It confers no legal eligibility.

Simulated unit values are seeded for 366 dates and do not follow live prices. They remain fixed until a reviewed migration supplies further valuations. A holding uses its original cost times the latest NAV divided by entry NAV, rounded to cents. Closing posts realized differences separately. The chart tracks open holdings by valuation date, including changes in invested capital. Simple cumulative ROI equals realized plus unrealized investment gain divided by cumulative purchase cost. It is neither annualized nor time-weighted. Fees are assumptions in planning, not accrued against holdings. The calculator subtracts the stated fee from nominal return, derives a monthly equivalent from the compounding frequency and adds contributions at month end. All results are hypothetical.

USD is the book currency. EUR and GBP are display equivalents only. The public selector applies to the current page and each detail page shows all three. Dashboard dates follow the investor locale and zone. English copy is currently shipped. Locales for US/UK English, German, Spanish, Italian and French are available for formatting. Translation catalogs and reviewed local-language disclosures are outstanding.

## Dedicated private configuration

1. Complete separate account registration, MFA, recovery storage and project creation as described in [deployment checklist](DEPLOYMENT_CHECKLIST.md). Do not reuse another project, Git remote or API key.
2. On a **new private staging Supabase project only**, run supabase/migrations/202612140001_core.sql as migration owner, then supabase/seed.sql once. Never run local.sql there. The project must be empty and able to create a non-owner role named vc_app. Inspect default grants, role membership and RLS. Do not weaken them to work around a connection failure.
3. Enable LOGIN only on vc_app and assign a generated password through a password prompt or approved secrets tool. Use its TLS connection in DATABASE_URL, never the owner, postgres or service-role key. The server checks current_user. Supply the trusted database CA through the runtime trust store if required. Protect connection pool capacity per environment. No service key is needed.
4. Configure APP_ORIGIN as the exact protected HTTPS origin with no trailing slash. Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY. Enable email confirmation, SMTP, short-lived single-use links, strong password rules, leaked-password rejection, TOTP, provider rate limits and session policies. Allow only the exact /auth/callback and /auth/callback?flow=recover redirects. Configure a dedicated Google OAuth consent screen and client with the callback listed by Supabase. Test sign-up, confirmation and recovery in the original browser using synthetic addresses. Set SMS_VERIFICATION or PASSKEYS to enabled only after the provider, relying party and SMS sender have been tested. Passkeys supplement TOTP.
5. Grant staff roles using the supervised steps in [access control](ACCESS_CONTROL.md). Log in at /admin-login. Ordinary sign-up cannot choose a role. No production principals are provisioned by the seed.

## Integrations

See [.env.example](.env.example). Every setting is server-side. Real-money adapters are intentionally absent.

- Private local history uses [FRED](https://fred.stlouisfed.org/series/SP500) and [Frankfurter](https://frankfurter.dev/). EUR/GBP use the ECB series, with a dated December 11, 2026 reference fallback of 0.92421 EUR and 0.77177 GBP per USD if unavailable. Gold and silver are reference observations. Verify each source's rights before distribution. Hosted reference feeds require REFERENCE_FEEDS=approved. The local cache stays out of Git.
- Supply TWELVE_DATA_KEY and contracted TD_* instrument identifiers for [Twelve Data](https://twelvedata.com/docs). OHLC and volume appear only if supplied. Without FTSE entitlement, the Dow substitutes in the ticker. Set FINNHUB_KEY for news. Without it, direct central bank releases remain linked. Exchange holidays, status and intraday history are unverified. No quote claims real-time delivery.
- Use a dedicated [Stripe Identity test project](https://docs.stripe.com/identity/verification-sessions) and STRIPE_IDENTITY_TEST_KEY only if approved. Account settings starts a hosted test session and checks its status when selected again. The application retains a provider reference and timestamp. It does not collect raw identity documents. No real eligibility is granted. Without the adapter, only a manual sandbox review request is recorded.
- Support attachments remain unavailable unless SCAN_ENDPOINT, SCAN_TOKEN and a random DOWNLOAD_SECRET of at least 32 characters exist. The approved HTTPS scanner must accept raw binary POST, MIME type and bearer authorization, then return JSON with clean equal to true only for cleared documents. Downloads require a matching session plus a 60-second signature. Re-screening and provider validation are staging gates.
- Configure [Resend](https://resend.com/docs/api-reference/emails/send-email) with a dedicated verified sender, RESEND_API_KEY and MAIL_FROM. An external protected worker can POST /api/maintenance using a Bearer MAINTENANCE_SECRET of at least 32 random characters. It queues observed market updates, checks for missing journal entries, removes expired rate buckets and sends at most 25 generic notices per run. Security notices are mandatory. Other mail is opt-in. Delivery is disabled in local practice. Schedule and verify the worker in private staging, including retries and backlog alerts. ALERT_ENDPOINT and ALERT_TOKEN accept redacted HTTP application-failure events.
- ACH, US wire, SEPA, Faster Payments and SWIFT are sandbox rail selections. The app records only a linked test destination and reference. No routing number, IBAN, card details or actual bank credentials should be entered. An approved simulator may send POST /api/webhooks/bank with raw JSON containing event and transaction UUIDs, integer amount in cents, USD currency, exact rail, and environment sandbox. Set x-timestamp to Unix seconds and x-signature to lowercase hex HMAC-SHA256 over timestamp, a dot and the exact raw body using BANK_WEBHOOK_SECRET. Missing, stale or duplicate events fail. A matching event never transfers cash automatically. This internal contract still requires a provider-specific sandbox connector.

## Verification and deployment

Run `npm test`, `npm run demo`, `npm run check`, `npm run lint`, `npm run scan`, `npm run sast`, `npm audit` and `npm run build`. With the optimized server on port 3000 run `npm run e2e`. On Windows use npm.cmd if script execution is restricted. Local Playwright uses installed Chrome. CI uses Chromium. Never run these development tests against external services. See [testing](TESTING.md).

No publish action is included. Vercel Git deployments are disabled. The release gate is closed.
