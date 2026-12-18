# DBS CRM frontend release review · 18 December 2026

**Local build passed. Hold production release.** Next 14 is unsupported and the audit flags a critical finding. Resolve the upgrade decision, coordinate the backend security patch, then validate the actual platform and CRM workflows before cutover. No hosted configuration was read or changed. No project was linked, pushed, published, rotated or purchased.

## Architecture and scope

Git origin is DByteSolutions/DBS-CRM, branch main, initially clean. npm lockfile v3 links three workspaces. Both apps consume @dream-byte/shared via * and its generated dist JS and declarations. Shared uses TypeScript Node16 module resolution, backend NodeNext, frontend strict bundler resolution. Frontend uses Next 14.2.35 App Router, React 18, Tailwind, route handlers and client providers. The frontend prebuild runs npm --prefix ../shared run build. Root npm run build also builds Express and is inappropriate here. Root dependency installation includes backend packages but the Netlify outputs are frontend only. Next declares Node >=18.17.0. Mongoose needs >=20.19 and Vitest accepts ^22.12, ^24 or >=26. Use the tested Node 24 line.

Reviewed root and workspace manifests, lockfile, tsconfigs, Next config, example env keys, Git deployment references, backend app, routes, environment parser, CORS, csrfGuard, session service, MFA, login, email links, permissions, IP resolution, office networks, attendance controllers, login outbox, realtime chat, request logger and rate limits. Reviewed frontend API clients, workspace layout, AuthContext, ProtectedRouteGuard, notifications, header, dashboard, attendance and chat, test suites and scripts. No production dependency found on Vercel analytics, speed insights, cron, middleware, custom image loader, rewrites or redirects. No separate vercel.json, frontend middleware or deployment script required. Existing Vercel references include comments, templates and historical QA records. No changes to CRM styling, database, jobs or feature flags.

## Netlify dashboard

