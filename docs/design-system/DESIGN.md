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
product is local demo data: web keeps it in each feature's `api/fixtures.ts`
(`webRose/src/features/<feature>/api`) and mobile in `mobileRose/src/shared/fixtures`. No API, persistence, upload, notification delivery, transcription
or AI generation is claimed. Actions that need a backend are marked as demo actions in the UI.
Open problems, such as the sign of the progress deviation, are listed in
[known-issues.md](./known-issues.md).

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
- Web layout: maximum width 1440, navigation rail 64 that floats 12 inside the viewport with 20
  corners and opens to 248 over the content, topbar 64
  on every page but the home, 32px content gutter at desktop.
- Mobile layout: 16px side padding, 44px minimum target, 64px tab bar plus safe area.
- Data rows and tables use tabular numbers and aligned decimal columns.

### 4.4 Assistant orb

The assistant's avatar (`webRose/src/shared/ui/agent-orb.tsx`, drawn by `grain-sphere.ts`) is a
smooth ball, with no crater, ordered-dithered (8 x 8 Bayer, one grain per device pixel) in one colour,
KDL Glacial (`chart-financial`): light dots on the dark canvas, ink dots like an engraving on the
light one. Its light falls off in a long gradient through the midtones into a deep night side, and
a soft relief in the grain drifts slowly, so the ball breathes even at rest. The grain is fixed; even
the brightest area stays a field of dots. The light is the assistant's gaze. States move it: `idle`
lets it drift around the upper left, `listening` and `speaking` bring it round to the front so more of
the ball lights up (`speaking` also swells it with the voice), and `thinking` looks away and circles
the light round the sphere, then unwinds to face the user again. One WebGL context draws every
orb on the page and each orb copies its frame into its own canvas. The orb is the product's only
animated canvas and it pauses off screen. The home shows it at 184px inside a halo (`halo={2.1}`):
the light scatters into a coarser haze of grain around the ball, one dot per four-grain cell at a
random place in it, densest on the lit side and shimmering with the relief, so the gaze shows in
the air too: it circles the ball while thinking and swells with the voice. The halo spills behind
the text without taking space. Inside a halo (1.3 or more) the ball has room to move, so it has a
body, drawn in the shader rather than moved with CSS so the grain stays on the device pixels: it
floats slowly at rest, comes down and forward a little larger while listening, rides up and bobs
quicker while thinking, and swells with the voice in step with its light while speaking. Under it a
pool of grain on the floor, in the halo's dots, tightens as it comes down and spreads and fades as
it rides up; on the light canvas it reads as a shadow. Avatars of 64px or less are still frames of
the state's pose with no halo or body, all motion stops under reduced motion, and without WebGL
the orb is a plain lit disc in the same colour. In the navigation the orb is Dosp's mark and is
drawn in black and white, in the text colour (`ink`), as a still `listening` frame that faces the
user so the whole ball reads: 20px as the home link's icon and 10px as the o of its name, set as
D·orb·sp.

Wherever it has room to move, the orb lives between and within its states (`grain-life.ts`). Its
halo breathes with the float: as the ball rises the haze reaches further out and thickens, and as
it settles it draws in close to the limb, so the field of dots comes and goes; half way through a
breath it is the halo at rest. Its breaths are not all alike, and the states breathe differently:
deepest at rest, shallower while listening, as if holding its breath, and quicker with the float
while thinking or building. Broad patches of the haze drift slowly out from the ball, faster as
the relief flows faster; each dot fades in and out as the haze crosses its threshold instead of
popping, and about one dot in five glows and dims on a slow clock of its own. At rest and while
listening its gaze turns towards the pointer, wherever it is on the page, while it moves and for
2s after, and the ball leans a little after its gaze; the turn is capped (0.55 rad of yaw, 0.35 of
pitch), so the light stays high and the night side never quite goes. Left alone, it glances about
on its own every 3 to 6.5s, and now and then looks back ahead. A mouse resting over the ball makes
it perk up: it rises a little and breathes in. Pressing the ball pokes it: it squashes, hops and
wobbles back round like something soft, and a ring of grain runs out through the halo. Every key
typed in the composer flicks the ball round about its axis, a little faster with each key up to a
cap, its relief showing stronger while it turns so the turn reads, and the haze spreads out from
the limb with the whirl, reaching further and thickening near the ball, then draws back in as the
ball slows: one key turns it about 47° while the halo opens and settles back within 2s, and steady
typing keeps it turning, about a third of a turn a second, with the halo open. A key sends no
ring. Sending a question makes it nod, a dip and back with a full ring; the page tells the orb what
it hears through its `ref` (`OrbHandle`: `hear`, `nod`). While Dosp works on its stage it pays the
pointer no attention. None of it runs on still avatars or under reduced motion.

