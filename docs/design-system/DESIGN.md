# Duspine product design authority

`webRose` and `mobileRose` temporarily use the **Kamelod Design Language (KDL) Native light and
AMOLED palette** and follow system appearance: a dark system selects AMOLED. Duspine's custom
visual identity is deferred. The product name, Spanish UI copy and route names remain Duspine's own.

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
(`webRose/src/features/<feature>/api`) and mobile in `mobileRose/src/shared/fixtures`. The one
exception is the web Programa's master schedule: it is read from the uploaded Excel and kept in a
local SQLite file until apiRose has the endpoint ([05-programa-de-obra.md](../product/05-programa-de-obra.md)),
and what the Programa shows under it (critical path, cost by partida) is computed from it.
No API, notification delivery, transcription or AI generation is claimed. Actions that need a backend are marked as demo actions in the UI. The
home's composer keeps attached files in the page, by name, and dictates with the browser's own
speech recognition, which Chrome and Edge run on their vendor's service; neither reaches apiRose.
Open problems, such as the sign of the progress deviation, are listed in
[known-issues.md](./known-issues.md).

## 2. Design direction

Brand line: **Duspine, obra bajo control.**

Personality: precise, calm, field-grade, transparent, operational. The interface should read like a
site instrument panel: quiet surfaces, strong numeric hierarchy, explicit states and no decorative
noise. It avoids construction clichés (hard hats, cones, blueprint grids) and startup gradients.
The work is pictured in three places only, all drawn in grain (4.7): the site on the conversation's
horizon, the project's tower in frame and its cranes as they would stand on the day; the tower
cranes that build a program in the Programa's upload, setting its bars like beams, with an excavator
and a concrete mixer truck at work on the ground under them; and Evidencia's finished obra, with a
crane and a mixer truck by it, where a report traces the silhouette of what it points at, pins it,
gives the obra its depth with the first photo, goes near it for each photo and while it is sent,
and seals it once saved.

## 3. Affinity and visual identity

The manifest retains **A2** as the declared federation context. `identity.brand-theme: native`
selects the interim palette reference. Use of these colors does not authorize a Kamelod logo,
signature, endorsement, or claim of ownership or certification. The house glyph is a placeholder.

## 4. Visual system

### 4.1 Palette

Use the [Native CSS distribution](../../design-system/kamelod/dist/css/native.css) as the color
reference. It is derived from the pinned `themes/brands/native/{light,amoled}.json` and token sets.
The [product tokens](../../design-system/duspine/tokens.yaml) record the complete local mapping.

| Role                                    | Light                 | AMOLED (system dark)  |
| --------------------------------------- | --------------------- | --------------------- |
| Canvas (also browser chrome and splash) | `#F1F3F4`             | `#000000`             |
| Surface / raised                        | `#FFFFFF` / `#FBFCFD` | `#0B0D0E` / `#16191B` |
| Primary action / on-primary             | `#E4002B` / `#FFFFFF` | `#FF7186` / `#50000F` |
| Selection and navigation / on-context   | `#E3F3FF` / `#001E2C` | `#003549` / `#E3F3FF` |
| Focus                                   | `#1F4B61`             | `#9CC6E0`             |
| Danger text / background                | `#BA1A1A` / `#FCE8E6` | `#FFB4AB` / `#410E0B` |
| Physical / financial series             | `#9F001E` / `#1F4B61` | `#FFB3BA` / `#9CC6E0` |

Charts use local aliases to KDL Racing and Glacial tones, not action or feedback roles. Colour
carries hierarchy: titles and key figures in Polar (the text colour), data in Glacial, and Racing
only for what is critical. The Programa lays its Gantt out like the Excel it comes from (columns
ACTIVIDAD, DURACIÓN and COSTO, the programmed percentages over each bar, the S-curve over the bars
with a 0–100 axis on the right, and SUMAS, PORCENTAJE and PORCENTAJE ACUMULADO under the periods):
critical activities in Racing (`chart-critical`, `#E4002B` on both canvases, never a status), the
rest in Glacial, float as a 2px steel line (`control-line`) to the last day the activity may finish,
and the curve in Polar. Series
retain labels plus solid/dashed lines on web and fixed left/right positions in the mobile chart.
The grain details (4.7) paint with KDL's three anchors: Polar as the text colour (so Carbon on the
light canvas), Glacial as `chart-financial`, and Racing as the anchor itself, `#E4002B`
(racing-500), on both canvases, because AMOLED's primary reads pink in specks. Racing stays a few
points of light there (a crane's warning lights, a welder's sparks), never near a danger state.
Evidencia is the one place where it marks a problem: in its scene a critical report turns the
silhouette of what it points at and its pin Racing, as a critical activity is in the Gantt, and
every other mark there is Glacial or Polar; on an incidencia's photos the brush (DEC-035) draws in
Racing by default, since what it points at is the problem, or in Glacial or Polar to tell marks
apart. Each stroke goes over a dark halo so it reads on any photo, and keeps its width in CSS pixels
at any size; its numbered pin is a disc of the ink, white on Racing, `#001E2C` on Glacial and Carbon
on Polar, and a marked note carries the same disc in the notes' thread. On Evidencia's page, a critical or late incidencia carries a 6px Racing dot before its word, as the
critical chip does; the word keeps the text colour. The
web rail leaves Racing out: its grain pairs Glacial with a steel grey from KDL's neutrals
(neutral-500 `#747879`, neutral-400 `#9EA2A3` on the light rail).
Status badges pair KDL foregrounds with their feedback backgrounds and retain text labels. Numeric
data uses tabular figures. Native launcher and favicon assets use the same house placeholder as
web. The native splash uses the KDL canvas for each appearance and a neutral mark readable on both.

