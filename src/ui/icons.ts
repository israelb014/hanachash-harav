// Inline SVG icons for things design/assets has no picture for (never emoji). Asset pictures via A().
const base = import.meta.env.BASE_URL;
export const A = (name: string) => `${base}assets/${name}.png`;
export const img = (name: string, cls = '') => `<img class="ai ${cls}" src="${A(name)}" alt="" draggable="false">`;

const s = (body: string, vb = '0 0 24 24', cls = 'ic') => `<svg class="${cls}" viewBox="${vb}" aria-hidden="true">${body}</svg>`;
const st = 'fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"';

export const I = {
  back: s(`<path ${st} d="M9 14 4 9l5-5"/><path ${st} d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>`),
  chevronL: s(`<path ${st} d="m15 5-7 7 7 7"/>`),
  chevronR: s(`<path ${st} d="m9 5 7 7-7 7"/>`),
  home: s(`<path fill="currentColor" d="M12 3 2 12h3v8h5v-5h4v5h5v-8h3z"/>`),
  restart: s(`<path ${st} d="M20 12a8 8 0 1 1-2.6-5.9"/><path fill="currentColor" d="M21 3v7h-7z"/>`),
  check: s(`<path ${st} stroke-width="3" d="m4 12 5 5L20 6"/>`),
  lock: s(`<path fill="#7a5410" d="M7 10V7a5 5 0 0 1 10 0v3h-2.4V7a2.6 2.6 0 0 0-5.2 0v3z"/><rect x="4" y="10" width="16" height="12" rx="2.5" fill="#f4c542" stroke="#8a5a12" stroke-width="1.4"/><circle cx="12" cy="15.2" r="1.8" fill="#7a5410"/><path d="M12 16v3" stroke="#7a5410" stroke-width="1.8"/>`, '0 0 24 24', 'ic lock'),
  heart: s(`<path fill="#b5704f" stroke="#5a2a1c" stroke-width="1" d="M12 21 3.5 12.6A5.2 5.2 0 0 1 11 5.4l1 1 1-1a5.2 5.2 0 0 1 7.5 7.2z"/><path fill="none" stroke="#5a2a1c" stroke-width="1.6" stroke-linejoin="round" d="m12 6.4-1.6 4 3 2-2.2 4 1.3 4.2"/>`, '0 0 24 24', 'ic heart'),
  crown: s(`<path fill="#f4c542" stroke="#8a5a12" stroke-width="1.2" stroke-linejoin="round" d="m3 8 4.5 4L12 5l4.5 7L21 8l-2 11H5z"/><circle cx="12" cy="14.5" r="1.6" fill="#e0453a"/>`, '0 0 24 24', 'ic crown'),
  trophy: s(`<path fill="#f4c542" stroke="#8a5a12" stroke-width="1.2" d="M7 3h10v5a5 5 0 0 1-10 0z"/><path fill="none" stroke="#f4c542" stroke-width="2" d="M7 5H4a3 3 0 0 0 3 4M17 5h3a3 3 0 0 1-3 4"/><path fill="#f4c542" stroke="#8a5a12" stroke-width="1.2" d="M10.5 13h3v3h2.5v4h-8v-4h2.5z"/>`, '0 0 24 24', 'ic trophy'),
  sound: s(`<path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z"/><path ${st} d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/>`),
  mute: s(`<path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z"/><path ${st} d="m16.5 9.5 5 5m0-5-5 5"/>`),
  vibrate: s(`<rect x="7" y="3" width="10" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path ${st} stroke-width="1.8" d="M3.5 8v8M20.5 8v8"/>`),
  keyboard: s(`<rect x="2" y="6" width="20" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path fill="currentColor" d="M5 9h2v2H5zm4 0h2v2H9zm4 0h2v2h-2zm4 0h2v2h-2zM7 14h10v1.6H7z"/>`),
  touch: s(`<path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M9 11V5a1.6 1.6 0 0 1 3.2 0v5l5.3 1.3a2 2 0 0 1 1.5 2.3L18 20H10l-4-5.2a1.5 1.5 0 0 1 2.3-1.9L9 14z"/><path ${st} stroke-width="1.6" d="M6.3 6.5a4.5 4.5 0 0 1 8.6-1"/>`),
  pad: s(`<path fill="currentColor" d="M7 7h10a5 5 0 0 1 4.8 6.4l-1.2 4A2.5 2.5 0 0 1 16.4 18L14.5 15h-5l-1.9 3a2.5 2.5 0 0 1-4.2-.6l-1.2-4A5 5 0 0 1 7 7z"/><path stroke="#5a3a22" stroke-width="1.6" d="M7 10v4M5 12h4"/><circle cx="16" cy="11" r="1.1" fill="#5a3a22"/><circle cx="18" cy="13" r="1.1" fill="#5a3a22"/>`),
  globe: s(`<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path fill="none" stroke="currentColor" stroke-width="1.6" d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>`),
  monitor: s(`<rect x="3" y="4" width="18" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path fill="none" stroke="currentColor" stroke-width="2" d="M8 20h8M12 16v4"/>`),
  caret: s(`<path fill="currentColor" d="m6 9 6 6 6-6z"/>`),
  cart: s(`<path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M2 4h3l2.2 10.5h11L21 7H6"/><circle cx="9" cy="19" r="1.7" fill="currentColor"/><circle cx="17" cy="19" r="1.7" fill="currentColor"/>`),
  ruler: s(`<path fill="#7cc142" stroke="#2f6a1c" stroke-width="1.2" d="M3 16 16 3l5 5L8 21z"/><path stroke="#2f6a1c" stroke-width="1.4" d="m7 12 2 2m1-5 2 2m1-5 2 2"/>`),
  star: (on: boolean, cls = 'star') => s(`<path fill="${on ? 'url(#sg)' : '#5a4330'}" stroke="${on ? '#a8670e' : '#3a2a1c'}" stroke-width="1.2" stroke-linejoin="round" d="m12 2.5 2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5L2.5 9.3l6.6-.8z"/>`, '0 0 24 24', cls + (on ? ' on' : '')),
  rotate: s(`<rect x="7" y="2" width="10" height="20" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path ${st} d="M21 13a9 9 0 0 1-6 7.5M3 11a9 9 0 0 1 6-7.5"/>`),
  fullscreen: s(`<path ${st} d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>`),
  download: s(`<path ${st} d="M12 3v12m-5-5 5 5 5-5M4 20h16"/>`),
};

/** Shared SVG defs (star gold gradient). Insert once into the document. */
export const SVG_DEFS = `<svg width="0" height="0" style="position:absolute"><defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3a0"/><stop offset=".45" stop-color="#ffd23a"/><stop offset="1" stop-color="#f0a010"/></linearGradient></defs></svg>`;
