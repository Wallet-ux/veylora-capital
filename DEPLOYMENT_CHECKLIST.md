# Financial platform deployment — blocked

Only the educational preview is authorized for public access. Customer and financial services remain blocked. Registration, MFA setup and account verification belong to the owner. Use only dedicated infrastructure. Do not use personal GitHub or Vercel sessions, OAuth grants, SSH identities, credential helpers, existing projects or domains.

## Provisioning sequence for a later authorized private staging environment

- [ ] In separate browser and CLI profiles, verify the dedicated mailbox, GitHub, Vercel, Supabase and independent provider identities. Enforce MFA, named recovery owners and offline recovery codes. Rotate previously disclosed secrets.
- [ ] Create a **private** GitHub repository named veylora-capital with main as the protected production branch and develop for integration. Confirm the remote owner, organization and visibility before adding a remote or pushing. Use dedicated signing and SSH keys. Require MFA, two independent reviews on main, security review, protected checks, no direct pushes, no force pushes or deletion, and protected deployment environments. Enable secret protection and dependency alerts.
- [ ] Review .github/workflows/review.yml, pin actions to trusted immutable commits, and run with minimum token permissions. CodeQL is conditional. Enable ENABLE_CODEQL=yes after checking [private code scanning entitlement](https://docs.github.com/en/code-security/code-scanning/introduction-to-code-scanning/about-code-scanning). Require a validated equivalent if unavailable. Enable the local hook with git config --local core.hooksPath .githooks on each dedicated clone.
- [ ] Create a distinct Vercel project veylora-capital under the dedicated team. Disable automatic publishing and public previews before linking Git. [Git deployment configuration](https://vercel.com/docs/project-configuration/git-configuration) is disabled in vercel.json. Do not import through an automatic first-deployment wizard. Restrict staging and production separately, including every generated URL. Use private deployment protection, team access review and an approved identity gateway. Verify anonymous requests fail before attaching any data.
- [ ] Create separate protected staging and production Supabase tenants, service logins, credentials, Auth callbacks and storage. No production seed, test history, PHI, real banking detail or shared credential. No production deployment is authorized. Validate required CA, RLS, provider policies, connection limits, logs and restore. Run Supabase Security Advisor and independently review grants.
- [ ] Configure per-environment secrets via the dedicated vault and allowlisted origins. Require HTTPS, managed certificates and DNS change controls. Test [Vercel Firewall](https://vercel.com/docs/vercel-firewall), bot rules, DDoS response, abuse thresholds, region restrictions, alert routing and retention. Budget for provider-dependent options such as advanced private access, managed WAF rules, log export, code scanning and point-in-time recovery. Verify [deployment protection](https://vercel.com/docs/deployment-protection) and actual plan coverage before purchase.
- [ ] Verify all backend adapters and credentials in isolated staging. Approve market symbols, publication rights, pricing clocks, KYC and sanctions vendors, custody, banking and reconciliation with qualified professionals. Validate data processing terms, tax, country, product and communications reviews in [DATA_PRIVACY.md](DATA_PRIVACY.md).
- [ ] Build an independently controlled release process with protected review, immutable artifact digest, prior good deployment, health probes and tested rollback. Keep production disconnected until authorized. If a private release fails, prevent traffic, freeze writes, select the prior signed compatible artifact, verify database compatibility, reconcile changes, smoke test, then restore approved private access. No automated cloud rollback has been exercised or enabled.

## Mandatory production gates

All boxes remain open until an authorized reviewer records supporting evidence for the actual deployed environment.

- [ ] No unresolved critical or high security findings. Risk owners accept other findings in writing.
- [ ] Verified auth, OAuth, recovery, MFA, staff onboarding, expiry, session revocation and privacy workflows.
- [ ] Cross-account isolation and restricted roles pass all private staging tests. Financial integrity, simultaneous requests, reversals, approvals and external provider reconciliation verified.
- [ ] No production credentials exposed. Independent testing of the current build, hosted controls, ASVS coverage and professional penetration test completed.
- [ ] Encrypted backup, recovery time and recovery point drills accepted. Monitoring and incident exercises passed.
- [ ] Legal entity, product, regulator, market data, privacy, custody, tax and financial service approvals obtained for each relevant jurisdiction.
- [ ] Separate explicit owner approvals for any public publication and actual handling of money. This build contains no mechanism to turn on real funds.
