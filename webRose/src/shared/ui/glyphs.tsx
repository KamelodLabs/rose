import type { CSSProperties, ReactNode } from 'react';

/**
 * Duspine's glyphs: inline SVG on a 24-unit grid, drawn with the stroke `Icon` sets. Line work
 * plus a few solid grain dots, the same grain as the assistant's orb.
 *
 * A part that moves carries `data-m` with its motion (see the glyph rules in globals.css) and an
 * optional `--i` that staggers it. Every motion ends where the glyph rests, so reduced motion,
 * which collapses animations to their last frame, always shows the full drawing.
 *
 * The utility glyphs marked "Lucide" keep Lucide's geometry: ISC License, Copyright (c) Lucide
 * Contributors (https://lucide.dev/license).
 */

/** Stagger index for a moving part. */
function at(index: number): CSSProperties {
  return { '--i': index } as CSSProperties;
}

/** A solid grain dot; no stroke, so it stays round at any size. */
function Dot({ x, y, r = 1, m, i }: { x: number; y: number; r?: number; m?: string; i?: number }) {
  return (
    <circle
      cx={x}
      cy={y}
      r={r}
      fill="currentColor"
      stroke="none"
      data-m={m}
      style={i === undefined ? undefined : at(i)}
    />
  );
}

const handcrafted = {
  /** Resumen: a panel with the S-curve of progress, which draws itself. */
  summary: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
      <path d="M7 15.75c2.9 0 3-7.5 6.25-7.5H17" pathLength={1} data-m="draw" />
      <Dot x={17} y={8.25} r={1.15} m="pop" i={4} />
    </>
  ),
  /** Programa: schedule bars that slide into place. */
  gantt: (
    <>
      <rect x="3.75" y="4.25" width="9" height="3.5" rx="1.75" data-m="slide" style={at(0)} />
      <rect x="8.25" y="10.25" width="12" height="3.5" rx="1.75" data-m="slide" style={at(1)} />
      <rect x="5.75" y="16.25" width="7" height="3.5" rx="1.75" data-m="slide" style={at(2)} />
    </>
  ),
  /** Campo: a site pin over its shadow; it hops and the shadow tightens. */
  site: (
    <>
      <g data-m="hop">
        <path d="M12 18.25s5.5-4.75 5.5-9.5a5.5 5.5 0 0 0-11 0c0 4.75 5.5 9.5 5.5 9.5z" />
        <circle cx="12" cy="8.75" r="2" />
      </g>
      <path d="M9 21.25h6" data-m="squash" />
    </>
  ),
  /** Evidencia: a viewfinder whose corners close on what it frames, its focus point popping. */
  viewfinder: (
    <>
      <g data-m="snap">
        <path d="M4.25 8.75v-2.5a2 2 0 0 1 2-2h2.5" />
        <path d="M15.25 4.25h2.5a2 2 0 0 1 2 2v2.5" />
        <path d="M19.75 15.25v2.5a2 2 0 0 1-2 2h-2.5" />
        <path d="M8.75 19.75h-2.5a2 2 0 0 1-2-2v-2.5" />
      </g>
      <Dot x={12} y={12} r={1.6} m="pop" i={3} />
    </>
  ),
  /** A photo to take: a camera whose shutter blinks, its flash a grain that twinkles. */
  camera: (
    <>
      <path d="M4.75 8.25a2 2 0 0 1 2-2h1.6l1.4-2h4.5l1.4 2h1.6a2 2 0 0 1 2 2v9.5a2 2 0 0 1-2 2H6.75a2 2 0 0 1-2-2z" />
      <circle cx="12" cy="12.75" r="3.25" data-m="shutter" />
      <Dot x={16.6} y={9.05} r={0.85} m="twinkle" i={2} />
    </>
  ),
  /** Dónde: a pin that hops onto its place, its grain popping in. */
  pin: (
    <g data-m="hop">
      <path d="M12 20.75s-6-5.2-6-10.25a6 6 0 0 1 12 0c0 5.05-6 10.25-6 10.25z" />
      <Dot x={12} y={10.5} r={1.9} m="pop" i={2} />
    </g>
  ),
  /**
   * Señalar: a brush that dips to the photo and leaves its stroke, which draws itself, ending in
   * the grain of a mark's pin.
   */
  brush: (
    <>
      <g data-m="dip">
        <path d="M20.25 3.75 14.5 9.5" />
        <path d="M13.45 8.45 15.55 10.55 13.55 12.55 11.45 10.45z" />
        <path d="M11.45 10.45C10.03 11.15 8.61 13.97 8 16c2.03-.61 4.85-2.03 5.55-3.45" />
      </g>
      <path d="M3.75 19.75c2-1.6 4-1.6 6 0s4 1.6 6 0" pathLength={1} data-m="draw" style={at(1)} />
      <Dot x={19} y={19.75} r={1.1} m="pop" i={5} />
    </>
  ),
  /** Undo the last stroke: its line runs back to the arrow, which leans back the way it points. */
  undo: (
    <>
      <path d="M10.75 19.5h3.5a5 5 0 0 0 0-10H5.5" pathLength={1} data-m="draw" />
      <path d="M9.5 5.25 5.25 9.5l4.25 4.25" data-m="back" style={at(3)} />
    </>
  ),
  /** A detail beside the list: a frame whose side column opens, its grain popping in. */
  panel: (
    <>
      <rect x="3.75" y="4.75" width="16.5" height="14.5" rx="2.5" />
      <path d="M13.75 4.75v14.5" data-m="back" />
      <Dot x={17} y={9.25} r={0.95} m="pop" i={2} />
      <Dot x={17} y={12.25} r={0.95} m="pop" i={3} />
    </>
  ),
  /** A folder whose front lip drops open. */
  folder: (
    <>
      <path d="M3.75 17.25V6.75a2 2 0 0 1 2-2h3.6a1.5 1.5 0 0 1 1.2.6l1.35 1.8h6.35a2 2 0 0 1 2 2v8.1a2 2 0 0 1-2 2H5.75a2 2 0 0 1-2-2z" />
      <path d="M3.75 10.75h16.5" data-m="drop" />
    </>
  ),
  /** Alertas: a bell that swings from its knob. */
  bell: (
    <g data-m="swing">
      <path d="M12 3.25v1.5" />
      <path d="M6.25 16.25v-5.5a5.75 5.75 0 0 1 11.5 0v5.5l1.5 2H4.75z" />
      <path d="M10.25 20.75c.45.6 1 .9 1.75.9s1.3-.3 1.75-.9" />
    </g>
  ),
  /** Composer send: an arrow that lifts. */
  send: (
    <g data-m="lift">
      <path d="M12 19V5.5" />
      <path d="M6.5 11 12 5.5l5.5 5.5" />
    </g>
  ),
  /** Composer attach: a plus that turns a quarter, ending where it started. */
  attach: (
    <g data-m="turn">
      <path d="M5.5 12h13" />
      <path d="M12 5.5v13" />
    </g>
  ),
  /** Composer dictation: a microphone whose capsule perks up while its cradle draws in under it. */
  mic: (
    <>
      <rect x="9" y="3.25" width="6" height="11" rx="3" data-m="hop" />
      <path d="M5.75 11.25a6.25 6.25 0 0 0 12.5 0" pathLength={1} data-m="draw" style={at(1)} />
      <path d="M12 17.5v3.25" />
    </>
  ),
  'arrow-right': (
    <g data-m="nudge">
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </g>
  ),
  /** Back a step: an arrow that leans back the way it points. */
  'arrow-left': (
    <g data-m="back">
      <path d="M19 12H5" />
      <path d="m11 6-6 6 6 6" />
    </g>
  ),
  'chevron-down': <path d="m6.5 9.5 5.5 5.5 5.5-5.5" data-m="dip" />,
  'chevron-left': <path d="m14.5 6.5-5.5 5.5 5.5 5.5" data-m="back" />,
  'chevron-right': <path d="m9.5 6.5 5.5 5.5-5.5 5.5" data-m="nudge" />,
  /** A date: a calendar page whose rings hop as it turns, and the day picked, a grain dot. */
  calendar: (
    <>
      <rect x="3.75" y="5.25" width="16.5" height="15" rx="3" />
      <path d="M3.75 10.25h16.5" />
      <g data-m="hop">
        <path d="M8.25 3.25v3.75" />
        <path d="M15.75 3.25v3.75" />
      </g>
      <Dot x={15.5} y={15.25} r={1.4} m="pop" i={3} />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5" />
      <Dot x={12} y={7.9} r={1.05} m="pop" />
    </>
  ),
  /** Colado: a hopper pours into a slab; the stream flows. */
  pour: (
    <>
      <path d="M7.75 3.75h8.5l-2.5 4.25h-3.5z" />
      <path d="M12 8.5v5" data-m="flow" />
      <rect x="3.75" y="15" width="16.5" height="5" rx="1.25" />
    </>
  ),
  /** Fachada: an elevation whose windows light up floor by floor. */
  facade: (
    <>
      <rect x="5.25" y="3.5" width="13.5" height="17" rx="1.5" />
      <Dot x={9.25} y={16.25} m="twinkle" i={0} />
      <Dot x={14.75} y={16.25} m="twinkle" i={1} />
      <Dot x={9.25} y={12} m="twinkle" i={2} />
      <Dot x={14.75} y={12} m="twinkle" i={3} />
      <Dot x={9.25} y={7.75} m="twinkle" i={4} />
      <Dot x={14.75} y={7.75} m="twinkle" i={5} />
    </>
  ),
  /** Bitácora: a bound logbook whose entries write themselves. */
  logbook: (
    <>
      <rect x="5" y="3.5" width="14" height="17" rx="2" />
      <path d="M8.75 3.5v17" />
      <path d="M11.75 8.25h4" pathLength={1} data-m="draw" style={at(0)} />
      <path d="M11.75 12h4" pathLength={1} data-m="draw" style={at(1)} />
      <path d="M11.75 15.75h2.5" pathLength={1} data-m="draw" style={at(2)} />
    </>
  ),
  /** Reporte: a document whose bars grow. */
  report: (
    <>
      <path d="M13.75 3.75h-6.5a1.5 1.5 0 0 0-1.5 1.5v13.5a1.5 1.5 0 0 0 1.5 1.5h9.5a1.5 1.5 0 0 0 1.5-1.5V8.25z" />
      <path d="M13.75 3.75v4.5h4.5" />
      <path d="M9.25 17v-2.5" data-m="grow" style={at(0)} />
      <path d="M12 17v-5" data-m="grow" style={at(1)} />
      <path d="M14.75 17v-3.5" data-m="grow" style={at(2)} />
    </>
  ),
  /** Three grains that blink in turn: the assistant at work. */
  ellipsis: (
    <>
      <Dot x={6} y={12} r={1.6} m="blink" i={0} />
      <Dot x={12} y={12} r={1.6} m="blink" i={1} />
      <Dot x={18} y={12} r={1.6} m="blink" i={2} />
    </>
  ),
} satisfies Record<string, ReactNode>;

