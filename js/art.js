// Cut-paper artwork, drawn as inline SVG so there is nothing extra to download.
const INK = '#17124f';

export const COLORS = ['#ee3e2c', '#ff9dbb', '#74d6b3', '#5cb8f5', '#ffffff', '#ff8b2e', '#b59cff', '#2f9e5b'];
const HEADS = [
  'M32 6 56 18 59 41 45 60 20 59 5 42 9 17Z',
  'M20 4 45 5 50 30 47 61 17 60 13 32Z',
  'M7 12 57 8 58 57 8 60Z',
  'M29 4 38 5 60 58 4 60Z',
  'M32 3 48 14 54 38 46 59 19 60 10 40 15 15Z',
  'M4 24 18 11 47 10 61 25 57 53 9 55Z',
  'M20 5 46 7 60 32 46 60 18 58 4 31Z',
  'M36 2 55 36 50 56 30 62 12 54 8 36Z',
];
const HATS = [
  '', `<path fill="#d92e1e" d="M10 14 54 16 54 21 10 19ZM18 0 45 1 47 16 17 15Z"/>`, '',
  `<path fill="#ee3e2c" d="M22 16 32 -2 45 17Z"/>`,
  `<path fill="#7469e8" d="M7 17 57 15 57 20 7 22ZM17 18 21 3 43 2 48 17Z"/>`, '',
  `<path fill="#ffc72c" d="M13 18 16 4 48 5 52 19Z"/>`, '',
];
const LOOK = [[2, 0], [-2, 1], [2, 2], [0, 2], [-2, 0], [3, 0], [-1, -1], [1, 1]];

export function crook(i, label = '') {
  const [x, y] = LOOK[i];
  const at = i === 3 ? 38 : 33;
  return `<svg class="crook" viewBox="0 -4 64 68" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>
    <path fill="${COLORS[i]}" d="${HEADS[i]}"/>${HATS[i]}
    <path fill="${INK}" d="M7 ${at - 9} 57 ${at - 11} 55 ${at + 8} 35 ${at + 6} 31 ${at + 6} 9 ${at + 9}Z"/>
    <ellipse cx="22" cy="${at - 1}" rx="6.5" ry="5.5" fill="#fff"/><ellipse cx="43" cy="${at - 2}" rx="6.5" ry="5.5" fill="#fff"/>
    <circle cx="${22 + x}" cy="${at - 1 + y}" r="2.8" fill="${INK}"/><circle cx="${43 + x}" cy="${at - 2 + y}" r="2.8" fill="${INK}"/>
  </svg>`;
}

const PLACES = [
  '<path d="M24 4 45 17 3 18ZM7 21h6v16H7ZM17 21h5v16h-5ZM26 21h5v16h-5ZM35 21h6v16h-6ZM4 40 44 39v5L4 45Z"/>',
  '<path fill-rule="evenodd" d="M6 8 41 5 44 41 8 44ZM15 13a4 4 0 1 0 .1 0ZM34 12a4 4 0 1 0 .1 0ZM25 21a4 4 0 1 0 .1 0ZM16 30a4 4 0 1 0 .1 0ZM35 29a4 4 0 1 0 .1 0Z"/>',
  '<path d="M16 4 33 3 30 12 39 22 35 37 29 45H20L13 38 9 22 19 12Z"/><path fill="none" stroke="currentColor" stroke-width="3" d="M17 13 6 18 10 28M32 13 43 18 38 28"/>',
  '<path fill-rule="evenodd" d="M13 7 36 6 46 19 24 45 2 19ZM14 19 24 37 34 18Z"/>',
  '<path fill-rule="evenodd" d="M22 1 26 1 27 9 36 11 37 45 11 45 12 11 21 9ZM17 16v5h5v-5ZM27 16v5h5v-5ZM17 26v5h5v-5ZM27 26v5h5v-5ZM21 36v9h6v-9Z"/>',
  '<path fill-rule="evenodd" d="M11 4 37 3 42 33 35 38 43 46 35 46 30 39H18L13 46H5L13 38 6 33ZM14 10 13 21 35 20 33 9ZM14 27a3 3 0 1 0 .1 0ZM34 26a3 3 0 1 0 .1 0Z"/>',
  '<path d="M22 2 27 2 27 11 38 24 22 24ZM19 9V24H9ZM3 28 46 27 38 42 11 43Z"/>',
];
export const place = (v) => `<svg class="place" viewBox="0 0 48 48" fill="currentColor" aria-hidden="true">${PLACES[v]}</svg>`;

const TOOLS = {
  crowbar: '<path d="M33 3 42 8 41 17 35 14 35 11 31 11 13 44 5 40 23 6Z"/>',
  duffel: '<path fill-rule="evenodd" d="M4 20 13 19 16 9 32 8 36 18 45 19 43 41 6 42ZM18 19 32 18 29 12 19 13Z"/>',
  ambush: '<path fill-rule="evenodd" d="M2 25 13 13 25 9 37 13 46 24 36 35 24 39 12 35ZM24 16a8 8 0 1 0 .1 0Z"/><path d="M24 20a4 4 0 1 0 .1 0Z"/>',
};
export const tool = (g) => `<svg class="tool" viewBox="0 0 48 48" fill="currentColor" aria-hidden="true">${TOOLS[g]}</svg>`;
