# Threat model • sandbox design review

System boundary is a new, private project. No existing assets or controls were found at inspection. This is a design risk register. Consult SECURITY_AUDIT.md for evidence. Protect identity, credentials, session secrets, personal information, eligibility, documents, pricing, immutable postings, administrative authority and the release pipeline. Assume hostile clients, compromised investors, one dishonest staff member, malicious uploads, unreliable or replayed events and compromised dependencies.

## Trust boundaries

Browser → same-origin Next.js server → Supabase Auth and restricted database login → PostgreSQL. Private code exchanges and MFA stay on the server. Application cookies identify server sessions. There is no public administrative role grant. A separate local path can issue only isolated synthetic investor identities to loopback users with an embedded database. Market providers, mail, KYC, webhook senders, visitors and support contents are untrusted. Provider display data must never post a journal entry. Only a private protected build may eventually serve staging. Vendor control planes, backups, DNS and CI runners are separate trust domains requiring independent access reviews.

|Threat and impact|Required mitigation and assurance|
|---|---|
|Credential reuse, OAuth interception, recovery takeover • critical|Verified addresses, same-browser PKCE, exact callbacks, MFA, password screening, request limits, short admin sessions, revocation and separate admin entry. Test with dedicated provider accounts.|
|Cookie theft, cross-origin state changes, script injection • high|HttpOnly cookies, same origin and JSON checks, nonce CSP, plain text rendering, short-lived approvals, no third-party scripts. Verify headers and browser rendering.|
|Object access across tenants, over-posting, escalation • critical|Session-derived subject, strict schemas, role checks inside transaction, scoped reads, default deny grants, owner tests and no public grant mutation. Inspect service login separately from end-user RLS.|
|Races, duplicate callbacks, overdrafts, fraudulent credit • critical|Integer minor units, wallet lock, unique keys and receipts, pending reservations, two distinct operators, matching evidence, paired postings and append-only logs. Reconcile independently. No live rail.|
|Staff collusion or database owner compromise • critical|Externally retained immutable evidence, restricted named accounts, segregation and alerts. Database superusers can bypass local controls. Require separate custody and out-of-band statement comparison before release.|
|Fabricated performance or price manipulation • high|Label synthetic paths, isolate planning rates and reference FX, reject invalid responses, separate valuation authority. Never import public charts as account returns.|
|Document malware, tracking links, staff misuse • high|No active links, restricted ownership, private storage, scanner fail closed, short retrieval windows, minimum data. Never accept payment credentials or identity documents through support.|
|Outage, deletion, ransomware, leaked secrets • critical|Dedicated infrastructure, least privilege, rotation, protected branches, isolated encrypted restore drill and redacted incident channel. Never restore a compromised signing key.|
|Sanctions, bad suitability or unsupported region • critical|Deny real investing globally. Country and risk checks on sample orders. Specialist review per product, entity, service and region.|
|Traffic spikes, malicious automation, unbounded data • high|Bounded payloads and queries, route throttling, edge bot controls, alert review and performance testing before external access.|
|Supply chain or unsafe deployment • critical|Pinned dependency tree, isolated CI, private branch rules, secret scanning, reviewed releases. No automatic deployment or production enable switch.|

Revisit after auth changes, adding any new rail or provider, changing investor eligibility, migrating data, or moving to an external environment. Record owner, residual severity and evidence of closure before release.