| Setting | Value |
|---|---|
| Repository and branch | DByteSolutions/DBS-CRM · main |
| Site | https://dbs-crm-frontend.netlify.app |
| Base directory | Leave empty, repository root |
| Package directory | frontend |
| Framework | Next.js, automatic managed runtime |
| Build | npm --workspace @dream-byte/frontend run build |
| Publish | frontend/.next relative to root |
| Node | 24, set in root netlify.toml |
| Functions directory | Leave unset. Next generates its own handler |
| Edge function | netlify/edge-functions/crm-api.ts mapped to /api/v1/* by root netlify.toml |
| Contexts | Production main only. Disable unnecessary branch deploys and previews with production secrets. Leave split testing off |

Keep matching auto-detected settings. Clear conflicting UI overrides and any frontend base directory. The TOML records the routing requirement, root command, output and Node. Never append a second build, pin a Next plugin, export static HTML or configure an SPA fallback. No Netlify backend workspace, paid add-on, Wrangler or Cloudflare adapter required.

[Monorepo settings](https://docs.netlify.com/build/configure-builds/monorepos/) · [File configuration](https://docs.netlify.com/build/configure-builds/file-based-configuration/) · [Managed Next runtime](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/)

### Dashboard variables

| Netlify variable | Production value | Needed at |
|---|---|---|
| NEXT_PUBLIC_API_URL | /api | Build, intentionally public. Next config normalizes to /api/v1 including individual clients and EventSource |
| BACKEND_INTERNAL_URL | Existing reachable HTTPS backend base, preferably bare origin. Trailing /api or /api/v1 accepted | Functions including Edge |
| INTERNAL_PROXY_SECRET | Exactly the existing backend INTERNAL_PROXY_SECRET | Functions including Edge |

Free uses All scopes when selection is unavailable. Keep sensitive values in the dashboard and restrict builds to trusted code. No server value is copied into Next config. Never set public equivalents, pass credentials through URLs, echo environments or put real values in TOML. No additional required frontend variables. If the old site used TURN for calls, review NEXT_PUBLIC_TURN_URL, NEXT_PUBLIC_TURN_USERNAME and NEXT_PUBLIC_TURN_CREDENTIAL parity before cutover. These are visible to browsers. Never copy a long-lived private TURN secret into them. Use short-lived credentials for any required relay service.

[Variable scopes](https://docs.netlify.com/build/environment-variables/overview/) · [Edge environment](https://docs.netlify.com/build/edge-functions/environment-variables/)

### Existing backend host only

Set the following after approval. Retain any other verified exact production origins already required. No trailing slashes.

```dotenv
FRONTEND_ORIGIN=https://dbs-crm-frontend.netlify.app,https://dbs-crm-nine.vercel.app
FRONTEND_URL=https://dbs-crm-frontend.netlify.app
```

The parser splits commas and trims entries. CORS and CSRF use the exact list and wildcard is prohibited. Some setup, bootstrap and email links use the first entry. Other emails use FRONTEND_URL. During pre-cutover testing keep Vercel first and FRONTEND_URL on the current working site until Netlify is ready. For an explicitly authorized local integration environment the supported extended list is:

```dotenv
FRONTEND_ORIGIN=https://dbs-crm-frontend.netlify.app,https://dbs-crm-nine.vercel.app,http://localhost:3000
```

Avoid adding localhost to production solely for this migration. Keep NODE_ENV=production, existing MongoDB, session, encryption, email and OFFICE_NETWORK_ATTENDANCE_ENABLED settings. Match INTERNAL_PROXY_SECRET privately across both frontends and backend. TRUST_PROXY defaults to false. Keep false without a verified reverse proxy topology or restrict to the host's documented trusted hops/CIDRs. Never enable blanket true or guess a count. No extra hop is needed for signed assertions.

## Security and network behavior

The browser retains same-origin credentials. The Netlify edge handler fetches the existing Express service. It uses platform context.ip, never arbitrary forwarding headers. The Node route signs only Vercel's dedicated header when VERCEL=1. Local direct development remains supported. The Netlify-built Node fallback fails closed if routing bypasses Edge. Missing Edge configuration or IP returns 503. Upstream failures return generic 502 or 504. Verify platform IP availability and the edge route before enabling traffic.

The server signs timestamp-in-milliseconds, a dot and the normalized IP with HMAC-SHA256. Only x-dbs-proxy-client-ip, x-dbs-proxy-timestamp and x-dbs-proxy-signature carry the assertion. The raw key is never sent. Express verifies allowed origin when present, 60-second skew and constant-time signature equality. The schema permits an absent key for legacy/local use. Netlify requires it. A mismatch invalidates network identity even if ordinary login works. The signature attests IP only and can be replayed inside the time window if intercepted. Keep TLS, synchronized clocks and redacted logs. Do not register hosting IPs as office networks.

**Backend patch required on the existing service.** Production WFO with the feature enabled rejects missing/invalid assertions as unresolved, including unsigned direct clients. Login no longer substitutes req.ip for unresolved attendance. Valid signed clients receive separate rate-limit buckets using the standard IPv6 grouping. Limits remain in force. Without this rollout the old fallback and shared egress buckets remain. Check Vercel signature compatibility before updating a live backend. No backend code runs on Netlify.

Session and CSRF cookies remain host-only, path /, SameSite=Lax and Secure in production. Session is HttpOnly. The CSRF cookie must be readable for the matching header. Multiple Set-Cookie values are preserved. New hostname requires a fresh login. Remember-me defaults to seven days where eligible, excluding SUPER_ADMIN and FINANCE. Idle and absolute expiration, MFA, logout and role checks remain backend responsibilities. ProtectedRouteGuard redirects unauthenticated, MFA-only and unauthorized navigation. A page shell alone never grants API access.

Treat previously disclosed credentials as compromised. Inventory affected systems privately, obtain approval, coordinate issuer and consumer updates, verify and revoke old values. No routine proxy rotation needed for domain change. If compromised, coordinate both frontends and backend in a controlled window or first implement temporary dual verification. Never revert to a compromised secret. Preserve ENCRYPTION_KEY until an approved, backed-up, tested MFA decrypt/re-encrypt migration with recovery is available.

[Edge IP API](https://docs.netlify.com/build/edge-functions/api/) · [Edge limits](https://docs.netlify.com/build/edge-functions/limits/)

## Performance and costs

The header effect previously depended on the array it replaced after each fetch. This could continuously load conversations and reopen SSE. Chat shortcut creation also refreshed its own dependency. Both loops are removed. Header polling now schedules after completion at 60 seconds, backs off to eight minutes on errors and coalesces pending updates. Chat uses one stream owner per page, stable across conversation changes, with six backoff retries per short outage and recovery on connectivity or visibility changes. Sound and call handlers remain. The one-second attendance tick already uses persisted timestamps and local time. Resync is on mount and visibility. The notification scheduler runs local checks every 30 seconds. The shared API client already coalesces eligible simultaneous GETs and defaults to a 15-second deadline.

The proxy rejects loops, strips spoofed forwarding and assertion headers, uses no-store, preserves CSRF, cookies and body data, and limits normal upstream work and SSE handshakes to 25 seconds. Established SSE streams continue until disconnect. No automatic mutation retries. Normal responses are buffered. Check large documents, attachments, exports and slow uploads against backend BODY_LIMIT, edge resources and browser timeouts. Keep long jobs, attendance finalization and realtime state on the backend. Check multi-instance SSE delivery, reconnection gaps, cold starts, DB pool pressure and p50/p95/p99 by route using existing duration logs. No production traces, database latency, uptime or historical deployment frequency were available. The Vercel figures alone cannot attribute the 106,033 timeouts out of 275,334 calls to a single cause.

The edge route avoids a Next serverless invocation per API request and long-held Node chat functions. Edge traffic still consumes web requests and bandwidth. Dynamic pages still use managed compute. Direct cross-site browser calls would change cookie, CSRF and trusted-IP behavior. Do not bypass the proxy. Static pages and framework assets retain managed delivery. Check route JS and image usage before considering lazy loading. No global public CRM cache.

[Credit rates](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/how-credits-work/) and [Free allowance](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) give 300 credits per month with a hard limit on credit-based Free. Example only, 10 users × 8 hours × 22 days × 60 polls gives 105,600 scheduled requests, about 21.12 credits before activity. At an assumed 10 KB each that adds 1.056 GB or 21.12 bandwidth credits. At 275,334 total monthly web requests, 5 GB total transfer, 5 GB-hours serverless compute and four production deploys the estimate is 55.07 + 100 + 50 + 60 = 265.07 credits. These are separate examples. Vercel memory-hours and invocations do not convert directly. Review team-wide usage after day one and week one. Batch production pushes and investigate projected overages before the hard stop. No Free plan guarantee.

## Evidence and coverage

Clean temporary checkout without .env files, npm ci from the updated lock, Node 24.24.0 for verification. Original machine Node 26.8.1. Backend tests ran on a disposable localhost rs0 with test-only port substitution in the copy. That process was shut down. No production database was contacted.

| Check | Result |
|---|---|
| npm run type-check | All three workspaces passed |
| npm --workspace @dream-byte/frontend run build | Passed including shared prebuild, 55 static generation steps, shared first load JS 87.6 kB, dashboard 121 kB and chat 134 kB |
| Netlify CLI 27.31.0 build --offline --filter @dream-byte/frontend | Passed unlinked, production context, managed Next runtime 5.16.12, Next handler and crm-api edge bundle, 24.1 seconds final run. Dependency downloads used network. No publish |
| node --import tsx --test frontend/tests/*.test.ts | 5/5 including cookies, HMAC, forwarding, CSRF, recursion, SSE, pagination |
| npm --workspace backend test | 353/354, 47/48 suites passed. Original employeesCreate.test.ts line 43 expects rejection of a department string accepted by the existing free-text schema. Baseline also had a settings fixture 404 on empty DB that passed on rerun. No employee policy or seed changes |
| ESLint | No project config or installed ESLint. Temporary ESLint 8.57.1 with eslint-config-next 14.2.35 core-web-vitals on frontend/src gave 22 errors and 48 warnings. Baseline 22 errors and 49 warnings. Same errors, JSX entities and module variable naming |
| npm audit | Four vulnerable packages initially. Updated transitive cross-spawn 7.0.6 to 7.1.2. Three remain, Next critical, bundled PostCSS high, backend Nodemailer high. npm proposes major Next and Nodemailer upgrades. No forced upgrade |
| Local handler to Express | Synthetic runtime context and local transport. Signed IP recognized, CSRF 200 and Secure Lax cookie, missing token 403, valid token reached input validation 400, unauthenticated me, attendance and office admin 401 |
| Chrome | Direct /projects/abc redirected to login. Instrumented existing mock browser test passed Data Collection dropdown, mobile and desktop layout checks, My Attendance and dark menu. One unread fetch and one simulated stream after two seconds. No runtime exceptions or console errors in mocked flows |
| Other checks | git diff --check passed. Server variable names absent from browser static chunks. Next warned about SWC lock layout, all expected optional package entries including Linux x64 present. Local next start recommended optional sharp. Linux hosted build remains unverified |

[Next support policy](https://nextjs.org/support-policy) lists 14.x as unsupported. Review the [Next advisory](https://github.com/advisories/GHSA-p293-qw3h-jr36), [PostCSS advisory](https://github.com/advisories/GHSA-6g55-p6wh-862q) and [Nodemailer advisory](https://github.com/advisories/GHSA-rcmh-qjqh-p98v) alongside the full fresh audit. Obtain approval for major upgrades and retest before release.

Backend tests cover authentication, MFA, CSRF, sessions, authorization, profiles, roles, employee accounts, dashboards, leads, collection, clients, deals, projects, teams, tasks connectivity, attendance, office networks, requests, chat, inquiries, finance, quotations, invoices, reports, candidates and settings to varying depth. They do not prove all workflows. After approval use isolated test accounts and data to verify:

- Fresh and remembered employee/admin login, session restoration and expiry, MFA setup/challenge, reset and setup links, logout, master admin, forbidden profile changes, role denials, refresh and deep links.
- Login auto check-in and outbox, timer and popover, checkout, history, finalization, WFO on actual office and external networks, WFH, field work, leave and approvals. Check signed source and spoof rejection, IPv4 and IPv6.
- Dashboard, lead and data collection forms/webhooks, clients, pipeline, employees, accounts, permissions, projects, tasks and follow-ups, inquiries, requests, resumes and document downloads.
- Chat from two accounts through idle and reconnect, read counts, notifications and sounds, calls and TURN, attachments, dark mode and settings.
- Finance, quotations, invoices, payments, collections, payroll and salary, reports and exports. Verify forbidden API responses for non-admin users. Check cookies, no-store, errors, bandwidth and rate limits. Do not issue real payments or send live emails in smoke tests.

## Release and rollback

The following file list doubles as the exact staging manifest. Run only after approval and security review. Confirm no other staged changes and review each diff. If main triggers both hosting providers, coordinate or hold automatic publishing first. An existing backend host may also watch main.

```bash
git status --short --branch
git diff --check
git add -- backend/src/middleware/rateLimiter.ts backend/src/modules/attendance/attendance.routes.ts backend/src/modules/auth/auth.controller.ts backend/src/utils/clientIp.ts backend/tests/officeNetworkAttendance.test.ts
git diff --cached --check
git diff --cached
git commit -m "Require verified production office IPs and separate signed client rate limits"
git add -- .gitignore netlify.toml netlify/edge-functions/crm-api.ts package-lock.json frontend/next.config.mjs 'frontend/src/app/api/v1/[...path]/route.ts' frontend/src/server/proxyApi.ts frontend/src/lib/apiClient.ts frontend/src/lib/chatStream.ts frontend/src/components/layout/TopHeader.tsx frontend/src/components/modules/chat/InternalChatWorkspace.tsx frontend/tests/proxy.test.ts docs/NETLIFY.md
git diff --cached --check
git diff --cached
git commit -m "Build the CRM frontend on Netlify and stabilize API and chat traffic"
git push origin main
```

Record prior deploy IDs and dashboard settings first. With explicit release approval, deploy the backend patch on its existing host with both exact origins, verify legacy signatures, then release the frontend build on Netlify and confirm both functions in build logs. Verify hosted checks before directing users or email links to the new site. No DB migration. For a failed release stop new traffic and automatic publishing, restore a known-good Netlify deploy if one exists, or restore the prior working frontend and email origin. Vercel was paused, so verify availability before relying on it. Keep both exact origins during transition. Retain the signed-IP safeguards and never switch off WFO, MFA or CSRF to recover. Revert the frontend commit separately if necessary after review, then repeat checks. Do not reset shared Git history.