AMOLED differs from Native Dark only in its four surfaces. Its true black leaves OLED pixels off,
which spares the battery of phones carried on site all day and keeps the screen dim in night
shifts, basements and enclosed floors. Shadows do not show on black, so elevation comes from the
surface steps and the 1px borders. A light system keeps Light, which reads better in direct sun.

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
- Buttons are one shape (10 radius, 1px border) in three weights: primary is the one filled action
  of a place, secondary an outline over whatever it sits on (never a box darker than its card),
  ghost only its text until the pointer comes. Actions in a row or a footer are 36px tall (`sm`),
  page actions 44 (`md`); choices are 28px pills (chips). A state beside the actions reads as text
  or a filled badge, never as an outlined pill, and an action that waits (activate) is the primary
  not yet armed, grey-filled, never an outline like the secondary beside it.
- Shadows use neutral black with low opacity for elevation.
- Web layout: maximum width 1440, navigation rail 64 that floats 12 inside the viewport with 20
  corners and opens to 248 over the content, a 64px row of top controls with no bar on any page,
  32px content gutter at desktop.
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
orb on the page and each orb copies its frame into its own canvas. The orb and the grain horizon
(4.7) are the product's only animated canvases, and both pause off screen. The home shows it at
184px inside a halo (`halo={2.1}`):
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
drawn in black and white, in the text colour (`ink`). As the home link's icon it is a still `idle`
frame, lit from the upper left, so its gradient runs across the ball from the glint into the night
side: 28px on the desktop rail and 20px in the tab bar. As the o of its name, set as D·orb·sp, it
is 10px and a still `listening` frame that faces the user, so the small ball reads as a letter.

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

The composer, as in a chat composer, is a box with the question on top, at least a line tall and
growing with it, and its tools on a row under it. It is cut from the rail's graphite (4.7), with
20px corners; focused, a faint Glacial ring comes round it, and a press anywhere on the box that
is not a control writes in the field. Attach (`attach`) sits on the left and opens the file picker:
the files show as chips inside the box over the question, each with a button that takes it off, go
with the question and show over it once it is sent; the demo keeps their names only. On the right
come dictation (`mic`), only where the browser can recognise speech, and send. Dictation listens in
Spanish (es-MX) and writes what it hears after what is already written, as it hears it; while it
listens its button stays pressed, the hint says "Te escucho…" and the orb listens, hearing each
word. Typing or sending takes over from the voice, and a press again ends it, letting the last
words in. What stops it (the microphone refused or missing, no connection, silence) is said in the
toolbar's free middle. The send button is the only filled control in the agent colour (the `agent`
alias, Glacial), never the primary red. Dosp's grain lives inside the box (4.7): the placeholder
set in grain, a sent question rising as grain, and the voice while dictating. No light runs on its
edge.

### 4.5 Motion

Motion is feedback and presence, never noise: it says something changed or that the assistant is
there.

**Micro-animations are the rule.** Every control answers the pointer and the keyboard with a small
motion of its own, and every change of state moves instead of swapping: a control lifts under the
pointer and presses in (80ms), its glyph plays (4.6), a choice made fills and draws its check, a
value that changes slides up into place out of a slight blur (`.odometer`, 420ms), a requirement
met fills its ring and draws its check, an action that becomes possible arms with a run of grain
across it, an action under way shows its grain flowing, and parts of a list come in one after
another (`--i` or `--rise`), from the side they come from. Each motion is short (80 to 520ms; a
glyph or a burst of grain up to 900ms), says what changed, ends on the resting state, loops only
while work is under way, and collapses to that resting state under reduced motion. A new
component ships with its micro-animations, not after them.

