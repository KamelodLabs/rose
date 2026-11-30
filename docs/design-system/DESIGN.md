# Duspine product design authority

`webRose` and `mobileRose` temporarily use the **Kamelod Design Language (KDL) Native light and dark
palette** and follow system appearance. Duspine's custom visual identity is deferred. The product
name, Spanish UI copy and route names remain Duspine's own.

To verify palette changes, run `pnpm --filter @rose/mobileRose test --runInBand theme.test.js`
from the repo root. The test compares both apps and the product tokens with the pinned KDL
distribution and checks key contrast pairs and startup color settings.

## 1. Product purpose and users

Duspine centralizes construction operations: master schedule and critical path, field progress and
evidence, document control, directed alerts and an assistant workspace. The PRD defines four user
groups:

| User                        | Primary job in this shell                                                             |
| --------------------------- | ------------------------------------------------------------------------------------- |
| Owner / central management  | Read physical and financial progress, cost deviation and risks in one place.          |
| Construction superintendent | Review critical path, approve extraordinary work and protect the evidence trail.      |
| Site resident / supervisor  | Log daily field activity, validate crew progress, control materials and file reports. |
| Foreman / crew              | Receive tasks; supervisors record and validate progress on their behalf.              |

Backend behavior is out of scope. Every project, task, document, alert and assistant insight in the
product is local demo data in `webRose/src/shared/fixtures` and
`mobileRose/src/shared/fixtures`. No API, persistence, upload, notification delivery, transcription
or AI generation is claimed. Actions that need a backend are marked as demo actions in the UI.

## 2. Design direction

Brand line: **Duspine, obra bajo control.**

Personality: precise, calm, field-grade, transparent, operational. The interface should read like a
site instrument panel: quiet surfaces, strong numeric hierarchy, explicit states and no decorative
noise. It avoids construction clichés (hard hats, cones, blueprint grids) and startup gradients.

## 3. Affinity and visual identity

The manifest retains **A2** as the declared federation context. `identity.brand-theme: native`
selects the interim palette reference. Use of these colors does not authorize a Kamelod logo,
signature, endorsement, or claim of ownership or certification. The house glyph is a placeholder.

## 4. Visual system

### 4.1 Palette

Use the [Native CSS distribution](../../design-system/kamelod/dist/css/native.css) as the color
reference. It is derived from the pinned `themes/brands/native/{light,dark}.json` and token sets.
The [product tokens](../../design-system/duspine/tokens.yaml) record the complete local mapping.

| Role                                    | Light                 | Dark                  |
| --------------------------------------- | --------------------- | --------------------- |
| Canvas (also browser chrome and splash) | `#F1F3F4`             | `#191C1D`             |
| Primary action / on-primary             | `#E4002B` / `#FFFFFF` | `#FF7186` / `#50000F` |
| Selection and navigation / on-context   | `#E3F3FF` / `#001E2C` | `#003549` / `#E3F3FF` |
| Focus                                   | `#1F4B61`             | `#9CC6E0`             |
| Danger text / background                | `#BA1A1A` / `#FCE8E6` | `#FFB4AB` / `#410E0B` |
| Physical / financial series             | `#9F001E` / `#1F4B61` | `#FFB3BA` / `#9CC6E0` |

Charts use local aliases to KDL Racing and Glacial tones, not action or feedback roles. Series
retain labels plus solid/dashed lines on web and fixed left/right positions in the mobile chart.
Status badges pair KDL foregrounds with their feedback backgrounds and retain text labels. Numeric
data uses tabular figures. Native launcher and favicon assets use the same house placeholder as
web. The native splash uses the KDL canvas for each appearance and a neutral mark readable on both.

### 4.2 Typography

| Role      | Family          | Usage                                       |
| --------- | --------------- | ------------------------------------------- |
| Display   | Space Grotesk   | Page titles, project names, large metrics   |
| Interface | Instrument Sans | Body, labels, tables, navigation            |
| Technical | Source Code Pro | Percentages, dates, identifiers, data cells |

The fonts are the KDL OFL-1.1 assets. Web serves WOFF2 from `webRose/public/fonts`; mobile bundles the
TTF files from `mobileRose/assets/fonts`. There are no external font requests.

Type roles follow KDL: display 48/32, headline 32/24, title 20, body 16/14, label 13, caption 12,
metric 56 and data 13. Large headings use tight tracking; labels use slight positive tracking.

### 4.3 Geometry and spacing

