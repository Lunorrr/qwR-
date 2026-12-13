# Security Summary

## Overview
Security hardening, Firestore rule repairs, source-code protection, admin-only role-based access control (RBAC), unique link generation, and server-side secret isolation applied across the Lux Unblocker portal.

## Hardened Subsystems
1. **Direct Message Firestore Rules (`/firestore.rules`)**:
   - Fixed `PERMISSION_DENIED` on new DM thread initialization (`getDoc(doc(db, 'dmThreads', threadId))`) caused by evaluating `request.auth.uid in existing().participants` on a non-existent document (`resource == null`).
   - Added `isOwnDmThreadId(threadId)` (`^uid_` or `_uid$`) so signed-in participants may safely check/initialize their own canonical `{uidA}_{uidB}` DM thread without creating a third-party thread-existence oracle.
   - Added `!isMutedUser()` enforcement across `chatMessages`, `dmThreads`, and `dmThreads/messages`.

2. **Admin-Only Community Roles & Cloud RBAC (`/firestore.rules`, `/userRoles/{uid}`, `/admins/{uid}`)**:
   - Added `/userRoles/{uid}` collection supporting `owner`, `admin`, `moderator`, `vip`, `supporter`, `member`, and `muted` roles plus `customTitle` (`<= 32` chars) and constrained `badgeColor`.
   - Restricted all creates, updates, and deletes on `/userRoles/{uid}` and `/admins/{uid}` strictly to `isAdmin()`.
   - Prevented role spoofing on `chatMessages`: `isValidChatMessage` validates elevated roles (`operator`, `owner`, `admin`, `moderator`, `vip`, `supporter`) against the author's assigned `/userRoles/{uid}` document or verified `isAdmin()` claim.
   - Authorized moderators (`isModeratorOrAdmin()`) to delete offending public chat messages while keeping global configuration writes strictly `isAdmin()`.

3. **Server Secrets & Source Protection (`/server.ts`, `/vite.config.ts`, `/.env.example`)**:
   - Disabled Vite production sourcemaps (`build.sourcemap: false`, `build.minify: true`, verified 0 `.map` files in `dist/`).
   - Added HTTP path blocking middleware in `/server.ts` returning HTTP `404` for `/.env*`, `/.git*`, `/.lux-*`, `/firestore.rules`, `/firebase-blueprint.json`, `/firebase-applet-config.json`, `/security_spec.md`, `/walkthrough.md`, `/package.json`, `/tsconfig.json`, `/vite.config*`, `/server.ts`, `/tests/`, `/.playwright-cli/`, `*.map`, and raw `/src/`/`*.ts`/`*.tsx`/`*.jsx` in production (while preserving `/api/`, `/gw/`, and `/media/` MPEG-TS segments).
   - Removed raw upstream error stack/message leakage from production `502` responses and added `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and `X-Robots-Tag: noindex, nofollow`.
   - Kept `GEMINI_API_KEY`, `GROQ_API_KEY`, and `ADMIN_PASSCODE` strictly server-side (`process.env`).
   - Implemented timing-safe operator authentication (`/api/admin/login`, `scryptSync` + `timingSafeEqual` + IP brute-force rate limit + 2h Bearer tokens) so self-hosted/mirror deployments can push global config and roles even when Firebase popup auth is blocked on mirror domains.
   - Added admin-toggleable `protectSource` browser shield (`contextmenu` + DevTools shortcut guard that preserves typing inputs and admin entry shortcuts).

4. **Unique Link Minting (`/src/utils/linkGenerator.ts`, `/server.ts`)**:
   - Enforced monotonic sequence counters and high-entropy `r=` nonces per minted link in both client static generation and `/api/links/mint`, ensuring every single `count=1` or batch request yields distinct URLs even when targeting a single host.

## PoC Verification
- **Automated Unit Tests (`npx --yes tsx --test src/utils/*.test.ts`)**: **84 / 84 passed** (0 failures), verifying:
  - 100 sequential single-host `count=1` mints produce 100 unique URLs (`portalSecurity.test.ts`).
  - 25-link single-host batch mint produces 25 unique URLs.
  - `normalizeAdminSiteConfig` clamps `chatSlowmodeSeconds` (`0..60`) and preserves `protectSource`.
  - Symmetric `buildDmThreadId`, RBAC `USER_ROLE_META` permissions, `firestore.rules` security invariants, `vite.config.ts` `sourcemap: false`, and `/server.ts` HTTP secret/source guards & `timingSafeEqual` admin auth.
- **Production Bundle (`npm run build`)**: Built cleanly (`dist/` contains **0 `.map` files**).
- **Provisioned Firebase Project**: Updated to `gen-lang-client-0204884140` (`ai-studio-luxunblocker-6173a95a-8686-4525-91ab-3306022a1b3c`) with bootstrapped owner `noirmusicsupport@gmail.com` and validated `/firestore.rules` deployed directly.
- **Anti-Save & Anti-Clone Protection**: Added `src/utils/antiClone.ts`, scraper User-Agent blocking (`403`), anti-cache/noarchive headers, foreign origin API blocks, and `file://`/snapshot/unauthorized host runtime checks.