Dosp thinks on a stage in the conversation, where its answer will appear, because the home's orb
scrolls away as the conversation grows (`ThinkingStage` in the assistant feature). The stage holds
the orb at 80px in a halo of 1.9, thinking, inside its state as a brutalist sign (`StateSign`):
"THINKING", in English by the product owner's call, three times round a ring with a • after each,
in Source Code Pro 900 capitals. Each letter is a face of brushed silver (a bright top and a dark
band across the middle, like a reflected horizon) over eight steel plates pushed back in depth, so
the ring is solid. The ring leans towards the user and turns once every 14s; the orb and the ring
share one 3D scene, and the stage orb's `--orb-backdrop` (the canvas colour) fills the ball between
its dots, so the ball hides the far side of the ring while the bare, darker backs of the far
letters show beside it. On the light canvas the steel is darker so it keeps its contrast. The
letters drop into place one after another and, when the answer is ready, fall away while the orb
hops in an arc to the reply's avatar, at its place and size; the avatar then settles in and the
reply's words flow in. Meanwhile the orb at the top of the home only rests or listens. The live
region still says "Dosp está pensando" in Spanish, and under reduced motion the ring stands still.

An answer can take steps before Dosp gives it (`steps` on the reply, in order): `reading` the
files it comes from, such as the logbook, and `building` what was asked for, such as the executive
report, which reads and then builds. Each step has its own sign and its own work, which comes out
when the step starts and goes when the next one does; the sign before it falls away as the new one
drops into place. The work is drawn in the orb's own grain: signed distance fields in the orb's
shader, so the same light, ink and dithering draw it as draw the ball, denser so it holds as
solids, with a thin gap of bare ground round each piece. The stage orb's halo is 2.7 to leave room
above the ball for it.

Reading, the sign is flat (`FlatSign`): a poster on a wall just behind the orb, "READING" in the
same Source Code Pro 900 capitals at 42px, three rows deep: the word in brushed steel between two
outlined echoes of it (stroked under a fill of the ground, so the overlaps inside the font's
letters never show). The steel row stands a little proud of the wall, with a darker edge under it
and a soft shadow on the page; on the light canvas its steel is darker still. The steel row runs
behind the resting ball, which floats in front of it and hides the middle of the word, and the
ball's weight sinks the sign into a well: every letter sinks and leans along a bell centred on the
ball, deepest on the steel row (all of it), less on the outline above (0.45) and nearly as much on
the one below (0.92), so the word bends down into the ball from either side. The well follows the
ball: the stage orb tells the page where the ball is on every frame it draws (`onPose` on
`AgentOrb`), and the sign sinks by as much as the ball's bottom sinks past the line where it gives,
a little below the steel row's baseline (`--orb-bottom`, `--press`). The ball throws a shadow of
dark grain on the wall below and to its right, as if by the room's light from the upper left (ink
dots on the light canvas). The step comes in like the others: THINKING falls away while the
letters of READING drop into place one after another, column by column, with the ring signs'
drop. Meanwhile the ball turns once about its axis (1.4s, easing in and out, its relief showing
more strongly mid-turn so the turn reads in the grain), rises a little so the sign lies flat, hangs
for 0.9s, then drops onto it under its weight: a spring that overshoots its low rest and comes back,
the well deepening and bouncing with it. When the step ends the letters fall away, and the well
lets go as the ball lifts into its next state. A magnifier reads the sign (`grain-reading.ts`,
`GrainLens`), ray-marched by the same shader on a canvas of its own laid over the stage, so it sits
in front of the sign: a rim of turned metal with a flat face and rounded edges, a collar, and a
grip that thickens towards its end, shaded duller than the metal; like the stage orb it has the
canvas colour as a backdrop, so it is solid and a thin gap of bare ground outlines it against the
sign. Its glass holds a fine ring of grain just inside the rim, where a convex glass bends the
light, a crescent glint at its upper left and a thin one low on its right. It sways along the
bottom row, under the ball, from the first letter to the last, sinking with the row where the
resting ball presses it, and its glass shows the letters larger: a copy of the flat sign, in step
with it, scaled 1.6 times about the glass's centre and clipped to the glass, on a tint of Glacial
with a faint field of grain. The lens tells the page where its glass is each frame (`--lens-x`,
`--lens-y`, `--glass`). The orb takes its `reading` state: its light comes from above and its gaze
follows the magnifier, both on the page's clock. The magnifier pops in once the ball has landed and
drops away before the next sign.

