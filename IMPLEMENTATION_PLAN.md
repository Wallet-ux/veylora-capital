# Veylora Capital engineering plan

Initial inspection found an unborn Git repository with no remote, source, dependencies, credentials or existing design system. Use a new local project. Never connect any existing accounts. Use the international product names with a $300 floor. Essential, Foundation and Momentum start at $300, $350 and $400.

1. Establish trust boundaries, local development harness and review gates. Use Next.js App Router, server-only data access and typed inputs. Supabase Auth provides identity. Use PostgreSQL both in isolated sandbox tests (PGlite) and on dedicated Supabase via a restricted server connection. No live-money path.
2. Migrate default-deny tables, owner policies, immutable double-entry journal, audit trails and isolated demo seeds. Verify invariants against PostgreSQL.
3. Implement the brand system and public discovery flow, portfolio catalog, comparison, market explorer, projections and policy pages. Keep sample values distinct from sourced data.
4. Implement verified onboarding, recovery, MFA, session invalidation and separate privileged access. Provide a local browser-only entry to a synthetic investor session for credential-free demonstrations.
5. Connect investor overview, holdings, sandbox requests, reporting, dual control console, service conversations and notification preferences to the same ledger and authorization layer.
6. Review headers, data isolation, file handling, provider trust, idempotency, fraud controls and operational logging. Run automated checks and visual interaction tests. Record failures and retest.
7. Document dedicated private infrastructure, staged deployment controls, integration contracts, recovery and jurisdiction review. Report partial verification explicitly. No push, remote setup, public deployment, personal account access or banking authorization.