Durations: 80ms press, 180ms state, 220ms enter, 280ms transition, 360ms navigation, and up
to 900ms for a glyph's motion. Easing is `cubic-bezier(0.2, 0, 0, 1)` for standard state and
`cubic-bezier(0.16, 1, 0.3, 1)` for entry. Animate transform and opacity. The exceptions are the web
navigation rail, which widens over the content without reflowing the page, the grain that runs
through its labels (`background-position`), glyph strokes and checks that draw
themselves (`stroke-dashoffset`), the Programa's S-curve tracing itself (`clip-path`), the lens of
its upload's steps, which resizes as it slides (`width`), the grain that runs along a focused
field's foot and between the start date's pages (`clip-path`), the blur a reply's words and a
changed value clear as they come in, an incidencia's card growing to its glance
(`grid-template-rows`) as its cover steps aside (`width`), a mark drawing itself stroke after stroke
(`stroke-dashoffset`) and the pin of one being drawn following its corner (`left`, `top`), a note's
block making room for its mark
and the inspector's data opening beside the photo (`grid-template-columns`), the photo flying out of
its thumbnail into the inspector (`clip-path`), the run of grain over what just landed
(`mask-position`),
and Dosp's notch
(4.8), whose shape (`clip-path`) unfolds and folds on two springs sampled as `linear()` curves. The home opens with a
staggered rise (the `rise` utility, `--rise` orders it) and each question rises in; the composer's
parts rise, not its sticky wrapper, which would otherwise hold the horizon's fixed box. Its grain
(4.7) lifts away as typing starts, gathers back when the field empties, and rises from a question
sent.
The Programa's upload moves through its three steps the same way. Each step slides in from the side
it is on, from the right going on and from the left going back (480ms). Over the step list a raised
lens slides to the step reached (420ms, a slight overshoot) and its number pops in sending out a
Glacial ring; a step done draws its check in a burst of eight grains and lights the five grains to
the next step one after another; while the file is read or the upload saved, the grains run on
towards the next step and the ring turns. The reading's figures count up from zero (900ms, easing
out). In the details, a focused field's edge takes the focus colour as a row of Glacial grain runs
along its foot. The start date is picked on a month that stays open beside the fields, six weeks
tall whatever the month, which says over it which end a day picked sets: a switch, Inicio and Fin,
whose lens slides under the end in hand (420ms, a slight overshoot), its mark filling into a Glacial
disc like the day it holds in the month while the other's stays a ring like the month's (with the
start alone, its name). The day under the pointer or the keyboard pops a Glacial tag with the end it
would become (220ms, a slight overshoot). Its days come in one after another from the side the
month moved from, a Glacial disc pops in under the day picked and slides to the next one (420ms, a
slight overshoot),
the program's span from it grows week by week like the Gantt's bars (560ms, 70ms apart) and fades
out at the month's edge where it goes on, and its other end takes a Glacial ring. Beside the month,
centred in their card, the program's first and last days stand as calendar pages that turn over to
each new day (560ms, the last 140ms after the first), and the grain between them runs from one to
the other in Glacial (900ms), each month it crosses popping up as the grain reaches it (four names
at most; the other months keep their tick). The pages are only read: the switch is the one control
that hands the calendar its end, and the page of the end in hand has its name in Glacial, as the
switch has it. Under them goes one line at most, and only when it is worth a word: that the start
is missing, where the day proposed came from, or, with the end in hand, that every activity
stretches in proportion. While the end is picked, the days before the shortest program fade out of
reach, its chips (the file's days, +7, +15, +30) come in under that line one after another, and
the days gained or lost pop up over the grain (360ms, a slight overshoot) as it runs again. What
activating needs shows beside the buttons only while something is missing, each filling its ring
as it is met; once all are, it goes, and the activate button, grey-filled while it waits, arms with
a run of grain as it turns primary. In the file step, the template's link drops its arrow 2px under
the pointer (220ms, a slight overshoot).
Its Gantt, there and on the
page, grows its bars from their start one row after another (640ms, 40ms apart), then shows their
figures and traces the S-curve left to right (1.1s), each period's point popping in as the line
reaches it; the cost by partida under the program grows its bars the same way. What was done, a save
or a change of life cycle, rises in as a note with its check drawn.
Evidencia moves with its scene (4.7). The report rises in with it; a run of Glacial grain crosses
the title's hairline while it is written in, and the pin before `Dónde` hops as the field is
entered. Each photo added, chosen, dropped or pasted, comes into view developing out of Glacial
grain (760ms) as the scene shoots it, and its thumbnail pops into the strip (420ms, a slight
overshoot) and runs its grain while its small copy is made; photos dragged over the page light the
photos' stage, its grain drifting. The activity's list drops open from its field (240ms), its
options coming in one after another (18ms apart), a lens sliding under the one in hand (200ms) and a
check drawing itself by the one picked. A note's box (the report's comments, how it was solved, why
it is reopened) grows line by line as it is written, up to eight, and the count of what is left
fades in with its focus. A closing's photos drop into its roll (520ms, a slight overshoot). The record's stamp looks for the place with a Glacial ring breathing round its grain (a
loop only while the browser looks) and, found, fills it and sends out a ring (900ms). The report's
requirements fill their rings as they are met and Reportar arms with a run of grain; while it is
sent the scene's camera tours the obra (1.5s, held that long even when the server answers sooner);
saved, the bar says which incidencia was reported as its check draws itself, the scene seals it
(1.4s), and the report closes onto the new incidencia's row, which lands lit in Glacial with a run
of grain (900ms) and scrolls into view. A
state that changes slides into place like any value (`.odometer`) and the history's newest mark
pops in. In the list each incidencia is a card led by its first photo: under the pointer the photo
comes nearer (520ms) and a sheet for each other photo fans out from behind it (360ms, a slight
overshoot). Its chevron, apart from the card, gives a glance in place: the card grows to it (360ms)
as the chevron turns and the glance rises in; its cover steps aside, the text sliding into its
place, since the photos show large below, and comes back as it closes. Pressing the card instead
opens its detail in a panel beside the list, which slides in from the right (420ms) and out to it
(240ms); on a phone it takes the screen, rising from below. The card whose detail is open stays
lit, a Glacial ring settling round it (360ms, a slight overshoot), and pressing another card swaps
what the panel shows, its head and then its body rising in. A photo tile lifts under the pointer,
its photo comes nearer and a viewfinder snaps round it (380ms, a slight overshoot). A photo pressed grows out of its
thumbnail into the inspector (480ms) over a ground that darkens and blurs; closing flies it back
into its thumbnail if one is in view (380ms) and fades out if not (220ms). In the inspector the next
photo slides in from the side it comes from, out of a blur (480ms), as the one it replaces leaves to
the other side (300ms), and its whole copy develops out of Glacial grain (760ms); the count and the
caption slide like any value, a lens slides along the strip to the photo in view (420ms, a slight
overshoot), a click on the photo goes near the place clicked (420ms) and the photo's data opens as a
column beside it (360ms). A note is written in blocks: a new block rises in (220ms), a block turned
into a list pops in its bullet or its number, a quote draws its rule down and a heading grows into
its size (280ms); the `/` menu drops open from its line like the activity's list, or rises over it
near the foot of the screen. While the note is empty its foot offers the brush; its hint, count and
actions rise in once something is written, and a saved note lands lit in Glacial with a run of
grain, like a new incidencia's card. The notes run down a thread, each rising in after the one
before (50ms apart), a marked note's number popping in its ink (420ms, a slight overshoot); a marked
note leads with the part of the photo round its mark, which comes nearer under the pointer and grows
from there into the inspector. Marks draw themselves over their photo stroke after stroke (620ms
each, 90ms apart; a dot pops in), once the photo has landed, and their numbered pins then pop onto
their corner (420ms, a slight overshoot). In the inspector a pin opens its note beside it (240ms), on
the side that leaves the mark in view, and the mark the inspector was opened on stands out while the
others step back; in the detail a pin brings its note into view and rings it in Glacial (1.2s). With
the brush in hand the marks left step back, a line comes down over the photo saying it takes
strokes until the first one, the strokes follow the pointer with no delay, the new mark's pin
follows its corner (120ms), the column beside the photo rises in part by part and a ring slides to
the ink in hand (360ms, a slight overshoot); a mark saved draws itself again as it lands (900ms).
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
squash, drop, swing, lift, nudge, back, dip, turn, flow, grow, snap, shutter or blink) and `--i` to stagger it; the rules live in
`globals.css`. A glyph plays while the link or button holding it is hovered or focused, once when a
navigation link becomes current, and on mount with `play` (the alerts bell swings once while
something is open). Every motion ends on the resting drawing, so reduced motion shows the full
glyph. The navigation uses `gantt`, `site`, `viewfinder` and `bell`, and the orb itself
for Dosp (see 4.4), at 24px on the desktop rail and 18px in the tab bar; the prepared questions use `pour`, `facade`, `logbook` and `report`; the composer's tools
use `attach` (a plus that turns a quarter, ending where it started), `mic` (its capsule hops while
its cradle draws in under it) and `send` (an arrow that lifts); the Programa's start date uses
`calendar` on its page while no day is picked (its rings hop and the day picked, a grain, pops),
its month `chevron-left` and
`chevron-right`, and the upload's way back `arrow-left` (it leans back the way it points). Evidencia uses
`viewfinder` for its link and its report action (its corners snap in from wider, with a slight
overshoot, and its grain pops in the middle), `pin` before where (its head hops and its grain pops;
a glyph inside a field box plays as the field is entered) and `camera` where photos are added (its
lens closes like a shutter, 520ms, and its flash twinkles; on the empty stage it plays while photos
are dragged over the page; on a card, beside how many photos it has). An incidencia's properties
are led by `gantt` (activity), `user` (responsible), `calendar` (due date) and `clock` (reported), as
in Notion; a card without photos shows `image`. The inspector uses `info` for the photo's data,
`download` for the original, `x` to close and `chevron-left` and `chevron-right` to step through
the photos. The brush uses `brush` (it dips as the stroke under it draws itself and its grain pops),
`undo` to take a stroke back (its path draws and its arrow leans back the way it points) and
`layers` to show or hide the marks; a card's glance opens its detail with `panel` (its divider
slides back and its grains pop). Duspine's select uses `chevron-down`, which turns as its list opens,
and `search` in its search. Utility glyphs keep Lucide geometry
(ISC) until they are redrawn. No icon package is added.