- Spacing scale: 4, 8, 12, 16, 24, 32, 48, 64.
- Radii: 10 for controls, 14 for containers, 20 for overlays.
- Borders are 1px and use separate decorative and interactive line tokens.
- Shadows use neutral black with low opacity for elevation.
- Web layout: maximum width 1440, sidebar 248, topbar 64, 32px content gutter at desktop.
- Mobile layout: 16px side padding, 44px minimum target, 64px tab bar plus safe area.
- Data rows and tables use tabular numbers and aligned decimal columns.

### 4.4 Motion

Motion is operational feedback, not decoration. Durations: 80ms press, 180ms state, 220ms enter,
280ms transition, 360ms navigation. Easing is `cubic-bezier(0.2, 0, 0, 1)` for standard state and
`cubic-bezier(0.16, 1, 0.3, 1)` for entry. Animate transform and opacity only. All motion collapses
under `prefers-reduced-motion: reduce` on web and under the platform reduce-motion setting on mobile.

## 5. Platform expressions

Web is the office and management surface. It uses a persistent 248px sidebar, a 64px topbar with
project switcher, search and notifications, and an asymmetric dashboard grid. The six routes are
`/` (Resumen), `/programa`, `/campo`, `/drive`, `/alertas` and `/asistente`. Mobile is the field
surface. It uses five tabs (Inicio, Programa, Campo, Drive, Asistente) and prioritizes offline and
sync status, large targets and short scan paths. Web and mobile share tokens and product language,
not UI components. This follows the no-cross-platform-UI rule in
[the modularization standard](../monorepo/09-modularization.md).

## 6. KDL mapping

The product manifest is [kamelod.product.yaml](../../kamelod.product.yaml). It pins KDL
`2.0.0-dev.1` at commit `489c29c3f9403fdc1603acdd022500fe239794d1`, affinity A2, expression E2,
standard density, system appearance and the `web`, `ios` and `android` platforms.

- Blueprint B03, Enterprise Operations, carries the shell, schedule, field and document surfaces.
- Blueprint B04, Intelligence Workspace, carries assistant summaries and risk review.
- Extension `data-visualization` informs the S-curve, progress and cost comparisons.
- Extension `intelligence` informs the assistant summary, prompt composer shell and insight cards.
- Localization defaults to `es-MX` with `en` supported; product UI copy currently ships in `es-MX`.
- Quality profile QP1 applies.

Component contracts from KDL informed the local `Button`, `Badge`, `Card`, `Progress`, `Stat`,
`Table` and `EmptyState` primitives. The product does not import KDL component code: KDL is a
specification and reference system, and both apps are app-local implementations.

## 7. Theme status and resolver limitations

The [theme descriptor](../../design-system/duspine/theme.yaml) and manifest record
`interim-base-palette` and `custom-visual-identity: deferred`. These are product declarations.
KDL `2.0.0-dev.1` rejects the manifest with `KDL-RES-005`: its resolver only supports the Native A0
preview, not Duspine's A2, system appearance or extension context. The two apps map the pinned
colors locally. This is not resolver output or accessibility certification.

## 8. Conventions

- Code identifiers, file names and documentation are English. Visible product copy is Spanish
  `es-MX`.
- Apps follow the modular monolith: `src/app` composes, `src/features` owns capabilities,
  `src/shared` owns reusable app code. No cross-feature imports and no shared UI package.
- Web primitives live in `webRose/src/shared/ui`; mobile primitives live in
  `mobileRose/src/shared/ui`.
- Demo fixtures are typed and live in `src/shared/fixtures`. No fixture pretends to be live data.
- Icons are the pinned KDL Lucide SVGs, served locally. Web uses CSS masks with `currentColor`;
  mobile uses `expo-image` with `tintColor`. No icon package or emoji is added.
- Accessibility: semantic HTML on web, visible focus, skip link, labelled controls, `aria-live` for
  demo feedback, reduced motion, 44px mobile targets and readable contrast in both appearances.
- Dates and numbers use locale-aware formatting; data figures use tabular numerals.

## 9. Unresolved decisions

- Whether Duspine ultimately stays on A2 or moves to A3 once KDL resolves independent product themes.
- Whether the dark palette becomes a user-selectable preference or remains system-only.
- Real project identity, branding assets and app icons; current app icons are placeholders.
- Backend contracts for uploads, alerts, transcription and assistant responses.
- Final chart library or KDL data-visualization implementation for production analytics.
- Formal accessibility and visual evidence beyond the automated checks in this change.
