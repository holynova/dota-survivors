export const asset = (path) => window.__assets?.[path] || path;
export const art = (id) => asset('art/' + id + '.webp');
export const face = (id) => `<img draggable="false" src="${art(id + '-face')}" alt="">`;
const moves = [
  'ember',
  'emberUlt',
  'frost',
  'frostUlt',
  'storm',
  'stormUlt',
  'dash',
  'power',
  'tempo',
  'armor',
  'focus',
  'magnet',
];
const gear = [
  'blade',
  'fang',
  'wing',
  'prism',
  'heart',
  'coil',
  'cleave',
  'feast',
  'volley',
  'nova',
  'arc',
  'swarm',
];
export function tile(id, cls = '') {
  const talents = [
    'spin',
    'lion',
    'comet',
    'reach',
    'winter',
    'needle',
    'echo',
    'flux',
    'spear',
    'pact',
    'vortex',
  ];
  const key = id;
  const isMove = moves.includes(key);
  const isTalent = talents.includes(key);
  const i = (isTalent ? talents : isMove ? moves : gear).indexOf(key);
  return `<i class="tile ${cls} ${(!isMove && !isTalent && i >= 6) || (isTalent && key !== 'flux' && key !== 'reach') ? 'forged' : ''}" style="background-image:var(--${isTalent ? 'talents' : isMove ? 'moves' : 'items'});background-position:${((i % 4) * 100) / 3}% ${Math.floor(i / 4) * 50}%"></i>`;
}
export function images(ids) {
  return Promise.all(
    ids.map(async (id) => {
      const im = new Image();
      im.src = art(id);
      await im.decode();
      return [id, im];
    })
  ).then(Object.fromEntries);
}
const paths = {
  book: 'M12 6C9 3 5 3 2 4v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-3-1-7-1-10 2v14M5 8l4 1m-4 3 4 1m6-4 4-1m-4 5 4-1',
  trophy: 'M7 3h10v5q0 7-5 7T7 8zM7 5H2q0 7 6 7m9-7h5q0 7-6 7m-4 3v5m-4 1h8',
  sound: 'M11 4 5 9H2v6h3l6 5zM15 8q4 4 0 8m3-11q7 7 0 14',
  mute: 'M11 4 5 9H2v6h3l6 5zM16 9l6 6m0-6-6 6',
  cross: 'M5 5l14 14m0-14L5 19',
  blades: 'M3 2l4 1 12 12-4 4L3 7zM13 19l6-6m-2 4 5 5M15 5l3-3 4-1-1 4-5 5M9 15l-4 4m-3 3 5-5m-4-4 7 7',
  clock: 'M12 5a8 8 0 1 0 .1 0M9 2h6m-3 0v3m0 4v5l4 2m1-9 3-3',
  pause: 'M6 4h3v16H6zM15 4h3v16h-3z',
  cart: 'M4 8h16l2 13H2zm4 2V6a4 4 0 1 1 8 0v4M8 14l4 3 4-3',
  play: 'M6 3l14 9-14 9z',
  back: 'M10 5 3 12l7 7m-7-7h18',
  bolt: 'M14 2 4 13h7l-1 9 10-12h-7z',
  gold: 'M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M12 7l4 5-4 5-4-5z',
  arrow: 'M3 12h18l-6-6m6 6-6 6',
};
export const svg = (id) => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[id]}"/></svg>`;
export const mark = `<svg class="mark" viewBox="0 0 55 62" aria-hidden="true">
<defs><linearGradient id="metal" x2=".2" y2="1"><stop stop-color="#fff6c8"/><stop offset=".56" stop-color="#f0b956"/><stop offset="1" stop-color="#95602d"/></linearGradient></defs>
<path fill="url(#metal)" stroke="none" fill-rule="evenodd" d="M27 0l7 12-2 19 13-16 10-3-6 19-9 6 4-10-12 13-2 14-3 8-3-8-2-14L10 27l4 10-9-6L0 12l10 3 13 16-2-19zM27 11l-2 5 2 12 2-12zM3 39l8 2 10 10-1 5-13-9zm48 0-8 2-10 10 1 5 13-9z"/>
</svg>`;
