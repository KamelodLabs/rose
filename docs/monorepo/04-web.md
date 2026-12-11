# Web app (`webRose`)

Next.js 16 with the App Router, React 19, and Tailwind 4 (wired through Turbopack). Runs on port 3000
and builds to a standalone server bundle (`output: 'standalone'`) that the Docker image runs.

## Quick path

```powershell
pnpm --filter @rose/webRose dev      # http://localhost:3000
pnpm --filter @rose/webRose test     # Vitest + jsdom
pnpm exec turbo run build --filter=@rose/webRose
```

## Stack

| Piece    | Version | Notes                                                      |
| -------- | ------- | ---------------------------------------------------------- |
| Next.js  | 16.4.6  | Turbopack is the default engine for dev and build          |
| React    | 19.3.0  | Server Components by default                               |
| Tailwind | 4.3.3   | Loaded by `@tailwindcss/turbopack` in `next.config.ts`     |
| TS       | ^5      | `next typegen` generates route types before `tsc --noEmit` |
| ESLint   | ^9      | `eslint-config-next` flat config                           |
| Vitest   | 5.1.1   | jsdom + Testing Library                                    |

## Layout

| Path                  | Responsibility                                                                                                    |
| --------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `src/app/layout.tsx`  | root layout                                                                                                       |
| `src/app/page.tsx`    | `/` route                                                                                                         |
| `src/app/globals.css` | Tailwind entrypoint                                                                                               |
| `src/app/**`          | `page.tsx` and `route.ts` create routes; `layout.tsx` wraps them. `globals.css` and static assets are not routes. |
| `src/features/`       | business capabilities (app-local modules); see below                                                              |
| `src/shared/`         | reusable app code: `ui`, `lib`, `hooks`, `types`, `config`                                                        |
| `src/__tests__/`      | app-level Vitest tests                                                                                            |
| `public/`             | static assets                                                                                                     |
| `next.config.ts`      | standalone output, cache components, Tailwind, 64 MB Server Action bodies                                         |
| `vitest.config.mts`   | jsdom, `@` alias, test include, `vitest.setup.ts` cleanup                                                         |
| `tsconfig.json`       | extends `../tsconfig.base.json`                                                                                   |

Alias: `@/*` resolves to `webRose/src/*`.

## Modules

- Business code lives in `src/features/<feature>`. A feature exposes its public API from `index.ts`
  and may contain `api/`, `components/`, `hooks/`, `model/`, `lib/`, and `__tests__/` as needed.
- Reusable primitives go in `src/shared/ui`; third-party adapters in `src/shared/lib`; generic hooks
  in `src/shared/hooks`; cross-feature types in `src/shared/types`; app-wide configuration in
  `src/shared/config`.
- `src/app` is the composition root: routes, layouts, providers, and thin wiring.
- Import features only through `@/features/<feature>`; no deep imports.
- `shared` must not import `features` or `app`; a feature must not import another feature.
- Small features collapse layers. Never create empty folders or a `package.json` inside `src`.

Full standard: [09-modularization.md](./09-modularization.md). Run `pnpm modularity`.

## Data flow

Every feature reads its data through its own `api/` module. Most of those functions resolve typed
demo fixtures; the Programa, the obras and Evidencia's incidencias read a local SQLite database
(below). When apiRose exposes an endpoint, only the `api/` function changes.

```text
src/app/<route>/page.tsx      async Server Component: await feature api, pass data as props
  -> @/features/<f>           public index exports getX() and <XPage />
       api/<f>-api.ts         getX(): Promise<Model>  (port; today fromFixture(fixture))
       api/fixtures.ts        typed demo data, only imported by api/
       model/                 types, tones, labels and business rules
       components/            pure UI: data arrives by props, no fetching
```

- **Components never import fixtures or call `api/`.** Routes in `src/app` await the feature's public
  `get*()` functions and pass the result down. Client components receive serializable props.
- **Cross-feature screens compose in `src/app`.** The overview takes other features' UI as
  `ReactNode` slots (`criticalPath`, `alerts`, `insight`, `portfolio`). The root layout fills
  `AppShell`'s `projectSwitcher` and `notifications` slots and its `navBadges` (the open-alert
  count on `/alertas`). No feature imports another.
- **`shared/lib/mock-api.ts`** (`fromFixture`) resolves a fixture asynchronously as an independent
  copy, like a network response. Add the shared HTTP client in `shared/lib` with the first real
  endpoint, not before.
- **Streaming and errors.** `src/app/loading.tsx` is the route skeleton and `src/app/error.tsx` the
  route error boundary (`retry()`, Next 16). Layout data that may be slow is wrapped in `<Suspense>`
  so the shell renders immediately; this matters once `cacheComponents` meets real I/O.
- **Local SQLite (temporary, DEC-018).** `shared/lib/database.ts` opens
  `webRose/.data/duspine.sqlite` (gitignored; `pnpm guard` blocks it) with Node's built-in
  `node:sqlite`, so no package is involved. `DUSPINE_DB_PATH` overrides the file (`:memory:`
  included); a read-only app directory, as in the image, falls back to the system temp folder. Each
  feature creates its own tables from its `api/` (the Programa: `schedule_program*`; the obras:
  `projects`; Evidencia: `evidence_issues`, `evidence_events`, `evidence_photos` and
  `evidence_marks`, a note's brush strokes on one of the incidencia's photos (DEC-035), where
  triggers refuse any update or delete, DEC-032). Reads call `await io()` from `next/cache` before the
  synchronous query, so they stay out of the prerendered shell, and the route wraps them in
  `<Suspense>`. Delete the file to start over.
