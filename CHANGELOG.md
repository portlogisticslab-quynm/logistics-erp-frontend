# Changelog

## V1.0.0-alpha.8 — Phase 1, step 1: multi-tenant

- Header shows the signed-in user's company (from login, refreshed from `GET /auth/me`) and the user name and role,
  instead of the fixed "Logistics_managment" title. Needs backend alpha.8.
- `getStoredUser()` / `storeUser()` replace direct `localStorage` access; a malformed cached user is ignored.
- 3 new tests for the app shell (10 in total).

## V1.0.0-alpha.7 — Phase 0: foundation (no new features)

- Fixed: `npm run build` failed (`import.meta.env` and CSS import had no type declarations).
- All dependencies pinned to exact versions; build tools moved to devDependencies; Node 22.
- Job 360 (one 22 KB file) split into `pages/job360/` — a `useJob360` hook plus one component per tab. Screens and
  API calls are unchanged.
- Minified pages reformatted; API response types in `types.ts`; no more `any`; stricter TypeScript checks.
- Login no longer pre-fills or prints demo credentials.
- Version label read from `package.json`.
- Vitest + Testing Library: 7 tests (Job 360 tabs, add revenue, error display, API client).
- Production Docker image: static build served by nginx with SPA fallback (was the Vite dev server).
- GitHub Actions: typecheck, tests, build, Docker build.

## V1.0.0-alpha.6

Initial Job 360 vertical slice (see backend CHANGELOG).
