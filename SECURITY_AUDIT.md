# Technical and security audit • 14 December 2026

**Decision — no financial release.** The educational account sandbox is deployed. This review does not establish ASVS Level 2 or Level 3 verification.

## Hosted account verification, 14 December 2026

The dedicated Supabase database reported RLS on all 33 public tables, zero tables with direct anonymous or authenticated CRUD grants, and no direct transaction or role inserts by the application login. Verified the pooler over TLS using the provider CA and enabled SSL enforcement. The Vercel build passed. Mobile browser checks covered registration through step two, login, staff login, both signed-out dashboard guards and the homepage. Hosted practice access returned 403, unauthenticated actions 401 and the bank webhook 404. The Vercel runtime has no Supabase administrative API key.

Twenty Vitest tests passed, including an isolated database simulation of verified invitation activation, duplicate rejection, separation of dashboards and financial restrictions. TypeScript, lint and Secretlint passed. The security lint pass produced 37 warnings and no errors. Keep the default email restriction visible until verified custom SMTP is tested. Confirm live invitation completion, signup, recovery and MFA with dedicated accounts before broader access. Authentication email delivery, privileged provisioning, backup recovery and independent testing remain operational review items.

## Earlier local verification record, before hosted setup

|Control family|Evidence|Limits|
|---|---|---|
|Program correctness|TypeScript, lint, production build and 18 Vitest tests passed. Four Playwright suites passed. See [testing report](TESTING.md).|No device lab, penetration test or independent verification.|
|Identity|Schema and local synthetic session checks, session lookup, idle and absolute expiry, invalidation, different session classes, role derivation, suspension and revocation tested.|Supabase tenant, Google, TOTP, password screening, email delivery, phone, passkeys, provider rotation and recovery are unverified.|
|Authorization and data|33 application tables checked for enabled RLS and SELECT denial as anon and authenticated. Cross-user redemptions, tickets, notes and notification writes rejected. Restricted server role tested for investment and settlement. Audit deletion and transaction edits rejected.|Server-wide read policy requires continued application-level checks. Embedded tests emulate the Supabase user schema. Hosted grants, storage policies, extensions and exposed schemas require direct review.|
|Financial controls|Cent precision, $300 floor, request uniqueness, duplicate approvals, mismatched and replayed reconciliation, balances, holds, scoped redemption, two reviewers plus separate adjustment maker, evidence and before/after logs exercised. Signature helper checked separately from unsigned HTTP rejection.|No external bank, authoritative NAV, destination change, custody, verified earnings distribution or full fraud engine. Embedded PostgreSQL serializes execution. Parallel cloud load and independent reconciliation remain open.|
|Dynamic application checks|Owned loopback request validation, failed anonymous access, missing Origin, HTTP-only cookie, no-store, noindex, denied staff route, CSP framing policy, nosniff, input rejection, abuse threshold unit checks.|No active third-party probing. ZAP, external DAST, hosted HSTS/TLS, WAF and attack simulation have not run.|
|Dependencies and source|npm audit returned zero known vulnerabilities on final dependency tree. Secretlint 14.1.0 scanned project source and .env.example. ESLint security rules returned zero errors and 33 warnings.|Registry results are a point-in-time check. No verification of external account history. No claim that unreported weaknesses are absent.|
|Continuity|Fresh in-memory PostgreSQL restore compared cash and audit IDs. Local step-through validated approvals. Backup source and timer templates supplied.|No cloud snapshot, key recovery or disaster exercise.|
|Delivery|Local project-only hook, dependency update and CI definitions, disabled Vercel Git deployments, explicit environment templates.|No GitHub or Vercel account connection. CodeQL, GitHub branch policy, secret protection, Supabase advisors, provider logs, Semgrep, Gitleaks and OWASP ZAP have not been run. Local substitutes are listed above.|

## Findings and remediation

