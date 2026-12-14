# Local test report • 14 December 2026

Windows, Node 24.21.0, npm 11.19.0, Next.js 16.5.1 with Webpack, PGlite 0.6.3, Vitest 5.1.2 and Playwright 1.66.0 using installed Chrome. Browser plugin not available. The rendered flow under test runs from public discovery through a private practice account, portfolio selection, ledger changes, support and session revocation. Tests run only against local infrastructure. Market reads use public reference data.

|Check|Result and scope|
|---|---|
|npm run build|Passed. Final optimized build compiled, type-checked and generated 14 pages/routes during the build phase.|
|npm run check and npm run lint|Passed. TypeScript and Next/React ESLint checks.|
|npm test|18 passed. Integer money, projections, plans, strict onboarding, idempotency, ownership, redemption, tickets, notifications, staff limits, withdrawal holds, approval controls, HMAC, rate limits, direct-table isolation, immutability, restricted login, session expiry, suspension and isolated snapshot restore.|
|npm run demo|Passed. Cash $11,500 → $11,200 after Essential. A $100 withdrawal reserved $100 without reducing booked cash after one approval. Second approval settled to $11,100 cash and zero hold.|
|npm run e2e|4 passed in 40.4 s against the optimized build at http://127.0.0.1:3000. Browser and API checks ran sequentially.|
|Page identity and nonblank content|Passed. Veylora title, main landmark, Essential $300, chart canvas, account and receipt text present.|
|Framework overlay and console|No runtime exceptions or browser console errors/warnings in the two main scripted journeys. No app error screen in layout sweep. Playwright worker logged a terminal color preference warning.|
|Interactions|Carousel advanced, EUR selected, comparison changed, $500 at 5% for a year with no monthly additions or fees gave $525. Market range and Gold selection responded. Privacy toggle and sidebar responded. Investment of $300, $100 hold, pending deposit filter, CSV, ticket, reply, read toggle, denied staff entry and revoke-all passed.|
|Responsive|The public catalog, detail and policy routes, local account entry, dashboard, markets, wallet, support and settings were checked for document overflow at 320, 375, 768, 1024, 1440 and 1920 CSS pixels. Full viewport screenshots reviewed at 1536 desktop, 1440 dashboard and 375 mobile.|
|Axe browser checks|Initial serious issues were nested interaction around chart attribution and sub-24-pixel legend controls. Changed the plot to a labelled group and compact legends to static labels. Both sampled screens passed the serious/critical threshold on rerun. No full WCAG certification.|
|API boundaries|Unauthenticated mutation 401, missing Origin 403, practice session HttpOnly and SameSite=Lax, sub-minimum order rejected, invalid investor announcement rejected, unsigned webhook 403, unknown instrument 404, private noindex and no-store responses.|
|Recovery|Restored fresh PGlite from an in-memory snapshot. Compared investor cash and every audit UUID. Hosted backups, pg_dump/age, offsite recovery and PITR untested.|

## Design review

Reviewed the final browser render against the generated desktop concept and the user-supplied ticker and dashboard references. The architectural crop, two-line headline and navigation match the intended arrangement. Tightened hero height and headline tracking. The folded logo, champagne actions and slider are preserved. Removed a Tailwind ring utility collision. The ticker has five observations and slim dividers. The customer explicitly requested real data, so the label is a date and the third cell uses Dow when FTSE is unavailable. The investment rows use the requested portfolio names, five asset classes, horizon and revised $300 floor instead of speculative targets from the concept. Mobile wraps quotes into pairs. The dark dashboard retains four figures, filled chart, allocation and market strip. It uses the required sidebar and model holdings in place of individual trades. Resizing now refits the chart to retain the last observation.

## Reproduction

Use README.md. Run tests serially with respect to rebuilding .next. Windows OneDrive denied removal of temporary build files during one rebuild. Rebuilding with workspace permissions resolved it. Do not run TypeScript against a concurrently replaced .next tree. The test server port can be set with QA_PORT and optional screenshot location with QA_OUTPUT outside the repository. The browser suite is deliberately fixed to loopback. All screenshots contain synthetic investor information.

No production credentials or accounts participated. Untested areas include signed-in hosted identity and staff UI, supervised enrollment, mobile Safari, real devices, screen-reader sessions, Lighthouse, sustained frame rate, high-concurrency Postgres, operational vendor outages, statutory reviews, external notifications and hosted browser protections. See SECURITY_AUDIT.md for release decisions.