### 4.7 Grain details

The orb's grain is the product's identity, and five details carry it, with the three anchors,
past the orb (4.1): the horizon, the Programa's stage, Evidencia's obra, the composer's grain and
the rail.

The grain horizon (`features/assistant/components/grain-horizon.tsx`, drawn by
`lib/grain-horizon.ts` on a 2D canvas) is the site of the work, low along the foot of the screen in
the conversation: a 128px band right of the desktop rail, on the tab bar on small screens. Left of
the middle stands the project's tower, closed in up its lower floors behind a light screen of
glass and a bare frame above, with rebar on its top slab; its tower crane slings a beam at the
stack by its mast, lifts it clear of the tower, runs it out and sets it on the top slab, and comes
back for the next (18s a cycle, easing in and out of every move). Right of the middle a lower frame
rises beside a smaller crane whose trolley runs slowly out and back, and older blocks fade into the
distance at both ends. The middle is left to a thin line of dust on the horizon, under the
conversation. Each anchor has its own part: the structures are Glacial grain ordered like the orb's
(8 x 8 Bayer, at most a dot per CSS pixel, with `shared/lib/dither.ts`); a few windows are lit in
Polar, glowing and dimming slowly; the cranes' warning lights are Racing and blink, and a welder's
sparks fall from the top slab every seven seconds. The dust is drawn like the orb's halo (one dot
per cell at a random place, fading in and out as broad patches drift). Small lives keep the site
going, each a few CSS pixel dots: a flock of four crosses the sky every 34s, one way or the other,
beating its wings and now and then gliding; two birds sit on the tower crane's jib near its tip,
turning about; three hands at work, in Polar, walk the tower's top slab and a floor of the frame,
pausing at each end; the hook swings a little under its trolley. Typing makes the crane work
faster and lifts the dust; a question sent runs a pulse of light from the middle to both ends of
the horizon line and startles the birds off the jib, low past the band's end, to come back and
settle about 16 seconds later. Wider screens show the site at full size; narrower ones draw it smaller, down to
a little over half, and let the far blocks fall off the ends. Once the composer docks, the site
stands behind it at half strength. It paints at 30 frames a second, draws what stands still once
per size, fades in with its first frame, pauses off screen and holds a still frame under reduced
motion, the beam in the air over the tower. It is decoration: hidden from assistive tech and from
the pointer.

