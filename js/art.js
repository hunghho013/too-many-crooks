// Cut-paper artwork, drawn as inline SVG so there is nothing extra to download.
const INK = '#072a22';
const SKIN = '#f8c9a4';
const RED = '#e23a3a';
const GOLD = '#ffc83d';

// Each face has parts behind the mask and parts in front of it.
const FACES = [
  { // Santa
    back: `<path fill="${SKIN}" d="M12 20 52 19 54 44 10 45Z"/><path fill="${RED}" d="M10 20 20 3 40 -2 57 9 53 21Z"/><path fill="#fff" d="M7 16 57 14 58 22 7 24ZM53 5 61 6 62 14 54 15ZM8 38 56 37 52 52 42 60 32 64 21 60 12 52Z"/>`,
    front: `<path fill="${RED}" d="M26 49 38 48 36 53 28 53Z"/>`,
  },
  { // Elf
    back: `<path fill="${SKIN}" d="M13 20 51 20 53 44 42 59 22 60 11 45ZM12 30 -1 22 11 42ZM52 30 65 21 53 42Z"/><path fill="#8bd450" d="M9 21 25 2 44 -3 55 20Z"/><path fill="${RED}" d="M8 17 56 16 57 22 8 24ZM40 -4 48 -4 48 3 41 4Z"/>`,
    front: `<path fill="${INK}" d="M24 49 40 48 36 54 28 54Z"/>`,
  },
  { // Reindeer
    back: `<path fill="none" stroke="#a06a35" stroke-width="4" d="M20 18 12 -1M16 9 5 6M44 18 52 -1M48 9 59 6"/><path fill="#b8713f" d="M15 16 49 15 55 34 46 60 19 61 9 35Z"/>`,
    front: `<circle cx="32" cy="50" r="7" fill="${RED}"/>`,
  },
  { // Christmas tree
    back: `<path fill="#35b36b" d="M32 5 47 24 42 24 55 41 49 41 62 60 2 60 15 41 9 41 22 24 17 24Z"/><path fill="${GOLD}" stroke="${INK}" stroke-width="1.5" d="M32 -4 35 3 42 3 37 8 39 14 32 10 25 14 27 8 22 3 29 3Z"/>`,
    front: `<circle cx="18" cy="54" r="3.4" fill="${RED}"/><circle cx="33" cy="51" r="3.4" fill="${GOLD}"/><circle cx="47" cy="54" r="3.4" fill="#fff"/>`,
  },
  { // Penguin
    back: `<path fill="#4a78d0" d="M18 5 45 4 57 24 55 60 9 61 7 25Z"/><path fill="#fff" d="M16 38 48 37 47 60 17 61Z"/>`,
    front: `<path fill="#ff8b2e" d="M24 42 40 41 32 53Z"/>`,
  },
  { // Gingerbread
    back: `<path fill="#e0934c" d="M21 3 44 3 59 17 59 43 45 60 19 60 5 44 5 17Z"/><path fill="none" stroke="#fff" stroke-width="3" d="M14 17 20 11 26 16 32 10 38 16 44 10 50 16"/>`,
    front: `<path fill="none" stroke="#fff" stroke-width="3" d="M20 47 27 53 38 53 45 46"/>`,
  },
  { // Polar bear
    back: `<path fill="#83c5ec" d="M8 4 20 3 23 11 41 11 44 3 56 4 57 17 60 38 48 60 17 60 4 38 7 17Z"/>`,
    front: `<path fill="#fff" d="M21 44 43 43 41 58 23 58Z"/><path fill="${INK}" d="M27 45 37 45 32 51Z"/>`,
  },
  { // Present
    back: `<path fill="#a779ea" d="M6 14 58 12 57 60 8 61Z"/><path fill="${GOLD}" stroke="${INK}" stroke-width="1.2" d="M27 13 37 13 37 60 27 60ZM32 13 14 5 18 -3 30 5 34 5 46 -3 50 5Z"/>`,
    front: '',
  },
];
const LOOK = [[2, 0], [-2, 1], [2, 2], [0, 2], [-2, 0], [3, 0], [-1, -1], [1, 1]];

export function crook(i, label = '') {
  const [x, y] = LOOK[i];
  const at = 33;
  return `<svg class="crook" viewBox="-1 -5 66 70" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>
    ${FACES[i].back}
    <path fill="${INK}" d="M7 ${at - 9} 57 ${at - 11} 55 ${at + 8} 35 ${at + 6} 31 ${at + 6} 9 ${at + 9}Z"/>
    <ellipse cx="22" cy="${at - 1}" rx="6.5" ry="5.5" fill="#fff"/><ellipse cx="43" cy="${at - 2}" rx="6.5" ry="5.5" fill="#fff"/>
    <circle cx="${22 + x}" cy="${at - 1 + y}" r="2.8" fill="${INK}"/><circle cx="${43 + x}" cy="${at - 2 + y}" r="2.8" fill="${INK}"/>
    ${FACES[i].front}
  </svg>`;
}