Building (`grain-tools.ts`), the sign says "BUILDING" and the orb takes its `building` state: its
light comes back up and circles slowly like a work lamp, the ball bobs busily, and it holds up a
little brick wall above itself, clear of the sign, with a hammer and a wrench that build it. Every
0.75s the hammer comes down flat on the wall and a new course of two bricks, in running bond with
joints wide enough to read in grain, grows into place under it with a slight overshoot while a fan
of square sparks flies up and falls; up to four courses. The wrench grips the end of the top
course and ratchets, and moves up with the wall. Dosp never strikes itself.

Under reduced motion the magnifier stands still in the middle of its sway, the ball rests low in
the flat sign's well with no turn, drop or bounce, and a still frame of building shows the wall
finished and the hammer raised. The live region says "Dosp está leyendo los archivos" or "Dosp está
construyendo".

The composer holds only the question and the send button, with no light, grain or toolbar on it:
a quiet border, a soft shadow and, on focus, a faint Glacial ring. The send button is the only
filled control in the agent colour (the `agent` alias, Glacial), never the primary red.

### 4.5 Motion

Motion is feedback and presence, never noise: it says something changed or that the assistant is
there. Durations: 80ms press, 180ms state, 220ms enter, 280ms transition, 360ms navigation, and up
to 900ms for a glyph's motion. Easing is `cubic-bezier(0.2, 0, 0, 1)` for standard state and
`cubic-bezier(0.16, 1, 0.3, 1)` for entry. Animate transform and opacity. The exceptions are the web
navigation rail, which widens over the content without reflowing the page, glyph strokes that draw
themselves (`stroke-dashoffset`), and the blur a reply's words clear as they flow in. The home
opens with a staggered rise (the `rise` utility, `--rise` orders it) and each question rises in.
Each step of a turn has its own transition (see 4.4): the thinking stage pops in, its sign's
letters drop into place one after another (`cubic-bezier(0.34, 1.4, 0.64, 1)`, a slight overshoot,
so they land with weight), each step swaps the last sign for its own as its work pops out of the
orb with a slight overshoot (reading's letters drop in flat behind the orb, which turns once,
rises, hangs and drops into them with a bounce), the sign falls away and the orb hops to its seat,
and the reply
flows in word by word (`flow-word`, `--w` orders the words and a long reply speeds up so it takes
about a second); its link follows the words and the questions left rise in after it. The demo
paces a turn at 2.6s thinking, then 3.4s reading and 3.2s building for the steps the answer
takes, 0.7s landing and 2.6s
speaking (`use-agent-conversation.ts`). All motion
collapses under `prefers-reduced-motion: reduce` on web and under the platform reduce-motion
setting on mobile.