The Programa's stage (`features/schedule/components/grain-stage.tsx`, drawn by
`lib/grain-gantt.ts` and `lib/grain-site.ts` on a 2D canvas, its machines from
`shared/lib/grain-crane.ts` and `shared/lib/grain-vehicles.ts`) fills the drop area of the upload's
first step: a site where tower cranes build a program in the making. The drop area is a box of its
own in the card, the stage over the call to drop the file, and every card's grain stage, Evidencia's
too, follows one rule (`.grain-stage`): as tall as its width keeps the picture whole (12:5), at
least 224px (288px from 640px) and at most what the screen leaves under the top bar, the card's
own rows and the page's foot (`--stage-height`, up to 576px), so on a desk a card as wide as the page
nearly fills the screen and the report's scene, half as wide, keeps its height. A wide stage has two cranes at
its ends, their jibs at two heights reaching past the middle, as on a real site; under 640px one
crane at the right reaches over all of it. Each bar is a beam: its crane slings it end on from the
I-beams stacked by its mast, hoists it, runs it out along the jib as it turns square to the view and
lowers it into its row, critical ones in Racing and the rest in Glacial, where a welder's flash in
Polar fixes it. Once every bar is set, the S-curve traces itself in Polar over them, holds, and the
program dissolves grain by grain to be built again a little different (about 17s a round with two
cranes, 21s with one); the cranes stay. Their steel is Polar at part strength, so they read as
structure behind the data, and their warning lights blink in Racing. Each crane stands as a real
one does: a footing, a K-braced lattice mast, the slewing unit with a glazed cab, a lattice jib
tapering to its tip, a counter-jib with three blocks of counterweight, and a cat-head whose
pendants hold both arms; the trolley, its ropes and the hook block run along the jib. On the
ground under the bars, in a lane of their own, an excavator digs a trench at the start of the
calendar and dumps on a spoil heap (a dig every 5.6s), and a concrete mixer truck backs in under
the middle of the program, lowers its chute and pours while its drum turns faster, then drives
off and comes back (a 24s round); a Racing beacon blinks on the excavator's cab, and on the
truck's while it drives. The machines'
bodies are solid, so the bars and the grid do not show through them. The stage answers the upload:
a file dragged over it brings the nearest hook down to the pointer as the grain gathers there;
dropped or chosen, the file hangs from that hook, a sheet with a folded corner and a grid of
Glacial cells, and is hoisted up under the jib while a band of light sweeps the bars; once it is
read, the bars move to where the program's own activities are as the site fades away, and the
reading step rises in with the real Gantt. Its grain is the orb's (8 x 8 Bayer, a dot per CSS
pixel). It paints at 30 frames a second, draws what stands still once per size, fades in with its
first frame, pauses off screen and holds a still frame under reduced motion: the program built, the
cranes at rest, the excavator's arm out and the truck parked at its stop. It is decoration: hidden
from assistive tech and from the pointer.