|Severity|Area|Finding and disposition|
|---|---|---|
|High availability impact in staging|Ledger locking|The initial server-role test failed because locking a wallet required an update privilege. The fix serializes on the profile instead of allowing wallet changes. Restricted investment and two-approver settlement passed.|
|High potential impact|Reauthentication|A code review found an onboarding path that could refresh an existing application session with an already authenticated provider identity. Restricted onboarding to a new nonstaff profile. Added TOTP confirmation for reset on enrolled accounts. Build and local regression passed. Provider-side negative tests remain mandatory.|
|Medium|API and account isolation|A shared server login by design can access all tenants. Owner checks and direct grant denial were exercised. Enforce tighter posting procedures and external immutable audit replication before any real custody.|
|Medium|Payload and role boundaries|Origin matching and exact input checks are enforced. File retrieval needs authenticated ownership and a short signature. Scanner-disabled rejection tested. Validate malware service, document retention and allowed egress independently before enabling uploads.|
|Moderate accessibility impact|Charts|Improved chart semantics and compact legend hit areas after automated failures. Retested successfully.|
|Low review priority|Static warnings|28 computed property or indexed reads for navigation, portfolio/asset arrays, select options, input bounds, display rates, chart labels and form values. Paths for runtime navigation and instrument selection are allowlisted. No dynamic property assignment to a privileged object was identified. Five file-path warnings concern a fixed logo, fixed migration list, allowlisted series cache read/write and operator-supplied backup directory. Restrict the backup service account and output root. No scanner rules suppressed.|
|Low|Tooling|Changed the session-origin and amount checks to avoid flagged nested regular expressions. Rechecked the affected logic. Windows cache permission conflicts were resolved and checks rerun.|

## Blocking risk register

Treat unverified critical dependencies as release blockers even when the local test suite passes. Ratings indicate potential impact before mitigation, not proof that an exploit exists.

- **Critical — business and settlement authority.** Legal owner and compliance lead must approve legal entity details, discretionary management, advice, distribution, eligibility, screening, tax, fees, market licensing, client asset protection and record retention. Payment engineering must obtain provider test credentials, bank-specific verification, statement matching, safe withdrawals, segregation and independent valuation evidence. No manual earnings or real transfer endpoint is authorized.
- **High — identity and fraud.** Identity engineering must verify provider-side confirmation, breaches, throttling, SMS, Google, MFA removal and recovery protections, passkey support, reauthentication, staff invitations, appeal handling, logout across devices and session refresh. Current risk ceiling and residence checks are synthetic controls. No sanctions, AML or independent suitability engine is active.
- **High — privilege and ledger trust.** Backend engineering must limit the server login's insert scope, review approval separation under concurrency, demonstrate audit retention independent of the owner, validate transactional role revocation and investigate replay and reconciliation under real provider retry schedules.
- **High — infrastructure and monitoring.** Operations must establish a private tenant, DNS, certificate lifecycle, TLS verification, managed firewall, DDoS/bot controls, redacted monitoring, independent privileged activity alerts and offsite recovery. No verified email/monitoring delivery, production backup, automatic rollback, WAF or endpoint coverage evidence exists.
- **High — independent evaluation.** Obtain a control-by-control [ASVS 5.0](https://asvs.owasp.org/) L2 review with applicable L3 authentication, authorization, concurrency, cryptography, audit and administrative controls. Test the release candidate separately, resolve every high/critical finding and archive evidence. No professional security sign-off is implied.
- **Medium — feature and operations gaps.** Add licensed instruments and exchange clocks, explicit intraday delay handling, pagination at scale, full translations, live-ticket delivery infrastructure, accessibility and performance review. Market subset and polling are described in the README. Verify customer data export and lawful erasure operations. Record documented owner acceptance for lower risks.

[Threat model](THREAT_MODEL.md) · [Control policy](SECURITY.md) · [Release checklist](DEPLOYMENT_CHECKLIST.md) · [Privacy and jurisdictions](DATA_PRIVACY.md)