const PLACES = [
  // Hammer, barn, wrapped sweet, envelope, Christmas pudding, train, sleigh
  '<path d="M5 9 30 5 38 9 43 18 34 18 30 16 28 18 7 21ZM18 21 26 20 29 45 20 45Z"/>',
  '<path fill-rule="evenodd" d="M24 3 38 11 45 24 42 25 42 45 6 45 6 25 3 24 10 11ZM15 26 33 26 33 45 15 45Z"/><path fill="none" stroke="currentColor" stroke-width="3" d="M16 27 32 44M32 27 16 44"/>',
  '<path d="M14 16 24 12 35 16 38 25 34 34 24 37 14 34 10 25ZM1 13 10 19 9 31 1 36ZM47 13 39 19 40 31 47 36Z"/>',
  '<path fill-rule="evenodd" d="M3 10 45 9 45 39 3 40ZM7 14 24 29 41 13 37 13 24 24 11 14Z"/>',
  '<path d="M6 27 42 26 38 38 30 44 18 44 10 38Z"/><path d="M8 23 12 14 20 9 29 9 37 14 40 22 35 20 31 24 26 20 21 24 16 20 12 24Z"/><circle cx="24" cy="5" r="3"/>',
  '<path fill-rule="evenodd" d="M11 4 37 3 42 33 35 38 43 46 35 46 30 39H18L13 46H5L13 38 6 33ZM14 10 13 21 35 20 33 9ZM14 27a3 3 0 1 0 .1 0ZM34 26a3 3 0 1 0 .1 0Z"/>',
  '<path d="M3 11 12 11 16 23 31 23 35 8 45 7 42 33 12 34Z"/><path fill="none" stroke="currentColor" stroke-width="3" d="M4 42 38 42 45 37M16 33 15 42M34 33 34 42"/>',
];
export const place = (v) => `<svg class="place" viewBox="0 0 48 48" fill="currentColor" aria-hidden="true">${PLACES[v]}</svg>`;

// Keys match the rules engine; the theme calls these candy cane, sack and snowman.
const TOOLS = {
  crowbar: '<path fill="none" stroke="currentColor" stroke-width="9" stroke-dasharray="8 2.5" d="M16 46V16a9 9 0 0 1 18 0v6"/>',
  duffel: '<path fill-rule="evenodd" d="M15 3 33 3 30 11 42 26 44 40 36 45 12 45 4 39 7 25 18 11ZM17 13 31 13 32 16 16 16Z"/>',
  ambush: '<path fill-rule="evenodd" d="M16 2 32 2 32 9 36 9 36 12 32 12 35 19 31 26 38 32 38 41 32 46 16 46 10 41 10 32 17 26 13 19 16 12 12 12 12 9 16 9ZM20 15a2 2 0 1 0 .1 0ZM28 15a2 2 0 1 0 .1 0ZM24 31a2 2 0 1 0 .1 0ZM24 38a2 2 0 1 0 .1 0Z"/>',
};
export const tool = (g) => `<svg class="tool" viewBox="0 0 48 48" fill="currentColor" aria-hidden="true">${TOOLS[g]}</svg>`;

export const gift = '<svg class="gift" viewBox="0 0 48 48" fill="currentColor" role="img" aria-label="presents"><path d="M3 15 22 14 22 23 3 24ZM26 14 45 14 45 23 26 23ZM6 27 22 27 22 46 6 46ZM26 27 42 27 42 46 26 46ZM22 12 7 9 10 1 18 2ZM26 12 41 9 38 1 30 2Z"/></svg>';

const BULBS = [RED, '#fff', '#2f9e5b', '#4a78d0'];
export const lights = `<svg class="lights" viewBox="0 0 400 40" aria-hidden="true"><path fill="none" stroke="${INK}" stroke-width="2.5" d="M0 4Q50 24 100 8T200 8T300 8T400 6"/>${
  Array.from({ length: 10 }, (_, i) => {
    const x = 20 + i * 40;
    const y = [11, 15, 12, 7, 2, 4, 9, 13, 10, 6][i] + 2;
    return `<path style="--i:${i}" fill="${BULBS[i % 4]}" d="M${x - 4} ${y} ${x + 4} ${y} ${x + 8} ${y + 12} ${x} ${y + 21} ${x - 8} ${y + 12}Z"/>`;
  }).join('')}</svg>`;