Evidencia's obra (`features/evidence/components/evidence-scene.tsx`, drawn by
`lib/grain-evidence.ts` with `lib/grain-building.ts`, `lib/grain-yard.ts`, `lib/grain-place.ts`,
`lib/grain-report.ts`, `lib/grain-mark.ts`, `lib/grain-depth.ts`, `lib/grain-camera.ts` and
`lib/grain-type.ts`, on the ink of `shared/lib/grain-ink.ts`) is framed as the Programa frames its
site: in a box of its own, by the same rule (`.grain-stage`). With no incidencias the card is headed by the
obra's name and the box holds the scene over the call to report the first; while one is written,
the box stands beside the report's head. The obra is finished: an eight-floor tower whose glass
sits in Glacial between its columns and slabs, a few rooms lit in Polar behind their blinds and
balconies up its face, a taller shop floor with its lobby and canopy, a plant room, water tanks and
a mast whose light blinks on the roof, a glazed core whose lift rides from floor to floor, and a low
wing with a railed terrace where the scene is wide; now and then a glint crosses its glass. Where
the scene keeps room at its sides (six bays still fit), the Programa's machines stand by it: a
tower crane at its left, its jib over the roof's first bays, its hook going out and down to the roof
between the mast and the plant room and back down by the mast (an 18s round, its light blinking in
Polar); a mixer truck parked at its right past the obra's depth, its drum turning; and street lamps,
with no trees. On a phone the obra stands alone. Its floors stand up to 22px tall; on a larger scene
the whole of it grows, as far as the floors and the crane over them, and the yard with eight bays
between its sides, still fit, so a card that fills the screen is filled by its obra. Its floors count from the ground floor, 1, and its
axes are lettered from A at its left, as the site says them.
Writing a report, the obra follows what it says. `Dónde` traces the silhouette of what it names (a
floor's band for "Nivel 3", an axis's column for "eje C", the bay where both meet, the roof for
"azotea", the whole obra while it names nothing it knows) in dashes that march round it, a faint
line a step outside them, while the rest of the obra steps back; while `Dónde` has the focus, the
floors' numbers and the axes' letters show at its side and under it. A pin stands over it with the
kind's mark; a high priority pulses in Glacial, and a critical one turns the silhouette and the pin
Racing and pulses faster. The first photo gives the obra its depth in an architect's traces, seen
from above its right (two pixels back to the right for each one up, inside the scene): its edges
run back from the corners, the back edges close the roof, the core's top and its right side, the
slabs cross the sides and the axes the roof, and the sides shade in a faint stipple, all in Glacial
within 800ms; the roof runs back until the core, taller, stands in front of it. The obra keeps its
depth while the report is open (sending draws it if no photo did). In the report each photo takes
the camera near: by the corner where the depth is drawing, for the first photo, then onto what the
shot frames, where it flashes, closes a shot's corners and sends its print flying down to the
report as the camera goes back out (a stop every 500ms, the shot fired once the camera is there).
Sending makes grain rise from the pin and takes the camera round the obra section by section, a
stop every 500ms: the depth's corner over the core, the right side down to the pavement, then what
the report points at. The camera goes no nearer than 1.8 times, so what it frames is always whole
in view; near, each dot reads the scene where it falls, so the lines thicken while the grain stays
as fine. Saved, the camera goes back out (450ms), the pin lands, a ring goes out, a check draws
itself over what was reported, a scan climbs the obra and the depth fades before the report closes.
While nothing is said, a run of grain goes round the obra, looking. On the empty page the scene
plays the same marks from a script, a report from start to end every nine seconds, with its camera
held on the whole scene. Its grain is the orb's (8 x 8 Bayer, a dot per CSS pixel); it paints at
30 frames a second, fades in with its first frame, pauses off screen and holds a still frame under
reduced motion (the report as it stands, the whole obra with its depth whole once drawn, or on the
empty page the story's report sealed). It is decoration: hidden from assistive tech and from the
pointer.

The composer's grain (`features/assistant/components/composer-grain.tsx`, drawn by
`lib/composer-grain.ts` on a 2D canvas laid over the box, under the field's text, and reaching
112px above it) is Dosp's grain inside the field. Its grains are a CSS pixel each, so they read
inside a letter like a rail label's, on whole device pixels:

- The hint. The placeholder is set in grain: the field's own letters through an 8 x 8 Bayer screen
  that lets 80% of a letter's grain through, in the placeholder's grey, with Glacial grain mixing
  into its end. Focus runs the Glacial ramp in from the start, as the pointer does on a rail label
  (520ms). The first key typed lifts the grains off the line like dust, those at the start first,
  out of the way of the words coming in (0.36s); when the field empties they gather back into the
  letters (0.7s), and on the opening screen they gather once the composer has risen in. The field's
  own placeholder stays for assistive tech, and shows wherever the grain cannot draw.
- A question sent. Its words turn to grain where they stood, in the text colour, and rise out of
  the box, those at the start first, swaying and drawn a little towards the middle, turning Glacial
  as they go and thinning out within about a second; the hint waits for them, then gathers back.
- The voice. While the user dictates, the toolbar's free middle holds a line of single Glacial dots
  that stands up in columns, mirrored about the line, as loud as the voice, and flows left as it is
  heard (a column every 3px, 40px a second). The level comes from a meter on the microphone, on the
  device (Web Audio); where the microphone cannot be metered, each word heard bumps the line.

