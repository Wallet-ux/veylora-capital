# Access control and staff onboarding

Every private page resolves a server-side session. Authenticated actions re-read the current principal inside the transaction. Role membership is joined from PostgreSQL. The local practice route can create only an investor in an ephemeral database. No staff picker, administrator password, public role grant API or client-side service key exists.

|Principal|Scope|
|---|---|
|Investor|Own account, orders, requests, tickets, notices and preferences. No direct data API privileges.|
|Super Administrator · super|All five permissions. Cannot bypass separation of financial approvals or change role assignments through the site.|
|Financial Administrator · finance|Account lookup, finance queue, corrections and reports. No content, support or KYC mutation.|
|Compliance Officer · compliance|Account lookup, suspension/reactivation, review decisions, direct notices and security events.|
|Customer Support Agent · support|Ticket queue, attachments, replies, notes, priority, self-assignment and lifecycle only.|
|Content Manager · content|Projections, plan details and weights, announcements and the public company introduction. No valuation writes.|
|Read-only Auditor · auditor|Financial reporting, security events and audit log reads. No business mutations.|
|All staff|Shared activity counts. Staff accounts are separate from investors and cannot place investor orders.|

## Provision a dedicated staff member

1. In private staging, use a separately owned staff address. Obtain a documented ticket with two named approvals and a scoped access expiry. A trusted operator verifies identity outside support and sends a single-use Supabase invitation through the dedicated tenant. Confirm the hosted invitation redirect and email template in staging before use.
2. Enroll the dedicated identity as an ordinary account with verified email, a unique password and TOTP in a supervised session. Confirm the immutable Auth UUID, verified factors, matching profile and zero investment activity. Sign out globally. Never promote an investor account that has held funds.
3. Through an audited administrative database console, use a transaction to lock the profile, delete active sessions for that UUID, then insert the reviewed UUID and exact role name into user_roles. Record the operator, approvers, target, ticket and expiration in audit_logs and the external change log. Only the database owner can perform this bootstrap. Do not use signup metadata. Verify the provisioned staff account at /admin-login with TOTP and confirm ordinary login is rejected.
4. For offboarding, immediately suspend the profile and revoke application and provider sessions. Preserve historical references to the role row. Document all role changes, rotate compromised factors and review open approvals. No automated invitation or expiry scheduler was deployed.
5. For a lost staff factor, freeze access. A pair of independent operators must reverify identity out of band, review activity, supervise re-enrollment and revoke the old factors before reactivation. Support cannot reset staff factors. Verify the process with dedicated accounts before launch.

For each adjustment the maker documents a reason and unique evidence reference against an existing transaction. Two distinct financial reviewers other than the maker must approve. The investor cannot sign. Pending bank transfers also require a matching signed event. A five-minute MFA window gates staff plan changes, account decisions, financial actions and provider-backed withdrawals. Rejection is a single-reviewer denial and never credits cash. Ordinary users cannot edit destination details.

End-user database roles have no direct privileges on application tables. RLS is enabled with only a restricted server policy. The server login can access multiple tenants and enforces ownership in the application. This does not isolate users after full application credential compromise. Move posting authority into a narrower audited service before custody. Test provider identity, role changes, active-session invalidation and direct grants in the deployed private tenant.