/** Utility glyphs (Lucide geometry). */
const utility = {
  house: (
    <>
      <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
      <path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    </>
  ),
  dashboard: (
    <>
      <rect width="7" height="9" x="3" y="3" rx="1" />
      <rect width="7" height="5" x="14" y="3" rx="1" />
      <rect width="7" height="9" x="14" y="12" rx="1" />
      <rect width="7" height="5" x="3" y="16" rx="1" />
    </>
  ),
  layers: (
    <>
      <path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z" />
      <path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12" />
      <path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17" />
    </>
  ),
  'file-text': (
    <>
      <path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" />
      <path d="M14 2v5a1 1 0 0 0 1 1h5" />
      <path d="M10 9H8" />
      <path d="M16 13H8" />
      <path d="M16 17H8" />
    </>
  ),
  workflow: (
    <>
      <rect width="8" height="8" x="3" y="3" rx="2" />
      <path d="M7 11v4a2 2 0 0 0 2 2h4" />
      <rect width="8" height="8" x="13" y="13" rx="2" />
    </>
  ),
  search: (
    <>
      <path d="m21 21-4.34-4.34" />
      <circle cx="11" cy="11" r="8" />
    </>
  ),
  menu: (
    <>
      <path d="M4 5h16" />
      <path d="M4 12h16" />
      <path d="M4 19h16" />
    </>
  ),
  x: (
    <>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </>
  ),
  'circle-check': (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="m16 9-5.5 5.5L8 12" pathLength={1} data-m="draw" />
    </>
  ),
  'alert-triangle': (
    <>
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </>
  ),
  'refresh-cw': (
    <>
      <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
      <path d="M8 16H3v5" />
    </>
  ),
  download: (
    <>
      <path d="M12 15V3" />
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="m7 10 5 5 5-5" />
    </>
  ),
  upload: (
    <>
      <path d="M12 3v12" />
      <path d="m17 8-5-5-5 5" />
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    </>
  ),
  plus: (
    <>
      <path d="M5 12h14" />
      <path d="M12 5v14" />
    </>
  ),
  pencil: (
    <>
      <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />
      <path d="m15 5 4 4" />
    </>
  ),
  'shield-check': (
    <>
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  'wifi-off': (
    <>
      <path d="M12 20h.01" />
      <path d="M8.5 16.429a5 5 0 0 1 7 0" />
      <path d="M5 12.859a10 10 0 0 1 5.17-2.69" />
      <path d="M19 12.859a10 10 0 0 0-2.007-1.523" />
      <path d="M2 8.82a15 15 0 0 1 4.177-2.643" />
      <path d="M22 8.82a15 15 0 0 0-11.288-3.764" />
      <path d="m2 2 20 20" />
    </>
  ),
  user: (
    <>
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </>
  ),
  users: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <path d="M16 3.128a4 4 0 0 1 0 7.744" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <circle cx="9" cy="7" r="4" />
    </>
  ),
  image: (
    <>
      <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
    </>
  ),
  'chart-line': (
    <>
      <path d="M3 3v16a2 2 0 0 0 2 2h16" />
      <path d="m19 9-5 5-4-4-3 3" />
    </>
  ),
  table: (
    <>
      <path d="M12 3v18" />
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M3 9h18" />
      <path d="M3 15h18" />
    </>
  ),
  filter: (
    <path d="M10 20a1 1 0 0 0 .553.895l2 1A1 1 0 0 0 14 21v-7a2 2 0 0 1 .517-1.341L21.74 4.67A1 1 0 0 0 21 3H3a1 1 0 0 0-.742 1.67l7.225 7.989A2 2 0 0 1 10 14z" />
  ),
  settings: (
    <>
      <path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export const glyphs = { ...utility, ...handcrafted };

export type GlyphName = keyof typeof glyphs;