Grains come and go by thinning out, each near its own threshold, never by going translucent
together. The canvas paints only while something moves, pauses off screen and holds still under
reduced motion: the hint stands in place, a question sent simply goes, and the voice is a still
line. It is decoration: hidden from assistive tech and from the pointer.

The web rail (`.rail` in `globals.css`) is a material of its own rather than the canvas, graphite,
which the home's composer shares (`.composer`): a dark
graphite a step over the canvas that darkens a little more towards its foot (the raised tone at
its top, 35% of the way from surface to raised at its foot), with no light on its top. A rim of
light runs round its edge, the text colour at 30% along the top, 7% down the sides and a Glacial
tint at the foot, over a black outline, with a glint inside its top edge and rules in the text
colour at 8%; open, it casts a shadow over the content. A light system gets a white rail with a
soft shadow. Its colour is its grain, in two places, both of them images painted once by
`shared/ui/grain-screen.ts` from 8 x 8 Bayer screens and laid one image pixel per device pixel, so
the grain stays on the device pixels like the orb's:

- The wordmark (`.brand-grain`) stands in the text colour over two copies of itself pushed down and
  to the right, as if lit from the upper left like the orb: a dense screen of Glacial grain (70%)
  1.5px out, and behind it a sparse one of steel grey (40%) 3px out. The offsets are whole device
  pixels; until the rail has its grain, the name is plain. The initial and the rest of the name are
  boxes of their own, so the D keeps the same letter whether the rest shows or not.
- The labels (`.nav-label`): their letters are painted by their background, their grey (the text
  colour on the current route) under a ramp of Glacial grain as wide as the label, in grains of a
  CSS pixel so they read inside a letter: none for the first 8% of the label, then mixing in, the
  whole of it from 82% on. The ramp waits past the label's end. Under the pointer, or a keyboard on
  the link, it runs in from the label's start and settles over it (520ms, easing out), so the
  letters pass from grey into Glacial through a mix of grains; when the pointer leaves it runs on
  out past the end (320ms). Until the rail has its grain the labels are plain text, and under
  reduced motion the ramp is simply there or not. The grain stays in the letters: none gathers round
  the icons.

The current route boxes its mark (`.nav-box`): a flat square round the icon alone, not the whole
row, filled with the text colour at 9% and edged by a hairline of it at 20%, with no hue, glint or
shadow; 40px with 10px corners on the rail, 32px with 8px corners in the tab bar. Its icon and label
take the text colour. Under the pointer, the other links show their box at 5% and lift their icon.
Labels fade in as the rail opens, 8px after the box, in line with the name in the rail's foot.

### 4.8 Dosp's notch

On every web page but the home, which is the conversation itself, Dosp waits in a notch on the
right edge of the screen (`features/assistant/components/dosp-notch.tsx`), after the side notch of
Codenotch (MIT). It is a body of pure black welded to the edge, 36 x 104px, with 16px corners on
the inside and its ends flaring back into the edge through 12px inverse corners, so it reads as
part of the screen rather than a panel laid on it. It starts at the middle of the edge (on small
screens, the middle of the room between the top bar and the tab bar), and a drag slides it up and
down between the bars, following the pointer at once; it stays where it is let go, on every page and
on the next visit, and the arrow keys move it too. A press that travels less than 4px is still a
click, and the click that ends a drag does not open it. Shut, it spells Dosp down
its middle in 16px Space Grotesk, with even gaps between the inks: D, the orb for the o, s, p.
The o is Dosp itself, 17px in Glacial like the home's orb and still, like an icon: a `listening`
frame that faces the user, and the pose of each step while it works. It keeps its 17px in the
header too, a little larger than the letters, so Dosp shows in its own name. Down the notch the s
stands at 1.26 times its lowercase height, still under the D, by the owner's call: a little
smaller than its neighbours, it gives the name its edge. The page shows no scrollbar, so the notch meets the screen's own edge. Under the pointer or
a keyboard, and while dragged, it swells 6px. Pressed, the same black unfolds into a chat window
as near the notch as it fits: 400px wide (the
screen less 16px on small screens), up to 600px tall and clear of the bars, with 24px inner
corners, still welded to the edge and flared at its ends. The letters fly into the window's header,
40ms apart, where Dosp's name stands next to the module in view; the module's name, the
conversation and a one-line field come in after the black has started to open (from 180ms, 60ms
apart). The window holds its own conversation: the module's prepared questions first, the same
thinking stage and replies as the home, and the field takes the focus. Escape or its close button
folds it; the parts leave first, the letters fly back together and the tab gets the focus back.
No drag starts until the fold has finished, so it is never cut short.

The body is one black panel clipped to the notch or to the window, so the shape itself moves, and
the flares ride its ends on the same curve. It unfolds on a spring that overshoots by 4% and
settles (response 0.62s, damping 0.72, 950ms), so the black moves like a liquid, and folds on a
firmer one (0.42s, 0.92, 500ms). The window is dark on both appearances, so the notch carries the
AMOLED tokens. Its conversation lives in the shell and carries on from page to page; on the home
the notch steps aside and keeps it, but the home's conversation is its own. Under reduced motion it
opens and shuts at once.

