// Linear symbols use a shared 24 × 24 grid. Role emblems have more room for detail.
const emblems = {
  // The resident behind a curtain of hair, a handset and the apartment building.
  ghost: `<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M23 3C9 3 9 15 9 23S7 38 4 44c4-2 6-7 8-12l-1 12 5-5 1 5 4-8 7-3 3 10 1-7 4 8 1-6 6 5c-4-6-4-13-4-20C39 10 34 4 23 3Zm5 6C25 15 20 27 15 29c5 9 12 8 17-2l2-5c-3-4-5-8-6-13Z"/>
    <path d="M22 8Q20 19 12 25m13-14c-1 7-5 14-10 18M24 25q3-4 7-2-2 4-7 2Z" stroke-width="1.5"/><circle cx="27.8" cy="24.3" r="1.5" fill="currentColor" stroke="none"/> `,
  visitor: `<g transform="rotate(18 23 25)"><rect x="11" y="7" width="22" height="37" rx="3.5"/><path d="M13 13h18M13 37h18M20 10h4m-1 30h-2"/><path d="M16 21v-3h4m7 3v-3h-3M16 29v3h4m7-3v3h-3" stroke-width="1.4"/></g>
    <path d="M38 9l3-4m0 10 5-1M31 5l1-3"/> `,
  editor: `<path d="M4 22 24 6l20 16M9 19v22h30V19M5 41h38M24 17v23m-9-18h18v18H15zM15 28h18M15 34h18"/><path d="M30 5h6v10M20 15h8"/> `,
}
const paths = {
  tape: 'M2 5h20v14H2zM5 8h14v7H5zM8 10v3m8-3v3M5 19l2-2h10l2 2',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  chevron: 'M9 5l7 7-7 7',
  back: 'M20 12H4m7-7-7 7 7 7',
  up: 'M12 20V4m-6 6 6-6 6 6',
  down: 'M12 4v16m-6-6 6 6 6-6',
  key: 'M2 5h20v14H2zM5.5 9h.3m2.8 0h.3m2.8 0h.3m2.8 0h.3m2.8 0h.3M5.5 12h.3m2.8 0h.3m2.8 0h.3m2.8 0h.3m2.8 0h.3M8.5 15h7',
  headphones: 'M3 15v-3a9 9 0 0 1 18 0v3M3 14l1-1h3v8H4l-1-1zm18 0-1-1h-3v8h3l1-1z',
  settings: 'M4 6h5m4 0h7M4 12h11m4 0h1M4 18h1m4 0h11M9 4h4v4H9zM15 10h4v4h-4zM5 16h4v4H5z',
  sound: 'M3 9h4l5-4v14l-5-4H3zm13-1q4 4 0 8m3-11q7 7 0 14',
  mute: 'M3 9h4l5-4v14l-5-4H3zm13 0 6 6m-6 0 6-6',
  fullscreen: 'M3 9V4h6m6 0h6v5M3 15v5h6m6 0h6v-5',
  shrink: 'M9 3v6H3m18 0h-6V3M9 21v-6H3m18 0h-6v6',
  close: 'M5 5l14 14M5 19 19 5',
  map: 'M2 5l7-2 6 3 7-2v15l-7 2-6-3-7 2zM9 3v15m6-12v15',
  reset: 'M3 5v6h6m-6 0a9 9 0 1 1 3 8',
  save: 'M3 3h14l4 4v14H3zM8 3v6h8V3M7 21v-8h10v8',
  load: 'M2 18V5h7l2 3h9v4M2 19l4-7h16l-4 7z',
  delete: 'M4 6h16m-11 0V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  rotate: 'M21 4v6h-6m6 0a9 9 0 1 0-2 8',
  move: 'M12 2v20M2 12h20M9 5l3-3 3 3m-6 14 3 3 3-3M5 9l-3 3 3 3m14-6 3 3-3 3',
  route: 'M4 3h5v5H4zm11 13h5v5h-5zM9 5h8a3.5 3.5 0 0 1 0 7H7a3.5 3.5 0 0 0 0 7h8',
  start: 'M7 5l12 7-12 7z',
  check: 'M4 13l5 5L20 6',
  eye: 'M2 12q10-14 20 0-10 14-20 0zM15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0z',
  pulse: 'M2 12h5l3-7 4 14 3-7h5',
  heart: 'M12 21l-7-7C-3 6 7 0 12 7c5-7 15-1 7 7z',
  person: 'M8 7a4 4 0 1 0 8 0 4 4 0 0 0-8 0zM4 21v-2c0-8 16-8 16 0v2z',
  exit: 'M15 8V3H4v18h11v-5m-5-4h12m-4-4 4 4-4 4',
  warn: 'M12 3L2 20h20zM12 9v5m0 2v.5',
  locker: 'M5 3h14v18H5zM8 6h8M8 9h8M15 13v3',
  vent: 'M2 4h20v16H2zM6 8h12M6 12h12M6 16h12',
  doll: 'M9 5a3 3 0 1 0 6 0 3 3 0 0 0-6 0zM6 14v-4l6-1 6 1v4M9 10l1 5-1 7m6-12-1 5 1 7m-5-7h4',
  projector: 'M6 2h12v16H6zM3 11v10h18V11M9 9l4-4m-3 8 5-5',
  tv: 'M3 7h18v13H3zM8 3l4 4 4-4m-9 9 8-2-6 6 8-2',
  strobe: 'M7 3h4v18H7zM14 3h4v18h-4zM2 7l2 2m-2 6 2-2m18-6-2 2m2 6-2-2',
  scanner: 'M2 6h14v11H2zM16 10l6-4v11l-6-4M5 3h7M5 9h3',
  cart: 'M2 4v12h20v-5H2M6 7h3m-4 9v5m14-5v5',
  altar: 'M2 5h20M5 8h14M7 8v10m10-10v10M4 18h16m-18 3h20M9 2h6m-3 10v3',
  umbrella: 'M3 10a10 9 0 0 1 18 0H3zm9-8v18q-1 4-5 1m1-11q1-5 4-7m4 7q-1-5-4-7',
  desk: 'M2 5h20v4H2zM5 9v12m14-12v12M5 14h14',
  well: 'M3 7c0-5 18-5 18 0S3 12 3 7M3 7v10c0 5 18 5 18 0V7M3 12q9 6 18 0',
  bolt: 'M14 2L4 14h7l-1 8 10-13h-7z',
  pointer: 'M5 3l15 10-7 1-3 7z',
  plus: 'M4 12h16M12 4v16',
  minus: 'M4 12h16',
}
export function icon(name, size = 20) {
  const hero = emblems[name]
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 ${hero ? '48 48' : '24 24'}" fill="none" stroke="currentColor" stroke-width="${hero ? 2.25 : 1.75}" stroke-linecap="round" stroke-linejoin="round">${hero || `<path d="${paths[name]}"/>`}</svg>`
}
