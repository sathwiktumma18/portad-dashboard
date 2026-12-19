# PortaD Dashboard — Release, Deployment, and Rollback Guide

**Sprint Window:** Sprint 4 (19–25 November 2026)  
**Tracking Issue:** [IndianjobsTech/portad-dashboard#32](https://github.com/IndianjobsTech/portad-dashboard/issues/32)  
**Production URL:** [https://portad.vishmuka.in](https://portad.vishmuka.in)  
**Deployment Source:** `IndianjobsTech/PortaD` (`web/` for Vercel, root service for Railway)  
**Backup & New Changes:** `IndianjobsTech/portad-dashboard`  
**Hosting Platform:** Vercel (Frontend Next.js Application) and Railway (Backend API)  
**Deployment & Rollback Owner:** `@IndianjobsTech` (Project Lead & Maintainer)

---

## 1. Overview & Operational Boundaries

The PortaD Dashboard is a Next.js (Turbopack) application deployed to **Vercel**, serving as the browser-local user interface for the PortaD open migration engine.

- **Frontend Plane:** `web/` in `IndianjobsTech/PortaD` deploys to Vercel project `porta-d` at `https://portad.vishmuka.in`. Contains no persistent user databases, server-side secret keys, or unredacted authentication tokens.
- **Backend & Core Plane:** Railway project `portad`, service `PortaD`, deploys from `IndianjobsTech/PortaD` at `https://portad-production.up.railway.app` (`/healthz`). Backend/Core releases and rollbacks are governed independently of Vercel frontend builds.
- **Repository Roles:** `IndianjobsTech/PortaD` is the deployment source. `IndianjobsTech/portad-dashboard` is the backup and the place for new dashboard changes; sync `web/` from the dashboard repo into `PortaD` before deploying. GitHub Pages is not used.
- **Decoupled Fallback:** When the backend API is unreachable or times out, the dashboard falls back to bundled catalog entries (`FALLBACK_ENTRIES`) so the UI remains usable offline or during backend outages.

---

## 2. Pre-Release Verification Gates

Before approving or promoting any release candidate to production, all six verification gates MUST pass without waivers:

| Stage | Command / Check | Target Criteria | Evidence Link |
| --- | --- | --- | --- |
| **1. Unit Tests** | `npm test` | All unit test suites pass with 0 failures | Local `npm test` run (mirrored by `web-ci`) |
| **2. Code Quality** | `npm run lint` | 0 errors, 0 warnings (ESLint) | Local `npm run lint` run (mirrored by `web-ci`) |
| **3. Production Build** | `npm run build` | All app routes compile and build cleanly with Turbopack | Local `npm run build` run (mirrored by `web-ci`) |
| **4. End-to-End Tests** | `npm run test:e2e` | Playwright Chromium passes using serial execution (`workers: 1`, `fullyParallel: false`) | Local `npm run test:e2e` run (mirrored by `web-ci`) |
| **5. Secret Hygiene** | Tracked-file, bundle & history checks (see §2.1) | Only `.env.example` template tracked; no secrets in tracked files, client bundles, or history | `docs/KNOWN_LIMITATIONS.md` & Issue #32 audit |
| **6. Dependency Audit** | `npm audit --omit=dev` (and full `npm audit`) | **0 vulnerabilities** in production tree; any dev-dependency findings fixed or tracked with risk decision | Verified in Issue #32 audit |

### 2.1. Secret-Scanning & Configuration Verification Method

Checking `git status` alone only confirms untracked local files; release verification separates secret hygiene into three distinct checks:

1. **Tracked Environment Files (`git ls-files`):** Confirm that `.gitignore` excludes `.env*`, `.pem`, and `.vercel`, and that only `.env.example` (an empty/example environment template, **not** a production secret) is tracked in Git.
2. **Tracked Source & Client Bundle Scan:** Scan tracked source files and compiled `.next/` client assets for private keys (`-----BEGIN.*PRIVATE KEY-----`), service-account JSONs, or non-public tokens. Client configuration is restricted to public `NEXT_PUBLIC_FIREBASE_*` and `NEXT_PUBLIC_API_URL` values.
3. **Git-History Secret Scan:** Run repository secret scanning (GitHub Secret Scanning / `gitleaks` or `trufflehog` when available) across commit history before milestone sign-off; any missing history scan must be recorded as an explicit pending verification item.

---

## 3. Deployment Workflow

### 3.1. Staging & Preview Deployments
1. New dashboard changes start in `IndianjobsTech/portad-dashboard`, then sync into `web/` in `IndianjobsTech/PortaD`.
2. Vercel project `porta-d` builds `web/` from `IndianjobsTech/PortaD`. Open pull requests in `PortaD` can get isolated preview deployments when Git preview settings are enabled.
3. Preview URLs typically follow the format: `https://porta-d-git-<branch>-indianjobstechs-projects.vercel.app`.
4. Contributors and reviewers should verify responsive UI, keyboard accessibility, and navigation on the preview deployment (when generated) or local production build before approving a PR.

### 3.2. Production Deployment (Automatic on Merge to `main`)
1. The dashboard change is tested in `portad-dashboard`, synced into `web/` in `PortaD`, and opened as a PR against `PortaD` `main`.
2. The PR receives peer review approval. `@IndianjobsTech` (or an explicitly authorized repository maintainer) merges the PR into `PortaD` `main`.
3. Vercel detects the push to `PortaD` `main`, builds `web/`, and updates the production domains:
   - `portad.vishmuka.in` (Canonical)
   - `porta-d.vercel.app` (Fallback)
4. Railway detects the same push and redeploys project `portad`, service `PortaD`.

### 3.3. Last Known Healthy Deployment Record
Maintainers should record the active healthy production baseline prior to promoting a new release candidate:

| Field | Value to Record |
| --- | --- |
| **Deployment ID / URL** | `dpl_...` / `https://porta-d-<hash>-indianjobstechs-projects.vercel.app` |
| **Commit SHA (`main`)** | `<commit-sha>` |
| **Timestamp (IST)** | `YYYY-MM-DD HH:MM IST` |
| **Verified By** | `@IndianjobsTech` / `@Dileep3015` |

### 3.4. Post-Deployment Smoke Checklist
Immediately following deployment (or rollback), verify Vercel and Railway directly with CLI and live checks:

```bash
vercel ls porta-d
vercel inspect <production-deployment-url>
railway status --project portad --environment production
curl -fsS https://portad-production.up.railway.app/healthz
```

Then verify these routes on `https://portad.vishmuka.in` alongside backend connectivity:
- [ ] **`/` (Overview):** Renders hero, architectural overview, and navigation links.
- [ ] **`/migrate` (Wizard):** Four-step stepper advances cleanly; file upload accepts `.portad` archives and rejects non-package formats with `role="alert"`; Step 4 displays terminal instructions.
- [ ] **`/compatibility` (Matrix):** Shows `Sources` and `Targets`; search filtering and `Planned` toggles function; status badge accurately reflects live backend connectivity (`/healthz` and `/api/v1/capabilities`) or `○ Offline Catalog` fallback.
- [ ] **`/jobs` (Jobs Queue):** Displays honest empty state with terminal instruction (`portad jobs list`).
- [ ] **`/account` (Account):** Shows email/password sign-in, account creation, and `Continue with GitHub`; no Google or preview session options.

---

## 4. Frontend Production Rollback Runbook (Vercel)

> **Scope note:** This section covers **Vercel frontend rollbacks** only. If the root cause is in the backend API (`/healthz`), follow the Railway rollback procedure in `IndianjobsTech/PortaD` (`docs/CORE_RELEASE_AND_OPERATIONS_GUIDE.md`).

If a critical failure, regression, or unhandled exception occurs in production, execute one of the following procedures:

### Procedure A: Vercel Dashboard Rollback (Recommended for Rapid Recovery)
*Best for: Re-pointing production routing to the last known healthy deployment without waiting for a full rebuild. Actual propagation time depends on edge cache and deployment configuration.*

1. Open the [Vercel Project Dashboard](https://vercel.com/indianjobstechs-projects/porta-d).
2. Go to the **Deployments** tab.
3. Locate the **last known healthy production deployment** (recorded in §3.3) and **verify its target identity before promoting**:
   - **Deployment ID (`dpl_...`):** Matches the recorded healthy baseline or verified target deployment.
   - **Commit SHA (`main`):** Matches the intended healthy Git commit SHA.
   - **Deployment Status:** Shows **`Ready`** (healthy build state — never promote `Error`, `Canceled`, or unverified builds).
4. Click the menu icon (`...`) on the right side of that verified deployment.
5. Select **Instant Rollback** (or **Promote to Production**).
6. Confirm the prompt. Vercel re-routes production traffic for `portad.vishmuka.in` to the selected deployment.

### Procedure B: CLI Rollback via Vercel CLI
*Best for: Terminal-driven operations by `@IndianjobsTech` or an authorized Vercel team member. Verified against **Vercel CLI 67.0.0**.*

```bash
# 1. Authenticate with Vercel team access
npx vercel login

# 2. List recent production deployments and verify Deployment ID, Commit SHA, and Ready status
npx vercel ls porta-d --prod
npx vercel inspect <deployment-id-or-url>

# 3. Only after verifying Deployment ID, Commit SHA, and healthy Ready status, roll back:
# Example with deployment URL:
npx vercel rollback https://porta-d-abc123-indianjobstechs-projects.vercel.app --timeout 3m
# Example with deployment ID:
# npx vercel rollback dpl_9XyZ12345abcde6789 --timeout 3m

# 4. Check rollback completion status
npx vercel rollback status
```

### Procedure C: Auditable Git Revert via Pull Request
*Best for: Aligning `main` branch history after a production rollback is active, while respecting branch-protection rules and required CI checks.*

```bash
# 1. Sync main and create a dedicated revert branch
git checkout main
git pull upstream main
git checkout -b revert/<short-description-or-pr-number>

# 2. Revert the offending merge commit cleanly
git revert -m 1 <merge-commit-sha>

# 3. Verify locally before pushing
npm test
npm run lint
npm run build

# 4. Push the revert branch and open a Pull Request against PortaD main
# (sync the same fix back to portad-dashboard for backup)
git push -u origin revert/<short-description-or-pr-number>
gh pr create --repo IndianjobsTech/PortaD --base main --title "revert: <reason>"
```

**Emergency Authorization & Audit Requirements:**
- **Standard Requirement:** All revert PRs MUST follow normal branch-protection rules, peer review, and passing `web-ci` checks (`npm test`, `npm run lint`, `npm run build`, `npm run test:e2e`).
- **Emergency Bypass Policy (Active Production Outage Only):** If an urgent revert/hotfix cannot wait and branch protection must be temporarily bypassed:
  1. **Authorized Approvers:** Requires explicit dual authorization from **`@IndianjobsTech`** (Repository & Platform Owner) and **`@Dileep3015`** (Delivery Lead) before bypassing protection.
  2. **Mandatory Audit Record:** Open/update an incident issue (or PR comment) recording the exact reverted/hotfix commit SHA, UTC/IST timestamp, incident summary, and both approvers' confirmation.
  3. **Post-Emergency CI Gate:** Run the full `web-ci` workflow on the resulting `main` commit immediately afterward and open a follow-up fix PR if any check fails.

### 4.1. Post-Rollback Verification (Ordered Sequence)
After completing Procedure A, B, or C, execute these five checks in order before declaring recovery complete:
1. **Deployment Identity:** Confirm via Vercel Deployments / `npx vercel ls --prod` that the active production Deployment ID (`dpl_...`) and Git commit SHA match the intended rollback target (§3.3).
2. **Response Headers & Cache:** Inspect HTTP status (`200 OK`) and `Cache-Control` / response headers on production pages and static assets, and hard-refresh to confirm no stale error responses or broken bundles remain cached.
3. **Domain & Alias Routing:** Verify both the canonical domain (`https://portad.vishmuka.in`) and fallback alias (`https://porta-d.vercel.app`) resolve and render the expected build.
4. **Backend Health:** Probe `https://portad-production.up.railway.app/healthz` and check `railway status --project portad --environment production`; verify `/compatibility` displays live capabilities or clean `○ Offline Catalog` fallback.
5. **Documented Smoke-Test Routes:** Complete the 5-route smoke checklist in §3.4 in order (`/`, `/migrate`, `/compatibility`, `/jobs`, `/account`).

---

## 5. Resilience & Circuit Breakers

The dashboard includes built-in resilience mechanisms to prevent full-page crashes during partial outages:

1. **Root Error Boundary (`src/app/error.tsx`):**
   - Catches unhandled runtime render crashes.
   - Renders an accessible diagnostic alert with a unique `Error ID` (`digest`).
   - Surfaces a **"Try again"** recovery action and a link back to `/`.
2. **API Health Timeout & Fallback (`src/lib/api-health.ts` & `src/lib/api-client.ts`):**
   - Health probes are bounded by a `5000 ms` timeout.
   - If the backend Railway API is unreachable or times out, the dashboard falls back to `FALLBACK_ENTRIES` and sets `status: "offline"`, displaying `○ Offline Catalog`.
3. **Destructive Action Confirmation (`src/app/migrate/page.tsx`):**
   - Prevents accidental loss of in-progress migration configurations via an accessible confirmation dialog.

---

## 6. Incident Escalation, Ownership & Credential Rotation

### 6.1. Ownership Matrix & Responsibility Separation

| Operational Area | Primary Owner | Backup / Escalation | Scope & Responsibility |
| --- | --- | --- | --- |
| **Production Deployment (Frontend)** | `@IndianjobsTech` (Vercel Owner) | `@Dileep3015` (Delivery Lead) | Merging approved PRs to `main`, verifying Vercel build promotion, and updating baseline record (§3.3) |
| **Frontend Rollback (Vercel & Git)** | `@IndianjobsTech` (Vercel CLI/UI) | `@Dileep3015` (Revert PR Approval) / `@sathwiktumma18` (Local Revert Test) | Executing Vercel Instant Rollback / CLI rollback, reviewing revert PRs, and running pre-revert checks |
| **Backend & Core Rollback (Railway)** | `@IndianjobsTech` (Railway Owner) | `@Dileep3015` (Backend/Core Lead) | Managing `backend/` & `IndianjobsTech/PortaD` Railway rollbacks per `docs/CORE_RELEASE_AND_OPERATIONS_GUIDE.md` |
| **Credential & Secret Rotation** | `@IndianjobsTech` (Account Owner) | `@Dileep3015` (Break-Glass Backup — see §6.2) | Revoking and rotating exposed environment secrets across platform consoles |
| **Incident Coordination & Verification** | `@Dileep3015` (Incident Lead) | `@sathwiktumma18`, `@k1j-kavitha`, `@nandinireddy3737`, `@GudaGangothri` | Cross-repo coordination, tracking issue updates, ordered post-rollback checks (§4.1), and smoke validation |

### 6.2. Platform Credential Ownership & Exposed-Credential Escalation Path

#### Platform Secret-Rotation Ownership & Break-Glass Access

| Platform | Scope | Primary Owner | Break-Glass Owner | Access Note |
| --- | --- | --- | --- | --- |
| **Vercel** | `porta-d` production & preview env vars | `@IndianjobsTech` | `@Dileep3015` | Break-glass team role must be actively granted in Vercel Team settings |
| **Firebase Console** | `NEXT_PUBLIC_FIREBASE_*` project config & Backend service account keys | `@IndianjobsTech` | `@Dileep3015` | Requires explicit Firebase IAM Owner/Editor permission for emergency key revocation |
| **Railway** | `portad` project, `PortaD` service (`PORTAD_*`, Postgres URL, Firebase credentials) | `@IndianjobsTech` | `@Dileep3015` | Requires explicit Railway project maintainer access |
| **GitHub Repository Settings** | Actions secrets (e.g., `PORTAD_CORE_READ_TOKEN`), deploy tokens, rulesets | `@IndianjobsTech` | `@Dileep3015` | Requires repository admin / collaborator secret-management permission |

> **Operational check:** Before production release sign-off, `@IndianjobsTech` should verify in each platform console that the break-glass owner's secondary account/role is actively enabled so credential rotation never depends on a single person.

#### Incident Response Sequence
If a secret, private key, or non-public credential is suspected or confirmed exposed in a commit, log, or client bundle:
1. **Immediate Escalation:** Notify `@IndianjobsTech` (Primary Platform Owner) and `@Dileep3015` (Incident Lead / Break-Glass Owner) immediately.
2. **Credential Rotation:** The Primary Platform Owner (or Break-Glass Owner if primary is unavailable) revokes and rotates the affected credentials in the corresponding platform console (Vercel, Firebase Console, Railway, or GitHub).
3. **Purge & Redeploy:** Trigger a fresh production deployment (or rollback to a clean build) once rotated environment variables are updated, and verify no exposed value remains in active client bundles.
4. **Post-Incident Tracking:** Open a security tracking issue documenting root cause, rotated systems, approvers/actors, and preventive CI/secret-scanning updates.