The modules stand on a ground of their own (`.module-ground`) so the black shows: the canvas on the
light appearance and, provisionally, KDL neutral-900 (`#191C1D`) on the dark one. The home keeps
the canvas.

## 5. Platform expressions

Web is the office and management surface. It uses a 64px navigation rail of icons (KDL's collapsed
sidebar), a graphite panel with 20px corners that floats 12px inside the viewport (4.7), that opens
to 248px with labels over the content: on hover after a short pause, and at once when a keyboard
user tabs into it. Under the pointer a label's letters pass from grey into Glacial through grain
(4.7). The current route, on the rail and in the tab bar, boxes its icon in a flat square with a
hairline and no hue, not the context tone. Its logo is the name alone, with no mark, over
grain copies of itself in Glacial and steel grey: the D while the rail is closed, Duspine once it
opens.
Its first link, Dosp, is the home; the Alertas link carries the open-alert count. The top of every
page is a 64px row of controls with no bar: no background, border or blur, and it scrolls away with
the page, so the content gets the screen. It holds the obra switcher (the obra's name and a chevron,
opening the obras, the one in view with its building in Glacial, then "Nueva obra" and "Editar esta
obra", which turn the panel into their two-field form) followed by the module's name
(`Torre Alba Norte / Programa`), so module pages open
straight on their content: they keep their
`h1` for assistive technology and show at most one compact row with their status and actions. On the
Programa that row starts with the program in view (the Gantt glyph, its name and a chevron), which
opens the project's programs, each with its latest revision and the one in view with its glyph in
Glacial, and "Nuevo programa" at the foot; switching never lives in a header menu. While a program
or a revision is uploaded, the row holds that picker alone; the status, revision and actions of the
program in view come back with it. On Evidencia the row counts the incidencias (por resolver, then
críticas and vencidas, each after a Racing dot, then cerradas) and holds "Reportar incidencia" with
its key, N; the page is one list, those to solve first, with the closed ones folded under it. The
report opens in the card with the scene. On a desk its head stands beside the scene: its code over
its title, which is the card's headline (Space Grotesk, no box, a hairline under it), then where,
with the pin's glyph, and its kind. Under them, its photos large on the left (the one in view whole
over a blur of itself on a 3:2 stage and the strip of all of them under it; empty, the whole stage
is the place to drop, paste or choose them), and on the right its priority, the program activity,
who, by when and its comments, last, whose box takes the room left down to the foot of the photos'
strip. On one column the scene, the head, the photos and the fields stack. The activity
is picked from Duspine's own select (`shared/ui/search-select.tsx`), a field box whose list brings
its own search, those under way today first; native selects are not used. On
the dark ground, cards are graphite one step over the ground with the rail's rim of light (`.panel`),
so they stand above the page. The row also holds the demo-mode badge (the
shell's only demo notice) and the open alerts (a bell with a danger dot whose menu drops below; on
small screens it spans the screen under the bar). There is no search field: on the home the composer
is the way to ask about the project. The home `/` (Dosp) is a conversation with the assistant: its
controls stay at the top and the middle is left to the assistant: orb and halo, greeting, a one-line opening reading whose key
figure is set in bold (`**…**` in the assistant's text) with an inline link to `/resumen`, the
composer with its tools and its grain (4.4), and prepared questions as short chips with their glyphs under it (each chip asks its full
prompt; on small screens they stay on one line that scrolls sideways), over the grain horizon along
the foot of the screen (4.7). Once the conversation starts, the chips left follow the last reply. Indicator cards and alert lists stay on their own pages. Every other page has Dosp's notch on
its right edge, which opens into a chat window (4.8). The
navigation lists `/`, `/programa`, `/campo`, `/evidencia` and `/alertas`; `/resumen` (the dashboard
grid) is reached from Dosp's opening reading, because the summary is Dosp's, and `/asistente` from
the conversation. Mobile is the field surface. It uses five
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
- Whether a dark system keeps Native AMOLED, now on trial, or returns to Native Dark, and whether
  the dark palette becomes a user-selectable preference or remains system-only.
- Real project identity, branding assets and app icons; current app icons are placeholders.
- Backend contracts for uploads, alerts, transcription and assistant responses, and the
  speech-to-text provider for dictation (the demo uses the browser's own recognition).
- Final chart library or KDL data-visualization implementation for production analytics.
- Formal accessibility and visual evidence beyond the automated checks in this change.
- The modules' ground on the dark appearance (provisionally KDL neutral-900), and whether Dosp's
  notch reaches the mobile app and shares its conversation with the home.

## 10. Work controls and selection

The compact web rail uses 88 px to retain text labels. Below 768 px the work menu opens as a native dialog. The full rail is 218 px. These values replace the original 248 px sidebar specification. The Duspine web adapter maps work targets to 36 px for a mouse and 48 px for coarse pointers. The native adapter keeps the existing 44 pt minimum and uses a 48 pt favorite action.

Selecting a schedule row keeps its position. The selection bar opens a separate change preview. Cancel returns to the same selection without applying draft edits. Indirect changes carry a dependency label. Selected state, focus and critical status must remain identifiable without color.
