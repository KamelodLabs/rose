# Known issues

Open problems found while polishing the web shell on 30 Nov 2026. Each entry says what fails, where,
and the proposed fix. Delete an entry once it is fixed.

## 1. The progress deviation has the wrong sign

**What fails.** Torre Alba Norte reports 63.7% physical progress and 60.2% financial progress, yet
every surface calls the gap "−3.5 pp, physical below financial". 63.7 − 60.2 = +3.5: physical
progress is _ahead_ of spending. The four demo projects store `deviation` as financial minus
physical, while the UI reads it as physical minus financial.

**Where it shows.**

| File                                                              | What it shows                                                           |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `webRose/src/features/projects/api/fixtures.ts`                   | `deviation` of the four projects                                        |
| `webRose/src/features/overview/api/fixtures.ts`                   | KPI "Desviación de avance −3.5 pp", detail "Físico por debajo de lo..." |
| `webRose/src/features/overview/model/overview.ts`                 | `describeGap()` reads a negative value as "el avance físico cede"       |
| `webRose/src/features/overview/components/overview-page.tsx`      | "En riesgo" badge and danger colour when `deviation < 0`                |
| `webRose/src/features/projects/components/projects-table.tsx`     | Colour of the deviation column                                          |
| `webRose/src/features/assistant/api/fixtures.ts`                  | Executive report reply: "3.5 pp debajo del financiero"                  |
| `mobileRose/src/shared/fixtures/demo-data.ts`                     | The same `deviation: -3.5`                                              |
| `mobileRose/src/features/schedule/components/schedule-screen.tsx` | "Brecha -3.5 pp" badge                                                  |
| `webRose/src/features/schedule/api/fixtures.ts`                   | S-curve has physical and financial series only, no planned (programado) |

The overview card also says "Curva S contra el programa autorizado", but no planned series exists.

**Decision needed: what the deviation measures.**

- **Physical against planned (recommended).** This is the usual schedule deviation and it matches
  "en riesgo" and "2 hitos en riesgo". It needs a planned series in the fixtures and the chart
  (about 67.2% planned at S15 for −3.5 pp).
- **Physical against financial.** Torre Alba Norte is then +3.5 pp, ahead, and the risk story has to
  come from the milestones, not from the gap.

Until then, the home's opening reading names only the milestones at risk, not the gap.

## 2. `pnpm docs:check`, and so `pnpm verify`, fails while `next dev` runs

**What fails.** `docs:check` reports `webRose/AGENTS.md` (`markdown-placement` and `agents-count`).

**Why.** Next.js 16 writes `webRose/AGENTS.md` with version-matched agent rules whenever `next dev`
detects a coding agent, and writes it again if it is deleted. The repo allows exactly one
`AGENTS.md`, at the root.

**Fix.** Set `agentRules: false` in `webRose/next.config.ts`; Next.js then stops writing the file.
If its pointer to `node_modules/next/dist/docs/` is useful, add one line about it to the root
`AGENTS.md` instead.

## 4. Evidencia gets no location on a phone over the local network

**What fails.** Opened from a phone at `http://<computer IP>:<port>/evidencia`, the record's stamp
reads "Sin ubicación: el navegador solo la da en conexiones seguras." and incidencias are saved
without a location.

**Why.** Browsers give the location only to secure contexts: HTTPS, or `localhost` on the computer
itself. A plain `http://` address on the network is neither.

**Fix.** Nothing to change in the code: a deployment served over HTTPS gets it. To try it on a phone
during development, open the app through an HTTPS address that points at the dev server.

## 3. Development only

- An edit to `webRose/src/app/globals.css` was not served by the running `next dev` until another
  module was saved (seen once, with the Tailwind Turbopack loader). If styles look stale, save
  `webRose/src/app/layout.tsx` or restart `pnpm dev`.
- The Next.js dev indicator, the "N" badge at the bottom left, covers the session card in the
  sidebar and the Dosp tab on mobile. It never ships to production. `devIndicators: { position:
'bottom-right' }` or `devIndicators: false` in `webRose/next.config.ts` moves or hides it.