- **Uploads.** The Programa's Excel goes through a Server Action (`submitProgramFile`) that first
  returns a preview and saves only on confirmation. Evidencia's `reportIssue` and `changeIssue`
  receive the photos (up to six of 10 MB, each with a 360 px JPEG copy made in the browser) with the
  record's id, device, time and location; `next.config.ts` raises Server Action bodies to 64 MB for
  them. The Route Handler `/evidencia/foto/[id]` serves a stored photo (`?mini=1`, its copy) with
  `nosniff` and a `sandbox` Content Security Policy; only raster images are accepted.
- **Obras (DEC-030).** The obras are real, in the local database: `getProjects()` lists them and
  `getActiveProject()` from `@/features/projects` returns the one chosen in the top bar's switcher
  (an httpOnly cookie, `duspine-obra`, set by the `chooseProject` Server Action) or the first, and
  `null` while there is none. Routes stay flat (`/campo`, `/programa`, …): the Programa reads its
  programs under that obra's id and asks for an obra first when there is none; Campo takes its name
  and shows it empty (field reports are not stored yet, DEC-021); Evidencia lists that obra's
  incidencias (DEC-031). Both also ask for an obra first. Their demo data lives only in their tests
  (`__tests__/*-fixture.ts`). `saveProject` creates or renames one; its id never changes.
  `/resumen`'s portfolio is still demo data (`getDemoPortfolio()`).

## Commands

| Task        | Command                                                                                                                                      |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Dev         | `pnpm --filter @rose/webRose dev`                                                                                                            |
| Build       | `pnpm exec turbo run build --filter=@rose/webRose`                                                                                           |
| Start prod  | `pnpm --filter @rose/webRose start` (after a build; it copies `.next/static` and `public` into the standalone tree), or run the Docker image |
| Lint        | `pnpm --filter @rose/webRose lint`                                                                                                           |
| Type check  | `pnpm --filter @rose/webRose check-types`                                                                                                    |
| Test        | `pnpm --filter @rose/webRose test`                                                                                                           |
| Test watch  | `pnpm --filter @rose/webRose test:watch`                                                                                                     |
| Custom port | `pnpm --filter @rose/webRose exec next dev -p 3001`                                                                                          |

## Container image

`webRose/Dockerfile` builds from the repo root because the pnpm workspace and lockfile live there.
The runtime is `gcr.io/distroless/nodejs24-debian12:nonroot`: no shell, no package manager, and the
non-root `nonroot` user. Distroless Node's entrypoint is `/nodejs/bin/node`, so the Dockerfile only
declares `CMD ["webRose/server.js"]`; `PORT` (3000) and `HOSTNAME` (0.0.0.0) are baked into the image.

- **deps** copies the workspace manifests and runs a frozen, filtered `pnpm install` for
  `@rose/webRose`, with a BuildKit cache mount for the pnpm store.
- **builder** copies only `tsconfig.base.json`, `webRose/`, and `packages/` over that install and
  runs `pnpm --filter @rose/webRose build` (standalone output).
- **runner** copies `.next/standalone`, `.next/static`, and `public` with `COPY --link`.

The image healthcheck is an exec-form Node `fetch` of `/` because the runtime has no shell. CI builds
the image with `load: true` and smoke-tests `GET /` on host port 13000 before the job finishes.

## Testing

Vitest + jsdom + Testing Library. `vitest.config.mts` sets `environment: 'jsdom'`, maps the `@` alias
to `src`, includes `src/**/*.test.{ts,tsx}`, and loads `vitest.setup.ts`, which unmounts rendered trees
after each test (Testing Library only auto-cleans with Vitest globals).

- Feature tests live in `src/features/<feature>/__tests__/` and import the public index plus `model/`
  rules. Feed components with the feature's own `get*()` so tests follow the fixtures.
- `src/__tests__/home.test.tsx` renders the composed overview route with `render(await HomePage())`
  and the shell with stub slots. It mocks `next/navigation` and `next/link` for jsdom.

| Task     | Command                                  |
| -------- | ---------------------------------------- |
| Run once | `pnpm --filter @rose/webRose test`       |
| Watch    | `pnpm --filter @rose/webRose test:watch` |

## Add a route

Create `src/app/dashboard/page.tsx`:

```tsx
export default function DashboardPage() {
  return <main className="p-8 text-2xl font-semibold">Dashboard</main>;
}
```

It is served at `/dashboard`. Add `layout.tsx` in the same folder to scope a layout to that route.

## Server vs client

- Components are **Server Components** by default: no hooks, no browser APIs.
- Add `'use client'` only to components that need state, effects, or event handlers.
- Keep `'use client'` boundaries small; data fetching belongs on the server.

## Environment variables

- Only `NEXT_PUBLIC_*` variables reach the browser.
- Local overrides go in `webRose/.env.local` (gitignored).
- Turbo includes `.env*` in build inputs, so changing them invalidates the build cache.

## Checklist

- [ ] `pnpm --filter @rose/webRose check-types` passes (it runs `next typegen` first).
- [ ] `pnpm --filter @rose/webRose test` passes.
- [ ] `pnpm exec turbo run build --filter=@rose/webRose` succeeds.
- [ ] New client components have `'use client'` at the top.
- [ ] `pnpm modularity` passes and features are imported only through their public index.

## Next step

Mobile app: [05-mobile.md](./05-mobile.md).