### 4.6 Glyphs

Web icons are Duspine's own inline SVG glyphs (`webRose/src/shared/ui/glyphs.tsx`), drawn with the
`svg-animations` skill: a 24-unit grid, a 1.75 stroke with round caps and joins in `currentColor`,
and solid grain dots, the orb's grain, as the signature accent. Glyphs take the text colour of the
control that holds them; their lines are never tinted (no Glacial or amber strokes), and an
accent, such as the danger dot on the alerts bell, is a separate mark. `Icon` renders them inline
so CSS can move their parts. A moving part carries `data-m` with its motion (draw, twinkle, pop, slide, hop,
squash, drop, swing, lift, nudge, dip, flow, grow or blink) and `--i` to stagger it; the rules live in
`globals.css`. A glyph plays while the link or button holding it is hovered or focused, once when a
navigation link becomes current, and on mount with `play` (the alerts bell swings once while
something is open). Every motion ends on the resting drawing, so reduced motion shows the full
glyph. The navigation uses `summary`, `gantt`, `site`, `folder` and `bell`, and the orb itself
for Dosp (see 4.4); the
prepared questions use `pour`, `facade`, `logbook` and `report`. Utility glyphs keep Lucide geometry
(ISC) until they are redrawn. No icon package is added.

## 5. Platform expressions

Web is the office and management surface. It uses a 64px navigation rail of icons (KDL's collapsed
sidebar), a panel with 20px corners that floats 12px inside the viewport, that opens to 248px with
labels over the content: on hover after a short pause, and at once when a keyboard user tabs into
it. Its logo is the name alone, with no mark: the D while the rail is closed, Duspine once it opens.
Its first link, Dosp, is the home; the Alertas link carries the open-alert count. A 64px topbar
holds the project switcher (the project's name over a native select), the demo-mode badge (the
shell's only demo notice) and the open alerts (a bell with a danger dot whose menu drops below; on
small screens it spans the screen under the bar). There is no search field: on the home the composer
is the way to ask about the project. The home `/` (Dosp) is a conversation with the assistant, and
its topbar floats over the canvas without a bar, border or blur, so the controls stay at the top and
the middle is left to the assistant: orb and halo, greeting, a one-line opening reading whose key
figure is set in bold (`**…**` in the assistant's text) with an inline link to `/resumen`, the bare
composer, and prepared questions as short chips with their glyphs under it (each chip asks its full
prompt; on small screens they stay on one line that scrolls sideways). Once the conversation starts,
the chips left follow the last reply. Indicator cards and alert lists stay on their own pages. The
navigation lists `/`, `/resumen` (the dashboard grid), `/programa`, `/campo`, `/drive` and
`/alertas`; `/asistente` is reached from the conversation. Mobile is the field surface. It uses five
tabs (Inicio, Programa, Campo, Drive, Asistente) and prioritizes offline and sync status, large
targets and short scan paths. Web and mobile share tokens and product language, not UI components.
This follows the no-cross-platform-UI rule in [the modularization
standard](../monorepo/09-modularization.md).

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
  `es-MX`. The one exception is Dosp's state signs, "THINKING", "READING" and "BUILDING" (4.4), in
  English by the product owner's call; they are decorative and their live region speaks Spanish.
- Apps follow the modular monolith: `src/app` composes, `src/features` owns capabilities,
  `src/shared` owns reusable app code. No cross-feature imports and no shared UI package.
- Web primitives live in `webRose/src/shared/ui`; mobile primitives live in
  `mobileRose/src/shared/ui`.
- Demo fixtures are typed. Web keeps them in each feature's `api/fixtures.ts`, behind that
  feature's async `api/` functions; mobile keeps them in `src/shared/fixtures`. No fixture pretends
  to be live data.
- Web icons are Duspine's inline glyphs (§4.6); new ones are drawn with the `svg-animations` skill.
  Mobile still uses the pinned KDL Lucide SVGs with `expo-image` and `tintColor`. No icon package or
  emoji is added.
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
